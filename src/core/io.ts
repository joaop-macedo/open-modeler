import type {
  Attribute, Cardinality, DataModel, Domain, Entity, IndexDef, ModelDocument, NamingStandards, Notation,
  Platform, Point, RefAction, Relationship, RelType, Submodel,
} from './types';
import { CARDINALITIES, PLATFORMS, REF_ACTIONS } from './types';
import { DEFAULT_NAMING, syncForeignKeys } from './model';
import { uid } from './util';

export const FILE_EXTENSION = '.dmj';
export const MAX_FILE_BYTES = 64 * 1024 * 1024;

export function serializeDocument(doc: ModelDocument): string {
  return JSON.stringify(doc, null, 1);
}

// --- Strict, allocation-safe parsing -------------------------------------------------------
// A file is untrusted input. Every object is rebuilt field by field: unknown properties are
// dropped, types are checked, sizes are capped and references are verified. Nothing from the
// file is ever evaluated or used as an object key without filtering.

type Obj = Record<string, unknown>;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const str = (v: unknown, max: number, fallback = ''): string => (typeof v === 'string' ? v.slice(0, max) : fallback);
const optStr = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v !== '' ? v.slice(0, max) : undefined);
const bool = (v: unknown): boolean => v === true;
const optNum = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : undefined;
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;
const id = (v: unknown): string => {
  const s = typeof v === 'string' ? v.slice(0, 64) : '';
  return s && !FORBIDDEN_KEYS.has(s) ? s : uid();
};
const optId = (v: unknown): string | undefined => (typeof v === 'string' && v && !FORBIDDEN_KEYS.has(v) ? v.slice(0, 64) : undefined);

function parseAttribute(v: unknown): Attribute | null {
  if (!isObj(v)) return null;
  const isPK = bool(v.isPK);
  return {
    id: id(v.id),
    name: str(v.name, 255),
    dataType: str(v.dataType, 128),
    length: optNum(v.length, -1, 2147483647),
    scale: optNum(v.scale, -127, 127),
    nullable: isPK ? false : v.nullable !== false,
    isPK,
    identity: bool(v.identity) || undefined,
    defaultValue: optStr(v.defaultValue, 4000),
    domainId: optId(v.domainId),
    definition: optStr(v.definition, 100000),
    sourceId: optId(v.sourceId),
  };
}

function parseEntity(v: unknown): Entity | null {
  if (!isObj(v)) return null;
  const attributes = arr(v.attributes, 4000).map(parseAttribute).filter((a): a is Attribute => !!a);
  const attrIds = new Set(attributes.map((a) => a.id));
  if (attrIds.size !== attributes.length) throw new Error(`Entity "${str(v.name, 80)}" has duplicate attribute ids.`);
  const indexes: IndexDef[] = [];
  for (const raw of arr(v.indexes, 1000)) {
    if (!isObj(raw)) continue;
    const attributeIds = arr(raw.attributeIds, 64).filter((x): x is string => typeof x === 'string' && attrIds.has(x));
    if (attributeIds.length) indexes.push({ id: id(raw.id), name: str(raw.name, 255, 'IX'), unique: bool(raw.unique), attributeIds });
  }
  return {
    id: id(v.id),
    kind: v.kind === 'view' ? 'view' : 'table',
    name: str(v.name, 255),
    schema: optStr(v.schema, 255),
    attributes,
    indexes,
    pkName: optStr(v.pkName, 255),
    definition: optStr(v.definition, 100000),
    note: optStr(v.note, 100000),
    viewSql: optStr(v.viewSql, 1000000),
    color: typeof v.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.color) ? v.color : undefined,
    sourceId: optId(v.sourceId),
  };
}

function parsePositions(v: unknown, entityIds: Set<string>): Record<string, Point> {
  const out: Record<string, Point> = {};
  if (!isObj(v)) return out;
  for (const key of Object.keys(v)) {
    if (FORBIDDEN_KEYS.has(key) || !entityIds.has(key)) continue;
    const p = v[key];
    if (!isObj(p)) continue;
    out[key] = { x: optNum(p.x, -1e7, 1e7) ?? 0, y: optNum(p.y, -1e7, 1e7) ?? 0 };
  }
  return out;
}

