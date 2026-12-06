import type { Id, Mapping, ModelDocument } from './types';

// Lineage and impact analysis. Two kinds of edges connect objects across models:
// generation links (a physical table generated from a logical entity) and documented
// source-to-target mappings. Both are followed, in either direction, to any depth.

export interface NodeRef {
  modelId: Id;
  entityId: Id;
}

export interface LineageEdge {
  from: NodeRef;
  to: NodeRef;
  via: 'generated' | 'mapping';
  /** Column-level detail and transformation, for mappings. */
  detail?: string;
}

export interface LineageStep {
  node: NodeRef;
  depth: number;
  label: string;
  via: LineageEdge['via'];
  detail?: string;
}

const key = (n: NodeRef): string => `${n.modelId}/${n.entityId}`;

export function nodeLabel(doc: ModelDocument, n: NodeRef, attrId?: Id): string {
  const model = doc.models.find((m) => m.id === n.modelId);
  const entity = model?.entities.find((e) => e.id === n.entityId);
  const attr = attrId ? entity?.attributes.find((a) => a.id === attrId) : undefined;
  return `${model?.name ?? '?'} / ${entity?.name ?? '?'}${attr ? '.' + attr.name : ''}`;
}

/** Mappings whose two ends still exist. */
export function validMappings(doc: ModelDocument): Mapping[] {
  const has = (modelId: Id, entityId: Id, attrId?: Id) => {
    const e = doc.models.find((m) => m.id === modelId)?.entities.find((x) => x.id === entityId);
    return !!e && (!attrId || e.attributes.some((a) => a.id === attrId));
  };
  return doc.mappings.filter(
    (m) => has(m.sourceModelId, m.sourceEntityId, m.sourceAttrId) && has(m.targetModelId, m.targetEntityId, m.targetAttrId),
  );
}

export function lineageEdges(doc: ModelDocument): LineageEdge[] {
  const edges: LineageEdge[] = [];
  const live = doc.models.filter((m) => !m.baselineOf);
  const owner = new Map<Id, NodeRef>();
  for (const m of live) for (const e of m.entities) if (!owner.has(e.id)) owner.set(e.id, { modelId: m.id, entityId: e.id });
  for (const m of live) {
    for (const e of m.entities) {
      const src = e.sourceId ? owner.get(e.sourceId) : undefined;
      if (src && src.modelId !== m.id) edges.push({ from: src, to: { modelId: m.id, entityId: e.id }, via: 'generated' });
    }
  }
  for (const mp of validMappings(doc)) {
    const from = { modelId: mp.sourceModelId, entityId: mp.sourceEntityId };
    const to = { modelId: mp.targetModelId, entityId: mp.targetEntityId };
    const attr = (n: NodeRef, id?: Id) =>
      id ? doc.models.find((m) => m.id === n.modelId)?.entities.find((e) => e.id === n.entityId)?.attributes.find((a) => a.id === id)?.name : undefined;
    const cols = [attr(from, mp.sourceAttrId), attr(to, mp.targetAttrId)];
    const detail = [cols[0] || cols[1] ? `${cols[0] ?? '*'} -> ${cols[1] ?? '*'}` : '', mp.expression ?? ''].filter(Boolean).join(': ');
    edges.push({ from, to, via: 'mapping', detail: detail || undefined });
  }
  return edges;
}

/** Everything upstream (where the data comes from) or downstream (what is affected) of an entity. */
export function traceLineage(doc: ModelDocument, start: NodeRef, direction: 'upstream' | 'downstream', maxDepth = 8): LineageStep[] {
  const edges = lineageEdges(doc);
  const seen = new Set([key(start)]);
  const steps: LineageStep[] = [];
  let frontier = [start];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: NodeRef[] = [];
    for (const node of frontier) {
      for (const e of edges) {
        const [here, there] = direction === 'upstream' ? [e.to, e.from] : [e.from, e.to];
        if (key(here) !== key(node)) continue;
        steps.push({ node: there, depth, label: nodeLabel(doc, there), via: e.via, detail: e.detail });
        if (!seen.has(key(there))) {
          seen.add(key(there));
          next.push(there);
        }
      }
    }
    frontier = next;
  }
  return steps;
}

export interface Usage {
  kind: 'relationship' | 'submodel' | 'view' | 'domain' | 'term' | 'index';
  label: string;
}

/** Objects inside the same model that depend on, or refer to, an entity ("where used"). */
export function whereUsed(doc: ModelDocument, ref: NodeRef): Usage[] {
  const model = doc.models.find((m) => m.id === ref.modelId);
  const entity = model?.entities.find((e) => e.id === ref.entityId);
  if (!model || !entity) return [];
  const out: Usage[] = [];
  const name = (id: Id) => model.entities.find((e) => e.id === id)?.name ?? '?';
  for (const r of model.relationships) {
    if (r.parentId === entity.id && r.childId !== entity.id) out.push({ kind: 'relationship', label: `Child ${name(r.childId)} references it through ${r.name}` });
    if (r.childId === entity.id && r.parentId !== entity.id) out.push({ kind: 'relationship', label: `Depends on parent ${name(r.parentId)} through ${r.name}` });
    if (r.childId === entity.id && r.parentId === entity.id) out.push({ kind: 'relationship', label: `References itself through ${r.name}` });
  }
  for (const s of model.submodels) if (!s.isMain && s.entityIds.includes(entity.id)) out.push({ kind: 'submodel', label: `Shown on submodel ${s.name}` });
  const word = new RegExp(`(^|[^A-Za-z0-9_])${entity.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z0-9_]|$)`, 'i');
  for (const v of model.entities) if (v.kind === 'view' && v.id !== entity.id && word.test(v.viewSql ?? '')) out.push({ kind: 'view', label: `View ${v.name} mentions it in its SQL` });
  for (const ix of entity.indexes) out.push({ kind: 'index', label: `Index ${ix.name}` });
  const domainIds = new Set(entity.attributes.map((a) => a.domainId).filter(Boolean));
  for (const d of doc.domains) if (domainIds.has(d.id)) out.push({ kind: 'domain', label: `Uses domain ${d.name}` });
  const termIds = new Set([entity.termId, ...entity.attributes.map((a) => a.termId)].filter(Boolean));
  for (const t of doc.glossary) if (termIds.has(t.id)) out.push({ kind: 'term', label: `Bound to glossary term ${t.name}` });
  return out;
}

