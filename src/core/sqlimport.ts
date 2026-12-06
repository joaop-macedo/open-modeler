import type { IndexKind, Attribute, DataModel, Entity, Platform, RefAction, Relationship, SchemaObjectKind } from './types';
import { BACKSLASH_STRINGS } from './ddl';
import { MAX, sameType } from './datatypes';
import { layoutEntities } from './layout';
import { inferRelationships } from './infer';
import { createModel, fkAttrIds, mainSubmodel, syncForeignKeys } from './model';
import { NameSet, uid, uniqueName } from './util';

// Reverse engineering from a DDL script: CREATE TABLE / ALTER TABLE ... ADD CONSTRAINT /
// CREATE INDEX / CREATE VIEW / COMMENT ON, for SQL Server, PostgreSQL, MySQL, Oracle, Snowflake.

interface Tok {
  /** w = bare word, q = quoted identifier, s = string literal, n = number, p = punctuation */
  k: 'w' | 'q' | 's' | 'n' | 'p';
  v: string;
  a: number;
  b: number;
}

const WORD_START = /[A-Za-z_@#\u0080-￿]/;
const WORD_PART = /[A-Za-z0-9_@#$\u0080-￿]/;

export function tokenize(src: string, backslashEscapes = false): Tok[] {
  const out: Tok[] = [];
  const n = src.length;
  let i = 0;
  const quoted = (close: string, kind: 'q' | 's') => {
    let j = i + 1;
    let v = '';
    while (j < n) {
      if (backslashEscapes && kind === 's' && src[j] === '\\' && j + 1 < n) {
        const e = src[j + 1];
        v += e === 'n' ? '\n' : e === 't' ? '\t' : e;
        j += 2;
        continue;
      }
      if (src[j] === close) {
        if (src[j + 1] === close) {
          v += close;
          j += 2;
          continue;
        }
        break;
      }
      v += src[j++];
    }
    out.push({ k: kind, v, a: i, b: Math.min(j + 1, n) });
    i = j + 1;
  };
  while (i < n) {
    const c = src[i];
    if (c <= ' ' || c === '\u00a0') {
      i++;
    } else if (c === '-' && src[i + 1] === '-') {
      while (i < n && src[i] !== '\n') i++;
    } else if (c === '/' && src[i + 1] === '*') {
      const e = src.indexOf('*/', i + 2);
      i = e < 0 ? n : e + 2;
    } else if (c === "'") {
      quoted("'", 's');
    } else if (c === '"' || c === '`') {
      quoted(c, 'q');
    } else if (c === '[' && /[A-Za-z_#@ ]/.test(src[i + 1] ?? '')) {
      quoted(']', 'q');
    } else if (c === '$' && /^\$[A-Za-z_]*\$/.test(src.slice(i, i + 64))) {
      const tag = /^\$[A-Za-z_]*\$/.exec(src.slice(i, i + 64))![0];
      const e = src.indexOf(tag, i + tag.length);
      const end = e < 0 ? n : e + tag.length;
      out.push({ k: 's', v: src.slice(i + tag.length, e < 0 ? n : e), a: i, b: end });
      i = end;
    } else if (c >= '0' && c <= '9') {
      let j = i + 1;
      while (j < n && /[0-9.]/.test(src[j])) j++;
      out.push({ k: 'n', v: src.slice(i, j), a: i, b: j });
      i = j;
    } else if (WORD_START.test(c)) {
      let j = i + 1;
      while (j < n && WORD_PART.test(src[j])) j++;
      if (j - i === 1 && (c === 'N' || c === 'n') && src[j] === "'") {
        i = j; // N'unicode literal'
      } else {
        out.push({ k: 'w', v: src.slice(i, j), a: i, b: j });
        i = j;
      }
    } else {
      out.push({ k: 'p', v: c, a: i, b: i + 1 });
      i++;
    }
  }
  return out;
}

interface QName {
  schema?: string;
  name: string;
}

/** Removes parentheses that wrap the whole expression: ((a = 1)) -> a = 1. */
function stripOuterParens(text: string): string {
  let s = text.trim();
  for (;;) {
    if (!s.startsWith('(') || !s.endsWith(')')) return s;
    let depth = 0;
    let quote = '';
    let wraps = true;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === "'" || ch === '"') quote = ch;
      else if (ch === '(') depth++;
      else if (ch === ')' && --depth === 0 && i < s.length - 1) {
        wraps = false;
        break;
      }
    }
    if (!wraps) return s;
    s = s.slice(1, -1).trim();
  }
}

class Cursor {
  i = 0;
  constructor(readonly t: Tok[], readonly src: string) {}

  peek(o = 0): Tok | undefined {
    return this.t[this.i + o];
  }
  kw(o = 0): string {
    const x = this.t[this.i + o];
    return x && x.k === 'w' ? x.v.toUpperCase() : '';
  }
  done(): boolean {
    return this.i >= this.t.length;
  }
  p(ch: string, o = 0): boolean {
    const x = this.t[this.i + o];
    return !!x && x.k === 'p' && x.v === ch;
  }
  eatP(ch: string): boolean {
    if (!this.p(ch)) return false;
    this.i++;
    return true;
  }
  /** Consumes the given keyword sequence if it is next. */
  eat(...words: string[]): boolean {
    for (let j = 0; j < words.length; j++) if (this.kw(j) !== words[j]) return false;
    this.i += words.length;
    return true;
  }
  ident(): string | undefined {
    const x = this.peek();
    if (!x || (x.k !== 'w' && x.k !== 'q')) return undefined;
    this.i++;
    return x.v;
  }
  name(): QName | null {
    const parts: string[] = [];
    for (;;) {
      const tok = this.peek();
      const id = this.ident();
      if (id === undefined) break;
      // BigQuery writes a whole path inside one pair of backticks: `project.dataset.table`.
      if (tok?.k === 'q' && id.includes('.')) parts.push(...id.split('.').filter(Boolean));
      else parts.push(id);
      if (!this.eatP('.')) break;
    }
    if (!parts.length) return null;
    return { name: parts[parts.length - 1], schema: parts.length > 1 ? parts[parts.length - 2] : undefined };
  }
  /** At '(': skips to just after the matching ')'. */
  skipParens(): void {
    if (!this.p('(')) return;
    let depth = 0;
    while (!this.done()) {
      const x = this.t[this.i++];
      if (x.k !== 'p') continue;
      if (x.v === '(') depth++;
      else if (x.v === ')' && --depth === 0) return;
    }
  }
  /** At '(': returns the source text between the parentheses and moves past the closing one. */
  parenText(): string | null {
    if (!this.p('(')) return null;
    const open = this.t[this.i];
    this.skipParens();
    const close = this.t[this.i - 1];
    return close && close !== open ? this.src.slice(open.b, close.a).trim() : null;
  }
  /** At '(': reads a column name list such as (a, b DESC, c(10)). */
  /** At '(': column names, and those marked DESC. */
  colListOrdered(): { cols: string[]; desc: string[] } {
    const cols: string[] = [];
    const desc: string[] = [];
    if (!this.eatP('(')) return { cols, desc };
    while (!this.done() && !this.p(')')) {
      const id = this.ident();
      if (id !== undefined) cols.push(id);
      while (!this.done() && !this.p(',') && !this.p(')')) {
        if (this.p('(')) this.skipParens();
        else {
          if (id !== undefined && this.kw() === 'DESC') desc.push(id);
          this.i++;
        }
      }
      this.eatP(',');
    }
    this.eatP(')');
    return { cols, desc };
  }
  colList(): string[] {
    const cols: string[] = [];
    if (!this.eatP('(')) return cols;
    while (!this.done() && !this.p(')')) {
      const id = this.ident();
      if (id !== undefined) cols.push(id);
      while (!this.done() && !this.p(',') && !this.p(')')) {
        if (this.p('(')) this.skipParens();
        else this.i++;
      }
      this.eatP(',');
    }
    this.eatP(')');
    return cols;
  }
}

interface PCol {
  name: string;
  dataType: string;
  length?: number;
  scale?: number;
  nullable?: boolean;
  pk?: boolean;
  unique?: boolean;
  identity?: boolean;
  defaultValue?: string;
  comment?: string;
}
interface PFk {
  name?: string;
  cols: string[];
  ref: QName;
  refCols: string[];
  onDelete: RefAction;
  onUpdate: RefAction;
}
interface PIndex {
  name?: string;
  cols: string[];
  unique: boolean;
  desc?: string[];
  kind?: IndexKind;
  where?: string;
  include?: string[];
}
interface PTable extends QName {
  columns: PCol[];
  pk?: { name?: string; cols: string[] };
  indexes: PIndex[];
  fks: PFk[];
  checks: { name?: string; expression: string }[];
  comment?: string;
}
interface PView extends QName {
  sql: string;
  comment?: string;
}

const COL_STOP = new Set([
  'NOT', 'NULL', 'DEFAULT', 'PRIMARY', 'UNIQUE', 'REFERENCES', 'CONSTRAINT', 'CHECK', 'GENERATED',
  'AS', 'IDENTITY', 'AUTO_INCREMENT', 'AUTOINCREMENT', 'COLLATE', 'COMMENT',
]);
const DEFAULT_STOP = new Set([
  'NOT', 'NULL', 'PRIMARY', 'UNIQUE', 'REFERENCES', 'CONSTRAINT', 'CHECK', 'COLLATE', 'COMMENT',
  'GENERATED', 'AUTO_INCREMENT', 'AUTOINCREMENT', 'IDENTITY', 'ON', 'ENABLE', 'DISABLE', 'WITH',
  'ENCODE', 'MASKED', 'ROWGUIDCOL', 'VISIBLE', 'INVISIBLE',
]);
const TYPE_CONT: Record<string, string[]> = {
  DOUBLE: ['PRECISION'], CHARACTER: ['VARYING'], CHAR: ['VARYING'], NCHAR: ['VARYING'],
  NATIONAL: ['CHARACTER', 'CHAR'], LONG: ['RAW', 'VARCHAR'], BIT: ['VARYING'],
};
const COMMON_TYPES = new Set([
  'INT', 'INTEGER', 'BIGINT', 'SMALLINT', 'TINYINT', 'VARCHAR', 'VARCHAR2', 'NVARCHAR', 'NVARCHAR2',
  'CHAR', 'NCHAR', 'TEXT', 'NUMBER', 'NUMERIC', 'DECIMAL', 'DATE', 'DATETIME', 'TIMESTAMP', 'BOOLEAN',
  'BIT', 'FLOAT', 'DOUBLE', 'REAL', 'UUID', 'JSON', 'BLOB', 'CLOB', 'BINARY', 'VARBINARY', 'STRING',
]);
const SERIAL: Record<string, string> = { SERIAL: 'INTEGER', BIGSERIAL: 'BIGINT', SMALLSERIAL: 'SMALLINT' };

function parseReferences(c: Cursor): Omit<PFk, 'cols' | 'name'> | null {
  if (!c.eat('REFERENCES')) return null;
  const ref = c.name();
  if (!ref) return null;
  const refCols = c.p('(') ? c.colList() : [];
  let onDelete: RefAction = 'NO ACTION';
  let onUpdate: RefAction = 'NO ACTION';
  for (;;) {
    if (c.eat('MATCH')) {
      c.i++;
      continue;
    }
    if (c.kw() !== 'ON' || (c.kw(1) !== 'DELETE' && c.kw(1) !== 'UPDATE')) break;
    const event = c.kw(1);
    c.i += 2;
    let action: RefAction;
    if (c.eat('SET', 'NULL')) action = 'SET NULL';
    else if (c.eat('SET', 'DEFAULT')) action = 'SET DEFAULT';
    else if (c.eat('NO', 'ACTION')) action = 'NO ACTION';
    else if (c.eat('CASCADE')) action = 'CASCADE';
    else if (c.eat('RESTRICT')) action = 'RESTRICT';
    else break;
    if (event === 'DELETE') onDelete = action;
    else onUpdate = action;
  }
  return { ref, refCols, onDelete, onUpdate };
}

/** Parses a table-level constraint at the cursor. Returns false when it is not one. */
function parseConstraint(c: Cursor, table: PTable, cname?: string): boolean {
  const k = c.kw();
  const skipToParen = (): string | undefined => {
    let name: string | undefined;
    while (!c.done() && !c.p('(')) {
      const u = c.kw();
      const x = c.peek()!;
      if (!['KEY', 'INDEX', 'CLUSTERED', 'NONCLUSTERED'].includes(u) && (x.k === 'w' || x.k === 'q')) name ??= x.v;
      c.i++;
    }
    return name;
  };
  if (k === 'PRIMARY') {
    c.eat('PRIMARY', 'KEY');
    skipToParen();
    table.pk = { name: cname, cols: c.colList() };
    return true;
  }
  if (k === 'UNIQUE') {
    c.i++;
    const inner = skipToParen();
    table.indexes.push({ name: cname ?? inner, cols: c.colList(), unique: true });
    return true;
  }
  if (k === 'FOREIGN') {
    c.eat('FOREIGN', 'KEY');
    const inner = skipToParen();
    const cols = c.colList();
    const ref = parseReferences(c);
    if (ref) table.fks.push({ name: cname ?? inner, cols, ...ref });
    return true;
  }
  if (k === 'CHECK' && c.p('(', 1)) {
    c.i++;
    const expression = c.parenText();
    if (expression) table.checks.push({ name: cname, expression });
    return true;
  }
  return false;
}

/** At OPTIONS(...): returns the description option (BigQuery) and moves past the list. */
function optionsDescription(c: Cursor): string | undefined {
  c.i++;
  const start = c.i;
  c.skipParens();
  for (let i = start; i + 2 < c.i; i++) {
    const [k, eq, v] = [c.t[i], c.t[i + 1], c.t[i + 2]];
    if (k.k === 'w' && k.v.toLowerCase() === 'description' && eq.k === 'p' && eq.v === '=' && (v.k === 's' || v.k === 'q')) return v.v;
  }
  return undefined;
}

function parseColumn(c: Cursor, table: PTable): void {
  const nameTok = c.peek();
  if (!nameTok || (nameTok.k !== 'w' && nameTok.k !== 'q')) return;
  c.i++;
  const col: PCol = { name: nameTok.v, dataType: '' };
  const first = c.peek();
  if (first && (first.k === 'w' || first.k === 'q') && !(first.k === 'w' && COL_STOP.has(first.v.toUpperCase()))) {
    c.i++;
    let base = first.v.toUpperCase();
    while (c.p('.')) {
      c.i++;
      const part = c.ident();
      if (part) base = part.toUpperCase();
    }
    const words = [base];
    for (;;) {
      const next = c.kw();
      if (next && TYPE_CONT[words[words.length - 1]]?.includes(next)) {
        words.push(next);
        c.i++;
      } else break;
    }
    if (c.p('(')) {
      c.i++;
      const args: Tok[] = [];
      while (!c.done() && !c.p(')')) args.push(c.t[c.i++]);
      c.eatP(')');
      const nums = args.filter((a) => a.k === 'n' || (a.k === 'w' && a.v.toUpperCase() === 'MAX') || (a.k === 'p' && a.v === '-'));
      let neg = false;
      const vals: number[] = [];
      for (const a of nums) {
        if (a.k === 'p') neg = true;
        else {
          vals.push(a.k === 'w' ? MAX : (neg ? -1 : 1) * Number(a.v));
          neg = false;
        }
      }
      if (vals.length) col.length = vals[0];
      if (vals.length > 1) col.scale = vals[1];
    }
    if ((c.kw() === 'WITH' || c.kw() === 'WITHOUT') && (c.kw(1) === 'TIME' || (c.kw(1) === 'LOCAL' && c.kw(2) === 'TIME'))) {
      while (!c.done()) {
        const u = c.kw();
        words.push(u);
        c.i++;
        if (u === 'ZONE') break;
      }
    }
    let type = words.join(' ');
    while (c.p('[') && c.p(']', 1)) {
      type += '[]';
      c.i += 2;
    }
    if (SERIAL[type]) {
      type = SERIAL[type];
      col.identity = true;
    }
    col.dataType = type;
  }
  let pending: string | undefined;
  while (!c.done()) {
    const u = c.kw();
    if (u === 'NOT' && c.kw(1) === 'NULL') {
      col.nullable = false;
      c.i += 2;
    } else if (u === 'NULL') {
      col.nullable = true;
      c.i++;
    } else if (u === 'DEFAULT') {
      c.i++;
      const start = c.i;
      let depth = 0;
      while (!c.done()) {
        const x = c.peek()!;
        if (x.k === 'p' && x.v === '(') depth++;
        else if (x.k === 'p' && x.v === ')') depth--;
        else if (depth === 0 && x.k === 'w' && c.i > start && DEFAULT_STOP.has(x.v.toUpperCase())) break;
        c.i++;
      }
      if (c.i > start) {
        const text = c.src.slice(c.t[start].a, c.t[c.i - 1].b).trim();
        if (!/^null$/i.test(text)) col.defaultValue = text;
      }
    } else if (u === 'PRIMARY') {
      c.i++;
      c.eat('KEY');
      col.pk = true;
    } else if (u === 'UNIQUE') {
      c.i++;
      c.eat('KEY');
      col.unique = true;
    } else if (u === 'IDENTITY' || u === 'AUTO_INCREMENT' || u === 'AUTOINCREMENT') {
      col.identity = true;
      c.i++;
      if (c.p('(')) c.skipParens();
    } else if (u === 'GENERATED') {
      c.i++;
      while (!c.done() && c.kw() !== 'AS') c.i++;
      c.i++;
      if (c.eat('IDENTITY')) col.identity = true;
      if (c.p('(')) c.skipParens();
    } else if (u === 'REFERENCES') {
      const ref = parseReferences(c);
      if (ref) table.fks.push({ name: pending, cols: [col.name], ...ref });
      else c.i++;
      pending = undefined;
    } else if (u === 'CONSTRAINT') {
      c.i++;
      pending = c.ident();
    } else if (u === 'CHECK') {
      c.i++;
      const expression = c.parenText();
      if (expression) table.checks.push({ name: pending, expression });
      pending = undefined;
    } else if (u === 'AS') {
      c.i++;
      if (c.p('(')) c.skipParens();
    } else if (u === 'COLLATE') {
      c.i += 2;
    } else if (u === 'COMMENT') {
      c.i++;
      const s = c.peek();
      if (s?.k === 's') {
        col.comment = s.v;
        c.i++;
      }
    } else if (u === 'OPTIONS' && c.p('(', 1)) {
      const text = optionsDescription(c);
      if (text !== undefined) col.comment = text;
    } else if (c.p('(')) {
      c.skipParens();
    } else {
      c.i++;
    }
  }
  table.columns.push(col);
}

function parseTableItem(c: Cursor, table: PTable): void {
  let cname: string | undefined;
  if (c.kw() === 'CONSTRAINT') {
    c.i++;
    if (!['PRIMARY', 'UNIQUE', 'FOREIGN', 'CHECK'].includes(c.kw())) cname = c.ident();
    parseConstraint(c, table, cname);
    return;
  }
  const k = c.kw();
  if (k === 'PRIMARY' || k === 'UNIQUE' || k === 'FOREIGN' || (k === 'CHECK' && c.p('(', 1))) {
    parseConstraint(c, table);
    return;
  }
  if (['PERIOD', 'LIKE', 'EXCLUDE'].includes(k)) return;
  if (['INDEX', 'KEY', 'FULLTEXT', 'SPATIAL'].includes(k)) {
    const second = c.peek(1);
    const looksLikeIndex =
      !!second &&
      ((second.k === 'p' && second.v === '(') ||
        ((second.k === 'w' || second.k === 'q') && c.p('(', 2) && !(second.k === 'w' && COMMON_TYPES.has(second.v.toUpperCase()))) ||
        ((k === 'FULLTEXT' || k === 'SPATIAL') && ['INDEX', 'KEY'].includes(c.kw(1))));
    if (looksLikeIndex) {
      c.i++;
      let name: string | undefined;
      while (!c.done() && !c.p('(')) {
        const x = c.peek()!;
        if (x.k === 'w' || x.k === 'q') name ??= x.v;
        c.i++;
      }
      const ordered = c.colListOrdered();
      if (k === 'INDEX' || k === 'KEY') table.indexes.push({ name, cols: ordered.cols, unique: false, desc: ordered.desc.length ? ordered.desc : undefined });
      return;
    }
  }
  parseColumn(c, table);
}

interface PObject {
  kind: SchemaObjectKind;
  name: string;
  sql: string;
}
interface Parsed {
  tables: PTable[];
  /** tables by lower-case name, kept in step with `tables` (large scripts look tables up a lot). */
  byName?: Map<string, PTable[]>;
  views: PView[];
  objects: PObject[];
  warnings: string[];
  /** PostgreSQL domains and SQL Server alias types: name -> base type. */
  aliases?: Map<string, { dataType: string; length?: number; scale?: number }>;
}
const OBJECT_KINDS: Record<string, SchemaObjectKind> = {
  SEQUENCE: 'sequence', PROCEDURE: 'procedure', PROC: 'procedure', FUNCTION: 'function', TRIGGER: 'trigger',
  SCHEMA: 'schema', SYNONYM: 'synonym',
};

const keyOf = (n: QName): string => n.name.toLowerCase();

function tableIndex(parsed: Parsed): Map<string, PTable[]> {
  if (!parsed.byName) {
    parsed.byName = new Map();
    for (const t of parsed.tables) {
      const list = parsed.byName.get(keyOf(t));
      if (list) list.push(t);
      else parsed.byName.set(keyOf(t), [t]);
    }
  }
  return parsed.byName;
}

function findTable(parsed: Parsed, ref: QName): PTable | undefined {
  const candidates = tableIndex(parsed).get(keyOf(ref)) ?? [];
  if (candidates.length <= 1 || !ref.schema) return candidates[0];
  return candidates.find((t) => t.schema?.toLowerCase() === ref.schema!.toLowerCase()) ?? candidates[0];
}

function parseStatement(t: Tok[], src: string, parsed: Parsed): void {
  const c = new Cursor(t, src);
  const first = c.kw();
  if (first === 'CREATE') {
    let j = 1;
    let unique = false;
    let materialized = false;
    let kind = '';
    const mods = new Set<string>();
    while (j < Math.min(t.length, 10)) {
      const u = c.kw(j);
      mods.add(u);
      if (u === 'UNIQUE') unique = true;
      if (u === 'MATERIALIZED') materialized = true;
      if (u === 'TABLE' || u === 'VIEW' || u === 'INDEX') {
        kind = u;
        break;
      }
      if (OBJECT_KINDS[u]) {
        // Kept verbatim as a schema object: sequences, procedures, functions, triggers...
        c.i = j + 1;
        c.eat('IF', 'NOT', 'EXISTS');
        const nm = c.name();
        if (!nm) return;
        const procedural = ['procedure', 'function', 'trigger'].includes(OBJECT_KINDS[u]);
        // A body full of semicolons can only be told apart from the next statement when it is
        // dollar-quoted (PostgreSQL) or the script uses GO batches (handled in parseSql).
        if (procedural && !t.some((x) => x.k === 's' && src[x.a] === '$')) {
          parsed.warnings.push(`${OBJECT_KINDS[u]} ${nm.name} was not imported: its end cannot be determined in this script.`);
          return;
        }
        parsed.objects.push({ kind: OBJECT_KINDS[u], name: nm.name, sql: src.slice(t[0].a, t[t.length - 1].b).trim() });
        return;
      }
      if (u === 'DOMAIN' || u === 'TYPE') {
        // CREATE DOMAIN name [AS] type ... (PostgreSQL) / CREATE TYPE name FROM type (SQL Server): a named base type.
        c.i = j + 1;
        c.eat('IF', 'NOT', 'EXISTS');
        const nm = c.name();
        if (!nm) return;
        if (u === 'DOMAIN') c.eat('AS');
        else if (!c.eat('FROM')) return;
        const fake: Tok = { k: 'w', v: '_type_', a: 0, b: 0 };
        const tmp: PTable = { name: '', columns: [], indexes: [], fks: [], checks: [] };
        parseColumn(new Cursor([fake, ...t.slice(c.i)], src), tmp);
        const col = tmp.columns[0];
        if (col?.dataType) (parsed.aliases ??= new Map()).set(nm.name.toLowerCase(), { dataType: col.dataType, length: col.length, scale: col.scale });
        return;
      }
      if (['DATABASE', 'EXTENSION', 'ROLE', 'USER', 'PACKAGE'].includes(u)) return;
      j++;
    }
    if (!kind) return;
    if (kind === 'VIEW' && materialized) {
      c.i = j + 1;
      c.eat('IF', 'NOT', 'EXISTS');
      const nm = c.name();
      if (nm) parsed.objects.push({ kind: 'materialized view', name: nm.name, sql: src.slice(t[0].a, t[t.length - 1].b).trim() });
      return;
    }
    c.i = j + 1;
    if (kind === 'INDEX') c.eat('CONCURRENTLY');
    c.eat('IF', 'NOT', 'EXISTS');
    if (kind === 'TABLE') {
      const nm = c.name();
      if (!nm) return;
      if (!c.p('(')) {
        parsed.warnings.push(`Table ${nm.name}: CREATE TABLE without a column list (e.g. AS SELECT) was skipped.`);
        return;
      }
      const table: PTable = { ...nm, columns: [], indexes: [], fks: [], checks: [] };
      c.i++;
      const items: Tok[][] = [];
      let cur: Tok[] = [];
      let depth = 0;
      while (!c.done()) {
        const x = c.t[c.i++];
        if (x.k === 'p') {
          if (x.v === '(') depth++;
          else if (x.v === ')') {
            if (depth === 0) break;
            depth--;
          } else if (x.v === ',' && depth === 0) {
            items.push(cur);
            cur = [];
            continue;
          }
        }
        cur.push(x);
      }
      if (cur.length) items.push(cur);
      while (!c.done()) {
        if (c.kw() === 'COMMENT') {
          c.i++;
          c.eatP('=');
          const s = c.peek();
          if (s?.k === 's') table.comment = s.v;
        } else if (c.kw() === 'OPTIONS' && c.p('(', 1)) {
          const text = optionsDescription(c);
          if (text !== undefined) table.comment = text;
          continue;
        }
        c.i++;
      }
      for (const item of items) parseTableItem(new Cursor(item, src), table);
      const index = tableIndex(parsed);
      const same = (x: PTable) => (x.schema ?? '').toLowerCase() === (table.schema ?? '').toLowerCase();
      const namesakes = index.get(keyOf(table)) ?? [];
      if (namesakes.some(same)) {
        parsed.warnings.push(`Table ${table.name} is defined more than once; the last definition wins.`);
        parsed.tables = parsed.tables.filter((x) => !(keyOf(x) === keyOf(table) && same(x)));
        index.set(keyOf(table), namesakes.filter((x) => !same(x)));
      }
      parsed.tables.push(table);
      index.set(keyOf(table), [...(index.get(keyOf(table)) ?? []), table]);
    } else if (kind === 'VIEW') {
      const nm = c.name();
      if (!nm) return;
      while (!c.done() && c.kw() !== 'AS') {
        if (c.p('(')) c.skipParens();
        else c.i++;
      }
      const as = c.peek();
      if (!as || c.i + 1 >= t.length) return;
      parsed.views.push({ ...nm, sql: src.slice(as.b, t[t.length - 1].b).trim() });
    } else {
      const ixName = c.kw() === 'ON' ? undefined : c.name()?.name;
      // Teradata puts the column list before the table: CREATE INDEX name (cols) ON table
      const early = c.p('(') ? c.colListOrdered() : null;
      if (!c.eat('ON')) return;
      c.eat('ONLY');
      const on = c.name();
      if (!on) return;
      let ixKind: IndexKind | undefined =
        mods.has('COLUMNSTORE') ? 'columnstore' : mods.has('CLUSTERED') ? 'clustered' : mods.has('BITMAP') ? 'bitmap' : mods.has('FULLTEXT') ? 'fulltext' : undefined;
      const method = () => {
        if (!c.eat('USING')) return;
        const m = c.ident()?.toLowerCase();
        if (m === 'hash' || m === 'gin' || m === 'gist' || m === 'brin') ixKind = m;
      };
      method();
      const table = findTable(parsed, on);
      if (!table) {
        parsed.warnings.push(`Index ${ixName ?? '?'}: table ${on.name} is not defined in the script.`);
        return;
      }
      const ordered = early ?? (c.p('(') ? c.colListOrdered() : null);
      if (!ordered) return;
      const cols = ordered.cols;
      method(); // MySQL writes USING after the column list
      let include: string[] | undefined;
      let where: string | undefined;
      while (!c.done()) {
        if (c.kw() === 'INCLUDE' && c.p('(', 1)) {
          c.i++;
          include = c.colList();
          continue;
        }
        if (c.kw() === 'WHERE' && c.peek(1)) {
          where = stripOuterParens(src.slice(c.peek(1)!.a, t[t.length - 1].b).trim());
          break;
        }
        c.i++;
      }
      table.indexes.push({ name: ixName, cols, unique, kind: ixKind, where, include, desc: ordered.desc.length ? ordered.desc : undefined });
    }
    return;
  }
  if (first === 'ALTER' && c.kw(1) === 'TABLE') {
    c.i = 2;
    c.eat('ONLY');
    c.eat('IF', 'EXISTS');
    c.eat('ONLY');
    const nm = c.name();
    if (!nm) return;
    const table = findTable(parsed, nm);
    let warned = false;
    while (!c.done()) {
      if (c.p('(')) {
        c.skipParens();
        continue;
      }
      if (c.kw() === 'MODIFY' && table) {
        // MySQL dumps: ALTER TABLE t MODIFY id int NOT NULL AUTO_INCREMENT
        c.i++;
        c.eat('COLUMN');
        const colName = c.ident();
        const col = table.columns.find((x) => x.name.toLowerCase() === colName?.toLowerCase());
        while (!c.done() && !c.p(',')) {
          if (c.kw() === 'AUTO_INCREMENT' && col) col.identity = true;
          if (c.p('(')) c.skipParens();
          else c.i++;
        }
        continue;
      }
      if (c.kw() !== 'ADD') {
        c.i++;
        continue;
      }
      c.i++;
      let cname: string | undefined;
      if (c.eat('CONSTRAINT')) cname = c.ident();
      if ((c.kw() === 'KEY' || c.kw() === 'INDEX') && table) {
        // MySQL: ALTER TABLE t ADD KEY name (cols)
        c.i++;
        const ixName = c.p('(') ? undefined : c.ident();
        if (c.p('(')) {
          const ordered = c.colListOrdered();
          table.indexes.push({ name: ixName, cols: ordered.cols, unique: false, desc: ordered.desc.length ? ordered.desc : undefined });
        }
        continue;
      }
      if (!['PRIMARY', 'UNIQUE', 'FOREIGN', 'CHECK'].includes(c.kw())) continue;
      if (!table) {
        if (!warned) parsed.warnings.push(`ALTER TABLE ${nm.name}: table is not defined in the script; constraint ignored.`);
        warned = true;
        continue;
      }
      parseConstraint(c, table, cname);
    }
    return;
  }
  if ((first === 'EXEC' || first === 'EXECUTE') && t.some((x) => x.k === 'w' && /sp_addextendedproperty$/i.test(x.v))) {
    // SQL Server descriptions: sp_addextendedproperty @name = N'MS_Description', ...
    const args = new Map<string, string>();
    for (let i = 0; i + 2 < t.length; i++) {
      if (t[i].k === 'w' && t[i].v.startsWith('@') && t[i + 1].k === 'p' && t[i + 1].v === '=' && t[i + 2].k === 's') {
        args.set(t[i].v.toLowerCase(), t[i + 2].v);
      }
    }
    if (args.get('@name') !== 'MS_Description' || !args.has('@level1name')) return;
    const text = args.get('@value') ?? '';
    const owner: QName = { name: args.get('@level1name')!, schema: args.get('@level0name') };
    const table = findTable(parsed, owner);
    if (args.has('@level2name')) {
      const col = table?.columns.find((x) => x.name.toLowerCase() === args.get('@level2name')!.toLowerCase());
      if (col) col.comment = text;
    } else if (table) {
      table.comment = text;
    } else {
      const view = parsed.views.find((v) => v.name.toLowerCase() === owner.name.toLowerCase());
      if (view) view.comment = text;
    }
    return;
  }
  if (first === 'COMMENT' && c.kw(1) === 'ON') {
    const what = c.kw(2);
    c.i = 3;
    const parts: string[] = [];
    for (;;) {
      const id = c.ident();
      if (id === undefined) break;
      parts.push(id);
      if (!c.eatP('.')) break;
    }
    if (!c.eat('IS')) return;
    const text = c.peek();
    if (!text || text.k !== 's' || !parts.length) return;
    if (what === 'TABLE') {
      const table = findTable(parsed, { name: parts[parts.length - 1], schema: parts[parts.length - 2] });
      if (table) table.comment = text.v;
    } else if (what === 'VIEW') {
      const view = parsed.views.find((v) => v.name.toLowerCase() === parts[parts.length - 1].toLowerCase());
      if (view) view.comment = text.v;
    } else if (what === 'COLUMN' && parts.length >= 2) {
      const table = findTable(parsed, { name: parts[parts.length - 2], schema: parts[parts.length - 3] });
      const col = table?.columns.find((x) => x.name.toLowerCase() === parts[parts.length - 1].toLowerCase());
      if (col) col.comment = text.v;
    }
  }
}

/** Start of a stored program whose body contains semicolons. */
const PROGRAM_HEAD =
  /^[ \t]*CREATE\s+(?:OR\s+REPLACE\s+)?(?:(?:NON)?EDITIONABLE\s+)?(?:DEFINER\s*=\s*\S+\s+)?(PROCEDURE|FUNCTION|TRIGGER|PACKAGE\s+BODY|PACKAGE|TYPE\s+BODY|EVENT)\s+([^\s(]+)/im;

function pushProgram(parsed: Parsed, text: string, head: RegExpExecArray): void {
  const word = head[1].toUpperCase().replace(/\s+/g, ' ');
  const kind = OBJECT_KINDS[word] ?? 'other';
  const name = head[2].split('.').pop()!.replace(/[[\]"`]/g, '');
  parsed.objects.push({ kind, name, sql: text.trim().replace(/;+\s*$/, '') });
}

/** MySQL client scripts: DELIMITER changes the statement terminator around stored programs. */
function parseDelimited(sql: string, backslashEscapes: boolean, parsed: Parsed): void {
  let delimiter = ';';
  let buffer: string[] = [];
  const flush = () => {
    const text = buffer.join('\n');
    buffer = [];
    if (!text.trim()) return;
    if (delimiter === ';') {
      parseBatch(text, backslashEscapes, parsed);
      return;
    }
    for (const part of text.split(delimiter)) {
      if (!part.trim()) continue;
      const head = PROGRAM_HEAD.exec(part);
      if (head && part.slice(0, head.index).trim() === '') pushProgram(parsed, part, head);
      else parseBatch(part, backslashEscapes, parsed);
    }
  };
  for (const line of sql.split(/\r?\n/)) {
    const m = /^[ \t]*DELIMITER[ \t]+(\S+)[ \t]*$/i.exec(line);
    if (m) {
      flush();
      delimiter = m[1];
    } else {
      buffer.push(line);
    }
  }
  flush();
}

/** Oracle scripts: a line holding only "/" ends a PL/SQL block. */
function parseSlashBlocks(sql: string, backslashEscapes: boolean, parsed: Parsed): void {
  const chunks = sql.split(/^[ \t]*\/[ \t]*$/m);
  chunks.forEach((chunk, i) => {
    const terminated = i < chunks.length - 1;
    const head = terminated ? PROGRAM_HEAD.exec(chunk) : null;
    if (!head) {
      parseBatch(chunk, backslashEscapes, parsed);
      return;
    }
    parseBatch(chunk.slice(0, head.index), backslashEscapes, parsed);
    pushProgram(parsed, chunk.slice(head.index), head);
  });
}

export function parseSql(sql: string, backslashEscapes = false): Parsed {
  const parsed: Parsed = { tables: [], views: [], objects: [], warnings: [] };
  if (/^[ \t]*DELIMITER[ \t]+\S+[ \t]*$/im.test(sql)) {
    parseDelimited(sql, backslashEscapes, parsed);
    return parsed;
  }
  if (/^[ \t]*\/[ \t]*$/m.test(sql) && !/^[ \t]*GO[ \t]*$/im.test(sql)) {
    parseSlashBlocks(sql, backslashEscapes, parsed);
    return parsed;
  }
  // T-SQL: GO ends a batch. A batch that creates a procedure, function or trigger is one object,
  // whatever semicolons its body contains.
  for (const batch of sql.split(/^[ \t]*GO[ \t]*(?:--.*)?$/gim)) {
    const head = /^\s*(?:--.*\n\s*)*CREATE\s+(?:OR\s+ALTER\s+)?(PROC|PROCEDURE|FUNCTION|TRIGGER)\s+([^\s(]+)/i.exec(batch);
    if (head && /^[ \t]*GO[ \t]*$/im.test(sql)) {
      const kind = OBJECT_KINDS[head[1].toUpperCase()];
      const name = head[2].split('.').pop()!.replace(/[[\]"`]/g, '');
      parsed.objects.push({ kind, name, sql: batch.trim().replace(/;+\s*$/, '') });
      continue;
    }
    parseBatch(batch, backslashEscapes, parsed);
  }
  return parsed;
}

function parseBatch(src: string, backslashEscapes: boolean, parsed: Parsed): void {
  const tokens = tokenize(src, backslashEscapes);
  let stmt: Tok[] = [];
  const flush = () => {
    if (stmt.length) {
      try {
        parseStatement(stmt, src, parsed);
      } catch (err) {
        parsed.warnings.push(`Statement near "${src.slice(stmt[0].a, stmt[0].a + 40).replace(/\s+/g, ' ')}" could not be parsed: ${(err as Error).message}`);
      }
    }
    stmt = [];
  };
  for (const tok of tokens) {
    if (tok.k === 'p' && tok.v === ';') flush();
    else stmt.push(tok);
  }
  flush();
}

export function detectPlatform(sql: string): Platform {
  const score: Record<Platform, number> = {
    sqlserver: 0, postgres: 0, mysql: 0, oracle: 0, snowflake: 0, bigquery: 0, redshift: 0, databricks: 0, synapse: 0,
    fabric: 0, teradata: 0, db2: 0, hana: 0, hive: 0,
  };
  const count = (re: RegExp) => (sql.match(re) ?? []).length;
  score.sqlserver = count(/\[[A-Za-z_]\w*\]/g) + 3 * count(/^\s*GO\s*$/gim) + 2 * count(/\b(NVARCHAR|DATETIME2|UNIQUEIDENTIFIER|IDENTITY\s*\()/gi);
  score.mysql = count(/`/g) / 2 + 3 * count(/\b(AUTO_INCREMENT|ENGINE\s*=)/gi);
  score.oracle = 2 * count(/\b(VARCHAR2|NVARCHAR2|NUMBER\s*\(|CLOB)\b/gi);
  score.postgres = 2 * count(/\b(SERIAL|BIGSERIAL|BYTEA|JSONB|TIMESTAMPTZ)\b/gi) + count(/::/g);
  score.snowflake = 3 * count(/\b(VARIANT|TIMESTAMP_TZ|TIMESTAMP_LTZ|AUTOINCREMENT)\b/gi) + count(/\bTIMESTAMP_NTZ\b/gi);
  score.bigquery = 3 * count(/\b(INT64|FLOAT64|BIGNUMERIC)\b/gi) + 3 * count(/\bOPTIONS\s*\(/gi) + count(/\bSTRING\b/gi);
  score.redshift = 3 * count(/\b(DISTKEY|SORTKEY|DISTSTYLE|VARBYTE|SUPER)\b/gi);
  score.databricks = 3 * count(/\b(TBLPROPERTIES|USING\s+DELTA)\b/gi) + count(/\bSTRING\b/gi);
  score.hive = 4 * count(/\b(DISABLE\s+NOVALIDATE|STORED\s+AS|ROW\s+FORMAT|ADD\s+COLUMNS)\b/gi) + count(/\bSTRING\b/gi);
  score.teradata = 3 * count(/\b(MULTISET|BYTEINT|VARBYTE|NO\s+FALLBACK)\b/gi);
  score.hana = 4 * count(/\bCREATE\s+(COLUMN|ROW)\s+TABLE\b/gi);
  score.synapse = 4 * count(/\b(DISTRIBUTION\s*=|NONCLUSTERED\s*\([^)]*\)\s*NOT\s+ENFORCED)/gi);
  let best: Platform = 'sqlserver';
  for (const p of Object.keys(score) as Platform[]) if (score[p] > score[best]) best = p;
  return best;
}

export interface ImportResult {
  model: DataModel;
  warnings: string[];
  tables: number;
  views: number;
  relationships: number;
}

export interface ImportOptions {
  /** When the script declares no foreign keys, infer relationships from column names. */
  inferRelationships?: boolean;
}

/** Reverse-engineers a DDL script into a new physical model. */
export function importSql(sql: string, platform: Platform, name = 'Imported', options: ImportOptions = {}): ImportResult {
  const parsed = parseSql(sql, BACKSLASH_STRINGS.has(platform));
  const warnings = [...parsed.warnings];
  const model = createModel('physical', name, platform);
  // Running sets of names in use (lower case): unique names in constant time per object.
  const entityNames = new NameSet();
  const relNames = new NameSet();
  const objectNames = new NameSet();
  if (parsed.objects.length) {
    model.objects = [];
    for (const o of parsed.objects) {
      model.objects.push({ id: uid(), kind: o.kind, name: objectNames.take(o.name, '_'), sql: o.sql });
    }
  }
  const entityOf = new Map<PTable, Entity>();

  for (const t of parsed.tables) {
    const pkCols = new Set((t.pk?.cols ?? []).map((c) => c.toLowerCase()));
    for (const c of t.columns) if (c.pk) pkCols.add(c.name.toLowerCase());
    const names: string[] = [];
    const attributes: Attribute[] = [];
    for (const c of t.columns) {
      if (names.includes(c.name.toLowerCase())) {
        warnings.push(`Table ${t.name}: duplicate column ${c.name} ignored.`);
        continue;
      }
      names.push(c.name.toLowerCase());
      const isPK = pkCols.has(c.name.toLowerCase());
      const alias = c.length === undefined && c.dataType ? parsed.aliases?.get(c.dataType.toLowerCase()) : undefined;
      attributes.push({
        id: uid(),
        name: c.name,
        dataType: alias?.dataType ?? (c.dataType || 'VARCHAR'),
        length: alias ? alias.length : c.length,
        scale: alias ? alias.scale : c.scale,
        nullable: isPK ? false : (c.nullable ?? true),
        isPK,
        identity: c.identity || undefined,
        defaultValue: c.defaultValue,
        definition: c.comment,
      });
      if (!c.dataType) warnings.push(`Table ${t.name}: column ${c.name} has no data type; VARCHAR assumed.`);
    }
    // Keep primary key columns in constraint order when the constraint lists them explicitly.
    if (t.pk?.cols.length) {
      const order = t.pk.cols.map((c) => c.toLowerCase());
      const slots = attributes.map((a, i) => (a.isPK ? i : -1)).filter((i) => i >= 0);
      const sorted = slots
        .map((i) => attributes[i])
        .sort((a, b) => order.indexOf(a.name.toLowerCase()) - order.indexOf(b.name.toLowerCase()));
      slots.forEach((slot, k) => {
        attributes[slot] = sorted[k];
      });
    }
    const entity: Entity = {
      id: uid(),
      kind: 'table',
      name: entityNames.take(t.name, '_'),
      schema: t.schema,
      attributes,
      indexes: [],
      pkName: t.pk?.name,
      definition: t.comment,
    };
    const attrId = (col: string) => attributes.find((a) => a.name.toLowerCase() === col.toLowerCase())?.id;
    const indexes: PIndex[] = [...t.indexes];
    for (const c of t.columns) if (c.unique) indexes.push({ cols: [c.name], unique: true });
    const pkSig = [...pkCols].sort().join(',');
    for (const ix of indexes) {
      const ids = ix.cols.map(attrId);
      if (!ids.length || ids.some((x) => !x)) {
        warnings.push(`Table ${t.name}: index ${ix.name ?? '(unnamed)'} uses expressions or unknown columns and was skipped.`);
        continue;
      }
      if (ix.unique && ix.cols.map((c) => c.toLowerCase()).sort().join(',') === pkSig) continue;
      const base = ix.name ?? `${ix.unique ? 'UQ' : 'IX'}_${t.name}_${ix.cols.join('_')}`;
      entity.indexes.push({
        id: uid(),
        name: uniqueName(base, entity.indexes.map((x) => x.name), '_'),
        unique: ix.unique,
        attributeIds: ids as string[],
        kind: ix.kind,
        where: ix.where,
        includeIds: ix.include?.map(attrId).filter((x): x is string => !!x && !ids.includes(x)),
        descIds: ix.desc?.map(attrId).filter((x): x is string => !!x),
      });
      const last = entity.indexes[entity.indexes.length - 1];
      if (!last.includeIds?.length) delete last.includeIds;
      if (!last.descIds?.length) delete last.descIds;
      if (!last.kind) delete last.kind;
      if (!last.where) delete last.where;
    }
    if (t.checks.length) {
      entity.checks = [];
      for (const ck of t.checks) {
        entity.checks.push({
          id: uid(),
          name: uniqueName(ck.name ?? `CK_${t.name}`, entity.checks.map((x) => x.name), '_'),
          expression: ck.expression,
        });
      }
    }
    model.entities.push(entity);
    entityOf.set(t, entity);
  }

  for (const v of parsed.views) {
    model.entities.push({
      id: uid(),
      kind: 'view',
      name: entityNames.take(v.name, '_'),
      schema: v.schema,
      attributes: [],
      indexes: [],
      viewSql: v.sql,
      definition: v.comment,
    });
  }

  for (const t of parsed.tables) {
    const child = entityOf.get(t)!;
    for (const fk of t.fks) {
      const label = fk.name ?? `${t.name}(${fk.cols.join(', ')})`;
      const pt = findTable(parsed, fk.ref);
      const parent = pt && entityOf.get(pt);
      if (!parent) {
        warnings.push(`Foreign key ${label}: referenced table ${fk.ref.name} is not in the script; skipped.`);
        continue;
      }
      const parentPk = parent.attributes.filter((a) => a.isPK);
      const refCols = fk.refCols.length ? fk.refCols : parentPk.map((a) => a.name);
      const pkSet = parentPk.map((a) => a.name.toLowerCase()).sort().join(',');
      if (!parentPk.length || refCols.map((c) => c.toLowerCase()).sort().join(',') !== pkSet || refCols.length !== fk.cols.length) {
        warnings.push(`Foreign key ${label}: does not reference the primary key of ${parent.name}; columns kept, relationship skipped.`);
        continue;
      }
      const pairs: Relationship['pairs'] = [];
      let ok = true;
      fk.cols.forEach((col, i) => {
        const ca = child.attributes.find((a) => a.name.toLowerCase() === col.toLowerCase());
        const pa = parent.attributes.find((a) => a.name.toLowerCase() === refCols[i].toLowerCase());
        if (!ca || !pa) {
          ok = false;
          return;
        }
        if (!sameType(ca, pa)) {
          warnings.push(`Foreign key ${label}: ${t.name}.${ca.name} type differs from ${parent.name}.${pa.name}; aligned to the parent type.`);
        }
        pairs.push({ parentAttrId: pa.id, childAttrId: ca.id, migrated: true, roleNamed: ca.name !== pa.name });
      });
      if (!ok) {
        warnings.push(`Foreign key ${label}: unknown column; skipped.`);
        continue;
      }
      const childAttrs = pairs.map((p) => child.attributes.find((a) => a.id === p.childAttrId)!);
      const identifying = parent.id !== child.id && childAttrs.every((a) => a.isPK);
      model.relationships.push({
        id: uid(),
        name: relNames.take(fk.name ?? `FK_${child.name}_${parent.name}`, '_'),
        parentId: parent.id,
        childId: child.id,
        type: identifying ? 'identifying' : 'non-identifying',
        optional: !identifying && childAttrs.some((a) => a.nullable),
        cardinality: 'zero-or-more',
        onDelete: fk.onDelete,
        onUpdate: fk.onUpdate,
        pairs,
      });
    }
  }

  syncForeignKeys(model);
  let inferred = 0;
  if (options.inferRelationships && model.relationships.length === 0) {
    inferred = inferRelationships(model).length;
    if (inferred) warnings.push(`${inferred} relationship(s) were inferred from column names; the script declares no foreign keys. Review them.`);
  }
  const tables = model.entities.filter((e) => e.kind === 'table');
  mainSubmodel(model).positions = layoutEntities(model.entities, model.relationships, fkAttrIds(model));
  return {
    model,
    warnings,
    tables: tables.length,
    views: model.entities.length - tables.length,
    relationships: model.relationships.length,
  };
}
