import type { DataModel, Entity, Id, Relationship, SubtypeCluster } from './types';
import { findEntity, syncForeignKeys, wouldCycle } from './model';
import { uid, uniqueName } from './util';

/** How supertype/subtype clusters become tables. */
export type SubtypeStrategy = 'tables' | 'rollup' | 'rolldown';

export const clusterMembers = (model: DataModel, clusterId: Id): Relationship[] =>
  model.relationships.filter((r) => r.clusterId === clusterId);

/**
 * Makes `subtypeId` a subtype of `supertypeId`: an identifying, one-to-zero-or-one relationship
 * that belongs to a cluster. Reuses the supertype's first cluster unless `clusterId` is given.
 */
export function addSubtype(model: DataModel, supertypeId: Id, subtypeId: Id, clusterId?: Id): { cluster: SubtypeCluster | null; note?: string } {
  const sup = findEntity(model, supertypeId);
  const sub = findEntity(model, subtypeId);
  if (!sup || !sub || sup.kind !== 'table' || sub.kind !== 'table') return { cluster: null, note: 'Pick two entities.' };
  if (model.kind === 'physical') return { cluster: null, note: 'Subtype clusters exist in conceptual and logical models; physical models hold the resulting tables.' };
  if (supertypeId === subtypeId) return { cluster: null, note: 'An entity cannot be its own subtype.' };
  if (model.relationships.some((r) => r.clusterId && r.parentId === supertypeId && r.childId === subtypeId)) {
    return { cluster: null, note: `${sub.name} is already a subtype of ${sup.name}.` };
  }
  if (wouldCycle(model, supertypeId, subtypeId)) return { cluster: null, note: 'That would make an entity its own ancestor.' };
  model.clusters ??= [];
  let cluster = model.clusters.find((c) => (clusterId ? c.id === clusterId : c.supertypeId === supertypeId));
  if (!cluster) {
    cluster = { id: uid(), supertypeId, complete: false, exclusive: true };
    model.clusters.push(cluster);
  }
  model.relationships.push({
    id: uid(),
    name: uniqueName(`${sup.name} is a ${sub.name}`, model.relationships.map((r) => r.name), ' '),
    parentId: supertypeId,
    childId: subtypeId,
    type: 'identifying',
    optional: false,
    cardinality: 'zero-or-one',
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
    pairs: [],
    clusterId: cluster.id,
  });
  syncForeignKeys(model);
  const note = sup.attributes.some((a) => a.isPK) ? undefined : `${sup.name} has no primary key yet; subtypes inherit it once it has one.`;
  return { cluster: model.clusters.find((c) => c.id === cluster!.id) ?? cluster, note };
}

export function deleteCluster(model: DataModel, clusterId: Id): void {
  for (const r of model.relationships) if (r.clusterId === clusterId) r.clusterId = undefined;
  model.clusters = (model.clusters ?? []).filter((c) => c.id !== clusterId);
  syncForeignKeys(model);
}

export interface StrategyResult {
  /** Attribute copies made by roll-down: new attribute id -> the supertype attribute it came from. */
  origin: Map<Id, Id>;
  notes: string[];
}

/**
 * Rewrites a model so that its subtype clusters are gone, ready to become tables:
 *  - rollup: one table per cluster. Subtype attributes move into the supertype as nullable
 *    columns, a discriminator tells the rows apart, relationships are re-pointed.
 *  - rolldown: one table per subtype. Supertype attributes are copied into every subtype and the
 *    supertype disappears. Only done for complete clusters (otherwise rows would have no home).
 * Mutates `model`; pass a copy.
 */