/** Every model object bound to a glossary term. */
export function termUsage(doc: ModelDocument, termId: Id): string[] {
  const out: string[] = [];
  for (const m of doc.models) {
    if (m.baselineOf) continue;
    for (const e of m.entities) {
      if (e.termId === termId) out.push(`${m.name} / ${e.name}`);
      for (const a of e.attributes) if (a.termId === termId) out.push(`${m.name} / ${e.name}.${a.name}`);
    }
  }
  return out;
}

export interface GraphNode {
  key: string;
  ref: NodeRef;
  label: string;
  modelName: string;
  /** Layer (column) from the sources on the left to the final targets on the right, and position inside it. */
  col: number;
  row: number;
}
export interface GraphEdge {
  from: string;
  to: string;
  via: LineageEdge['via'];
  /** Number of column-level mappings folded into this edge, and their details. */
  count: number;
  details: string[];
}
export interface LineageGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  cols: number;
  rows: number;
}

/**
 * Lineage as a layered graph for drawing. With `focus`, only what is upstream or downstream of
 * that entity is kept. Cycles are tolerated: an edge that would close one does not move layers.
 */
export function lineageGraph(doc: ModelDocument, focus?: NodeRef): LineageGraph {
  const merged = new Map<string, GraphEdge>();
  const refs = new Map<string, NodeRef>();
  for (const e of lineageEdges(doc)) {
    const from = key(e.from);
    const to = key(e.to);
    if (from === to) continue;
    refs.set(from, e.from);
    refs.set(to, e.to);
    const id = `${from}>${to}>${e.via}`;
    const edge = merged.get(id) ?? { from, to, via: e.via, count: 0, details: [] };
    edge.count++;
    if (e.detail && edge.details.length < 50) edge.details.push(e.detail);
    merged.set(id, edge);
  }
  let edges = [...merged.values()];
  if (focus) {
    const keep = new Set([key(focus)]);
    for (const direction of ['upstream', 'downstream'] as const) {
      let frontier = [key(focus)];
      const seen = new Set(frontier);
      while (frontier.length) {
        const next: string[] = [];
        for (const k of frontier) {
          for (const e of edges) {
            const [here, there] = direction === 'upstream' ? [e.to, e.from] : [e.from, e.to];
            if (here === k && !seen.has(there)) {
              seen.add(there);
              keep.add(there);
              next.push(there);
            }
          }
        }
        frontier = next;
      }
    }
    edges = edges.filter((e) => keep.has(e.from) && keep.has(e.to));
    refs.set(key(focus), focus);
    for (const k of [...refs.keys()]) if (!keep.has(k)) refs.delete(k);
  }
  const keys = [...refs.keys()].filter((k) => edges.some((e) => e.from === k || e.to === k) || (focus && k === key(focus)));
  // Longest-path layering, bounded so that a cycle cannot loop forever.
  const col = new Map(keys.map((k) => [k, 0]));
  for (let pass = 0; pass < keys.length; pass++) {
    let moved = false;
    for (const e of edges) {
      const want = (col.get(e.from) ?? 0) + 1;
      if (want > (col.get(e.to) ?? 0) && want <= keys.length) {
        col.set(e.to, want);
        moved = true;
      }
    }
    if (!moved) break;
  }
  const labelOf = (k: string) => {
    const ref = refs.get(k)!;
    const model = doc.models.find((m) => m.id === ref.modelId);
    return { label: model?.entities.find((e) => e.id === ref.entityId)?.name ?? '?', modelName: model?.name ?? '?' };
  };
  const layers = new Map<number, string[]>();
  for (const k of keys) layers.set(col.get(k)!, [...(layers.get(col.get(k)!) ?? []), k]);
  const row = new Map<string, number>();
  const sorted = [...layers.keys()].sort((a, b) => a - b);
  for (const c of sorted) {
    const list = layers.get(c)!;
    // Order by the average row of the nodes feeding each node: fewer crossings.
    const weight = (k: string) => {
      const ins = edges.filter((e) => e.to === k && row.has(e.from)).map((e) => row.get(e.from)!);
      return ins.length ? ins.reduce((a, b) => a + b, 0) / ins.length : Number.MAX_SAFE_INTEGER;
    };
    const order = list
      .map((k) => ({ k, w: weight(k), ...labelOf(k) }))
      .sort((a, b) => a.w - b.w || a.modelName.localeCompare(b.modelName) || a.label.localeCompare(b.label));
    order.forEach((o, i) => row.set(o.k, i));
  }
  const nodes = keys.map((k) => ({ key: k, ref: refs.get(k)!, ...labelOf(k), col: col.get(k)!, row: row.get(k)! }));
  return {
    nodes,
    edges,
    cols: nodes.length ? Math.max(...nodes.map((n) => n.col)) + 1 : 0,
    rows: nodes.length ? Math.max(...nodes.map((n) => n.row)) + 1 : 0,
  };
}
