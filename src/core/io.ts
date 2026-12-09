import type {
  Annotation, Attribute, BusinessProcess, Cardinality, EntityGroup, IndexKind, PropertyDef, Role, CheckConstraint, DataModel, Domain, Entity, EntityRole, IndexDef, Mapping, ModelDocument,
  NamingStandards, Notation, Platform, Point, RefAction, Relationship, RelType, SchemaObject, SchemaObjectKind,
  Submodel, SubtypeCluster, TagDef, Term,
} from './types';
import { BPMN_EVENT_DEFS, BPMN_FLOW_KINDS, BPMN_LIMITS, BPMN_NODE_KINDS, CARDINALITIES, ENTITY_ROLES, INDEX_KINDS, NOTATIONS, PROPERTY_TYPES, PLATFORMS, REF_ACTIONS, SCHEMA_OBJECT_KINDS } from './types';
import type { BpmnFlow, BpmnNode, BpmnPool, ProcessDiagram } from './types';
import { DEFAULT_NAMING, defaultTags, syncForeignKeys } from './model';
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
const tagList = (v: unknown): string[] | undefined => {
  const tags = [...new Set(arr(v, 32).filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.slice(0, 64)))];
  return tags.length ? tags : undefined;
};
const COLOR = /^#[0-9a-fA-F]{6}$/;
const coord = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
/** User-defined properties: a flat string map, rebuilt key by key. */
const propMap = (v: unknown): Record<string, string> | undefined => {
  if (!isObj(v)) return undefined;
  const out: Record<string, string> = {};
  let n = 0;
  for (const key of Object.keys(v).slice(0, 100)) {
    const value = v[key];
    const name = key.trim().slice(0, 64);
    if (!name || FORBIDDEN_KEYS.has(name) || typeof value !== 'string') continue;
    out[name] = value.slice(0, 4000);
    n++;
  }
  return n ? out : undefined;
};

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
    tags: tagList(v.tags),
    termId: optId(v.termId),
    masking: optStr(v.masking, 255),
    props: propMap(v.props),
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
    if (!attributeIds.length) continue;
    const includeIds = arr(raw.includeIds, 64).filter((x): x is string => typeof x === 'string' && attrIds.has(x) && !attributeIds.includes(x));
    const descIds = [...new Set(arr(raw.descIds, 64).filter((x): x is string => typeof x === 'string' && attributeIds.includes(x)))];
    indexes.push({
      id: id(raw.id), name: str(raw.name, 255, 'IX'), unique: bool(raw.unique), attributeIds,
      kind: INDEX_KINDS.some((k) => k.id === raw.kind) ? (raw.kind as IndexKind) : undefined,
      where: optStr(raw.where, 4000),
      includeIds: includeIds.length ? includeIds : undefined,
      descIds: descIds.length ? descIds : undefined,
    });
  }
  const checks: CheckConstraint[] = [];
  for (const raw of arr(v.checks, 500)) {
    if (isObj(raw) && typeof raw.expression === 'string' && raw.expression.trim()) {
      const g = raw.generated;
      const generated = isObj(g) && (g.kind === 'values' || g.kind === 'rule') && typeof g.attrId === 'string' && attrIds.has(g.attrId) && optId(g.domainId)
        ? { domainId: optId(g.domainId)!, attrId: g.attrId, kind: g.kind as 'values' | 'rule' }
        : undefined;
      checks.push({ id: id(raw.id), name: str(raw.name, 255, 'CK'), expression: raw.expression.slice(0, 8000), ...(generated ? { generated } : {}) });
    }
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
    color: typeof v.color === 'string' && COLOR.test(v.color) ? v.color : undefined,
    sourceId: optId(v.sourceId),
    role: ENTITY_ROLES.some((r) => r.role === v.role) ? (v.role as EntityRole) : undefined,
    checks: checks.length ? checks : undefined,
    tags: tagList(v.tags),
    termId: optId(v.termId),
    owner: optStr(v.owner, 255),
    steward: optStr(v.steward, 255),
    storage: optStr(v.storage, 8000),
    scd: v.scd === 1 || v.scd === 2 ? v.scd : undefined,
    retention: optStr(v.retention, 255),
    props: propMap(v.props),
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
  const kind = v.kind === 'physical' ? 'physical' : v.kind === 'conceptual' ? 'conceptual' : 'logical';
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
      clusterId: optId(raw.clusterId),
      embedded: raw.embedded === true && type !== 'many-to-many' && parent.id !== child.id ? true : undefined,
    });
  }
  const clusters: SubtypeCluster[] = [];
  for (const raw of arr(v.clusters, 20000)) {
    if (!isObj(raw) || !byId.has(str(raw.supertypeId, 64))) continue;
    clusters.push({
      id: id(raw.id),
      supertypeId: str(raw.supertypeId, 64),
      complete: bool(raw.complete),
      exclusive: raw.exclusive !== false,
      discriminatorAttrId: optId(raw.discriminatorAttrId),
    });
  }
  const roles: Role[] = [];
  for (const raw of arr(v.roles, 2000)) {
    if (!isObj(raw) || typeof raw.name !== 'string' || !raw.name.trim()) continue;
    const privileges: Role['privileges'] = [];
    for (const p of arr(raw.privileges, 50000)) {
      if (!isObj(p)) continue;
      const entityId = str(p.entityId, 64);
      const ops = [...'SIUD'].filter((l) => typeof p.ops === 'string' && p.ops.toUpperCase().includes(l)).join('');
      if (ops && byId.has(entityId) && !privileges.some((x) => x.entityId === entityId)) privileges.push({ entityId, ops });
    }
    roles.push({ id: id(raw.id), name: raw.name.trim().slice(0, 128), description: optStr(raw.description, 2000), privileges });
  }
  const groups: EntityGroup[] = [];
  for (const raw of arr(v.groups, 2000)) {
    if (!isObj(raw)) continue;
    groups.push({
      id: id(raw.id),
      name: str(raw.name, 255, 'Group') || 'Group',
      entityIds: [...new Set(arr(raw.entityIds, 50000).filter((x): x is string => typeof x === 'string' && byId.has(x)))],
      color: typeof raw.color === 'string' && COLOR.test(raw.color) ? raw.color : undefined,
      description: optStr(raw.description, 8000),
    });
  }
  const objects: SchemaObject[] = [];
  for (const raw of arr(v.objects, 20000)) {
    if (!isObj(raw) || typeof raw.sql !== 'string') continue;
    objects.push({
      id: id(raw.id),
      kind: oneOf<SchemaObjectKind>(raw.kind, SCHEMA_OBJECT_KINDS, 'other'),
      name: str(raw.name, 255, 'object'),
      sql: raw.sql.slice(0, 1000000),
    });
  }

  const submodels: Submodel[] = [];
  const relIds = new Set(relationships.map((r) => r.id));
  for (const raw of arr(v.submodels, 2000)) {
    if (!isObj(raw)) continue;
    submodels.push({
      id: id(raw.id),
      name: str(raw.name, 255, 'Submodel'),
      isMain: false,
      entityIds: [...new Set(arr(raw.entityIds, 50000).filter((x): x is string => typeof x === 'string' && entityIds.has(x)))],
      positions: parsePositions(raw.positions, entityIds),
    });
    const notes: Annotation[] = [];
    for (const n of arr(raw.notes, 2000)) {
      if (!isObj(n) || typeof n.text !== 'string') continue;
      notes.push({
        id: id(n.id), text: n.text.slice(0, 20000),
        x: coord(n.x, -1e7, 1e7, 40), y: coord(n.y, -1e7, 1e7, 40), w: coord(n.w, 40, 4000, 180), h: coord(n.h, 24, 4000, 80),
        color: typeof n.color === 'string' && COLOR.test(n.color) ? n.color : undefined,
      });
    }
    if (notes.length) submodels[submodels.length - 1].notes = notes;
    if (isObj(raw.bends)) {
      const bends: Record<string, number> = {};
      let count = 0;
      for (const key of Object.keys(raw.bends).slice(0, 200000)) {
        const value = raw.bends[key];
        if (FORBIDDEN_KEYS.has(key) || !relIds.has(key) || typeof value !== 'number' || !Number.isFinite(value)) continue;
        bends[key] = Math.min(5000, Math.max(-5000, Math.round(value)));
        count++;
      }
      if (count) submodels[submodels.length - 1].bends = bends;
    }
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
    notation: oneOf<Notation>(v.notation, NOTATIONS.map((n) => n.id), 'ie'),
    entities,
    relationships,
    submodels,
    sourceModelId: optId(v.sourceModelId),
    preSql: optStr(v.preSql, 1000000),
    postSql: optStr(v.postSql, 1000000),
    baselineOf: optId(v.baselineOf),
    baselineAt: optStr(v.baselineAt, 40),
    clusters: clusters.length ? clusters : undefined,
    objects: objects.length && kind === 'physical' ? objects : undefined,
    roles: roles.length && kind === 'physical' ? roles : undefined,
    groups: groups.length ? groups : undefined,
  };
  syncForeignKeys(model);
  return model;
}

