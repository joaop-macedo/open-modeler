// DBML (dbdiagram.io) export and import. The importer is a small recursive-descent parser over
// untrusted text: no evaluation, bounded sizes, and every construct it does not keep is reported.
import type { Attribute, CheckConstraint, DataModel, Entity, EntityGroup, IndexDef, IndexKind, Platform, RefAction, Relationship } from './types';
import { INDEX_KINDS, PLATFORMS } from './types';
import { MAX, parseType } from './datatypes';
import { createModel, fkAttrIds, mainSubmodel, syncForeignKeys } from './model';
import { layoutEntities } from './layout';
import { NameSet, uid, uniqueName } from './util';
import type { InteropResult } from './interop';

const DB_LABEL: Record<string, string> = {
  sqlserver: 'SQL Server', postgres: 'PostgreSQL', mysql: 'MySQL', oracle: 'Oracle', snowflake: 'Snowflake',
  bigquery: 'BigQuery', redshift: 'Redshift', databricks: 'Databricks', synapse: 'Azure Synapse', fabric: 'Microsoft Fabric',
  teradata: 'Teradata', db2: 'Db2', hana: 'SAP HANA', hive: 'Apache Hive',
};
const DB_ALIASES: Record<string, Platform> = {
  postgresql: 'postgres', postgres: 'postgres', pg: 'postgres', sqlserver: 'sqlserver', mssql: 'sqlserver', microsoftsqlserver: 'sqlserver',
  azuresql: 'sqlserver', azuresqldatabase: 'sqlserver', mysql: 'mysql', mariadb: 'mysql', oracle: 'oracle', snowflake: 'snowflake',
  bigquery: 'bigquery', googlebigquery: 'bigquery', redshift: 'redshift', amazonredshift: 'redshift', databricks: 'databricks',
  azuresynapse: 'synapse', synapse: 'synapse', microsoftfabric: 'fabric', fabric: 'fabric', teradata: 'teradata', db2: 'db2',
  ibmdb2: 'db2', saphana: 'hana', hana: 'hana', hive: 'hive' as Platform, apachehive: 'hive' as Platform,
};

// --- Export ---------------------------------------------------------------------------------

const q = (s: string): string => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const str = (s: string): string => `'${s.replace(/\r\n?/g, '\n').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
const ACTION: Record<RefAction, string> = { 'NO ACTION': 'no action', CASCADE: 'cascade', 'SET NULL': 'set null', 'SET DEFAULT': 'set default', RESTRICT: 'restrict' };

function dbmlType(a: Attribute): string {
  const name = /^[A-Za-z_]\w*$/.test(a.dataType) ? a.dataType : q(a.dataType);
  if (a.length === undefined) return name;
  if (a.length === MAX) return `${name}(max)`;
  return `${name}(${a.scale !== undefined ? `${a.length},${a.scale}` : a.length})`;
}

function dbmlDefault(v: string): string | null {
  const t = v.trim();
  if (/^-?\d+(\.\d+)?$/.test(t)) return t;
  if (/^(true|false|null)$/i.test(t)) return t.toLowerCase();
  const lit = /^'((?:[^']|'')*)'$/s.exec(t);
  if (lit) return str(lit[1].replace(/''/g, "'"));
  return t.includes('`') ? null : '`' + t + '`';
}

