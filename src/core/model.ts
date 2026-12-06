import type {
  Attribute, Cardinality, DataModel, Domain, Entity, Id, ModelDocument, ModelKind, NamingStandards,
  Platform, Point, Relationship, RelType, Submodel, TagDef,
} from './types';
import { convertType } from './datatypes';
import { clone, uid, uniqueName } from './util';

// All functions here mutate the object they are given. In the app they run inside an immer
// recipe (so state stays immutable and undoable); in tests they run on plain objects.

export const DEFAULT_NAMING: NamingStandards = {
  case: 'upper',
  separator: '_',
  maxLength: 0,
  abbreviations: [
    { word: 'Number', abbr: 'NUM' },
    { word: 'Description', abbr: 'DESC' },
    { word: 'Quantity', abbr: 'QTY' },
    { word: 'Amount', abbr: 'AMT' },
    { word: 'Identifier', abbr: 'ID' },
  ],
};

export function defaultDomains(): Domain[] {
  return [
    { id: uid(), name: 'ID', dataType: 'INTEGER', nullable: false, definition: 'Surrogate identifier' },
    { id: uid(), name: 'Name', dataType: 'VARCHAR', length: 100, nullable: false },
    { id: uid(), name: 'Description', dataType: 'VARCHAR', length: 500, nullable: true },
    { id: uid(), name: 'Amount', dataType: 'DECIMAL', length: 18, scale: 2, nullable: true },
    { id: uid(), name: 'Flag', dataType: 'BOOLEAN', nullable: false, defaultValue: '0' },
    { id: uid(), name: 'Timestamp', dataType: 'DATETIME', nullable: true },
  ];
}

export function defaultTags(): TagDef[] {
  return [
    { name: 'PII', color: '#dc2626', description: 'Personally identifiable information' },
    { name: 'Sensitive PII', color: '#9f1239', description: 'Special-category personal data (GDPR art. 9, LGPD art. 11)' },
    { name: 'PHI', color: '#c026d3', description: 'Protected health information (HIPAA)' },
    { name: 'PCI', color: '#ea580c', description: 'Payment card data (PCI-DSS)' },
    { name: 'Confidential', color: '#ca8a04', description: 'Internal confidential data' },
    { name: 'Masked', color: '#0891b2', description: 'Must be masked or tokenized outside production' },
    { name: 'Public', color: '#16a34a', description: 'Approved for public release' },
  ];
}

/** Frozen copy of a model. Object ids are kept so Compare can track renames against it. */
export function createBaseline(model: DataModel, label: string, at: string): DataModel {
  const copy = clone(model);
  copy.id = uid();
  copy.name = label;
  copy.baselineOf = model.baselineOf ?? model.id;
  copy.baselineAt = at;
  for (const s of copy.submodels) s.id = uid();
  return copy;
}

export function createModel(kind: ModelKind, name: string, platform?: Platform): DataModel {
  return {
    id: uid(),
    name,
    kind,
    platform: kind === 'physical' ? (platform ?? 'sqlserver') : undefined,
    notation: 'ie',
    entities: [],
    relationships: [],
    submodels: [{ id: uid(), name: 'Main Model', isMain: true, entityIds: [], positions: {} }],
  };
}

export function createDocument(name = 'Untitled'): ModelDocument {
  return {
    format: 'modeler-dm',
    version: 1,
    name,
    models: [createModel('logical', 'Logical')],
    domains: defaultDomains(),
    naming: { ...DEFAULT_NAMING, abbreviations: DEFAULT_NAMING.abbreviations.map((a) => ({ ...a })) },
    glossary: [],
    tags: defaultTags(),
    mappings: [],
  };
}

export const mainSubmodel = (model: DataModel): Submodel => model.submodels.find((s) => s.isMain) ?? model.submodels[0];
export const findEntity = (model: DataModel, id: Id): Entity | undefined => model.entities.find((e) => e.id === id);

export function submodelEntities(model: DataModel, sub: Submodel): Entity[] {
  if (sub.isMain) return model.entities;
  const ids = new Set(sub.entityIds);
  return model.entities.filter((e) => ids.has(e.id));
}

/** Ids of every attribute that is the child side of a relationship (foreign key columns). */
export function fkAttrIds(model: DataModel): Set<Id> {
  const out = new Set<Id>();
  for (const r of model.relationships) for (const p of r.pairs) out.add(p.childAttrId);
  return out;
}