const wordList = (v: unknown): string[] | undefined => {
  const words = [...new Set(arr(v, 200).filter((x): x is string => typeof x === 'string' && /^[\p{L}\p{N}]{1,40}$/u.test(x)))];
  return words.length ? words : undefined;
};

const template = (v: unknown): string | undefined =>
  typeof v === 'string' && /^[A-Za-z0-9_{}]{1,100}$/.test(v) ? v : undefined;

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
    tablePrefix: typeof v.tablePrefix === 'string' && /^[A-Za-z0-9_]{1,30}$/.test(v.tablePrefix) ? v.tablePrefix : undefined,
    pkTemplate: template(v.pkTemplate),
    fkTemplate: template(v.fkTemplate),
    ixTemplate: template(v.ixTemplate),
    classWords: wordList(v.classWords),
  };
}

const valueList = (v: unknown): string[] | undefined => {
  const values = [...new Set(arr(v, 1000).filter((x): x is string => typeof x === 'string' && x !== '').map((x) => x.slice(0, 255)))];
  return values.length ? values : undefined;
};

/** Parses and validates a document file. Throws an Error with a readable message on bad input. */
export function parseDocument(text: string): ModelDocument {
  if (text.length > MAX_FILE_BYTES) throw new Error('File is too large.');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Not a valid model file (invalid JSON).');
  }
  if (!isObj(raw) || raw.format !== 'modeler-dm') throw new Error('Not an Open Modeler file (missing format marker).');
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
      values: valueList(d.values),
      rule: optStr(d.rule, 4000),
      dbType: bool(d.dbType) || undefined,
    });
  }
  // Governance metadata. Files written by version 0.1 have none of it: defaults apply.
  const glossary: Term[] = [];
  for (const t of arr(raw.glossary, 50000)) {
    if (!isObj(t) || typeof t.name !== 'string' || !t.name.trim()) continue;
    glossary.push({
      id: id(t.id),
      name: t.name.slice(0, 255),
      definition: optStr(t.definition, 100000),
      synonyms: optStr(t.synonyms, 2000),
      parentId: optId(t.parentId),
      steward: optStr(t.steward, 255),
    });
  }
  const termIds = new Set(glossary.map((t) => t.id));
  for (const t of glossary) if (t.parentId && (!termIds.has(t.parentId) || t.parentId === t.id)) t.parentId = undefined;

  let tags: TagDef[] = [];
  if (Array.isArray(raw.tags)) {
    const seen = new Set<string>();
    for (const t of arr(raw.tags, 500)) {
      if (!isObj(t) || typeof t.name !== 'string' || !t.name.trim() || seen.has(t.name.toLowerCase())) continue;
      seen.add(t.name.toLowerCase());
      tags.push({
        name: t.name.slice(0, 64),
        color: typeof t.color === 'string' && COLOR.test(t.color) ? t.color : '#64748b',
        description: optStr(t.description, 2000),
      });
    }
  } else {
    tags = defaultTags();
  }

  let rules: ModelDocument['rules'];
  if (isObj(raw.rules)) {
    for (const key of Object.keys(raw.rules).slice(0, 500)) {
      const level = raw.rules[key];
      if (FORBIDDEN_KEYS.has(key) || key.length > 200 || !['error', 'warning', 'info', 'off'].includes(level as string)) continue;
      (rules ??= {})[key] = level as 'error' | 'warning' | 'info' | 'off';
    }
  }

  // References that point nowhere are dropped here, so the rest of the app can trust them.
  const modelById = new Map(models.map((m) => [m.id, m]));
  for (const m of models) {
    for (const e of m.entities) {
      if (e.termId && !termIds.has(e.termId)) e.termId = undefined;
      for (const a of e.attributes) if (a.termId && !termIds.has(a.termId)) a.termId = undefined;
    }
  }
  const mappings: Mapping[] = [];
  const hasAttr = (modelId: string, entityId: string, attrId?: string): boolean => {
    const e = modelById.get(modelId)?.entities.find((x) => x.id === entityId);
    return !!e && (!attrId || e.attributes.some((a) => a.id === attrId));
  };
  for (const m of arr(raw.mappings, 500000)) {
    if (!isObj(m)) continue;
    const mapping: Mapping = {
      id: id(m.id),
      sourceModelId: str(m.sourceModelId, 64),
      sourceEntityId: str(m.sourceEntityId, 64),
      sourceAttrId: optId(m.sourceAttrId),
      targetModelId: str(m.targetModelId, 64),
      targetEntityId: str(m.targetEntityId, 64),
      targetAttrId: optId(m.targetAttrId),
      expression: optStr(m.expression, 8000),
      notes: optStr(m.notes, 8000),
      join: optStr(m.join, 8000),
      filter: optStr(m.filter, 8000),
      assertion: optStr(m.assertion, 8000),
    };
    if (
      hasAttr(mapping.sourceModelId, mapping.sourceEntityId, mapping.sourceAttrId) &&
      hasAttr(mapping.targetModelId, mapping.targetEntityId, mapping.targetAttrId)
    ) {
      mappings.push(mapping);
    }
  }
  const processes: BusinessProcess[] = [];
  for (const p of arr(raw.processes, 5000)) {
    if (!isObj(p) || typeof p.name !== 'string' || !p.name.trim()) continue;
    const usage: BusinessProcess['usage'] = [];
    for (const u of arr(p.usage, 50000)) {
      if (!isObj(u)) continue;
      const modelId = str(u.modelId, 64);
      const entityId = str(u.entityId, 64);
      const ops = [...'CRUD'].filter((letter) => typeof u.ops === 'string' && u.ops.toUpperCase().includes(letter)).join('');
      if (ops && hasAttr(modelId, entityId) && !usage.some((x) => x.modelId === modelId && x.entityId === entityId)) usage.push({ modelId, entityId, ops });
    }
    processes.push({ id: id(p.id), name: p.name.slice(0, 255), description: optStr(p.description, 8000), usage });
  }
  const propertyDefs: PropertyDef[] = [];
  for (const p of arr(raw.propertyDefs, 500)) {
    if (!isObj(p) || typeof p.name !== 'string' || !p.name.trim()) continue;
    const name = p.name.trim().slice(0, 64);
    if (FORBIDDEN_KEYS.has(name) || propertyDefs.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    const type = oneOf(p.type, PROPERTY_TYPES, 'text');
    propertyDefs.push({
      id: id(p.id),
      name,
      type,
      options: type === 'list' ? valueList(p.options) : undefined,
      appliesTo: oneOf(p.appliesTo, ['entity', 'attribute', 'both'] as const, 'both'),
      required: bool(p.required) || undefined,
      description: optStr(p.description, 2000),
    });
  }
  return {
    format: 'modeler-dm',
    version: 1,
    name: str(raw.name, 255, 'Untitled'),
    models,
    domains,
    naming: parseNaming(raw.naming),
    glossary,
    tags,
    mappings,
    rules,
    processes: processes.length ? processes : undefined,
    propertyDefs: propertyDefs.length ? propertyDefs : undefined,
    processDiagrams: parseProcessDiagrams(raw.processDiagrams, processes, hasAttr),
  };
}