function parseModel(v: unknown): DataModel | null {
  if (!isObj(v)) return null;
  const kind = v.kind === 'physical' ? 'physical' : 'logical';
  const entities = arr(v.entities, 50000).map(parseEntity).filter((e): e is Entity => !!e);
  const byId = new Map(entities.map((e) => [e.id, e]));
  if (byId.size !== entities.length) throw new Error(`Model "${str(v.name, 80)}" has duplicate entity ids.`);
  const entityIds = new Set(byId.keys());

  const relationships: Relationship[] = [];
  for (const raw of arr(v.relationships, 200000)) {
    if (!isObj(raw)) continue;
    const parent = byId.get(str(raw.parentId, 64));
    const child = byId.get(str(raw.childId, 64));
    if (!parent || !child) continue; // dangling relationship
    const type = oneOf<RelType>(raw.type, ['identifying', 'non-identifying', 'many-to-many'], 'non-identifying');
    const pairs: Relationship['pairs'] = [];
    for (const p of arr(raw.pairs, 64)) {
      if (!isObj(p)) continue;
      const pa = parent.attributes.find((a) => a.id === p.parentAttrId);
      const ca = child.attributes.find((a) => a.id === p.childAttrId);
      if (pa && ca) pairs.push({ parentAttrId: pa.id, childAttrId: ca.id, migrated: bool(p.migrated), roleNamed: bool(p.roleNamed) });
    }
    relationships.push({
      id: id(raw.id),
      name: str(raw.name, 255, 'Relationship'),
      parentId: parent.id,
      childId: child.id,
      type: kind === 'physical' && type === 'many-to-many' ? 'non-identifying' : type,
      optional: bool(raw.optional),
      cardinality: oneOf<Cardinality>(raw.cardinality, CARDINALITIES, 'zero-or-more'),
      verbPhrase: optStr(raw.verbPhrase, 255),
      inversePhrase: optStr(raw.inversePhrase, 255),
      onDelete: oneOf<RefAction>(raw.onDelete, REF_ACTIONS, 'NO ACTION'),
      onUpdate: oneOf<RefAction>(raw.onUpdate, REF_ACTIONS, 'NO ACTION'),
      pairs,
      definition: optStr(raw.definition, 100000),
      sourceId: optId(raw.sourceId),
    });
  }

  const submodels: Submodel[] = [];
  for (const raw of arr(v.submodels, 2000)) {
    if (!isObj(raw)) continue;
    submodels.push({
      id: id(raw.id),
      name: str(raw.name, 255, 'Submodel'),
      isMain: false,
      entityIds: [...new Set(arr(raw.entityIds, 50000).filter((x): x is string => typeof x === 'string' && entityIds.has(x)))],
      positions: parsePositions(raw.positions, entityIds),
    });
    if (bool(raw.isMain) && !submodels.some((s) => s.isMain)) submodels[submodels.length - 1].isMain = true;
  }
  if (!submodels.some((s) => s.isMain)) {
    submodels.unshift({ id: uid(), name: 'Main Model', isMain: true, entityIds: [], positions: {} });
  }
  const main = submodels.find((s) => s.isMain)!;
  main.entityIds = [];
  for (const e of entities) if (!main.positions[e.id]) main.positions[e.id] = { x: 40, y: 40 };

  const model: DataModel = {
    id: id(v.id),
    name: str(v.name, 255, 'Model'),
    kind,
    platform: kind === 'physical' ? oneOf<Platform>(v.platform, PLATFORMS, 'sqlserver') : undefined,
    notation: oneOf<Notation>(v.notation, ['ie', 'idef1x'], 'ie'),
    entities,
    relationships,
    submodels,
    sourceModelId: optId(v.sourceModelId),
  };
  syncForeignKeys(model);
  return model;
}

function parseNaming(v: unknown): NamingStandards {
  if (!isObj(v)) return { ...DEFAULT_NAMING, abbreviations: DEFAULT_NAMING.abbreviations.map((a) => ({ ...a })) };
  const abbreviations: NamingStandards['abbreviations'] = [];
  for (const raw of arr(v.abbreviations, 20000)) {
    if (isObj(raw) && typeof raw.word === 'string' && typeof raw.abbr === 'string' && raw.word.trim()) {
      abbreviations.push({ word: raw.word.slice(0, 128), abbr: raw.abbr.slice(0, 128) });
    }
  }
  const separator = str(v.separator, 4, '_');
  return {
    case: oneOf(v.case, ['upper', 'lower', 'preserve'] as const, 'upper'),
    separator: /^[A-Za-z0-9_]*$/.test(separator) ? separator : '_',
    maxLength: optNum(v.maxLength, 0, 1000) ?? 0,
    abbreviations,
  };
}

/** Parses and validates a document file. Throws an Error with a readable message on bad input. */
export function parseDocument(text: string): ModelDocument {
  if (text.length > MAX_FILE_BYTES) throw new Error('File is too large.');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Not a valid model file (invalid JSON).');
  }
  if (!isObj(raw) || raw.format !== 'modeler-dm') throw new Error('Not a Modeler file (missing format marker).');
  if (raw.version !== 1) throw new Error(`Unsupported file version: ${String(raw.version).slice(0, 20)}.`);
  const models = arr(raw.models, 500).map(parseModel).filter((m): m is DataModel => !!m);
  if (!models.length) throw new Error('The file contains no models.');
  if (new Set(models.map((m) => m.id)).size !== models.length) throw new Error('The file has duplicate model ids.');
  const domains: Domain[] = [];
  for (const d of arr(raw.domains, 20000)) {
    if (!isObj(d)) continue;
    domains.push({
      id: id(d.id),
      name: str(d.name, 255, 'Domain'),
      dataType: str(d.dataType, 128, 'VARCHAR'),
      length: optNum(d.length, -1, 2147483647),
      scale: optNum(d.scale, -127, 127),
      nullable: d.nullable !== false,
      defaultValue: optStr(d.defaultValue, 4000),
      definition: optStr(d.definition, 100000),
    });
  }
  return {
    format: 'modeler-dm',
    version: 1,
    name: str(raw.name, 255, 'Untitled'),
    models,
    domains,
    naming: parseNaming(raw.naming),
  };
}
