// Bulk editing: find and replace across models, and the data dictionary CSV round trip
// (export in exporters.ts, edit in a spreadsheet, import here).
import type { Attribute, DataModel, Entity, Id, ModelDocument } from './types';
import { ENTITY_ROLES } from './types';
import { parseType } from './datatypes';
import { applyDomains, fkAttrIds, syncForeignKeys } from './model';
import { applyDomainChecks } from './patterns';

export interface FindOptions {
  find: string;
  replace: string;
  matchCase: boolean;
  wholeWord: boolean;
  /** Which texts to search. */
  names: boolean;
  definitions: boolean;
  notes: boolean;
  /** Models to search; baselines are never changed. */
  modelIds: Id[];
}

export interface Match {
  modelId: Id;
  modelName: string;
  /** Where the text is: "Customer", "Customer.Email", "FK_ORDER_CUSTOMER". */
  path: string;
  field: 'entity name' | 'attribute name' | 'relationship name' | 'definition' | 'note';
  before: string;
  after: string;
  /** Set when the replacement cannot be applied (empty or duplicate name). */
  blocked?: string;
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The search as a regular expression, or null when there is nothing to search for. */
export function findPattern(opts: Pick<FindOptions, 'find' | 'matchCase' | 'wholeWord'>): RegExp | null {
  if (!opts.find) return null;
  const body = escapeRe(opts.find);
  // Unicode-aware word edges: "ção" is a word, so \b (ASCII only) would be wrong.
  const src = opts.wholeWord ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body;
  return new RegExp(src, `gu${opts.matchCase ? '' : 'i'}`);
}

interface Target {
  model: DataModel;
  path: string;
  field: Match['field'];
  get: () => string | undefined;
  set: (v: string) => void;
  /** Names that the new value must not collide with (case-insensitive), for names. */
  siblings?: () => string[];
}

function targets(doc: ModelDocument, opts: FindOptions): Target[] {
  const out: Target[] = [];
  for (const model of doc.models) {
    if (!opts.modelIds.includes(model.id) || model.baselineOf) continue;
    for (const e of model.entities) {
      if (opts.names) {
        out.push({ model, path: e.name, field: 'entity name', get: () => e.name, set: (v) => void (e.name = v), siblings: () => model.entities.filter((x) => x !== e).map((x) => x.name) });
      }
      if (opts.definitions) out.push({ model, path: e.name, field: 'definition', get: () => e.definition, set: (v) => void (e.definition = v || undefined) });
      if (opts.notes) out.push({ model, path: e.name, field: 'note', get: () => e.note, set: (v) => void (e.note = v || undefined) });
      for (const a of e.attributes) {
        if (opts.names) {
          out.push({ model, path: `${e.name}.${a.name}`, field: 'attribute name', get: () => a.name, set: (v) => void (a.name = v), siblings: () => e.attributes.filter((x) => x !== a).map((x) => x.name) });
        }
        if (opts.definitions) out.push({ model, path: `${e.name}.${a.name}`, field: 'definition', get: () => a.definition, set: (v) => void (a.definition = v || undefined) });
      }
    }
    for (const r of model.relationships) {
      if (opts.names) {
        out.push({ model, path: r.name, field: 'relationship name', get: () => r.name, set: (v) => void (r.name = v), siblings: () => model.relationships.filter((x) => x !== r).map((x) => x.name) });
      }
      if (opts.definitions) out.push({ model, path: r.name, field: 'definition', get: () => r.definition, set: (v) => void (r.definition = v || undefined) });
    }
  }
  return out;
}

/** Everything the search finds, with the text each replacement would give. Read-only. */
export function findMatches(doc: ModelDocument, opts: FindOptions, limit = 5000): Match[] {
  const re = findPattern(opts);
  if (!re) return [];
  const out: Match[] = [];
  for (const t of targets(doc, opts)) {
    const before = t.get();
    if (!before) continue;
    re.lastIndex = 0;
    if (!re.test(before)) continue;
    re.lastIndex = 0;
    const after = before.replace(re, () => opts.replace);
    let blocked: string | undefined;
    if (t.siblings) {
      if (!after.trim()) blocked = 'the name would be empty';
      else if (t.siblings().some((n) => n.toLowerCase() === after.trim().toLowerCase())) blocked = `"${after.trim()}" already exists`;
    }
    out.push({ modelId: t.model.id, modelName: t.model.name, path: t.path, field: t.field, before, after, blocked });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Applies the replacement everywhere it can (mutates `doc`). Names that would become empty or
 * collide are left unchanged. Foreign keys follow renamed columns. Returns changed / skipped counts.
 */
export function replaceAll(doc: ModelDocument, opts: FindOptions): { changed: number; skipped: number } {
  const re = findPattern(opts);
  if (!re) return { changed: 0, skipped: 0 };
  let changed = 0;
  let skipped = 0;
  const touched = new Set<DataModel>();
  const renamedAttrs = new Map<Attribute, string>();
  for (const model of doc.models) for (const e of model.entities) for (const a of e.attributes) renamedAttrs.set(a, a.name);
  for (const t of targets(doc, opts)) {
    const before = t.get();
    if (!before) continue;
    re.lastIndex = 0;
    if (!re.test(before)) continue;
    re.lastIndex = 0;
    let after = before.replace(re, () => opts.replace);
    if (t.siblings) {
      after = after.trim();
      if (!after || t.siblings().some((n) => n.toLowerCase() === after.toLowerCase())) {
        skipped++;
        continue;
      }
    }
    if (after === before) continue;
    t.set(after);
    touched.add(t.model);
    changed++;
  }
  // A renamed foreign key column keeps its own name unless it still matches its parent column.
  for (const model of touched) {
    const byId = new Map(model.entities.map((e) => [e.id, e]));
    for (const r of model.relationships) {
      const child = byId.get(r.childId);
      const parent = byId.get(r.parentId);
      if (!child || !parent) continue;
      for (const p of r.pairs) {
        const ca = child.attributes.find((a) => a.id === p.childAttrId);
        const pa = parent.attributes.find((a) => a.id === p.parentAttrId);
        if (ca && pa && renamedAttrs.get(ca) !== ca.name) p.roleNamed = ca.name !== pa.name;
      }
    }
    syncForeignKeys(model);
  }
  return { changed, skipped };
}

// --- Data dictionary CSV import ---------------------------------------------------------------

/** RFC 4180 CSV: quoted fields, doubled quotes, CR LF or LF line ends, a leading BOM. */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      cell += ch;
      i++;
      continue;
    }
    if (ch === '"' && cell === '') {
      quoted = true;
      i++;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
      i++;
    } else if (ch === '\r' || ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += ch === '\r' && s[i + 1] === '\n' ? 2 : 1;
    } else {
      cell += ch;
      i++;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c !== ''));
}

