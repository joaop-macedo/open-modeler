/**
 * Open Modeler command line: the same engine as the desktop app, for CI/CD pipelines.
 * Reads .dmj model files, SQL scripts and schema files from disk. The only commands that open a
 * network connection are db-import, db-drift and db-apply, and only to the database you name.
 *
 * Exit codes: 0 ok, 1 usage or input error, 2 a check failed (validation problems, drift, differences).
 */
import { closeSync, fstatSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import type { DataModel, ModelDocument, Platform } from '../src/core/types';
import { PLATFORMS } from '../src/core/types';
import { compareModels, deployableOps, describeOp, opsToSql } from '../src/core/compare';
import { generateDDL } from '../src/core/ddl';
import { dbtSchemaYaml, dictionaryCsv, jsonSchema, stmCsv } from '../src/core/exporters';
import { parseDocument, serializeDocument } from '../src/core/io';
import * as modelApi from '../src/core/model';
import { createDocument } from '../src/core/model';
import { deriveModel } from '../src/core/physical';
import { addSubtype } from '../src/core/subtypes';
import { uid } from '../src/core/util';
import { applyNaming } from '../src/core/naming';
import { generateReport } from '../src/core/report';
import { detectPlatform, importSql } from '../src/core/sqlimport';
import { validateModel } from '../src/core/validate';
import { generateDocx } from '../src/core/docx';
import { avroSchema, detectInterop, importInterop, INTEROP_FORMATS, isParquetBytes, mongoValidators, type InteropFormat } from '../src/core/interop';
import { parquetFooterLength } from '../src/core/parquet';
import { dbmlExport } from '../src/core/dbml';
import { owlTurtle, xmlSchema } from '../src/core/semantic';
import { pgSchemaDdl } from '../src/core/pgcatalog';
import { crudCsv } from '../src/core/process';
import { bpmnIssues, bpmnIssuesDeep, bpmnXml, decodeXml, diagramParents, importBpmn, processDiagramsInOrder } from '../src/core/bpmn';
import type { ProcessDiagram } from '../src/core/types';
import { addAuditColumns, applyDomainChecks, applyScd } from '../src/core/patterns';
import { connect, DbError } from './db';

const HELP = `open-modeler <command> [options]

  validate <file.dmj> [--model NAME | --process NAME] [--fail-on error|warning|info]
                                                                      lint models and process diagrams; exit 2 when problems
                                                                      reach the level (default error)
  ddl      <file.dmj> --model NAME [--drop] [--quote] [--out FILE]    generate the DDL script of a physical model
  diff     <a.dmj> <b.dmj> --model NAME [--target NAME] [--sql]       changes that turn model NAME of b into model NAME of a; exit 2 when any
  drift    <file.dmj> --model NAME --ddl schema.sql [--sql]           compare a physical model with a database DDL dump; exit 2 on drift
  import   <file> [--format F] [--platform P] [--infer] [--out FILE.dmj]
                                                                      reverse engineer a DDL script (F = sql) or a schema file
                                                                      (F = ${INTEROP_FORMATS.map((f) => f.id).join(', ')}); F is guessed when omitted
  import   <file.bpmn> [--into FILE.dmj] [--out FILE.dmj]             read a BPMN 2.0 process (F = bpmn) into a new document,
                                                                      or into the document given by --into
  export   <file.dmj> --format csv|stm|jsonschema|dbt|html|avro|mongodb|crud|docx|dbml|xsd|owl [--model NAME] [--out FILE]
  export   <file.dmj> --format bpmn [--process NAME] [--out FILE]     a process diagram as BPMN 2.0 XML, with its layout
  models   <file.dmj>                                                 list the models in a file
  processes <file.dmj>                                                list the process diagrams in a file
  run      <script.mjs> <file.dmj> [--out FILE.dmj]                   run your own automation script against a model file

Live PostgreSQL (needs "npm install pg" next to open-modeler.mjs; connection from --url or MODELER_DB_URL):
  db-import [--schema public] [--infer] [--out FILE.dmj]              reverse engineer a live schema into a model file
  db-drift  <file.dmj> --model NAME [--schema public] [--sql]         compare a physical model with the live schema; exit 2 on drift
  db-apply  <file.dmj> --model NAME [--schema public] [--yes] [--allow-drop]
                                                                      make the live schema match the model, in one transaction.
                                                                      Without --yes it only prints the script. Statements that
                                                                      drop tables or columns are refused without --allow-drop.

Platforms: ${PLATFORMS.join(', ')}. Output goes to stdout unless --out is given.
Prefer MODELER_DB_URL to --url: command lines are visible to other users and stay in shell history.`;

class UsageError extends Error {}

/** First bytes of a file, without reading the rest. */
function readHead(path: string, n: number): Uint8Array {
  const fd = openSync(path, 'r');
  try {
    const buf = Buffer.alloc(n);
    const got = readSync(fd, buf, 0, n, 0);
    return new Uint8Array(buf.subarray(0, got));
  } finally {
    closeSync(fd);
  }
}

/** Footer of a Parquet file and the 8 bytes after it: the schema, without the data. */
function readParquetTail(path: string): Uint8Array {
  const fd = openSync(path, 'r');
  try {
    const size = fstatSync(fd).size;
    if (size < 12) throw new UsageError(`${path}: not a Parquet file (too short).`);
    const tail = Buffer.alloc(8);
    readSync(fd, tail, 0, 8, size - 8);
    let len: number;
    try {
      len = parquetFooterLength(new Uint8Array(tail));
    } catch (err) {
      throw new UsageError(`${path}: ${(err as Error).message}`);
    }
    if (len > 64 * 1024 * 1024) throw new UsageError(`${path}: the Parquet footer is too large.`);
    if (len + 8 > size) throw new UsageError(`${path}: the Parquet footer is cut short: the file is incomplete.`);
    const buf = Buffer.alloc(len + 8);
    readSync(fd, buf, 0, len + 8, size - 8 - len);
    return new Uint8Array(buf);
  } finally {
    closeSync(fd);
  }
}

function parseArgs(argv: string[]): { pos: string[]; opt: Record<string, string | true> } {
  const pos: string[] = [];
  const opt: Record<string, string | true> = {};
  const flags = new Set(['drop', 'quote', 'sql', 'infer', 'help', 'yes', 'allow-drop']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      pos.push(a);
      continue;
    }
    const name = a.slice(2);
    if (flags.has(name)) opt[name] = true;
    else if (i + 1 < argv.length) opt[name] = argv[++i];
    else throw new UsageError(`Option --${name} needs a value.`);
  }
  return { pos, opt };
}

