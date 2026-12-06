import type { DataModel, Entity, Id, ModelDocument, ModelKind, Platform, Relationship } from './types';
import { convertType } from './datatypes';
import { DEFAULT_DISPLAY, findFreeSpot, intersects, layoutEntities, measureEntity, type Rect } from './layout';
import { createModel, fkAttrIds, mainSubmodel, submodelEntities, syncForeignKeys } from './model';
import { applyNaming, logicalName } from './naming';
import { applyDomainChecks } from './patterns';
import { applySubtypeStrategy, type SubtypeStrategy } from './subtypes';
import { clone, uid, NameSet, uniqueName } from './util';

/**
 * Derives a new model from an existing one:
 * logical -> physical (naming standards, platform types, many-to-many resolved into
 * associative tables), physical -> physical (other platform) or physical -> logical.
 * Every generated object keeps a link (sourceId) to the object it came from.
 */
export interface DeriveOptions {
  /** How subtype clusters become tables (physical targets only). Default: one table per entity. */
  subtypes?: SubtypeStrategy;
  /** Receives explanations of anything that could not be carried over. */
  notes?: string[];
}

const fill = (template: string, values: Record<string, string>): string =>
  template.replace(/\{(\w+)\}/g, (m, key: string) => values[key] ?? m);

export function deriveModel(
  doc: ModelDocument, source: DataModel, kind: ModelKind, platform: Platform | undefined, name: string, options: DeriveOptions = {},
): DataModel {
  let src = source;
  let origin = new Map<Id, Id>();
  if (kind === 'physical' && source.clusters?.length && options.subtypes && options.subtypes !== 'tables') {
    src = clone(source);
    const res = applySubtypeStrategy(src, options.subtypes);
    origin = res.origin;
    options.notes?.push(...res.notes);
  }
  const ns = doc.naming;
  const target = createModel(kind, name, platform);
  const targetPlatform = target.platform;
  target.notation = src.notation;
  target.sourceModelId = source.id;
  const toPhysicalNames = src.kind !== 'physical' && kind === 'physical';
  const toLogicalNames = src.kind === 'physical' && kind !== 'physical';
  const rename = (n: string) => (toPhysicalNames ? applyNaming(n, ns) : toLogicalNames ? logicalName(n, ns) : n);
  const tableName = (n: string) => (toPhysicalNames && ns.tablePrefix ? ns.tablePrefix + rename(n) : rename(n));
  const eMap = new Map<Id, Id>();
  const aMap = new Map<Id, Id>();
  const tableNames = new NameSet();

  for (const e of src.entities) {
    const colNames: string[] = [];
    const ne: Entity = {
      id: uid(),
      kind: e.kind,
      name: tableNames.take(tableName(e.name), '_'),
      schema: e.schema,
      storage: kind === 'physical' ? e.storage : undefined,
      definition: e.definition,
      note: e.note,
      viewSql: e.viewSql,
      color: e.color,
      role: e.role,
      tags: e.tags ? [...e.tags] : undefined,
      termId: e.termId,
      owner: e.owner,
      steward: e.steward,
      scd: e.scd,
      retention: e.retention,
      props: e.props ? { ...e.props } : undefined,
      // Checks generated from domains are regenerated for the target below.
      checks: e.checks?.some((c) => !c.generated) ? e.checks.filter((c) => !c.generated).map((c) => ({ ...c, id: uid() })) : undefined,
      sourceId: e.id,
      attributes: e.attributes.map((a) => {
        const t = convertType(a, src.platform, targetPlatform);
        const na = {
          ...a,
          id: uid(),
          name: uniqueName(rename(a.name), colNames, '_'),
          dataType: t.dataType,
          length: t.length,
          scale: t.scale,
          identity: kind === 'physical' ? a.identity : undefined,
          tags: a.tags ? [...a.tags] : undefined,
          props: a.props ? { ...a.props } : undefined,
          sourceId: origin.get(a.id) ?? a.id,
        };
        colNames.push(na.name);
        aMap.set(a.id, na.id);
        return na;
      }),
      indexes: [],
    };
    if (toPhysicalNames && ns.pkTemplate) ne.pkName = fill(ns.pkTemplate, { table: ne.name });
    ne.indexes = e.indexes.map((ix) => ({
      id: uid(),
      name: toPhysicalNames && ns.ixTemplate
        ? fill(ns.ixTemplate, { table: ne.name, columns: ix.attributeIds.map((x) => ne.attributes.find((a) => a.sourceId === (origin.get(x) ?? x))?.name ?? '').filter(Boolean).join('_') })
        : rename(ix.name),
      unique: ix.unique,
      attributeIds: ix.attributeIds.map((x) => aMap.get(x)!).filter(Boolean),
      ...(ix.kind ? { kind: ix.kind } : {}),
      ...(ix.where ? { where: ix.where } : {}),
      ...(ix.includeIds?.length ? { includeIds: ix.includeIds.map((x) => aMap.get(x)!).filter(Boolean) } : {}),
      ...(ix.descIds?.length ? { descIds: ix.descIds.map((x) => aMap.get(x)!).filter(Boolean) } : {}),
    }));
    eMap.set(e.id, ne.id);
    target.entities.push(ne);
  }

  target.submodels = src.submodels.map((s) => {
    const positions: Record<Id, { x: number; y: number }> = {};
    for (const [id, p] of Object.entries(s.positions)) {
      const nid = eMap.get(id);
      if (nid) positions[nid] = { x: p.x, y: p.y };
    }
    return {
      id: uid(),
      name: s.name,
      isMain: s.isMain,
      entityIds: s.entityIds.map((id) => eMap.get(id)!).filter(Boolean),
      positions,
      ...(s.notes?.length ? { notes: s.notes.map((n) => ({ ...n, id: uid() })) } : {}),
    };
  });

  const assocs: { id: Id; parentId: Id; childId: Id }[] = [];
  const relNames = new NameSet();
  const pushRel = (r: Relationship) => {
    r.name = relNames.take(r.name, '_');
    target.relationships.push(r);
  };
  for (const r of src.relationships) {
    const parentId = eMap.get(r.parentId);
    const childId = eMap.get(r.childId);
    if (!parentId || !childId) continue;
    if (r.type === 'many-to-many' && kind === 'physical') {
      const parent = src.entities.find((e) => e.id === r.parentId)!;
      const child = src.entities.find((e) => e.id === r.childId)!;
      const assoc: Entity = {
        id: uid(),
        kind: 'table',
        name: tableNames.take(tableName(`${parent.name} ${child.name}`), '_'),
        attributes: [],
        indexes: [],
        definition: `Associative table resolving the many-to-many relationship "${r.name}".`,
      };
      target.entities.push(assoc);
      assocs.push({ id: assoc.id, parentId, childId });
      src.submodels.forEach((s, i) => {
        const inSub = s.isMain || (s.entityIds.includes(r.parentId) && s.entityIds.includes(r.childId));
        if (!inSub) return;
        const a = s.positions[r.parentId] ?? { x: 0, y: 0 };
        const b = s.positions[r.childId] ?? { x: 0, y: 0 };
        const ts = target.submodels[i];
        ts.positions[assoc.id] = { x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2) + 120 };
        if (!ts.isMain) ts.entityIds.push(assoc.id);
      });
      const mk = (pid: Id, pname: string): Relationship => ({
        id: uid(),
        name: `FK_${assoc.name}_${pname}`,
        parentId: pid,
        childId: assoc.id,
        type: 'identifying',
        optional: false,
        cardinality: 'zero-or-more',
        onDelete: r.onDelete,
        onUpdate: r.onUpdate,
        pairs: [],
        sourceId: r.id,
      });
      pushRel(mk(parentId, target.entities.find((e) => e.id === parentId)!.name));
      pushRel(mk(childId, target.entities.find((e) => e.id === childId)!.name));
      continue;
    }
    const nameOf = (id: Id) => target.entities.find((e) => e.id === id)?.name ?? '';
    pushRel({
      ...r,
      id: uid(),
      clusterId: undefined,
      name: toPhysicalNames ? (ns.fkTemplate ? fill(ns.fkTemplate, { child: nameOf(childId), parent: nameOf(parentId) }) : rename(r.name)) : r.name,
      parentId,
      childId,
      sourceId: r.id,
      pairs: r.pairs
        .map((p) => ({ ...p, parentAttrId: aMap.get(p.parentAttrId)!, childAttrId: aMap.get(p.childAttrId)! }))
        .filter((p) => p.parentAttrId && p.childAttrId),
    });
  }
  // Clusters survive between conceptual and logical models; a physical model has only tables.
  if (kind !== 'physical' && src.clusters?.length) {
    target.clusters = [];
    for (const c of src.clusters) {
      const supertypeId = eMap.get(c.supertypeId);
      if (!supertypeId) continue;
      const nc = { id: uid(), supertypeId, complete: c.complete, exclusive: c.exclusive, discriminatorAttrId: c.discriminatorAttrId ? aMap.get(c.discriminatorAttrId) : undefined };
      target.clusters.push(nc);
      for (const r of target.relationships) if (src.relationships.find((x) => x.id === r.sourceId)?.clusterId === c.id) r.clusterId = nc.id;
    }
  }
  if (!mainSubmodel(target)) throw new Error('derived model has no main submodel');
  syncForeignKeys(target);
  // Reference values of domains become CHECK ... IN (...) where the platform has check constraints.
  applyDomainChecks(target, doc.domains);

  // Diagram clean-up. Physical names and types are usually wider than logical ones, and
  // associative tables are new: place those in free space, and if boxes still overlap,
  // lay the diagram out again.
  const fk = fkAttrIds(target);
  const assocIds = new Set(assocs.map((a) => a.id));
  for (const sub of target.submodels) {
    const members = submodelEntities(target, sub);
    const rectOf = (e: Entity): Rect => {
      const l = measureEntity(e, fk, DEFAULT_DISPLAY);
      const p = sub.positions[e.id] ?? { x: 0, y: 0 };
      return { x: p.x, y: p.y, w: l.w, h: l.h };
    };
    const placed = new Map<Id, Rect>();
    for (const e of members) if (!assocIds.has(e.id)) placed.set(e.id, rectOf(e));
    for (const a of assocs) {
      const e = members.find((m) => m.id === a.id);
      const pr = placed.get(a.parentId);
      const cr = placed.get(a.childId);
      if (!e || !pr || !cr) continue;
      const size = rectOf(e);
      const start = {
        x: (pr.x + pr.w / 2 + cr.x + cr.w / 2) / 2 - size.w / 2,
        y: (pr.y + pr.h / 2 + cr.y + cr.h / 2) / 2 - size.h / 2,
      };
      const spot = findFreeSpot([...placed.values()], size.w, size.h, start);
      sub.positions[e.id] = spot;
      placed.set(e.id, { ...size, x: spot.x, y: spot.y });
    }
    const rects = members.map(rectOf);
    let overlap = false;
    for (let i = 0; i < rects.length && !overlap; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        if (intersects({ x: rects[i].x - 10, y: rects[i].y - 10, w: rects[i].w + 20, h: rects[i].h + 20 }, rects[j])) {
          overlap = true;
          break;
        }
      }
    }
    if (overlap) {
      const ids = new Set(members.map((m) => m.id));
      const pos = layoutEntities(members, target.relationships.filter((r) => ids.has(r.parentId) && ids.has(r.childId)), fk);
      for (const e of members) sub.positions[e.id] = pos[e.id];
    }
  }
  return target;
}