/** Undoes the spreadsheet-formula guard the export adds ('=... -> =...). */
const unguard = (v: string): string => (/^'[=+\-@\t\r]/.test(v) ? v.slice(1) : v);

export const DICTIONARY_COLUMNS = [
  'Model', 'Model type', 'Platform', 'Entity', 'Attribute', 'Role', 'Data type', 'Nullable', 'Primary key', 'Foreign key',
  'Default', 'Domain', 'Classification', 'Business term', 'Owner', 'Steward', 'Definition', 'Masking', 'Retention', 'Properties',
] as const;

export interface DictionaryImportResult {
  rows: number;
  /** Objects whose values changed. */
  updated: number;
  /** Rows naming a model, entity or attribute that does not exist. */
  unmatched: string[];
  /** Values that could not be applied (unknown domain or term, bad type...). */
  errors: string[];
}

const splitList = (v: string): string[] => v.split(';').map((x) => x.trim()).filter(Boolean);
function parseProps(v: string): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const part of v.split(/;\s+/)) {
    const i = part.indexOf('=');
    if (i <= 0) continue;
    const k = part.slice(0, i).trim().slice(0, 64);
    if (k && k !== '__proto__' && k !== 'constructor' && k !== 'prototype') out[k] = part.slice(i + 1).slice(0, 4000);
  }
  return Object.keys(out).length ? out : undefined;
}
const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Applies a data dictionary CSV (as written by dictionaryCsv) to the document: definitions,
 * classification, terms, owner, steward, masking, retention, properties, and for columns that are
 * not foreign keys their type, nullability, default and domain. Mutates `doc`.
 */