export function applySubtypeStrategy(model: DataModel, strategy: SubtypeStrategy): StrategyResult {
  const result: StrategyResult = { origin: new Map(), notes: [] };
  if (strategy === 'tables' || !model.clusters?.length) return result;
  const entity = (id: Id): Entity | undefined => model.entities.find((e) => e.id === id);
  const removeEntity = (id: Id) => {
    model.entities = model.entities.filter((e) => e.id !== id);
    for (const s of model.submodels) {
      s.entityIds = s.entityIds.filter((x) => x !== id);
      delete s.positions[id];
    }
  };
  const isSupertype = (id: Id) => (model.clusters ?? []).some((c) => c.supertypeId === id);

  for (let guard = 0; guard < 1000 && model.clusters.length; guard++) {
    // rollup works bottom-up (leaf clusters first), rolldown top-down (root clusters first)
    const members = (c: SubtypeCluster) => clusterMembers(model, c.id);
    const cluster =
      strategy === 'rollup'
        ? model.clusters.find((c) => members(c).every((r) => !isSupertype(r.childId))) ?? model.clusters[0]
        : model.clusters.find((c) => !model.relationships.some((r) => r.clusterId && r.childId === c.supertypeId)) ?? model.clusters[0];
    const sup = entity(cluster.supertypeId);
    const rels = members(cluster);
    const drop = () => {
      model.clusters = model.clusters!.filter((c) => c.id !== cluster.id);
    };
    if (!sup || !rels.length) {
      drop();
      continue;
    }

    if (strategy === 'rollup') {
      if (!sup.attributes.some((a) => a.id === cluster.discriminatorAttrId)) {
        sup.attributes.push({
          id: uid(), name: uniqueName(`${sup.name} Type`, sup.attributes.map((a) => a.name), ' '), dataType: 'VARCHAR', length: 30,
          nullable: !cluster.complete, isPK: false, definition: `Discriminator: which subtype of ${sup.name} the row is.`,
        });
      }
      for (const r of rels) {
        const sub = entity(r.childId);
        if (!sub) continue;
        const toParent = new Map(r.pairs.map((p) => [p.childAttrId, p.parentAttrId]));
        for (const a of sub.attributes) {
          if (toParent.has(a.id)) continue;
          const taken = sup.attributes.map((x) => x.name);
          const clash = taken.some((n) => n.toLowerCase() === a.name.toLowerCase());
          sup.attributes.push({ ...a, name: uniqueName(clash ? `${sub.name} ${a.name}` : a.name, taken, ' '), isPK: false, nullable: true });
        }
        for (const x of model.relationships) {
          if (x.id === r.id) continue;
          if (x.parentId === sub.id) {
            x.parentId = sup.id;
            for (const p of x.pairs) p.parentAttrId = toParent.get(p.parentAttrId) ?? p.parentAttrId;
          }
          if (x.childId === sub.id) {
            x.childId = sup.id;
            if (x.type === 'identifying') x.type = 'non-identifying';
            if (x.type === 'non-identifying') x.optional = true;
            x.clusterId = undefined;
            for (const p of x.pairs) p.childAttrId = toParent.get(p.childAttrId) ?? p.childAttrId;
          }
        }
        for (const ix of sub.indexes) sup.indexes.push({
          ...ix, unique: false, attributeIds: ix.attributeIds.map((x) => toParent.get(x) ?? x),
          ...(ix.includeIds ? { includeIds: ix.includeIds.map((x) => toParent.get(x) ?? x) } : {}),
          ...(ix.descIds ? { descIds: ix.descIds.map((x) => toParent.get(x) ?? x) } : {}),
        });
        model.relationships = model.relationships.filter((x) => x.id !== r.id);
        removeEntity(sub.id);
      }
      drop();
    } else {
      if (!cluster.complete) {
        result.notes.push(`Cluster under ${sup.name} is incomplete, so ${sup.name} stays a table of its own (roll-down would lose rows that are no subtype).`);
        for (const r of rels) r.clusterId = undefined;
        drop();
        continue;
      }
      const inherited = sup.attributes.filter((a) => !a.isPK);
      const supAsChild = model.relationships.filter((x) => x.childId === sup.id && !rels.includes(x) && x.parentId !== sup.id);
      for (const r of rels) {
        const sub = entity(r.childId);
        if (!sub) continue;
        const keyOf = new Map(r.pairs.map((p) => [p.parentAttrId, p.childAttrId]));
        for (const p of r.pairs) p.migrated = false; // the inherited key becomes the subtype's own
        const copyOf = new Map<Id, Id>();
        let at = -1;
        sub.attributes.forEach((a, i) => {
          if (a.isPK) at = i;
        });
        for (const a of inherited) {
          const copy = { ...a, id: uid(), name: uniqueName(a.name, sub.attributes.map((x) => x.name), ' ') };
          sub.attributes.splice(++at, 0, copy);
          copyOf.set(a.id, copy.id);
          result.origin.set(copy.id, a.id);
        }
        for (const x of supAsChild) {
          model.relationships.push({
            ...x,
            id: uid(),
            name: uniqueName(`${x.name} ${sub.name}`, model.relationships.map((y) => y.name), ' '),
            childId: sub.id,
            pairs: x.pairs.map((p) => ({ ...p, migrated: false, childAttrId: copyOf.get(p.childAttrId) ?? keyOf.get(p.childAttrId) ?? p.childAttrId })),
          });
        }
      }
      for (const x of model.relationships.filter((y) => y.parentId === sup.id && !rels.includes(y))) {
        const child = entity(x.childId);
        result.notes.push(`Relationship ${x.name} pointed at ${sup.name}, which no longer exists after roll-down; ${child?.name ?? 'the child'} keeps the columns without a foreign key.`);
        for (const p of x.pairs) p.migrated = false;
      }
      model.relationships = model.relationships.filter((x) => x.parentId !== sup.id && x.childId !== sup.id);
      removeEntity(sup.id);
      drop();
    }
  }
  model.clusters = undefined;
  syncForeignKeys(model);
  return result;
}