/** BPMN diagrams: every element checked, links to entities and business processes verified. */
function parseProcessDiagrams(
  v: unknown, processes: { id: string }[], hasEntity: (modelId: string, entityId: string) => boolean,
): ProcessDiagram[] | undefined {
  const out: ProcessDiagram[] = [];
  const procIds = new Set(processes.map((p) => p.id));
  const diagramIds = new Set<string>();
  const C = 1e6;
  for (const raw of arr(v, BPMN_LIMITS.diagrams)) {
    if (!isObj(raw) || typeof raw.name !== 'string') continue;
    let diagramId = id(raw.id);
    while (diagramIds.has(diagramId)) diagramId = uid();
    diagramIds.add(diagramId);
    const seen = new Set<string>([diagramId]);
    const fresh = (x: unknown) => {
      let k = id(x);
      while (seen.has(k)) k = uid();
      seen.add(k);
      return k;
    };
    const pools: BpmnPool[] = [];
    for (const p of arr(raw.pools, BPMN_LIMITS.pools)) {
      if (!isObj(p)) continue;
      const pool: BpmnPool = {
        id: fresh(p.id), name: str(p.name, 255), x: coord(p.x, -C, C, 0), y: coord(p.y, -C, C, 0),
        w: coord(p.w, 200, C, 900), h: coord(p.h, 60, C, 240), lanes: [],
      };
      const lanes = arr(p.lanes, BPMN_LIMITS.lanes).filter(isObj).map((l) => ({ id: fresh(l.id), name: str(l.name, 255), h: coord(l.h, 20, C, 100) }));
      if (lanes.length) {
        // Heights must add up to the pool height.
        const total = lanes.reduce((s2, l) => s2 + l.h, 0);
        let used = 0;
        pool.lanes = lanes.map((l, i) => {
          const h = i === lanes.length - 1 ? pool.h - used : Math.max(20, Math.round((l.h / total) * pool.h));
          used += h;
          return { ...l, h };
        });
      }
      pools.push(pool);
    }
    const nodes: BpmnNode[] = [];
    for (const n of arr(raw.nodes, BPMN_LIMITS.nodes)) {
      if (!isObj(n)) continue;
      const kind = BPMN_NODE_KINDS.includes(n.kind as BpmnNode['kind']) ? (n.kind as BpmnNode['kind']) : null;
      if (!kind) continue;
      const node: BpmnNode = {
        id: fresh(n.id), kind, name: str(n.name, 2000), x: coord(n.x, -C, C, 0), y: coord(n.y, -C, C, 0),
        w: coord(n.w, 10, 10000, 100), h: coord(n.h, 10, 10000, 80),
      };
      if (BPMN_EVENT_DEFS.includes(n.eventDef as never) && ['startEvent', 'intermediateEvent', 'endEvent'].includes(kind)) node.eventDef = n.eventDef as BpmnNode['eventDef'];
      if (n.throwing === true && kind === 'intermediateEvent') node.throwing = true;
      const pid = optId(n.processId);
      if (pid && procIds.has(pid)) node.processId = pid;
      const refs = arr(n.entities, 200).filter(isObj).map((r) => ({ modelId: str(r.modelId, 64), entityId: str(r.entityId, 64) }))
        .filter((r, i, all) => hasEntity(r.modelId, r.entityId) && all.findIndex((x) => x.modelId === r.modelId && x.entityId === r.entityId) === i);
      if (refs.length && (kind === 'dataObject' || kind === 'dataStore')) node.entities = refs;
      const documentation = optStr(n.documentation, 20000);
      if (documentation) node.documentation = documentation;
      const childId = optId(n.childId);
      if (childId && kind === 'subProcess') node.childId = childId;
      nodes.push(node);
    }
    const ends = new Set([...nodes.map((n) => n.id), ...pools.map((p) => p.id)]);
    const flows: BpmnFlow[] = [];
    for (const f of arr(raw.flows, BPMN_LIMITS.flows)) {
      if (!isObj(f)) continue;
      const kind = BPMN_FLOW_KINDS.includes(f.kind as BpmnFlow['kind']) ? (f.kind as BpmnFlow['kind']) : null;
      const sourceId = str(f.sourceId, 64);
      const targetId = str(f.targetId, 64);
      if (!kind || !ends.has(sourceId) || !ends.has(targetId) || sourceId === targetId) continue;
      const flow: BpmnFlow = { id: fresh(f.id), kind, sourceId, targetId };
      const name = optStr(f.name, 1000);
      if (name) flow.name = name;
      if (kind === 'sequence') {
        const cond = optStr(f.condition, 4000);
        if (cond) flow.condition = cond;
        if (f.isDefault === true && !flows.some((g) => g.kind === 'sequence' && g.sourceId === sourceId && g.isDefault)) {
          flow.isDefault = true;
          delete flow.condition;
        }
      }
      if (kind === 'data') {
        const crud = typeof f.crud === 'string' ? [...'CRUD'].filter((l) => (f.crud as string).toUpperCase().includes(l)).join('') : '';
        if (crud) flow.crud = crud;
      }
      flows.push(flow);
    }
    const diagram: ProcessDiagram = { id: diagramId, name: str(raw.name, 255) || 'Process', pools, nodes, flows };
    const documentation = optStr(raw.documentation, 20000);
    if (documentation) diagram.documentation = documentation;
    out.push(diagram);
  }
  // Sub-process contents: each link must reach another diagram, each diagram belongs to one
  // sub-process at most, and following the links never loops.
  const ids = new Set(out.map((d) => d.id));
  const owner = new Map<string, BpmnNode>();
  const parentOf = new Map<string, string>();
  for (const d of out) {
    for (const n of d.nodes) {
      if (!n.childId) continue;
      if (!ids.has(n.childId) || n.childId === d.id || owner.has(n.childId)) delete n.childId;
      else {
        owner.set(n.childId, n);
        parentOf.set(n.childId, d.id);
      }
    }
  }
  for (const d of out) {
    const seen = new Set<string>([d.id]);
    for (let cur = parentOf.get(d.id); cur; cur = parentOf.get(cur)) {
      if (cur === d.id) {
        // A loop through d: cut the link into d.
        delete owner.get(d.id)!.childId;
        parentOf.delete(d.id);
        break;
      }
      if (seen.has(cur)) break; // a loop above d, cut when its own members are visited
      seen.add(cur);
    }
  }
  return out.length ? out : undefined;
}