export function importDictionaryCsv(doc: ModelDocument, text: string): DictionaryImportResult {
  const rows = parseCsv(text);
  const result: DictionaryImportResult = { rows: Math.max(0, rows.length - 1), updated: 0, unmatched: [], errors: [] };
  if (!rows.length) {
    result.errors.push('The file is empty.');
    return result;
  }
  const header = rows[0].map((h) => h.trim());
  const col = new Map(header.map((h, i) => [h.toLowerCase(), i]));
  const missing = ['Model', 'Entity', 'Attribute', 'Definition'].filter((h) => !col.has(h.toLowerCase()));
  if (missing.length) {
    result.errors.push(
      header.some((h) => h.toLowerCase() === 'attribute definition')
        ? 'This CSV was written by an older version. Export the data dictionary again from this version, edit it, then import it.'
        : `Not a data dictionary CSV: missing column(s) ${missing.join(', ')}.`,
    );
    return result;
  }
  const get = (r: string[], name: string): string | undefined => {
    const i = col.get(name.toLowerCase());
    return i === undefined ? undefined : unguard((r[i] ?? '').trim());
  };
  const termByName = new Map(doc.glossary.map((t) => [t.name.toLowerCase(), t.id]));
  const domainByName = new Map(doc.domains.map((d) => [d.name.toLowerCase(), d]));
  const touched = new Set<DataModel>();
  // Entity lookup by "schema.name" per model, built on first use: a row costs O(1), not O(entities).
  // Rows never change relationships, so each model's foreign key columns are worked out once.
  const fkCache = new Map<DataModel, Set<string>>();
  const index = new Map<DataModel, Map<string, Entity>>();
  const entityIn = (m: DataModel, name: string): Entity | undefined => {
    let byName = index.get(m);
    if (!byName) {
      byName = new Map();
      for (const e of m.entities) {
        const key = (e.schema ? `${e.schema}.${e.name}` : e.name).toLowerCase();
        if (!byName.has(key)) byName.set(key, e);
      }
      index.set(m, byName);
    }
    return byName.get(name.toLowerCase());
  };
  for (let n = 1; n < rows.length; n++) {
    const r = rows[n];
    const line = n + 1;
    const modelName = get(r, 'Model') ?? '';
    const entityName = get(r, 'Entity') ?? '';
    const attrName = get(r, 'Attribute') ?? '';
    const model = doc.models.find((m) => !m.baselineOf && m.name.toLowerCase() === modelName.toLowerCase());
    const entity = model ? entityIn(model, entityName) : undefined;
    if (!model || !entity) {
      result.unmatched.push(`Line ${line}: ${modelName} / ${entityName} not found.`);
      continue;
    }
    const before = JSON.stringify(entity);
    const term = (v: string | undefined): string | undefined | null => {
      if (v === undefined || v === '') return undefined;
      const id = termByName.get(v.toLowerCase());
      if (!id) {
        result.errors.push(`Line ${line}: business term "${v}" is not in the glossary.`);
        return null;
      }
      return id;
    };
    if (!attrName) {
      applyEntityRow(entity, r, get, term, result, line);
    } else {
      const a = entity.attributes.find((x) => x.name.toLowerCase() === attrName.toLowerCase());
      if (!a) {
        result.unmatched.push(`Line ${line}: ${entity.name}.${attrName} not found.`);
        continue;
      }
      let fks = fkCache.get(model);
      if (!fks) fkCache.set(model, (fks = fkAttrIds(model)));
      applyAttributeRow(model, entity, a, r, get, term, domainByName, result, line, fks);
    }
    if (JSON.stringify(entity) !== before) {
      result.updated++;
      touched.add(model);
    }
  }
  for (const m of touched) syncForeignKeys(m);
  if (touched.size) {
    // Columns bound to a domain follow it, and domain checks follow the bindings.
    applyDomains(doc);
    for (const m of doc.models) if (!m.baselineOf) applyDomainChecks(m, doc.domains);
  }
  return result;
}