/** The model as DBML: tables, keys, indexes, checks, references, table groups and diagram notes. */
export function dbmlExport(model: DataModel): string {
  const out: string[] = [`// Model "${model.name.replace(/[\r\n]/g, ' ')}" exported by Open Modeler.`, ''];
  out.push(`Project ${q(model.name)} {`);
  if (model.platform) out.push(`  database_type: ${str(DB_LABEL[model.platform] ?? model.platform)}`);
  out.push('}', '');
  const ref = (e: Entity) => (e.schema ? `${q(e.schema)}.` : '') + q(e.name);
  const name = (e: Entity, id: string) => e.attributes.find((a) => a.id === id)?.name;
  for (const e of model.entities) {
    if (e.kind === 'view') {
      out.push(`// View ${q(e.name)} is not exported: DBML has no views.`, '');
      continue;
    }
    const pk = e.attributes.filter((a) => a.isPK);
    const pkInline = pk.length === 1 && !e.pkName;
    out.push(`Table ${ref(e)}${e.color ? ` [headercolor: ${e.color}]` : ''} {`);
    for (const a of e.attributes) {
      const s: string[] = [];
      if (a.isPK && pkInline) s.push('pk');
      if (a.identity) s.push('increment');
      if (!a.nullable && !(a.isPK && pkInline)) s.push('not null');
      const d = a.defaultValue !== undefined ? dbmlDefault(a.defaultValue) : null;
      if (d !== null) s.push(`default: ${d}`);
      if (a.definition) s.push(`note: ${str(a.definition)}`);
      out.push(`  ${q(a.name)} ${dbmlType(a)}${s.length ? ` [${s.join(', ')}]` : ''}`);
    }
    const idx: string[] = [];
    const cols = (ids: string[]) => {
      const names = ids.map((id) => name(e, id)).filter((n): n is string => !!n).map(q);
      return names.length === 1 ? names[0] : `(${names.join(', ')})`;
    };
    if (pk.length && !pkInline) idx.push(`    ${cols(pk.map((a) => a.id))} [pk${e.pkName ? `, name: ${str(e.pkName)}` : ''}]`);
    for (const ix of e.indexes) {
      if (!ix.attributeIds.length) continue;
      const s = [ix.unique ? 'unique' : '', `name: ${str(ix.name)}`, ix.kind && ix.kind !== 'clustered' ? `type: ${ix.kind}` : ''].filter(Boolean);
      idx.push(`    ${cols(ix.attributeIds)} [${s.join(', ')}]`);
    }
    if (idx.length) out.push('', '  Indexes {', ...idx, '  }');
    const checks = (e.checks ?? []).filter((c) => !c.expression.includes('`'));
    if (checks.length) out.push('', '  checks {', ...checks.map((c) => `    \`${c.expression}\` [name: ${str(c.name)}]`), '  }');
    if (e.definition) out.push('', `  Note: ${str(e.definition)}`);
    out.push('}', '');
  }
  const ents = new Map(model.entities.map((e) => [e.id, e]));
  for (const r of model.relationships) {
    const parent = ents.get(r.parentId);
    const child = ents.get(r.childId);
    if (!parent || !child || parent.kind === 'view' || child.kind === 'view') continue;
    const ep = (e: Entity, ids: string[]) => `${ref(e)}.${cols2(e, ids)}`;
    const cols2 = (e: Entity, ids: string[]) => {
      const names = ids.map((id) => name(e, id)).filter((n): n is string => !!n).map(q);
      return names.length === 1 ? names[0] : `(${names.join(', ')})`;
    };
    const settings = [r.onDelete !== 'NO ACTION' ? `delete: ${ACTION[r.onDelete]}` : '', r.onUpdate !== 'NO ACTION' ? `update: ${ACTION[r.onUpdate]}` : ''].filter(Boolean);
    const tail = settings.length ? ` [${settings.join(', ')}]` : '';
    if (r.type === 'many-to-many') {
      const pp = parent.attributes.filter((a) => a.isPK).map((a) => a.id);
      const cp = child.attributes.filter((a) => a.isPK).map((a) => a.id);
      if (pp.length && pp.length === cp.length) out.push(`Ref ${q(r.name)}: ${ep(parent, pp)} <> ${ep(child, cp)}`);
      else out.push(`// Many-to-many relationship ${q(r.name)} is not exported: both tables need keys of the same size.`);
      continue;
    }
    if (!r.pairs.length) continue;
    const pIds = r.pairs.map((p) => p.parentAttrId);
    const cIds = r.pairs.map((p) => p.childAttrId);
    const oneToOne = r.cardinality === 'zero-or-one' || r.cardinality === 'exactly-one';
    // In "a - b" the second table holds the foreign key, as dbdiagram reads it.
    out.push(oneToOne ? `Ref ${q(r.name)}: ${ep(parent, pIds)} - ${ep(child, cIds)}${tail}` : `Ref ${q(r.name)}: ${ep(child, cIds)} > ${ep(parent, pIds)}${tail}`);
  }
  if (model.relationships.length) out.push('');
  for (const g of model.groups ?? []) {
    const members = g.entityIds.map((id) => ents.get(id)).filter((e): e is Entity => !!e && e.kind === 'table');
    if (!members.length) continue;
    out.push(`TableGroup ${q(g.name)}${g.color ? ` [color: ${g.color}]` : ''} {`, ...members.map((e) => `  ${ref(e)}`));
    if (g.description) out.push(`  Note: ${str(g.description)}`);
    out.push('}', '');
  }
  for (const [i, n] of (mainSubmodel(model).notes ?? []).entries()) {
    if (n.text.trim()) out.push(`Note ${q(`note_${i + 1}`)} {`, `  ${str(n.text)}`, '}', '');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

// --- Import ---------------------------------------------------------------------------------

type Tok = { k: 'id' | 'str' | 'expr' | 'num' | 'color' | 'p'; v: string; line: number; quoted?: boolean };

function dedent(s: string): string {
  const body = s.replace(/^[ \t]*\r?\n/, '').replace(/\r?\n[ \t]*$/, '');
  const lines = body.split(/\r?\n/);
  const indents = lines.filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)![0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(Math.min(cut, /^[ \t]*/.exec(l)![0].length))).join('\n');
}

function unescape(s: string): string {
  return s.replace(/\\(.)/gs, (_, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : c === 'r' ? '\r' : c));
}

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  let line = 1;
  const fail = (msg: string): never => {
    throw new Error(`DBML line ${line}: ${msg}`);
  };
  while (i < src.length) {
    if (out.length > 4_000_000) fail('the file is too large.');
    const c = src[i];
    if (c === '\n') {
      line++;
      i++;
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v' || c === '﻿') {
      i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) fail('a comment is not closed.');
      for (let k = i; k < end; k++) if (src[k] === '\n') line++;
      i = end + 2;
      continue;
    }
    const start = line;
    if (src.startsWith("'''", i)) {
      let j = i + 3;
      while (j < src.length && !(src.startsWith("'''", j) && src[j - 1] !== '\\')) j++;
      if (j >= src.length) fail('a multi-line string is not closed.');
      const raw = src.slice(i + 3, j);
      for (const ch of raw) if (ch === '\n') line++;
      out.push({ k: 'str', v: dedent(raw.replace(/\\'''/g, "'''").replace(/\\\\/g, '\\')), line: start });
      i = j + 3;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\' && c !== '`') j++;
        if (src[j] === '\n') {
          if (c !== '`') fail('a string is not closed on its line.');
          line++;
        }
        j++;
      }
      if (j >= src.length) fail('a quoted value is not closed.');
      const raw = src.slice(i + 1, j);
      out.push(c === '`' ? { k: 'expr', v: raw, line: start } : c === '"' ? { k: 'id', v: unescape(raw), line: start, quoted: true } : { k: 'str', v: unescape(raw), line: start });
      i = j + 1;
      continue;
    }
    if (c === '#') {
      const m = /^#[0-9A-Fa-f]{3,8}\b/.exec(src.slice(i, i + 10));
      if (!m) fail('a colour must be written as #rgb or #rrggbb.');
      out.push({ k: 'color', v: m![0], line: start });
      i += m![0].length;
      continue;
    }
    const num = /^\d+(?:\.\d+)?/.exec(src.slice(i, i + 64));
    if (num) {
      out.push({ k: 'num', v: num[0], line: start });
      i += num[0].length;
      continue;
    }
    const word = /^[\p{L}_$][\p{L}\p{N}_$]*/u.exec(src.slice(i, i + 512));
    if (word) {
      out.push({ k: 'id', v: word[0], line: start });
      i += word[0].length;
      continue;
    }
    if (c === '<' && src[i + 1] === '>') {
      out.push({ k: 'p', v: '<>', line: start });
      i += 2;
      continue;
    }
    if ('{}[]():,.<>-~'.includes(c)) {
      out.push({ k: 'p', v: c, line: start });
      i++;
      continue;
    }
    fail(`unexpected character "${c}".`);
  }
  return out;
}

type Val = { kind: 'str' | 'expr' | 'num' | 'color' | 'word' | 'ref'; text: string; op?: string; ep?: Endpoint };
type Setting = { key: string; value?: Val };
interface Endpoint { table: string[]; cols: string[]; line: number }
interface PCol { name: string; type: string; settings: Setting[]; line: number }
interface PIndex { cols: string[]; exprs: number; settings: Setting[]; line: number }
interface PTable { parts: string[]; alias?: string; settings: Setting[]; cols: PCol[]; indexes: PIndex[]; checks: { expr: string; name?: string }[]; note?: string; line: number }
interface PRef { name?: string; left: Endpoint; op: string; right: Endpoint; settings: Setting[]; line: number }

class Parser {
  i = 0;
  readonly notes: string[] = [];
  constructor(private readonly t: Tok[]) {}
  get eof(): boolean {
    return this.i >= this.t.length;
  }
  peek(o = 0): Tok | undefined {
    return this.t[this.i + o];
  }
  fail(msg: string): never {
    const tok = this.peek() ?? this.t[this.t.length - 1];
    throw new Error(`DBML line ${tok ? tok.line : 1}: ${msg}`);
  }
  next(): Tok {
    const tok = this.t[this.i++];
    if (!tok) this.fail('the file ends too early.');
    return tok;
  }
  at(v: string, o = 0): boolean {
    const tok = this.peek(o);
    return !!tok && tok.k === 'p' && tok.v === v;
  }
  atWord(w: string, o = 0): boolean {
    const tok = this.peek(o);
    return !!tok && tok.k === 'id' && !tok.quoted && tok.v.toLowerCase() === w;
  }
  expect(v: string): void {
    if (!this.at(v)) this.fail(`expected "${v}"${this.peek() ? ` but found "${this.peek()!.v}"` : ''}.`);
    this.i++;
  }
  name(): string {
    const tok = this.next();
    if (tok.k !== 'id' && tok.k !== 'str') this.fail(`expected a name but found "${tok.v}".`);
    return tok.v;
  }
  qualified(): string[] {
    const parts = [this.name()];
    while (this.at('.') && this.peek(1)?.k === 'id') {
      this.i++;
      parts.push(this.name());
    }
    return parts;
  }
  skipBlock(): void {
    while (!this.eof && !this.at('{')) this.i++;
    let depth = 0;
    while (!this.eof) {
      const tok = this.next();
      if (tok.k === 'p' && tok.v === '{') depth++;
      else if (tok.k === 'p' && tok.v === '}' && --depth === 0) return;
    }
  }
  value(key: string): Val {
    const tok = this.peek();
    if (!tok) this.fail('a setting has no value.');
    if (key === 'ref') {
      const op = this.next();
      if (op.k !== 'p' || !['<', '>', '-', '<>'].includes(op.v)) this.fail('an inline ref must start with <, >, - or <>.');
      return { kind: 'ref', text: op.v, op: op.v, ep: this.endpoint() };
    }
    if (tok.k === 'p' && tok.v === '-' && this.peek(1)?.k === 'num') {
      this.i += 2;
      return { kind: 'num', text: '-' + this.t[this.i - 1].v };
    }
    if (tok.k === 'id' && !tok.quoted) {
      const words: string[] = [];
      while (this.peek()?.k === 'id' && !this.peek()!.quoted) words.push(this.next().v);
      return { kind: 'word', text: words.join(' ') };
    }
    this.i++;
    if (tok.k === 'str' || tok.k === 'id') return { kind: 'str', text: tok.v };
    if (tok.k === 'expr' || tok.k === 'num' || tok.k === 'color') return { kind: tok.k, text: tok.v };
    this.fail(`unexpected "${tok.v}" in a setting.`);
  }
  settings(): Setting[] {
    if (!this.at('[')) return [];
    this.i++;
    const out: Setting[] = [];
    while (!this.at(']')) {
      const words: string[] = [];
      while (this.peek()?.k === 'id') words.push(this.next().v.toLowerCase());
      if (!words.length) this.fail(`unexpected "${this.peek()?.v ?? ''}" in a settings list.`);
      const key = words.join(' ');
      if (this.at(':')) {
        this.i++;
        out.push({ key, value: this.value(key) });
      } else out.push({ key });
      if (out.length > 200) this.fail('too many settings.');
      if (this.at(',')) this.i++;
      else if (!this.at(']')) this.fail('settings must be separated by commas.');
    }
    this.i++;
    return out;
  }
  endpoint(): Endpoint {
    const line = this.peek()?.line ?? 0;
    const parts = [this.name()];
    while (this.at('.')) {
      this.i++;
      if (this.at('(')) {
        this.i++;
        const cols: string[] = [];
        while (!this.at(')')) {
          cols.push(this.name());
          if (this.at(',')) this.i++;
          else if (!this.at(')')) this.fail('columns of a composite ref must be separated by commas.');
        }
        this.i++;
        return { table: parts, cols, line };
      }
      parts.push(this.name());
    }
    if (parts.length < 2) this.fail('a ref endpoint must be written table.column.');
    return { table: parts.slice(0, -1), cols: [parts[parts.length - 1]], line };
  }
  str(): string {
    const tok = this.next();
    if (tok.k !== 'str') this.fail('expected a quoted text.');
    return tok.v;
  }
  /** "Note: 'x'" or "Note { 'x' }" after the Note keyword. */
  noteBody(): string {
    if (this.at(':')) {
      this.i++;
      return this.str();
    }
    this.expect('{');
    const text = this.str();
    this.expect('}');
    return text;
  }
}

function parseDbml(src: string) {
  const p = new Parser(tokenize(src));
  const tables: PTable[] = [];
  const refs: PRef[] = [];
  const enums = new Map<string, string[]>();
  const groups: { name: string; tables: string[][]; color?: string; note?: string }[] = [];
  const sticky: string[] = [];
  let dbType: string | undefined;
  let projectName: string | undefined;
  let projectNote: string | undefined;
  const ref = (name?: string) => {
    const left = p.endpoint();
    const op = p.next();
    if (op.k !== 'p' || !['<', '>', '-', '<>'].includes(op.v)) p.fail('a ref needs <, >, - or <> between its ends.');
    const right = p.endpoint();
    refs.push({ name, left, op: op.v, right, settings: p.settings(), line: left.line });
  };
  while (!p.eof) {
    const tok = p.peek()!;
    const kw = tok.k === 'id' && !tok.quoted ? tok.v.toLowerCase() : '';
    p.i++;
    if (kw === 'project') {
      if (!p.at('{')) projectName = p.name();
      p.expect('{');
      while (!p.at('}')) {
        if (p.atWord('note')) {
          p.i++;
          projectNote = p.noteBody();
          continue;
        }
        const key = p.name().toLowerCase();
        p.expect(':');
        const v = p.value(key);
        if (key === 'database_type') dbType = v.text;
      }
      p.i++;
    } else if (kw === 'table') {
      const t: PTable = { parts: p.qualified(), settings: [], cols: [], indexes: [], checks: [], line: tok.line };
      if (p.atWord('as')) {
        p.i++;
        t.alias = p.name();
      }
      t.settings = p.settings();
      p.expect('{');
      while (!p.at('}')) {
        if (p.atWord('note') && (p.at(':', 1) || p.at('{', 1))) {
          p.i++;
          t.note = p.noteBody();
        } else if (p.atWord('indexes') && p.at('{', 1)) {
          p.i += 2;
          while (!p.at('}')) {
            const line = p.peek()?.line ?? 0;
            const cols: string[] = [];
            let exprs = 0;
            if (p.at('(')) {
              p.i++;
              while (!p.at(')')) {
                if (p.peek()?.k === 'expr') {
                  p.i++;
                  exprs++;
                } else cols.push(p.name());
                if (p.at(',')) p.i++;
              }
              p.i++;
            } else if (p.peek()?.k === 'expr') {
              p.i++;
              exprs++;
            } else cols.push(p.name());
            t.indexes.push({ cols, exprs, settings: p.settings(), line });
          }
          p.i++;
        } else if (p.atWord('checks') && p.at('{', 1)) {
          p.i += 2;
          while (!p.at('}')) {
            const e = p.next();
            if (e.k !== 'expr') p.fail('a check must be an expression in backticks.');
            const s = p.settings();
            t.checks.push({ expr: e.v, name: s.find((x) => x.key === 'name')?.value?.text });
          }
          p.i++;
        } else if (p.at('~')) {
          p.i++;
          p.notes.push(`Table ${t.parts.join('.')}: TablePartial "${p.name()}" is not supported; its columns were not added.`);
        } else {
          const line = p.peek()?.line ?? 0;
          const name = p.name();
          let type = p.qualified().join('.');
          if (p.at('(')) {
            p.i++;
            const args: string[] = [];
            while (!p.at(')')) {
              const a = p.next();
              if (a.k === 'p' && a.v === ',') args.push(',');
              else if (a.k === 'p' && a.v === '-') args.push('-');
              else if (a.k === 'num' || a.k === 'id') args.push(a.v);
              else p.fail(`unexpected "${a.v}" in a type.`);
              if (args.length > 20) p.fail('a type has too many arguments.');
            }
            p.i++;
            type += `(${args.join('')})`;
          }
          if (p.at('[') && p.at(']', 1)) {
            p.i += 2;
            type += '[]';
          }
          t.cols.push({ name, type, settings: p.settings(), line });
        }
      }
      p.i++;
      tables.push(t);
    } else if (kw === 'ref') {
      const name = p.at(':') || p.at('{') ? undefined : p.name();
      if (p.at('{')) {
        p.i++;
        while (!p.at('}')) ref(name);
        p.i++;
      } else {
        p.expect(':');
        ref(name);
      }
    } else if (kw === 'enum') {
      const name = p.qualified().join('.');
      p.expect('{');
      const values: string[] = [];
      while (!p.at('}')) {
        values.push(p.name());
        p.settings();
        if (values.length > 10000) p.fail('an enum has too many values.');
      }
      p.i++;
      enums.set(name.toLowerCase(), values);
    } else if (kw === 'tablegroup') {
      const g: { name: string; tables: string[][]; color?: string; note?: string } = { name: p.name(), tables: [] };
      for (const s of p.settings()) {
        if (s.key === 'color' && s.value?.kind === 'color') g.color = s.value.text;
        if (s.key === 'note' && s.value) g.note = s.value.text;
      }
      p.expect('{');
      while (!p.at('}')) {
        if (p.atWord('note') && (p.at(':', 1) || p.at('{', 1))) {
          p.i++;
          g.note = p.noteBody();
        } else g.tables.push(p.qualified());
      }
      p.i++;
      groups.push(g);
    } else if (kw === 'note') {
      if (!p.at('{') && !p.at(':')) p.name();
      sticky.push(p.noteBody());
    } else if (kw === 'records' || kw === 'tablepartial') {
      p.notes.push(`${kw === 'records' ? 'Records (sample data)' : 'TablePartial'} block at line ${tok.line} is not supported and was skipped.`);
      p.skipBlock();
    } else {
      p.i--;
      p.fail(`unexpected "${tok.v}": expected Project, Table, Ref, Enum, TableGroup or Note.`);
    }
  }
  return { tables, refs, enums, groups, sticky, dbType, projectName, projectNote, notes: p.notes };
}

const sqlStr = (s: string) => `'${s.replace(/'/g, "''")}'`;
const ACTIONS: Record<string, RefAction> = { 'no action': 'NO ACTION', cascade: 'CASCADE', 'set null': 'SET NULL', 'set default': 'SET DEFAULT', restrict: 'RESTRICT' };
const BRACKET = new Set(['sqlserver', 'synapse', 'fabric']);
const BACKTICK = new Set(['mysql', 'databricks', 'bigquery', 'hive']);

function colRef(platform: Platform, name: string): string {
  if (/^[A-Za-z_]\w*$/.test(name)) return name;
  if (BRACKET.has(platform)) return `[${name.replace(/]/g, ']]')}]`;
  if (BACKTICK.has(platform)) return '`' + name.replace(/`/g, '``') + '`';
  return `"${name.replace(/"/g, '""')}"`;
}

const color6 = (c?: string): string | undefined => {
  if (!c) return undefined;
  const h = c.slice(1);
  if (/^[0-9a-f]{3}$/i.test(h)) return '#' + h.split('').map((x) => x + x).join('').toLowerCase();
  return /^[0-9a-f]{6}$/i.test(h) ? '#' + h.toLowerCase() : undefined;
};

/** DBML text -> physical model. Platform from the Project's database_type (PostgreSQL when absent). */
export function importDbml(source: string, name = 'DBML'): InteropResult {
  const parsed = parseDbml(source);
  const notes = [...parsed.notes];
  let platform: Platform = 'postgres';
  if (parsed.dbType) {
    const key = parsed.dbType.toLowerCase().replace(/[^a-z0-9]/g, '');
    const hit = DB_ALIASES[key];
    if (hit && (PLATFORMS as string[]).includes(hit)) platform = hit;
    else notes.push(`database_type "${parsed.dbType.slice(0, 60)}" is not a supported platform; PostgreSQL was used.`);
  } else notes.push('No database_type in a Project block; PostgreSQL was assumed (dbdiagram.io does the same).');
  const model = createModel('physical', parsed.projectName || name, platform);
  if (!parsed.tables.length) throw new Error('No Table was found: this does not look like DBML.');
  if (parsed.tables.length > 5000) throw new Error('The DBML file has more than 5000 tables.');
  const byKey = new Map<string, Entity>();
  const key = (parts: string[]) => (parts.length > 1 ? parts.join('.') : `public.${parts[0]}`).toLowerCase();
  const tableOf = (parts: string[]) => byKey.get(key(parts)) ?? (parts.length === 1 ? byKey.get(`alias:${parts[0].toLowerCase()}`) : undefined);
  const inline: PRef[] = [];
  const takenNames = new Map<string, NameSet>(); // per schema
  const relNames = new NameSet();
  const refKeys = new Set<string>();
  for (const t of parsed.tables) {
    const tname = t.parts[t.parts.length - 1];
    const schema = t.parts.length > 1 ? t.parts.slice(0, -1).join('.') : undefined;
    if (byKey.has(key(t.parts))) {
      notes.push(`Table ${t.parts.join('.')} (line ${t.line}) is declared twice; the second one was skipped.`);
      continue;
    }
    const e: Entity = { id: uid(), kind: 'table', name: tname, schema, attributes: [], indexes: [], checks: [] };
    for (const s of t.settings) {
      if (s.key === 'headercolor') e.color = color6(s.value?.text);
      if (s.key === 'note' && s.value) e.definition = s.value.text;
    }
    if (t.note !== undefined) e.definition = t.note;
    const used: string[] = [];
    for (const c of t.cols.slice(0, 2000)) {
      if (used.some((u) => u.toLowerCase() === c.name.toLowerCase())) {
        notes.push(`${tname}.${c.name} (line ${c.line}) is declared twice; the second one was skipped.`);
        continue;
      }
      used.push(c.name);
      const a: Attribute = { id: uid(), name: c.name, dataType: 'VARCHAR', nullable: true, isPK: false };
      const enumValues = parsed.enums.get(c.type.toLowerCase()) ?? parsed.enums.get(`public.${c.type.toLowerCase()}`);
      if (enumValues) {
        a.length = Math.max(1, ...enumValues.map((v) => v.length));
        a.definition = `Allowed values: ${enumValues.join(', ')}.`;
        e.checks!.push({ id: uid(), name: `CK_${tname}_${c.name}`.replace(/\W+/g, '_'), expression: `${colRef(platform, c.name)} IN (${enumValues.map(sqlStr).join(', ')})` });
      } else if (c.type.endsWith('[]')) {
        a.dataType = c.type.toUpperCase();
      } else {
        const tr = parseType(c.type);
        a.dataType = tr.dataType;
        if (tr.length !== undefined) a.length = tr.length;
        if (tr.scale !== undefined) a.scale = tr.scale;
      }
      for (const s of c.settings) {
        const v = s.value;
        if (s.key === 'pk' || s.key === 'primary key') a.isPK = true;
        else if (s.key === 'not null') a.nullable = false;
        else if (s.key === 'null') a.nullable = true;
        else if (s.key === 'increment') a.identity = true;
        else if (s.key === 'unique') e.indexes.push({ id: uid(), name: `UQ_${tname}_${c.name}`.replace(/\W+/g, '_'), unique: true, attributeIds: [a.id] });
        else if (s.key === 'note' && v) a.definition = v.text;
        else if (s.key === 'default' && v) {
          if (v.kind === 'str') a.defaultValue = sqlStr(v.text);
          else if (v.kind === 'word' && /^(true|false)$/i.test(v.text)) a.defaultValue = BRACKET.has(platform) ? (/^true$/i.test(v.text) ? '1' : '0') : v.text.toUpperCase();
          else if (v.kind === 'word' && /^null$/i.test(v.text)) a.defaultValue = 'NULL';
          else a.defaultValue = v.text;
        } else if (s.key === 'ref' && v?.ep) inline.push({ left: { table: t.parts, cols: [c.name], line: c.line }, op: v.op!, right: v.ep, settings: [], line: c.line });
        else if (s.key === 'check' && v?.kind === 'expr') e.checks!.push({ id: uid(), name: `CK_${tname}_${e.checks!.length + 1}`.replace(/\W+/g, '_'), expression: v.text });
      }
      if (a.isPK) a.nullable = false;
      e.attributes.push(a);
    }
    if (t.cols.length > 2000) notes.push(`${tname}: only the first 2000 columns were imported.`);
    const attr = (n: string) => e.attributes.find((a) => a.name.toLowerCase() === n.toLowerCase());
    for (const ix of t.indexes) {
      if (ix.exprs) {
        notes.push(`${tname}: index at line ${ix.line} uses an expression; expression indexes are not kept.`);
        continue;
      }
      const attrs = ix.cols.map(attr);
      if (!attrs.length || attrs.some((a) => !a)) {
        notes.push(`${tname}: index at line ${ix.line} names a column that does not exist; skipped.`);
        continue;
      }
      const has = (k: string) => ix.settings.some((s) => s.key === k);
      const ixName = ix.settings.find((s) => s.key === 'name')?.value?.text;
      if (has('pk') || has('primary key')) {
        for (const a of attrs) {
          a!.isPK = true;
          a!.nullable = false;
        }
        if (ixName) e.pkName = ixName;
        continue;
      }
      const type = ix.settings.find((s) => s.key === 'type')?.value?.text.toLowerCase();
      const def: IndexDef = { id: uid(), name: ixName ?? `${has('unique') ? 'UQ' : 'IX'}_${tname}_${attrs.map((a) => a!.name).join('_')}`.replace(/\W+/g, '_'), unique: has('unique'), attributeIds: attrs.map((a) => a!.id) };
      if (type && INDEX_KINDS.some((k) => k.id === type)) def.kind = type as IndexKind;
      else if (type && type !== 'btree') notes.push(`${tname}: index type "${type.slice(0, 30)}" is not known; the default was used.`);
      e.indexes.push(def);
    }
    for (const c of t.checks) e.checks!.push({ id: uid(), name: (c.name ?? `CK_${tname}_${e.checks!.length + 1}`).replace(/[\r\n]/g, ' '), expression: c.expr } as CheckConstraint);
    if (!e.checks!.length) delete e.checks;
    const inSchema = takenNames.get(e.schema ?? '') ?? new NameSet();
    takenNames.set(e.schema ?? '', inSchema);
    e.name = inSchema.take(e.name, '_');
    model.entities.push(e);
    byKey.set(key(t.parts), e);
    if (t.alias) byKey.set(`alias:${t.alias.toLowerCase()}`, e);
  }
  // References: "a > b" and "b < a": a holds the key; "a - b": b holds it (dbdiagram's reading).
  for (const r of [...parsed.refs, ...inline]) {
    const where = `Ref at line ${r.line}`;
    if (r.op === '<>') {
      notes.push(`${where}: many-to-many references cannot exist in a physical model; add an associative table.`);
      continue;
    }
    const [childEp, parentEp] = r.op === '>' ? [r.left, r.right] : [r.right, r.left];
    const child = tableOf(childEp.table);
    const parent = tableOf(parentEp.table);
    if (!child || !parent) {
      notes.push(`${where}: table ${(!child ? childEp : parentEp).table.join('.')} does not exist; skipped.`);
      continue;
    }
    const find = (e: Entity, n: string) => e.attributes.find((a) => a.name.toLowerCase() === n.toLowerCase());
    const cAttrs = childEp.cols.map((n) => find(child, n));
    const pAttrs = parentEp.cols.map((n) => find(parent, n));
    if (cAttrs.some((a) => !a) || pAttrs.some((a) => !a) || cAttrs.length !== pAttrs.length) {
      notes.push(`${where}: a column does not exist or the two ends have different column counts; skipped.`);
      continue;
    }
    let pk = parent.attributes.filter((a) => a.isPK);
    if (!pk.length) {
      for (const a of pAttrs) {
        a!.isPK = true;
        a!.nullable = false;
      }
      pk = parent.attributes.filter((a) => a.isPK);
      notes.push(`${parent.name}: has no primary key; ${pAttrs.map((a) => a!.name).join(', ')} referenced at line ${r.line} became the key.`);
    }
    if (pk.length !== pAttrs.length || pk.some((a) => !pAttrs.includes(a))) {
      notes.push(`${where}: ${child.name} -> ${parent.name} does not reference the primary key; columns kept, relationship skipped.`);
      continue;
    }
    const refKey = `${child.id}>${parent.id}>${cAttrs.map((a) => a!.id).sort().join(',')}`;
    if (refKeys.has(refKey)) {
      notes.push(`${where}: the same reference is declared twice; skipped.`);
      continue;
    }
    refKeys.add(refKey);
    const pairs = pk.map((pa) => ({ parentAttrId: pa.id, childAttrId: cAttrs[pAttrs.indexOf(pa)]!.id, migrated: false }));
    for (const pp of pairs) {
      const ca = child.attributes.find((a) => a.id === pp.childAttrId)!;
      if (ca.name.toLowerCase() !== parent.attributes.find((a) => a.id === pp.parentAttrId)!.name.toLowerCase()) Object.assign(pp, { roleNamed: true });
    }
    const act = (k: string): RefAction => ACTIONS[r.settings.find((s) => s.key === k)?.value?.text.toLowerCase() ?? ''] ?? 'NO ACTION';
    const rel: Relationship = {
      id: uid(),
      name: relNames.take(r.name || `FK_${child.name}_${parent.name}`, '_'),
      parentId: parent.id, childId: child.id,
      type: cAttrs.every((a) => a!.isPK) ? 'identifying' : 'non-identifying',
      optional: cAttrs.some((a) => a!.nullable),
      cardinality: r.op === '-' ? 'zero-or-one' : 'zero-or-more',
      onDelete: act('delete'), onUpdate: act('update'), pairs,
    };
    if (rel.type === 'identifying') rel.optional = false;
    model.relationships.push(rel);
  }
  syncForeignKeys(model);
  const groups: EntityGroup[] = [];
  for (const g of parsed.groups) {
    const ids = g.tables.map((t) => tableOf(t)?.id).filter((id): id is string => !!id);
    if (ids.length !== g.tables.length) notes.push(`TableGroup ${g.name}: some tables do not exist and were left out.`);
    if (!ids.length) continue;
    groups.push({ id: uid(), name: uniqueName(g.name, groups.map((x) => x.name), ' '), entityIds: [...new Set(ids)], color: color6(g.color), description: g.note });
  }
  if (groups.length) model.groups = groups;
  const sub = mainSubmodel(model);
  sub.positions = layoutEntities(model.entities, model.relationships, fkAttrIds(model));
  if (parsed.sticky.length) {
    const right = Math.max(0, ...Object.values(sub.positions).map((p) => p.x)) + 320;
    sub.notes = parsed.sticky.slice(0, 200).map((text, i) => ({ id: uid(), text: text.slice(0, 20000), x: right, y: 40 + i * 150, w: 260, h: 120 }));
  }
  if (parsed.projectNote) notes.push(`Project note: ${parsed.projectNote.slice(0, 300)}`);
  return { model, notes, entities: model.entities.length, relationships: model.relationships.length, mappings: [] };
}