/** Ids of entities that are the child of an identifying relationship (dependent entities). */
export function dependentEntityIds(model: DataModel): Set<Id> {
  const out = new Set<Id>();
  for (const r of model.relationships) if (r.type === 'identifying') out.add(r.childId);
  return out;
}

export function newAttribute(entity: Entity, model: DataModel, patch: Partial<Attribute> = {}): Attribute {
  const base = model.kind === 'physical' ? 'column' : 'Attribute';
  const type = convertType({ dataType: 'VARCHAR', length: 50 }, undefined, model.platform);
  return {
    id: uid(),
    name: uniqueName(base, entity.attributes.map((a) => a.name), model.kind === 'physical' ? '_' : ' '),
    dataType: type.dataType,
    length: type.length,
    scale: type.scale,
    nullable: true,
    isPK: false,
    ...patch,
  };
}

export function addEntity(
  model: DataModel, submodelId: Id, pos: Point, kind: 'table' | 'view' = 'table', name?: string,
): Entity {
  const base = name ?? (kind === 'view' ? 'View' : model.kind === 'physical' ? 'Table' : 'Entity');
  const entity: Entity = {
    id: uid(),
    kind,
    name: name ? uniqueName(base, model.entities.map((e) => e.name), '_') : numberedName(base, model.entities.map((e) => e.name)),
    attributes: [],
    indexes: [],
  };
  if (kind === 'view') entity.viewSql = 'SELECT 1 AS placeholder';
  model.entities.push(entity);
  const main = mainSubmodel(model);
  main.positions[entity.id] = { ...pos };
  const sub = model.submodels.find((s) => s.id === submodelId);
  if (sub && !sub.isMain) {
    sub.entityIds.push(entity.id);
    sub.positions[entity.id] = { ...pos };
  }
  return entity;
}

function numberedName(base: string, existing: string[]): string {
  const taken = new Set(existing.map((n) => n.toLowerCase()));
  for (let i = 1; ; i++) if (!taken.has(`${base}${i}`.toLowerCase())) return `${base}${i}`;
}

/** Follows foreign key pairs upward to the attribute a (possibly migrated) attribute originates from. */
function rootAttr(model: DataModel, entityId: Id, attrId: Id): string {
  let e = entityId;
  let a = attrId;
  for (let i = 0; i < 64; i++) {
    const r = model.relationships.find((x) => x.childId === e && x.pairs.some((p) => p.childAttrId === a));
    const p = r?.pairs.find((x) => x.childAttrId === a);
    if (!r || !p || (r.parentId === e && p.parentAttrId === a)) break;
    e = r.parentId;
    a = p.parentAttrId;
  }
  return `${e}:${a}`;
}

function removeAttr(entity: Entity, attrId: Id): void {
  const i = entity.attributes.findIndex((a) => a.id === attrId);
  if (i >= 0) entity.attributes.splice(i, 1);
  for (const ix of entity.indexes) {
    ix.attributeIds = ix.attributeIds.filter((x) => x !== attrId);
    if (ix.includeIds) ix.includeIds = ix.includeIds.filter((x) => x !== attrId);
    if (ix.descIds) ix.descIds = ix.descIds.filter((x) => x !== attrId);
  }
  if (entity.checks?.some((c) => c.generated?.attrId === attrId)) entity.checks = entity.checks.filter((c) => c.generated?.attrId !== attrId);
  entity.indexes = entity.indexes.filter((ix) => ix.attributeIds.length > 0);
}

/** Relationships (other than `exceptId`) that use this child attribute as a foreign key column. */
function pairUsers(model: DataModel, childId: Id, attrId: Id, exceptId?: Id): Relationship[] {
  return model.relationships.filter(
    (r) => r.id !== exceptId && r.childId === childId && r.pairs.some((p) => p.childAttrId === attrId),
  );
}

function dropPairs(model: DataModel, r: Relationship, child: Entity): void {
  const pairs = r.pairs;
  r.pairs = [];
  for (const p of pairs) {
    if (p.migrated && pairUsers(model, child.id, p.childAttrId, r.id).length === 0) removeAttr(child, p.childAttrId);
  }
}