type Getter = (r: string[], name: string) => string | undefined;

function applyEntityRow(
  e: Entity, r: string[], get: Getter, term: (v: string | undefined) => string | undefined | null, result: DictionaryImportResult, line: number,
): void {
  const role = get(r, 'Role');
  if (role !== undefined) {
    const found = ENTITY_ROLES.find((x) => x.label.toLowerCase() === role.toLowerCase() || x.role === role.toLowerCase());
    if (role === '') e.role = undefined;
    else if (found) e.role = found.role;
    else result.errors.push(`Line ${line}: unknown role "${role}".`);
  }
  const tags = get(r, 'Classification');
  if (tags !== undefined) {
    const list = splitList(tags);
    if (!sameJson(list.length ? list : undefined, e.tags)) e.tags = list.length ? list : undefined;
  }
  const t = term(get(r, 'Business term'));
  if (t !== null && get(r, 'Business term') !== undefined) e.termId = t;
  const text = (name: string, set: (v: string | undefined) => void) => {
    const v = get(r, name);
    if (v !== undefined) set(v || undefined);
  };
  text('Owner', (v) => void (e.owner = v));
  text('Steward', (v) => void (e.steward = v));
  text('Definition', (v) => void (e.definition = v));
  text('Retention', (v) => void (e.retention = v));
  const props = get(r, 'Properties');
  if (props !== undefined) {
    const p = parseProps(props);
    if (!sameJson(p, e.props)) e.props = p;
  }
}

function applyAttributeRow(
  model: DataModel, e: Entity, a: Attribute, r: string[], get: Getter, term: (v: string | undefined) => string | undefined | null,
  domains: Map<string, ModelDocument['domains'][number]>, result: DictionaryImportResult, line: number, fks: Set<string>,
): void {
  const isFk = fks.has(a.id);
  const domainName = get(r, 'Domain');
  if (domainName !== undefined && !isFk) {
    if (domainName === '') a.domainId = undefined;
    else {
      const d = domains.get(domainName.toLowerCase());
      if (d) a.domainId = d.id;
      else result.errors.push(`Line ${line}: domain "${domainName}" does not exist.`);
    }
  }
  const type = get(r, 'Data type');
  if (type && !isFk && !a.domainId) {
    const t = parseType(type);
    if (t.dataType && /^[A-Z][A-Z0-9_ ]*$/.test(t.dataType)) {
      a.dataType = t.dataType;
      a.length = t.length;
      a.scale = t.scale;
    } else result.errors.push(`Line ${line}: "${type}" is not a data type.`);
  }
  const nullable = get(r, 'Nullable');
  if (nullable && !isFk && !a.isPK) {
    if (/^(y|yes|s|sim|true|1)$/i.test(nullable)) a.nullable = true;
    else if (/^(n|no|não|nao|false|0)$/i.test(nullable)) a.nullable = false;
    else result.errors.push(`Line ${line}: Nullable must be Y or N, not "${nullable}".`);
  }
  const def = get(r, 'Default');
  if (def !== undefined && !isFk) a.defaultValue = def || undefined;
  const tags = get(r, 'Classification');
  if (tags !== undefined) {
    const list = splitList(tags);
    if (!sameJson(list.length ? list : undefined, a.tags)) a.tags = list.length ? list : undefined;
  }
  const t = term(get(r, 'Business term'));
  if (t !== null && get(r, 'Business term') !== undefined) a.termId = t;
  const definition = get(r, 'Definition');
  if (definition !== undefined) a.definition = definition || undefined;
  const masking = get(r, 'Masking');
  if (masking !== undefined) a.masking = masking || undefined;
  const props = get(r, 'Properties');
  if (props !== undefined) {
    const p = parseProps(props);
    if (!sameJson(p, a.props)) a.props = p;
  }
}