function load(path: string | undefined): ModelDocument {
  if (!path) throw new UsageError('Missing model file.');
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (err) {
    throw new UsageError(`Cannot read ${path}: ${(err as Error).message}`);
  }
  try {
    return parseDocument(text);
  } catch (err) {
    throw new UsageError(`${path}: ${(err as Error).message}`);
  }
}

function pick(doc: ModelDocument, name: string | true | undefined, physical = false): DataModel {
  if (typeof name !== 'string') throw new UsageError(`--model is required. Models: ${doc.models.map((m) => m.name).join(', ')}`);
  const model = doc.models.find((m) => m.name === name) ?? doc.models.find((m) => m.name.toLowerCase() === name.toLowerCase());
  if (!model) throw new UsageError(`No model named "${name}". Models: ${doc.models.map((m) => m.name).join(', ')}`);
  if (physical && model.kind !== 'physical') throw new UsageError(`Model "${model.name}" is ${model.kind}; this command needs a physical model.`);
  return model;
}

/** A process diagram by name; the only top diagram when no name is given. */
function pickProcess(doc: ModelDocument, name: string | true | undefined): ProcessDiagram {
  const all = doc.processDiagrams ?? [];
  if (!all.length) throw new UsageError('This file has no process diagrams.');
  if (typeof name !== 'string') {
    const parents = diagramParents(doc);
    const tops = all.filter((d) => !parents.has(d.id));
    if (tops.length === 1) return tops[0];
    throw new UsageError(`--process is required. Process diagrams: ${all.map((d) => d.name).join(', ')}`);
  }
  const d = all.find((x) => x.name === name) ?? all.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!d) throw new UsageError(`No process diagram named "${name}". Process diagrams: ${all.map((x) => x.name).join(', ')}`);
  return d;
}

const looksLikeBpmn = (path: string, head: string): boolean =>
  /\.bpmn2?$/i.test(path) || (head.includes('http://www.omg.org/spec/BPMN/20100524/MODEL') && /<([\w.-]+:)?definitions[\s>]/.test(head));

function emit(text: string | Uint8Array, out: string | true | undefined): void {
  if (typeof out === 'string') {
    writeFileSync(out, text);
    process.stderr.write(`wrote ${out}\n`);
  } else if (typeof text !== 'string') {
    throw new UsageError('This format is binary: pass --out FILE.');
  } else {
    process.stdout.write(text.endsWith('\n') ? text : text + '\n');
  }
}