/** True when making parent -> child identifying would create a cycle of identifying relationships. */
export function wouldCycle(model: DataModel, parentId: Id, childId: Id, ignoreRelId?: Id): boolean {
  if (parentId === childId) return true;
  const seen = new Set<Id>([childId]);
  const stack = [childId];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const r of model.relationships) {
      if (r.id === ignoreRelId || r.type !== 'identifying' || r.parentId !== cur) continue;
      if (r.childId === parentId) return true;
      if (!seen.has(r.childId)) {
        seen.add(r.childId);
        stack.push(r.childId);
      }
    }
  }
  return false;
}

/**
 * Keeps foreign key attributes consistent with parent primary keys:
 * propagates new key attributes, removes stale ones, aligns names (unless role-named),
 * data types, key membership (identifying) and nullability (optional vs mandatory).
 * Idempotent; safe to call after any change.
 */
export function syncForeignKeys(model: DataModel): void {
  const ents = new Map(model.entities.map((e) => [e.id, e]));
  if (model.relationships.some((r) => !ents.has(r.parentId) || !ents.has(r.childId))) {
    model.relationships = model.relationships.filter((r) => ents.has(r.parentId) && ents.has(r.childId));
  }
  if (model.clusters) {
    // Subtype links must be identifying relationships out of their cluster's supertype.
    const clusters = new Map(model.clusters.map((c) => [c.id, c]));
    for (const r of model.relationships) {
      if (!r.clusterId) continue;
      const c = clusters.get(r.clusterId);
      if (!c || c.supertypeId !== r.parentId || r.type !== 'identifying' || model.kind === 'physical') r.clusterId = undefined;
    }
    const used = new Set(model.relationships.map((r) => r.clusterId));
    if (model.clusters.some((c) => !ents.has(c.supertypeId) || !used.has(c.id))) {
      model.clusters = model.clusters.filter((c) => ents.has(c.supertypeId) && used.has(c.id));
    }
    for (const c of model.clusters) {
      if (c.discriminatorAttrId && !ents.get(c.supertypeId)!.attributes.some((a) => a.id === c.discriminatorAttrId)) c.discriminatorAttrId = undefined;
    }
    if (!model.clusters.length) model.clusters = undefined;
  }
  const maxPass = model.entities.length + 3;
  for (let pass = 0; pass < maxPass; pass++) {
    let changed = false;
    for (const r of model.relationships) {
      const parent = ents.get(r.parentId)!;
      const child = ents.get(r.childId)!;
      if (r.type === 'many-to-many' || parent.kind === 'view' || child.kind === 'view') {
        if (r.pairs.length) {
          dropPairs(model, r, child);
          changed = true;
        }
        continue;
      }
      const pk = parent.attributes.filter((a) => a.isPK);
      for (let i = r.pairs.length - 1; i >= 0; i--) {
        const p = r.pairs[i];
        const parentOk = pk.some((a) => a.id === p.parentAttrId);
        const ca = child.attributes.find((a) => a.id === p.childAttrId);
        if (parentOk && ca) continue;
        r.pairs.splice(i, 1);
        changed = true;
        if (ca && p.migrated && pairUsers(model, child.id, ca.id, r.id).length === 0) removeAttr(child, ca.id);
      }
      const recursive = parent.id === child.id;
      for (const pa of pk) {
        let pair = r.pairs.find((p) => p.parentAttrId === pa.id);
        if (!pair) {
          let ca: Attribute | undefined;
          let migrated = true;
          const sameName = recursive ? undefined : child.attributes.find((a) => a.name.toLowerCase() === pa.name.toLowerCase());
          if (sameName) {
            // Unify only with a plain non-key attribute of the same name, or with a foreign key
            // that originates from the same root attribute (diamond-shaped key paths).
            const users = pairUsers(model, child.id, sameName.id);
            const ok = users.length === 0
              ? !sameName.isPK || rootAttr(model, parent.id, pa.id) === `${child.id}:${sameName.id}`
              : !users.some((u) => u.parentId === r.parentId) &&
                rootAttr(model, child.id, sameName.id) === rootAttr(model, parent.id, pa.id);
            if (ok) {
              ca = sameName;
              migrated = users.length > 0;
            }
          }
          if (!ca) {
            const wanted = recursive ? `Parent_${pa.name}` : sameName ? `${parent.name}_${pa.name}` : pa.name;
            ca = {
              id: uid(),
              name: uniqueName(wanted, child.attributes.map((a) => a.name), '_'),
              dataType: pa.dataType,
              length: pa.length,
              scale: pa.scale,
              nullable: true,
              isPK: false,
            };
            if (r.type === 'identifying') {
              let at = -1;
              child.attributes.forEach((a, idx) => {
                if (a.isPK) at = idx;
              });
              child.attributes.splice(at + 1, 0, ca);
            } else {
              child.attributes.push(ca);
            }
          }
          pair = { parentAttrId: pa.id, childAttrId: ca.id, migrated, roleNamed: ca.name !== pa.name };
          r.pairs.push(pair);
          changed = true;
        }
        const childAttrId = pair.childAttrId;
        const ca = child.attributes.find((a) => a.id === childAttrId)!;
        if (!pair.roleNamed && ca.name !== pa.name) {
          const clash = child.attributes.some((a) => a.id !== ca.id && a.name.toLowerCase() === pa.name.toLowerCase());
          if (clash) pair.roleNamed = true;
          else ca.name = pa.name;
          changed = true;
        }
        if (ca.dataType !== pa.dataType || ca.length !== pa.length || ca.scale !== pa.scale) {
          ca.dataType = pa.dataType;
          ca.length = pa.length;
          ca.scale = pa.scale;
          changed = true;
        }
        if (r.type === 'identifying' && !ca.isPK) {
          ca.isPK = true;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  for (const e of model.entities) {
    const rels = model.relationships.filter((r) => r.childId === e.id && r.pairs.length > 0);
    for (const a of e.attributes) {
      const users = rels.filter((r) => r.pairs.some((p) => p.childAttrId === a.id));
      if (users.length) {
        const nullable = !(a.isPK || users.some((r) => r.type === 'identifying' || !r.optional));
        if (a.nullable !== nullable) a.nullable = nullable;
      } else if (a.isPK && a.nullable) {
        a.nullable = false;
      }
    }
  }
}

export interface AddRelResult {
  relationship: Relationship | null;
  note?: string;
}

export function addRelationship(
  model: DataModel, parentId: Id, childId: Id, type: RelType, optional = false,
): AddRelResult {
  const parent = findEntity(model, parentId);
  const child = findEntity(model, childId);
  if (!parent || !child) return { relationship: null, note: 'Entity not found.' };
  if (parent.kind === 'view' || child.kind === 'view') return { relationship: null, note: 'Views cannot take part in relationships.' };
  let note: string | undefined;
  if (type === 'many-to-many' && model.kind === 'physical') {
    return { relationship: null, note: 'Many-to-many relationships exist only in logical models.' };
  }
  if (type === 'identifying' && wouldCycle(model, parentId, childId)) {
    type = 'non-identifying';
    optional = parentId === childId;
    note = parentId === childId
      ? 'A recursive relationship cannot be identifying; created as non-identifying optional.'
      : 'Identifying here would create a key cycle; created as non-identifying.';
  }
  if (parentId === childId && type === 'non-identifying') optional = true;
  const base = model.kind === 'physical' ? `FK_${child.name}_${parent.name}` : `${parent.name}_${child.name}`;
  const rel: Relationship = {
    id: uid(),
    name: uniqueName(base, model.relationships.map((r) => r.name), '_'),
    parentId,
    childId,
    type,
    optional: type === 'non-identifying' ? optional : false,
    cardinality: 'zero-or-more',
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
    pairs: [],
  };
  model.relationships.push(rel);
  syncForeignKeys(model);
  if (type !== 'many-to-many' && !parent.attributes.some((a) => a.isPK)) {
    note = `${parent.name} has no primary key yet; foreign keys appear once it has one.`;
  }
  return { relationship: model.relationships.find((r) => r.id === rel.id) ?? rel, note };
}

export function deleteRelationship(model: DataModel, relId: Id): void {
  const i = model.relationships.findIndex((r) => r.id === relId);
  if (i < 0) return;
  const r = model.relationships[i];
  const pairs = r.pairs.map((p) => ({ ...p }));
  const childId = r.childId;
  model.relationships.splice(i, 1);
  for (const s of model.submodels) if (s.bends) delete s.bends[relId];
  const child = findEntity(model, childId);
  if (child) {
    for (const p of pairs) {
      if (p.migrated && pairUsers(model, childId, p.childAttrId).length === 0) removeAttr(child, p.childAttrId);
    }
  }
  syncForeignKeys(model);
}

export interface RelPatch {
  name?: string;
  type?: RelType;
  optional?: boolean;
  cardinality?: Cardinality;
  verbPhrase?: string;
  inversePhrase?: string;
  onDelete?: Relationship['onDelete'];
  onUpdate?: Relationship['onUpdate'];
  definition?: string;
  embedded?: boolean;
}

/** Returns an explanatory note when the requested type could not be applied. */
export function updateRelationship(model: DataModel, relId: Id, patch: RelPatch): string | undefined {
  const r = model.relationships.find((x) => x.id === relId);
  if (!r) return undefined;
  let note: string | undefined;
  const { type, ...rest } = patch;
  Object.assign(r, rest);
  if (type && type !== r.type) {
    if (type === 'identifying' && wouldCycle(model, r.parentId, r.childId, r.id)) {
      note = 'Identifying would create a key cycle; type left unchanged.';
    } else if (type === 'many-to-many' && model.kind === 'physical') {
      note = 'Many-to-many relationships exist only in logical models.';
    } else {
      if (r.type === 'identifying') {
        // Leaving identifying: migrated key attributes stop being part of the child key.
        const child = findEntity(model, r.childId);
        for (const p of r.pairs) {
          const others = pairUsers(model, r.childId, p.childAttrId, r.id).some((u) => u.type === 'identifying');
          const a = child?.attributes.find((x) => x.id === p.childAttrId);
          if (a && p.migrated && !others) a.isPK = false;
        }
      }
      r.type = type;
    }
  }
  if (r.type !== 'non-identifying') r.optional = false;
  if (r.parentId === r.childId && r.type === 'non-identifying') r.optional = true;
  if (!r.embedded || r.type === 'many-to-many' || r.parentId === r.childId) delete r.embedded;
  syncForeignKeys(model);
  return note;
}

export function deleteEntities(model: DataModel, ids: Id[]): void {
  const kill = new Set(ids);
  for (const r of model.relationships.filter((x) => kill.has(x.parentId) || kill.has(x.childId))) {
    deleteRelationship(model, r.id);
  }
  model.entities = model.entities.filter((e) => !kill.has(e.id));
  for (const r of model.roles ?? []) r.privileges = r.privileges.filter((p) => !kill.has(p.entityId));
  for (const g of model.groups ?? []) g.entityIds = g.entityIds.filter((id) => !kill.has(id));
  for (const s of model.submodels) {
    s.entityIds = s.entityIds.filter((id) => !kill.has(id));
    for (const id of ids) delete s.positions[id];
  }
  syncForeignKeys(model);
}

/** Replaces an entity with an edited copy (same id) and re-syncs keys. */
export function replaceEntity(model: DataModel, updated: Entity): void {
  const i = model.entities.findIndex((e) => e.id === updated.id);
  if (i < 0) return;
  const before = model.entities[i];
  const oldNames = new Map(before.attributes.map((a) => [a.id, a.name]));
  const others = model.entities.filter((e) => e.id !== updated.id).map((e) => e.name);
  // `updated` may be frozen (it comes from editor state); clone so key sync can mutate it.
  const next: Entity = { ...clone(updated), name: uniqueName(updated.name.trim() || before.name, others, '_') };
  model.entities[i] = next;
  const parentAttr = (parentId: Id, attrId: Id) => findEntity(model, parentId)?.attributes.find((a) => a.id === attrId);
  for (const r of model.relationships) {
    if (r.childId !== next.id) continue;
    for (const p of r.pairs) {
      const a = next.attributes.find((x) => x.id === p.childAttrId);
      if (!a) continue;
      if (oldNames.get(a.id) !== a.name) p.roleNamed = a.name !== parentAttr(r.parentId, p.parentAttrId)?.name;
    }
  }
  syncForeignKeys(model);
}

export function duplicateEntities(model: DataModel, submodelId: Id, ids: Id[]): Id[] {
  const sub = model.submodels.find((s) => s.id === submodelId) ?? mainSubmodel(model);
  const main = mainSubmodel(model);
  const created: Id[] = [];
  for (const id of ids) {
    const src = findEntity(model, id);
    if (!src) continue;
    const attrMap = new Map<Id, Id>();
    const copy: Entity = {
      ...src,
      id: uid(),
      name: uniqueName(`${src.name}_copy`, model.entities.map((e) => e.name), '_'),
      sourceId: undefined,
      attributes: src.attributes.map((a) => {
        const na = { ...a, id: uid(), sourceId: undefined };
        attrMap.set(a.id, na.id);
        return na;
      }),
      indexes: remapIndexes(src.indexes, attrMap),
      checks: remapChecks(src.checks, attrMap),
    };
    model.entities.push(copy);
    const p = sub.positions[id] ?? main.positions[id] ?? { x: 0, y: 0 };
    const np = { x: p.x + 30, y: p.y + 30 };
    main.positions[copy.id] = { ...np };
    if (!sub.isMain) {
      sub.entityIds.push(copy.id);
      sub.positions[copy.id] = { ...np };
    }
    created.push(copy.id);
  }
  return created;
}

export function addSubmodel(model: DataModel, name: string, entityIds: Id[]): Submodel {
  const main = mainSubmodel(model);
  const sub: Submodel = {
    id: uid(),
    name: uniqueName(name.trim() || 'Submodel', model.submodels.map((s) => s.name), ' '),
    isMain: false,
    entityIds: [...entityIds],
    positions: {},
  };
  for (const id of entityIds) sub.positions[id] = { ...(main.positions[id] ?? { x: 0, y: 0 }) };
  model.submodels.push(sub);
  return sub;
}

export function setSubmodelEntities(model: DataModel, submodelId: Id, name: string, entityIds: Id[]): void {
  const sub = model.submodels.find((s) => s.id === submodelId);
  if (!sub || sub.isMain) return;
  const main = mainSubmodel(model);
  sub.name = name.trim() || sub.name;
  const keep = new Set(entityIds);
  for (const id of Object.keys(sub.positions)) if (!keep.has(id)) delete sub.positions[id];
  for (const id of entityIds) if (!sub.positions[id]) sub.positions[id] = { ...(main.positions[id] ?? { x: 0, y: 0 }) };
  sub.entityIds = [...entityIds];
}

/** Pushes domain settings to every attribute bound to a domain. */
export function applyDomains(doc: ModelDocument): void {
  const byId = new Map(doc.domains.map((d) => [d.id, d]));
  for (const model of doc.models) {
    const fk = fkAttrIds(model);
    for (const e of model.entities) {
      for (const a of e.attributes) {
        if (!a.domainId) continue;
        const d = byId.get(a.domainId);
        if (!d) {
          a.domainId = undefined;
          continue;
        }
        if (fk.has(a.id)) continue;
        const t = convertType(d, undefined, model.platform);
        a.dataType = t.dataType;
        a.length = t.length;
        a.scale = t.scale;
        if (!a.isPK) a.nullable = d.nullable;
        a.defaultValue = d.defaultValue;
      }
    }
    syncForeignKeys(model);
  }
}

/** Converts every column type of a physical model to another platform. */
export function convertModelPlatform(model: DataModel, platform: Platform): void {
  if (model.kind !== 'physical' || model.platform === platform) return;
  for (const e of model.entities) {
    for (const a of e.attributes) {
      const t = convertType(a, model.platform, platform);
      a.dataType = t.dataType;
      a.length = t.length;
      a.scale = t.scale;
    }
  }
  model.platform = platform;
  syncForeignKeys(model);
}

/** Copies of indexes with new ids and attribute ids translated through `attrMap`. */
export function remapIndexes(indexes: Entity['indexes'], attrMap: Map<Id, Id>): Entity['indexes'] {
  const map = (ids?: Id[]) => ids?.map((x) => attrMap.get(x)).filter((x): x is Id => !!x);
  return indexes
    .map((ix) => {
      const out = { ...ix, id: uid(), attributeIds: map(ix.attributeIds)! };
      if (ix.includeIds) out.includeIds = map(ix.includeIds);
      if (ix.descIds) out.descIds = map(ix.descIds);
      return out;
    })
    .filter((ix) => ix.attributeIds.length > 0);
}

/** Copies of check constraints with new ids; a generated check follows its column. */
export function remapChecks(checks: Entity['checks'], attrMap: Map<Id, Id>): Entity['checks'] {
  if (!checks?.length) return undefined;
  const out = checks
    .map((c) => {
      if (!c.generated) return { ...c, id: uid() };
      const attrId = attrMap.get(c.generated.attrId);
      return attrId ? { ...c, id: uid(), generated: { ...c.generated, attrId } } : null;
    })
    .filter((c): c is NonNullable<typeof c> => !!c);
  return out.length ? out : undefined;
}

// --- Copy and paste between models -------------------------------------------------------------

export interface ClipboardData {
  kind: ModelKind;
  platform?: Platform;
  entities: Entity[];
  /** Relationships whose two ends are both copied. */
  relationships: Relationship[];
  positions: Record<Id, Point>;
}

/** Plain-data copy of the selected entities and of the relationships among them. */
export function copyEntities(model: DataModel, sub: Submodel, ids: Id[]): ClipboardData | null {
  const set = new Set(ids);
  const entities = model.entities.filter((e) => set.has(e.id));
  if (!entities.length) return null;
  const main = mainSubmodel(model);
  const positions: Record<Id, Point> = {};
  for (const e of entities) positions[e.id] = { ...(sub.positions[e.id] ?? main.positions[e.id] ?? { x: 0, y: 0 }) };
  return clone({
    kind: model.kind,
    platform: model.platform,
    entities,
    relationships: model.relationships.filter((r) => set.has(r.parentId) && set.has(r.childId) && !r.clusterId),
    positions,
  });
}

/**
 * Pastes copied entities into `model` with new ids and free names. Data types are converted when
 * the model is of another kind or platform. Many-to-many relationships are dropped when pasting
 * into a physical model (it has none). The copies' top-left corner lands at `at`. Returns the new ids.
 */
export function pasteEntities(model: DataModel, submodelId: Id, data: ClipboardData, at: Point): { ids: Id[]; notes: string[] } {
  const notes: string[] = [];
  const from = data.kind === 'physical' ? data.platform : undefined;
  const to = model.kind === 'physical' ? model.platform : undefined;
  const convert = from !== to || data.kind !== model.kind;
  const sep = model.kind === 'physical' ? '_' : ' ';
  const entityMap = new Map<Id, Id>();
  const attrMap = new Map<Id, Id>();
  const created: Entity[] = [];
  for (const src of clone(data.entities)) {
    const ne: Entity = {
      ...src,
      id: uid(),
      name: uniqueName(src.name, [...model.entities.map((e) => e.name), ...created.map((e) => e.name)], sep),
      sourceId: undefined,
      attributes: src.attributes.map((a) => {
        const na = { ...a, id: uid(), sourceId: undefined };
        if (convert) {
          const t = convertType(a, from, to);
          na.dataType = t.dataType;
          na.length = t.length;
          na.scale = t.scale;
        }
        if (model.kind !== 'physical') delete na.identity;
        attrMap.set(a.id, na.id);
        return na;
      }),
      indexes: [],
    };
    ne.indexes = remapIndexes(src.indexes, attrMap);
    ne.checks = remapChecks(src.checks, attrMap);
    if (model.kind !== 'physical') delete ne.storage;
    entityMap.set(src.id, ne.id);
    created.push(ne);
  }
  model.entities.push(...created);
  for (const r of clone(data.relationships)) {
    if (r.type === 'many-to-many' && model.kind === 'physical') {
      notes.push(`Many-to-many relationship ${r.name} was not pasted: physical models resolve it with an associative table.`);
      continue;
    }
    model.relationships.push({
      ...r,
      id: uid(),
      name: uniqueName(r.name, model.relationships.map((x) => x.name), '_'),
      parentId: entityMap.get(r.parentId)!,
      childId: entityMap.get(r.childId)!,
      sourceId: undefined,
      clusterId: undefined,
      pairs: r.pairs.map((p) => ({ ...p, parentAttrId: attrMap.get(p.parentAttrId)!, childAttrId: attrMap.get(p.childAttrId)! })),
    });
  }
  const pts = Object.values(data.positions);
  const minX = pts.length ? Math.min(...pts.map((p) => p.x)) : 0;
  const minY = pts.length ? Math.min(...pts.map((p) => p.y)) : 0;
  const main = mainSubmodel(model);
  const sub = model.submodels.find((s) => s.id === submodelId) ?? main;
  for (const [oldId, newId] of entityMap) {
    const p = data.positions[oldId] ?? { x: minX, y: minY };
    const np = { x: Math.round(p.x - minX + at.x), y: Math.round(p.y - minY + at.y) };
    main.positions[newId] = np;
    if (!sub.isMain) {
      sub.entityIds.push(newId);
      sub.positions[newId] = { ...np };
    }
  }
  syncForeignKeys(model);
  return { ids: [...entityMap.values()], notes };
}
