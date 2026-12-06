/**
 * Modeler command line: the same engine as the desktop app, for CI/CD pipelines.
 * Reads .dmj model files and SQL scripts from disk; never touches the network.
 *
 * Exit codes: 0 ok, 1 usage or input error, 2 a check failed (validation problems, drift, differences).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import type { DataModel, ModelDocument, Platform } from '../src/core/types';
import { PLATFORMS } from '../src/core/types';
import { compareModels, describeOp, opsToSql } from '../src/core/compare';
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

const HELP = `modeler <command> [options]

  validate <file.dmj> [--model NAME] [--fail-on error|warning|info]   lint models; exit 2 when problems reach the level (default error)
  ddl      <file.dmj> --model NAME [--drop] [--quote] [--out FILE]    generate the DDL script of a physical model
  diff     <a.dmj> <b.dmj> --model NAME [--target NAME] [--sql]       changes that turn model NAME of b into model NAME of a; exit 2 when any
  drift    <file.dmj> --model NAME --ddl schema.sql [--sql]           compare a physical model with a database DDL dump; exit 2 on drift
  import   <schema.sql> [--platform P] [--infer] [--out FILE.dmj]     reverse engineer a DDL script into a model file
  export   <file.dmj> --format csv|stm|jsonschema|dbt|html [--model NAME] [--out FILE]
  models   <file.dmj>                                                 list the models in a file
  run      <script.mjs> <file.dmj> [--out FILE.dmj]                   run your own automation script against a model file

Platforms: ${PLATFORMS.join(', ')}. Output goes to stdout unless --out is given.`;

class UsageError extends Error {}

function parseArgs(argv: string[]): { pos: string[]; opt: Record<string, string | true> } {
  const pos: string[] = [];
  const opt: Record<string, string | true> = {};
  const flags = new Set(['drop', 'quote', 'sql', 'infer', 'help']);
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

function emit(text: string, out: string | true | undefined): void {
  if (typeof out === 'string') {
    writeFileSync(out, text);
    process.stderr.write(`wrote ${out}\n`);
  } else {
    process.stdout.write(text.endsWith('\n') ? text : text + '\n');
  }
}

/** Functions handed to automation scripts (modeler run). */
const scriptApi = {
  ...modelApi, addSubtype, deriveModel, validateModel, generateDDL, compareModels, describeOp, opsToSql, importSql, applyNaming, uid,
};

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
      const models = opt.model ? [pick(doc, opt.model)] : doc.models.filter((m) => !m.baselineOf);
      let failing = 0;
      for (const m of models) {
        for (const issue of validateModel(m, doc.rules)) {
          const rank = { error: 0, warning: 1, info: 2 }[issue.severity];
          if (rank > level) continue;
          failing++;
          emit(`${issue.severity.toUpperCase()}\t${m.name}\t${issue.message}`, undefined);
        }
      }
      process.stderr.write(`${failing} problem(s) in ${models.length} model(s)\n`);
      return failing ? 2 : 0;
    }
    case 'ddl': {
      const model = pick(load(files[0]), opt.model, true);
      emit(generateDDL(model, { dropFirst: !!opt.drop, quoteAll: !!opt.quote }), opt.out);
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
      const ops = compareModels(source, target, rename);
      if (opt.sql) {
        if (target.kind !== 'physical' || !target.platform) throw new UsageError('--sql needs a physical target model.');
        emit(opsToSql(ops, target.platform), opt.out);
      } else {
        emit(ops.map(describeOp).join('\n') || 'No differences.', opt.out);
      }
      process.stderr.write(`${ops.length} difference(s)\n`);
      return ops.length ? 2 : 0;
    }
    case 'import': {
      if (!files[0]) throw new UsageError('Missing SQL script.');
      const sql = readFileSync(files[0], 'utf8');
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
      const text =
        format === 'csv' ? dictionaryCsv(doc)
        : format === 'stm' ? stmCsv(doc)
        : format === 'html' ? generateReport(doc)
        : format === 'jsonschema' ? jsonSchema(model())
        : format === 'dbt' ? dbtSchemaYaml(model())
        : null;
      if (text === null) throw new UsageError('--format must be csv, stm, jsonschema, dbt or html.');
      emit(text, opt.out);
      return 0;
    }
    default:
      throw new UsageError(`Unknown command "${command}".\n\n${HELP}`);
  }
}

// A closed pipe (e.g. `modeler ... | head`) is not an error.
process.stdout.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EPIPE') process.exit(0);
  throw err;
});

run(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    process.stderr.write(`${err instanceof UsageError ? err.message : `Unexpected error: ${(err as Error).stack}`}\n`);
    process.exitCode = 1;
  },
);