/** Functions handed to automation scripts (open-modeler run). */
const scriptApi = {
  ...modelApi, addSubtype, deriveModel, validateModel, generateDDL, compareModels, describeOp, opsToSql, importSql, applyNaming, uid,
  importInterop, avroSchema, mongoValidators, applyScd, addAuditColumns, applyDomainChecks,
};

/** Reads the live schema and reverse engineers it. */
async function liveModel(url: string | true | undefined, schema: string, infer = false) {
  const db = await connect(typeof url === 'string' ? url : undefined);
  try {
    const res = importSql(await pgSchemaDdl(db.query, schema), 'postgres', schema, { inferRelationships: infer });
    for (const w of res.warnings) process.stderr.write(`warning: ${w}\n`);
    return res;
  } finally {
    await db.close();
  }
}

async function run(argv: string[]): Promise<number> {
  const { pos, opt } = parseArgs(argv);
  const [command, ...files] = pos;
  if (!command || opt.help || command === 'help') {
    process.stdout.write(HELP + '\n');
    return command || opt.help ? 0 : 1;
  }
  switch (command) {
    case 'run': {
      // The script is the user's own code and runs with their permissions, like any Node script.
      if (!files[0]) throw new UsageError('Missing script file.');
      const doc = load(files[1]);
      const mod = await import(pathToFileURL(resolve(files[0])).href);
      if (typeof mod.default !== 'function') throw new UsageError(`${files[0]} must export a default function (doc, api) => ...`);
      await mod.default(doc, scriptApi);
      // Whatever the script did, the result must still be a valid document.
      const checked = parseDocument(serializeDocument(doc));
      if (typeof opt.out === 'string') emit(serializeDocument(checked), opt.out);
      return 0;
    }
    case 'models': {
      const doc = load(files[0]);
      for (const m of doc.models) {
        emit(`${m.name}\t${m.kind}${m.platform ? '\t' + m.platform : ''}\t${m.entities.length} entities\t${m.relationships.length} relationships${m.baselineOf ? '\tbaseline' : ''}`, undefined);
      }
      return 0;
    }
    case 'validate': {
      const doc = load(files[0]);
      const level = { error: 0, warning: 1, info: 2 }[String(opt['fail-on'] ?? 'error')];
      if (level === undefined) throw new UsageError('--fail-on must be error, warning or info.');
      if (opt.model && opt.process) throw new UsageError('Give --model or --process, not both.');
      const models = opt.process ? [] : opt.model ? [pick(doc, opt.model)] : doc.models.filter((m) => !m.baselineOf);
      let failing = 0;
      const rank = { error: 0, warning: 1, info: 2 };
      for (const m of models) {
        for (const issue of validateModel(m, doc.rules, { naming: doc.naming, propertyDefs: doc.propertyDefs })) {
          if (rank[issue.severity] > level) continue;
          failing++;
          emit(`${issue.severity.toUpperCase()}\t${m.name}\t${issue.message}`, undefined);
        }
      }
      // Process diagrams: all of them, or the one named with the contents of its sub-processes.
      const one = opt.process ? pickProcess(doc, opt.process) : undefined;
      const diagrams = opt.model ? [] : one ? [one] : processDiagramsInOrder(doc);
      for (const d of diagrams) {
        for (const issue of one ? bpmnIssuesDeep(doc, d) : bpmnIssues(doc, d)) {
          if (rank[issue.severity] > level) continue;
          failing++;
          emit(`${issue.severity.toUpperCase()}\tprocess ${d.name}\t${issue.message}`, undefined);
        }
      }
      process.stderr.write(`${failing} problem(s) in ${models.length} model(s)${diagrams.length ? ` and ${diagrams.length} process diagram(s)` : ''}\n`);
      return failing ? 2 : 0;
    }
    case 'processes': {
      const doc = load(files[0]);
      const parents = diagramParents(doc);
      for (const d of processDiagramsInOrder(doc)) {
        const p = parents.get(d.id);
        const owner = p ? (doc.processDiagrams ?? []).find((x) => x.id === p.diagramId) : undefined;
        const node = owner?.nodes.find((n) => n.id === p!.nodeId);
        emit(`${d.name}\t${d.nodes.length} elements\t${d.flows.length} flows\t${d.pools.length} pools${owner ? `\tcontent of "${node?.name ?? ''}" in ${owner.name}` : ''}`, undefined);
      }
      if (!doc.processDiagrams?.length) process.stderr.write('no process diagrams\n');
      return 0;
    }
    case 'ddl': {
      const doc = load(files[0]);
      const model = pick(doc, opt.model, true);
      emit(generateDDL(model, { dropFirst: !!opt.drop, quoteAll: !!opt.quote, domains: doc.domains }), opt.out);
      return 0;
    }
    case 'diff':
    case 'drift': {
      const a = load(files[0]);
      const source = pick(a, opt.model, command === 'drift');
      let target: DataModel;
      if (command === 'drift') {
        if (typeof opt.ddl !== 'string') throw new UsageError('--ddl <schema.sql> is required.');
        const res = importSql(readFileSync(opt.ddl, 'utf8'), source.platform!, 'database');
        for (const w of res.warnings) process.stderr.write(`warning: ${w}\n`);
        target = res.model;
      } else {
        target = pick(load(files[1]), opt.target ?? opt.model);
      }
      const rename = source.kind !== 'physical' && target.kind === 'physical' ? (n: string) => applyNaming(n, a.naming) : undefined;
      const all = compareModels(source, target, rename);
      // A database can only hold what its platform supports: drift ignores the rest.
      const ops = command === 'drift' ? deployableOps(all, source.platform!) : all;
      if (opt.sql) {
        if (target.kind !== 'physical' || !target.platform) throw new UsageError('--sql needs a physical target model.');
        emit(opsToSql(ops, target.platform), opt.out);
      } else {
        emit(ops.map(describeOp).join('\n') || 'No differences.', opt.out);
      }
      process.stderr.write(`${ops.length} difference(s)\n`);
      return ops.length ? 2 : 0;
    }
    case 'db-import': {
      const schema = typeof opt.schema === 'string' ? opt.schema : 'public';
      const res = await liveModel(opt.url, schema, !!opt.infer);
      const doc = createDocument(schema);
      doc.models = [res.model];
      emit(serializeDocument(doc), opt.out);
      process.stderr.write(`${res.tables} tables, ${res.views} views, ${res.relationships} relationships (schema ${schema})\n`);
      return 0;
    }
    case 'db-drift':
    case 'db-apply': {
      const doc = load(files[0]);
      const source = pick(doc, opt.model, true);
      if (source.platform !== 'postgres') throw new UsageError(`Model "${source.name}" targets ${source.platform}; live connections exist for PostgreSQL only.`);
      const schema = typeof opt.schema === 'string' ? opt.schema : 'public';
      const ops = deployableOps(compareModels(source, (await liveModel(opt.url, schema)).model), 'postgres');
      if (command === 'db-drift') {
        emit(opt.sql ? opsToSql(ops, 'postgres') : ops.map(describeOp).join('\n') || 'No differences.', opt.out);
        process.stderr.write(`${ops.length} difference(s)\n`);
        return ops.length ? 2 : 0;
      }
      if (!ops.length) {
        emit('No differences: nothing to apply.', undefined);
        return 0;
      }
      const destructive = ops.filter((op) => op.kind === 'dropTable' || op.kind === 'dropColumn');
      if (destructive.length && !opt['allow-drop']) {
        for (const op of destructive) process.stderr.write(`refused: ${describeOp(op)}\n`);
        throw new UsageError(`${destructive.length} change(s) would delete data. Review them, then repeat with --allow-drop.`);
      }
      const script = opsToSql(ops, 'postgres');
      emit(script, opt.out);
      if (!opt.yes) {
        process.stderr.write(`${ops.length} change(s) not applied: this was a dry run. Repeat with --yes to execute.\n`);
        return 2;
      }
      const db = await connect(typeof opt.url === 'string' ? opt.url : undefined);
      try {
        await db.runScript(script, schema === 'public' ? undefined : schema);
      } finally {
        await db.close();
      }
      // Trust nothing: read the schema again and compare.
      const left = deployableOps(compareModels(source, (await liveModel(opt.url, schema)).model), 'postgres');
      for (const op of left) process.stderr.write(`still different: ${describeOp(op)}\n`);
      process.stderr.write(`${ops.length} change(s) applied, ${left.length} difference(s) left\n`);
      return left.length ? 2 : 0;
    }
    case 'import': {
      if (!files[0]) throw new UsageError('Missing input file.');
      const stem = files[0].replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');
      const asked = typeof opt.format === 'string' ? opt.format : undefined;
      if (asked === 'bpmn' || (!asked && looksLikeBpmn(files[0], new TextDecoder().decode(readHead(files[0], 2048))))) {
        let bytes: Uint8Array;
        try {
          bytes = new Uint8Array(readFileSync(files[0]));
        } catch (err) {
          throw new UsageError(`Cannot read ${files[0]}: ${(err as Error).message}`);
        }
        const doc = typeof opt.into === 'string' ? load(opt.into) : createDocument(stem);
        let res;
        try {
          res = importBpmn(doc, decodeXml(bytes), stem);
        } catch (err) {
          throw new UsageError(`${files[0]}: ${(err as Error).message}`);
        }
        for (const n of res.notes) process.stderr.write(`note: ${n}\n`);
        emit(serializeDocument(doc), opt.out);
        const d = res.diagram;
        process.stderr.write(`process "${d.name}": ${d.nodes.length} elements, ${d.flows.length} flows, ${d.pools.length} pools${res.diagrams.length > 1 ? `, ${res.diagrams.length - 1} sub-process diagram(s)` : ''} (bpmn)\n`);
        return 0;
      }
      const parquet = asked === 'parquet' || (!asked && (/\.parquet$/i.test(files[0]) || isParquetBytes(readHead(files[0], 4))));
      const sql = parquet ? '' : readFileSync(files[0], 'utf8');
      const format = parquet ? 'parquet' : asked ?? (/\.(sql|ddl)$/i.test(files[0]) ? 'sql' : detectInterop(sql, files[0]) ?? 'sql');
      if (format !== 'sql') {
        if (!INTEROP_FORMATS.some((f) => f.id === format)) throw new UsageError(`Unknown format "${format}". Use sql, ${INTEROP_FORMATS.map((f) => f.id).join(', ')}.`);
        let res;
        try {
          res = importInterop(format as InteropFormat, parquet ? readParquetTail(files[0]) : sql, stem, stem);
        } catch (err) {
          if (err instanceof UsageError) throw err;
          throw new UsageError(`${files[0]}: ${(err as Error).message}`);
        }
        for (const n of res.notes) process.stderr.write(`note: ${n}\n`);
        const doc = createDocument(stem);
        doc.models = [res.model];
        doc.mappings = res.mappings;
        emit(serializeDocument(doc), opt.out);
        process.stderr.write(`${res.entities} entities, ${res.relationships} relationships, ${res.mappings.length} lineage links (${format})\n`);
        return 0;
      }
      const platform = (typeof opt.platform === 'string' ? opt.platform : detectPlatform(sql)) as Platform;
      if (typeof opt.platform !== 'string') process.stderr.write(`warning: platform guessed as ${platform} from the script; pass --platform to be sure\n`);
      if (!PLATFORMS.includes(platform)) throw new UsageError(`Unknown platform "${platform}". Use one of: ${PLATFORMS.join(', ')}`);
      const res = importSql(sql, platform, 'Imported', { inferRelationships: !!opt.infer });
      for (const w of res.warnings) process.stderr.write(`warning: ${w}\n`);
      const doc = createDocument(files[0].replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, ''));
      doc.models = [res.model];
      emit(serializeDocument(doc), opt.out);
      process.stderr.write(`${res.tables} tables, ${res.views} views, ${res.relationships} relationships (${platform})\n`);
      return 0;
    }
    case 'export': {
      const doc = load(files[0]);
      const format = String(opt.format ?? '');
      const model = () => pick(doc, opt.model);
      if (format === 'bpmn') {
        emit(bpmnXml(doc, pickProcess(doc, opt.process)), opt.out);
        return 0;
      }
      const text =
        format === 'csv' ? dictionaryCsv(doc)
        : format === 'stm' ? stmCsv(doc)
        : format === 'html' ? generateReport(doc)
        : format === 'jsonschema' ? jsonSchema(model())
        : format === 'dbt' ? dbtSchemaYaml(model())
        : format === 'avro' ? avroSchema(model())
        : format === 'mongodb' ? mongoValidators(model())
        : format === 'dbml' ? dbmlExport(model())
        : format === 'xsd' ? xmlSchema(model(), doc.domains)
        : format === 'owl' ? owlTurtle(model())
        : format === 'crud' ? crudCsv(doc, model())
        : format === 'docx' ? generateDocx(doc, new Date().toISOString().slice(0, 10))
        : null;
      if (text === null) throw new UsageError('--format must be csv, stm, jsonschema, dbt, html, avro, mongodb, crud, docx, dbml, xsd, owl or bpmn.');
      emit(text, opt.out);
      return 0;
    }
    default:
      throw new UsageError(`Unknown command "${command}".\n\n${HELP}`);
  }
}

// A closed pipe (e.g. `open-modeler ... | head`) is not an error.
process.stdout.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EPIPE') process.exit(0);
  throw err;
});

run(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    process.stderr.write(`${err instanceof UsageError || err instanceof DbError ? err.message : `Unexpected error: ${(err as Error).stack}`}\n`);
    process.exitCode = 1;
  },
);
