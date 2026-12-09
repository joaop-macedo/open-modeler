// BPMN 2.0 process diagrams: editing operations, layout geometry, modeling rules, the link to
// the CRUD matrix, and BPMN 2.0 XML (with diagram interchange) in both directions.
// Imported XML is untrusted: a small non-validating parser that refuses DOCTYPE and entity
// declarations, with limits on size, depth and element count.
import type {
  BpmnEventDef, BpmnFlow, BpmnFlowKind, BpmnLane, BpmnNode, BpmnNodeKind, BpmnPool, Id, ModelDocument, Point, ProcessDiagram,
} from './types';
import { BPMN_LIMITS } from './types';
import { addProcess, cellOps, normalizeOps, setCell } from './process';
import { uid, uniqueName } from './util';

type Rect = { x: number; y: number; w: number; h: number };
type Group = 'event' | 'activity' | 'gateway' | 'data' | 'artifact';

export const BPMN_META: Record<BpmnNodeKind, { label: string; group: Group; w: number; h: number }> = {
  startEvent: { label: 'Start event', group: 'event', w: 36, h: 36 },
  intermediateEvent: { label: 'Intermediate event', group: 'event', w: 36, h: 36 },
  endEvent: { label: 'End event', group: 'event', w: 36, h: 36 },
  task: { label: 'Task', group: 'activity', w: 110, h: 80 },
  userTask: { label: 'User task', group: 'activity', w: 110, h: 80 },
  serviceTask: { label: 'Service task', group: 'activity', w: 110, h: 80 },
  scriptTask: { label: 'Script task', group: 'activity', w: 110, h: 80 },
  manualTask: { label: 'Manual task', group: 'activity', w: 110, h: 80 },
  businessRuleTask: { label: 'Business rule task', group: 'activity', w: 110, h: 80 },
  sendTask: { label: 'Send task', group: 'activity', w: 110, h: 80 },
  receiveTask: { label: 'Receive task', group: 'activity', w: 110, h: 80 },
  subProcess: { label: 'Sub-process', group: 'activity', w: 120, h: 90 },
  exclusiveGateway: { label: 'Exclusive gateway', group: 'gateway', w: 50, h: 50 },
  parallelGateway: { label: 'Parallel gateway', group: 'gateway', w: 50, h: 50 },
  inclusiveGateway: { label: 'Inclusive gateway', group: 'gateway', w: 50, h: 50 },
  eventBasedGateway: { label: 'Event-based gateway', group: 'gateway', w: 50, h: 50 },
  dataObject: { label: 'Data object', group: 'data', w: 36, h: 50 },
  dataStore: { label: 'Data store', group: 'data', w: 50, h: 50 },
  annotation: { label: 'Text annotation', group: 'artifact', w: 120, h: 50 },
};
export const EVENT_DEF_LABEL: Record<BpmnEventDef, string> = {
  message: 'Message', timer: 'Timer', error: 'Error', signal: 'Signal', escalation: 'Escalation', conditional: 'Conditional',
  terminate: 'Terminate', compensation: 'Compensation',
};
export const FLOW_LABEL: Record<BpmnFlowKind, string> = { sequence: 'Sequence flow', message: 'Message flow', association: 'Association', data: 'Data association' };

export const POOL_HEAD = 30;
export const LANE_HEAD = 30;
export { BPMN_LIMITS };
const MAX_NODES = BPMN_LIMITS.nodes;
const MAX_FLOWS = BPMN_LIMITS.flows;
const MAX_POOLS = BPMN_LIMITS.pools;

export const groupOf = (k: BpmnNodeKind): Group => BPMN_META[k].group;
export const isActivity = (k: BpmnNodeKind): boolean => groupOf(k) === 'activity';
export const isEvent = (k: BpmnNodeKind): boolean => groupOf(k) === 'event';
export const isGateway = (k: BpmnNodeKind): boolean => groupOf(k) === 'gateway';
export const isData = (k: BpmnNodeKind): boolean => groupOf(k) === 'data';
/** Events, activities and gateways: the elements sequence flows connect. */
export const isFlowNode = (k: BpmnNodeKind): boolean => isEvent(k) || isActivity(k) || isGateway(k);
export const isThrowing = (n: BpmnNode): boolean => n.kind === 'endEvent' || (n.kind === 'intermediateEvent' && !!n.throwing);
export const isCatching = (n: BpmnNode): boolean => n.kind === 'startEvent' || (n.kind === 'intermediateEvent' && !n.throwing);

/**
 * Why BPMN does not allow a flow between these ends (undefined when it does). Used by the checks
 * and by the XML export, which leaves such flows out. `s`/`t` are undefined for pools.
 */
export function flowProblem(kind: BpmnFlowKind, s: BpmnNode | undefined, t: BpmnNode | undefined): string | undefined {
  switch (kind) {
    case 'sequence':
      if (!s || !t || !isFlowNode(s.kind) || !isFlowNode(t.kind)) return 'a sequence flow connects events, activities and gateways';
      return undefined;
    case 'message':
      for (const n of [s, t]) if (n && !isActivity(n.kind) && !isEvent(n.kind)) return 'a message flow connects pools, events and activities';
      return undefined;
    case 'association':
      // BPMN lets an association link any two elements; Open Modeler draws them between shapes, not pools.
      if (!s || !t) return 'an association links two elements, not pools';
      return undefined;
    case 'data': {
      if (!s || !t) return 'a data association connects data to an activity or an event';
      const input = isData(s.kind);
      const other = input ? t : s;
      if (isData(other.kind) || !(isActivity(other.kind) || isEvent(other.kind)) || !(input || isData(t.kind))) {
        return 'a data association connects data to an activity or an event';
      }
      if (isEvent(other.kind) && input && !isThrowing(other)) return 'only throwing events take data in';
      if (isEvent(other.kind) && !input && !isCatching(other)) return 'only catching events give data out';
      return undefined;
    }
  }
}

const snap = (v: number) => Math.round(v / 10) * 10 || 0; // never -0
const center = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const inside = (p: Point, r: Rect): boolean => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

// --- Geometry -----------------------------------------------------------------------------------

/** Lane rectangles of a pool, top to bottom. */
export function laneRects(pool: BpmnPool): (Rect & { lane: BpmnLane })[] {
  let y = pool.y;
  return pool.lanes.map((lane) => {
    const r = { x: pool.x + POOL_HEAD, y, w: pool.w - POOL_HEAD, h: lane.h, lane };
    y += lane.h;
    return r;
  });
}

export function poolAt(d: ProcessDiagram, p: Point): BpmnPool | undefined {
  return d.pools.find((pool) => inside(p, pool));
}

export const poolOfNode = (d: ProcessDiagram, n: BpmnNode): BpmnPool | undefined => poolAt(d, center(n));

export function laneOfNode(d: ProcessDiagram, n: BpmnNode): { pool: BpmnPool; lane: BpmnLane } | undefined {
  const pool = poolOfNode(d, n);
  if (!pool) return undefined;
  const c = center(n);
  const hit = laneRects(pool).find((r) => c.y >= r.y && c.y <= r.y + r.h);
  return hit ? { pool, lane: hit.lane } : undefined;
}

export function elementRect(d: ProcessDiagram, id: Id): Rect | undefined {
  return d.nodes.find((n) => n.id === id) ?? d.pools.find((p) => p.id === id);
}

export function diagramBounds(d: ProcessDiagram): Rect | null {
  const all: Rect[] = [...d.pools, ...d.nodes];
  for (const n of d.nodes) if (isEvent(n.kind) || isGateway(n.kind) || isData(n.kind)) all.push({ x: n.x - 40, y: n.y + n.h, w: n.w + 80, h: 34 });
  if (!all.length) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const r of all) {
    x1 = Math.min(x1, r.x);
    y1 = Math.min(y1, r.y);
    x2 = Math.max(x2, r.x + r.w);
    y2 = Math.max(y2, r.y + r.h);
  }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** Point where the line from the centre of `r` towards `toward` leaves the rectangle. */
function clip(r: Rect, toward: Point): Point {
  const c = center(r);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  if (!dx && !dy) return c;
  const sx = dx ? r.w / 2 / Math.abs(dx) : Infinity;
  const sy = dy ? r.h / 2 / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  return { x: c.x + dx * s, y: c.y + dy * s };
}

/** Rectangles of a diagram's nodes and pools by id, for routing many flows. */
export interface RouteIndex {
  rect: Map<Id, Rect>;
  pools: Set<Id>;
}

export function routeIndex(d: ProcessDiagram): RouteIndex {
  const rect = new Map<Id, Rect>();
  for (const p of d.pools) rect.set(p.id, p);
  for (const n of d.nodes) rect.set(n.id, n);
  return { rect, pools: new Set(d.pools.map((p) => p.id)) };
}

/** The drawn path of a flow: orthogonal for sequence and message flows, straight for associations. */
export function flowRoute(d: ProcessDiagram, f: BpmnFlow, idx?: RouteIndex): Point[] {
  const a = idx ? idx.rect.get(f.sourceId) : elementRect(d, f.sourceId);
  const b = idx ? idx.rect.get(f.targetId) : elementRect(d, f.targetId);
  if (!a || !b) return [];
  const aPool = idx ? idx.pools.has(f.sourceId) : d.pools.some((p) => p.id === f.sourceId);
  const bPool = idx ? idx.pools.has(f.targetId) : d.pools.some((p) => p.id === f.targetId);
  const gw = (r: Rect, pool: boolean) => !pool && 'kind' in r && isGateway((r as BpmnNode).kind);
  return routeBetween(f.kind, a, b, aPool, bPool, gw(a, aPool), gw(b, bPool));
}

/**
 * The path between two shapes; `aPool`/`bPool` say whether an end is a whole pool. A branch out of
 * a gateway to a shape on another row leaves by the gateway's top or bottom corner and turns once;
 * a branch into a gateway arrives at its top or bottom corner the same way.
 */
export function routeBetween(kind: BpmnFlowKind, a: Rect, b: Rect, aPool: boolean, bPool: boolean, aGateway = false, bGateway = false): Point[] {
  if (kind === 'association' || kind === 'data') return [clip(a, center(b)), clip(b, center(a))];
  if (aPool !== bPool) {
    // A message flow between a node and a whole pool: straight up or down, at the node's x.
    const node = aPool ? b : a;
    const pool = aPool ? a : b;
    const x = Math.min(Math.max(center(node).x, pool.x + POOL_HEAD + 5), pool.x + pool.w - 5);
    const down = pool.y >= node.y + node.h / 2;
    const nodePt = { x, y: down ? node.y + node.h : node.y };
    const poolPt = { x, y: down ? pool.y : pool.y + pool.h };
    return aPool ? [poolPt, nodePt] : [nodePt, poolPt];
  }
  const ac = center(a);
  const bc = center(b);
  const hGap = b.x > a.x + a.w || b.x + b.w < a.x;
  const vGap = b.y > a.y + a.h || b.y + b.h < a.y;
  if (kind === 'sequence' && hGap && vGap && (aGateway || bGateway)) {
    const right = bc.x >= ac.x;
    const down = bc.y >= ac.y;
    if (aGateway) return [{ x: ac.x, y: down ? a.y + a.h : a.y }, { x: ac.x, y: bc.y }, { x: right ? b.x : b.x + b.w, y: bc.y }];
    return [{ x: right ? a.x + a.w : a.x, y: ac.y }, { x: bc.x, y: ac.y }, { x: bc.x, y: down ? b.y : b.y + b.h }];
  }
  const horizontal = kind === 'message' ? hGap && !vGap : hGap || !vGap;
  if (horizontal) {
    const right = bc.x >= ac.x;
    const s = { x: right ? a.x + a.w : a.x, y: ac.y };
    const e = { x: right ? b.x : b.x + b.w, y: bc.y };
    if (Math.abs(s.y - e.y) < 0.5) return [s, e];
    const mx = (s.x + e.x) / 2;
    return [s, { x: mx, y: s.y }, { x: mx, y: e.y }, e];
  }
  const down = bc.y >= ac.y;
  const s = { x: ac.x, y: down ? a.y + a.h : a.y };
  const e = { x: bc.x, y: down ? b.y : b.y + b.h };
  if (Math.abs(s.x - e.x) < 0.5) return [s, e];
  const my = (s.y + e.y) / 2;
  return [s, { x: s.x, y: my }, { x: e.x, y: my }, e];
}

// --- Editing ------------------------------------------------------------------------------------

export function createProcessDiagram(doc: ModelDocument, name = 'Process'): ProcessDiagram {
  const d: ProcessDiagram = { id: uid(), name: uniqueName(name, (doc.processDiagrams ?? []).map((x) => x.name), ' '), pools: [], nodes: [], flows: [] };
  (doc.processDiagrams ??= []).push(d);
  return d;
}

/** For each diagram that holds the content of a sub-process: that sub-process and its diagram. */
export function diagramParents(doc: ModelDocument): Map<Id, { diagramId: Id; nodeId: Id }> {
  const out = new Map<Id, { diagramId: Id; nodeId: Id }>();
  const ids = new Set((doc.processDiagrams ?? []).map((d) => d.id));
  for (const d of doc.processDiagrams ?? []) {
    for (const n of d.nodes) if (n.childId && n.childId !== d.id && ids.has(n.childId) && !out.has(n.childId)) out.set(n.childId, { diagramId: d.id, nodeId: n.id });
  }
  return out;
}

/** A diagram followed by every diagram below it (sub-process contents, depth first), each once. */
export function diagramTree(doc: ModelDocument, rootId: Id): ProcessDiagram[] {
  const byId = new Map((doc.processDiagrams ?? []).map((d) => [d.id, d]));
  const out: ProcessDiagram[] = [];
  const seen = new Set<Id>();
  const visit = (id: Id, depth: number) => {
    const d = byId.get(id);
    if (!d || seen.has(id) || depth > BPMN_LIMITS.depth) return;
    seen.add(id);
    out.push(d);
    for (const n of d.nodes) if (n.childId) visit(n.childId, depth + 1);
  };
  visit(rootId, 0);
  return out;
}

/** Deletes a diagram together with the contents of its sub-processes; links to them are cleared. */
export function deleteProcessDiagram(doc: ModelDocument, id: Id): void {
  const gone = new Set(diagramTree(doc, id).map((d) => d.id));
  gone.add(id);
  doc.processDiagrams = (doc.processDiagrams ?? []).filter((d) => !gone.has(d.id));
  for (const d of doc.processDiagrams) for (const n of d.nodes) if (n.childId && gone.has(n.childId)) delete n.childId;
  if (!doc.processDiagrams.length) delete doc.processDiagrams;
}

/**
 * The diagram that holds the content of sub-process `nodeId` of diagram `diagramId`, created
 * (with a start and an end event) when it does not exist yet. Undefined when the node is not a
 * sub-process, or the document is at its limits.
 */
export function subProcessDiagram(doc: ModelDocument, diagramId: Id, nodeId: Id): Id | undefined {
  const d = doc.processDiagrams?.find((x) => x.id === diagramId);
  const n = d?.nodes.find((x) => x.id === nodeId);
  if (!d || !n || n.kind !== 'subProcess') return undefined;
  if (n.childId && n.childId !== d.id && doc.processDiagrams!.some((x) => x.id === n.childId)) return n.childId;
  if (doc.processDiagrams!.length >= BPMN_LIMITS.diagrams) return undefined;
  // Too deep below the top diagram: refuse rather than build a chain export would cut.
  const parents = diagramParents(doc);
  let depth = 0;
  for (let cur = parents.get(d.id); cur && depth <= BPMN_LIMITS.depth; cur = parents.get(cur.diagramId)) depth++;
  if (depth >= BPMN_LIMITS.depth) return undefined;
  const child = createProcessDiagram(doc, n.name.trim() || 'Sub-process');
  const start = addNode(child, 'startEvent', { x: 120, y: 160 }, 'Start');
  const end = addNode(child, 'endEvent', { x: 320, y: 160 }, 'End');
  connect(child, start.id, end.id);
  n.childId = child.id;
  return child.id;
}

/** Deletes elements of `d` (see deleteElements); deleted sub-processes take their content diagrams with them. */
export function deleteElementsDeep(doc: ModelDocument, d: ProcessDiagram, ids: Id[]): void {
  const set = new Set(ids);
  const children = d.nodes.filter((n) => set.has(n.id) && n.childId && n.childId !== d.id).map((n) => n.childId!);
  deleteElements(d, ids);
  for (const c of children) if (!diagramTree(doc, c).some((x) => x.id === d.id)) deleteProcessDiagram(doc, c);
}

/** A new node of `kind`, centred on `at` (snapped to a 10-unit grid). */
export function addNode(d: ProcessDiagram, kind: BpmnNodeKind, at: Point, name?: string): BpmnNode {
  const m = BPMN_META[kind];
  const node: BpmnNode = {
    id: uid(), kind, name: name ?? (isActivity(kind) ? m.label : ''), x: snap(at.x - m.w / 2), y: snap(at.y - m.h / 2), w: m.w, h: m.h,
  };
  d.nodes.push(node);
  return node;
}

/** A new pool with its top-left corner at `at`. */
export function addPool(d: ProcessDiagram, at: Point, name = 'Pool'): BpmnPool {
  const pool: BpmnPool = { id: uid(), name: uniqueName(name, d.pools.map((p) => p.name), ' '), x: snap(at.x), y: snap(at.y), w: 900, h: 240, lanes: [] };
  d.pools.push(pool);
  return pool;
}

/** Sets the lanes of a pool; their heights are scaled to fill the pool exactly. */
export function setLanes(pool: BpmnPool, lanes: { id?: Id; name: string; h: number }[]): void {
  const clean = lanes.filter((l) => l.name.trim() || l.h > 0).slice(0, BPMN_LIMITS.lanes);
  if (!clean.length) {
    pool.lanes = [];
    return;
  }
  const total = clean.reduce((s, l) => s + Math.max(l.h, 20), 0);
  let used = 0;
  pool.lanes = clean.map((l, i) => {
    const h = i === clean.length - 1 ? pool.h - used : Math.max(20, Math.round((Math.max(l.h, 20) / total) * pool.h));
    used += h;
    return { id: l.id ?? uid(), name: l.name.trim().slice(0, 255), h };
  });
}

export function resizePool(pool: BpmnPool, w: number, h: number): void {
  pool.w = Math.max(200, snap(w));
  const newH = Math.max(60 * Math.max(1, pool.lanes.length), snap(h));
  if (pool.lanes.length) {
    const scale = newH / pool.h;
    pool.h = newH;
    setLanes(pool, pool.lanes.map((l) => ({ ...l, h: l.h * scale })));
  } else pool.h = newH;
}

/** Moves nodes and pools; a pool carries the nodes inside it. */
export function moveElements(d: ProcessDiagram, ids: Id[], dx: number, dy: number): void {
  const set = new Set(ids);
  const moved = new Set<Id>();
  for (const p of d.pools) {
    if (!set.has(p.id)) continue;
    for (const n of d.nodes) if (inside(center(n), p)) moved.add(n.id);
    p.x += dx;
    p.y += dy;
  }
  for (const n of d.nodes) {
    if (set.has(n.id) || moved.has(n.id)) {
      n.x += dx;
      n.y += dy;
    }
  }
}

/** Deletes nodes, flows and pools (a pool's nodes stay). Flows that lose an end go too. */
export function deleteElements(d: ProcessDiagram, ids: Id[]): void {
  const set = new Set(ids);
  d.nodes = d.nodes.filter((n) => !set.has(n.id));
  d.pools = d.pools.filter((p) => !set.has(p.id));
  const alive = new Set([...d.nodes.map((n) => n.id), ...d.pools.map((p) => p.id)]);
  d.flows = d.flows.filter((f) => !set.has(f.id) && alive.has(f.sourceId) && alive.has(f.targetId));
}

/** Marks one sequence flow as the default path out of its source; any other default from there is cleared. */
export function setDefaultFlow(d: ProcessDiagram, flowId: Id, on: boolean): void {
  const f = d.flows.find((x) => x.id === flowId);
  if (!f || f.kind !== 'sequence') return;
  for (const g of d.flows) if (g.sourceId === f.sourceId && g.kind === 'sequence') delete g.isDefault;
  if (on) {
    f.isDefault = true;
    delete f.condition;
  }
}

/**
 * Connects two elements with the flow BPMN calls for: an association to a text annotation, a data
 * association between data and an activity or event, a message flow between pools, a sequence flow
 * otherwise. Returns a note instead when BPMN does not allow the connection.
 */
export function connect(d: ProcessDiagram, sourceId: Id, targetId: Id): { flow?: BpmnFlow; note?: string } {
  if (sourceId === targetId) return { note: 'A flow needs two different elements.' };
  const sNode = d.nodes.find((n) => n.id === sourceId);
  const tNode = d.nodes.find((n) => n.id === targetId);
  const sPoolEl = d.pools.find((p) => p.id === sourceId);
  const tPoolEl = d.pools.find((p) => p.id === targetId);
  if ((!sNode && !sPoolEl) || (!tNode && !tPoolEl)) return { note: 'Pick two elements of this diagram.' };
  if (d.flows.length >= MAX_FLOWS) return { note: `A diagram holds at most ${MAX_FLOWS} flows.` };
  let kind: BpmnFlowKind;
  let crud: string | undefined;
  if (sPoolEl || tPoolEl) {
    const sPool = sPoolEl ?? poolOfNode(d, sNode!);
    const tPool = tPoolEl ?? poolOfNode(d, tNode!);
    const node = sNode ?? tNode;
    if (node && !isActivity(node.kind) && !isEvent(node.kind)) return { note: 'Message flows connect pools, events and activities.' };
    if (!sPool || !tPool || sPool.id === tPool.id) return { note: 'Message flows connect two different pools.' };
    kind = 'message';
  } else {
    const s = sNode!;
    const t = tNode!;
    if (s.kind === 'annotation' || t.kind === 'annotation') kind = 'association';
    else if (isData(s.kind) || isData(t.kind)) {
      if (isData(s.kind) && isData(t.kind)) return { note: 'Connect data to an activity or an event, not to other data.' };
      const input = isData(s.kind);
      const other = input ? t : s;
      if (isGateway(other.kind)) return { note: 'Data connects to activities and events, not to gateways.' };
      if (isEvent(other.kind) && input && !isThrowing(other)) return { note: 'Only throwing events (end, intermediate throw) take data in.' };
      if (isEvent(other.kind) && !input && !isCatching(other)) return { note: 'Only catching events (start, intermediate catch) give data out.' };
      kind = 'data';
      crud = input ? 'R' : 'U';
    } else {
      const sp = poolOfNode(d, s);
      const tp = poolOfNode(d, t);
      kind = sp && tp && sp.id !== tp.id ? 'message' : 'sequence';
      if (kind === 'message' && (isGateway(s.kind) || isGateway(t.kind))) return { note: 'Message flows connect pools, events and activities, not gateways.' };
      if (kind === 'sequence') {
        if (s.kind === 'endEvent') return { note: 'An end event has no outgoing sequence flow.' };
        if (t.kind === 'startEvent') return { note: 'A start event has no incoming sequence flow.' };
      }
    }
  }
  if (d.flows.some((f) => f.sourceId === sourceId && f.targetId === targetId && f.kind === kind)) return { note: 'These two are already connected.' };
  const flow: BpmnFlow = { id: uid(), kind, sourceId, targetId };
  if (crud) flow.crud = crud;
  d.flows.push(flow);
  return { flow };
}

/** Elements copied from a diagram: nodes, the pools selected (with the nodes inside them), the flows among them, and the content diagrams of copied sub-processes. */
export interface BpmnClip {
  nodes: BpmnNode[];
  flows: BpmnFlow[];
  pools: BpmnPool[];
  children: ProcessDiagram[];
}

export function copyElements(doc: ModelDocument, d: ProcessDiagram, ids: Id[]): BpmnClip {
  const set = new Set(ids);
  const pools = d.pools.filter((p) => set.has(p.id));
  for (const p of pools) for (const n of d.nodes) if (inside(center(n), p)) set.add(n.id);
  const nodes = d.nodes.filter((n) => set.has(n.id));
  const ends = new Set([...nodes.map((n) => n.id), ...pools.map((p) => p.id)]);
  const flows = d.flows.filter((f) => ends.has(f.sourceId) && ends.has(f.targetId));
  const children = new Map<Id, ProcessDiagram>();
  for (const n of nodes) if (n.childId && n.childId !== d.id) for (const c of diagramTree(doc, n.childId)) if (c.id !== d.id) children.set(c.id, c);
  return JSON.parse(JSON.stringify({ nodes, flows, pools, children: [...children.values()] })) as BpmnClip;
}

/**
 * Adds a copy of `clip` to `d`, moved by (dx, dy), with new ids; copied sub-processes get copies of
 * their content diagrams. Links to business processes and entities that `doc` does not have are
 * dropped. Returns the ids of the new nodes and pools, or a note when a limit would be passed.
 */
export function pasteElements(doc: ModelDocument, d: ProcessDiagram, clip: BpmnClip, dx: number, dy: number): { ids: Id[]; note?: string } {
  if (d.nodes.length + clip.nodes.length > MAX_NODES) return { ids: [], note: `A diagram holds at most ${MAX_NODES} elements.` };
  if (d.pools.length + clip.pools.length > MAX_POOLS) return { ids: [], note: `A diagram holds at most ${MAX_POOLS} pools.` };
  if (d.flows.length + clip.flows.length > MAX_FLOWS) return { ids: [], note: `A diagram holds at most ${MAX_FLOWS} flows.` };
  const children = new Map((clip.children ?? []).map((c) => [c.id, c]));
  let note: string | undefined;
  if ((doc.processDiagrams ?? []).length + children.size > BPMN_LIMITS.diagrams) {
    children.clear();
    note = `Sub-process contents were not copied: a document holds at most ${BPMN_LIMITS.diagrams} process diagrams.`;
  }
  const procIds = new Set((doc.processes ?? []).map((p) => p.id));
  const entityKeys = new Set(doc.models.flatMap((m) => m.entities.map((e) => `${m.id}|${e.id}`)));
  const cleanLinks = (node: BpmnNode) => {
    if (node.processId && !procIds.has(node.processId)) delete node.processId;
    if (node.entities) {
      node.entities = node.entities.filter((r) => entityKeys.has(`${r.modelId}|${r.entityId}`)).map((r) => ({ ...r }));
      if (!node.entities.length) delete node.entities;
    }
  };
  // Copies of the content diagrams, each under a new id (old id -> new id).
  const copied = new Map<Id, Id>();
  const copyTree = (id: Id, depth: number): Id | undefined => {
    const src = children.get(id);
    if (!src || copied.has(id) || depth > BPMN_LIMITS.depth) return undefined;
    const map = new Map<Id, Id>();
    const fresh = (old: Id) => {
      const n = uid();
      map.set(old, n);
      return n;
    };
    const copy: ProcessDiagram = {
      id: uid(), name: uniqueName(src.name || 'Sub-process', (doc.processDiagrams ?? []).map((x) => x.name), ' '),
      pools: src.pools.map((p) => ({ ...p, id: fresh(p.id), lanes: p.lanes.map((l) => ({ ...l, id: uid() })) })),
      nodes: src.nodes.map((n) => ({ ...n, id: fresh(n.id), entities: n.entities?.map((r) => ({ ...r })) })),
      flows: [],
    };
    if (src.documentation) copy.documentation = src.documentation;
    copied.set(id, copy.id);
    for (const f of src.flows) {
      const s2 = map.get(f.sourceId);
      const t2 = map.get(f.targetId);
      if (s2 && t2) copy.flows.push({ ...f, id: uid(), sourceId: s2, targetId: t2 });
    }
    (doc.processDiagrams ??= []).push(copy);
    for (const n of copy.nodes) {
      cleanLinks(n);
      if (!n.entities) delete n.entities;
      if (n.childId) {
        const c = copyTree(n.childId, depth + 1);
        if (c) n.childId = c;
        else delete n.childId;
      }
    }
    return copy.id;
  };
  const map = new Map<Id, Id>();
  const ids: Id[] = [];
  for (const p of clip.pools) {
    const pool: BpmnPool = {
      ...p, id: uid(), name: uniqueName(p.name || 'Pool', d.pools.map((q) => q.name), ' '), x: p.x + dx, y: p.y + dy,
      lanes: p.lanes.map((l) => ({ ...l, id: uid() })),
    };
    map.set(p.id, pool.id);
    d.pools.push(pool);
    ids.push(pool.id);
  }
  for (const n of clip.nodes) {
    const node: BpmnNode = { ...n, id: uid(), x: n.x + dx, y: n.y + dy, entities: n.entities?.map((r) => ({ ...r })) };
    if (!node.entities) delete node.entities;
    cleanLinks(node);
    if (node.childId) {
      const c = copyTree(node.childId, 1);
      if (c) node.childId = c;
      else delete node.childId;
    }
    map.set(n.id, node.id);
    d.nodes.push(node);
    ids.push(node.id);
  }
  for (const f of clip.flows) {
    const s2 = map.get(f.sourceId);
    const t2 = map.get(f.targetId);
    if (s2 && t2) d.flows.push({ ...f, id: uid(), sourceId: s2, targetId: t2 });
  }
  return note ? { ids, note } : { ids };
}

export type BpmnAlign = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

/** Aligns the selected nodes (pools are left alone) on an edge or the centre line of the group's bounds. */
export function alignElements(d: ProcessDiagram, ids: Id[], mode: BpmnAlign): void {
  const set = new Set(ids);
  const nodes = d.nodes.filter((n) => set.has(n.id));
  if (nodes.length < 2) return;
  const minX = Math.min(...nodes.map((n) => n.x));
  const maxX = Math.max(...nodes.map((n) => n.x + n.w));
  const minY = Math.min(...nodes.map((n) => n.y));
  const maxY = Math.max(...nodes.map((n) => n.y + n.h));
  for (const n of nodes) {
    if (mode === 'left') n.x = minX;
    else if (mode === 'right') n.x = maxX - n.w;
    else if (mode === 'center') n.x = Math.round((minX + maxX) / 2 - n.w / 2);
    else if (mode === 'top') n.y = minY;
    else if (mode === 'bottom') n.y = maxY - n.h;
    else n.y = Math.round((minY + maxY) / 2 - n.h / 2);
  }
}

/** Spaces the selected nodes evenly between the outermost two, by their centres. */
export function distributeElements(d: ProcessDiagram, ids: Id[], axis: 'h' | 'v'): void {
  const set = new Set(ids);
  const nodes = d.nodes.filter((n) => set.has(n.id));
  if (nodes.length < 3) return;
  const c = (n: BpmnNode) => (axis === 'h' ? n.x + n.w / 2 : n.y + n.h / 2);
  nodes.sort((a, b) => c(a) - c(b));
  const first = c(nodes[0]);
  const step = (c(nodes[nodes.length - 1]) - first) / (nodes.length - 1);
  nodes.forEach((n, i) => {
    const target = Math.round(first + step * i);
    if (axis === 'h') n.x = target - n.w / 2;
    else n.y = target - n.h / 2;
  });
}

// --- Rules --------------------------------------------------------------------------------------

export interface BpmnIssue {
  severity: 'error' | 'warning' | 'info';
  message: string;
  elementId?: Id;
  /** The diagram the element is in, when not the one checked (sub-process contents). */
  diagramId?: Id;
}

/** Checks of a diagram and of the contents of its sub-processes, the latter marked with their diagram. */
export function bpmnIssuesDeep(doc: ModelDocument, d: ProcessDiagram): BpmnIssue[] {
  const out: BpmnIssue[] = [];
  for (const x of diagramTree(doc, d.id)) {
    for (const i of bpmnIssues(doc, x)) out.push(x.id === d.id ? i : { ...i, diagramId: x.id, message: `${x.name}: ${i.message}` });
  }
  return out;
}

/** Process diagrams in reading order: each top diagram followed by its sub-process contents. */
export function processDiagramsInOrder(doc: ModelDocument): ProcessDiagram[] {
  const parents = diagramParents(doc);
  const out: ProcessDiagram[] = [];
  const seen = new Set<Id>();
  for (const d of doc.processDiagrams ?? []) {
    if (parents.has(d.id)) continue;
    for (const x of diagramTree(doc, d.id)) if (!seen.has(x.id)) {
      seen.add(x.id);
      out.push(x);
    }
  }
  for (const d of doc.processDiagrams ?? []) if (!seen.has(d.id)) out.push(d);
  return out;
}

const label = (n: BpmnNode): string => `${BPMN_META[n.kind].label}${n.name.trim() ? ` "${n.name.trim()}"` : ''}`;

/** BPMN modeling rules: well-formed flows, start and end events, gateway paths, links to data and processes. */
export function bpmnIssues(doc: ModelDocument, d: ProcessDiagram): BpmnIssue[] {
  const out: BpmnIssue[] = [];
  const add = (severity: BpmnIssue['severity'], message: string, elementId?: Id) => out.push({ severity, message, elementId });
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  const pools = new Map(d.pools.map((p) => [p.id, p]));
  const poolOf = new Map(d.nodes.map((n) => [n.id, poolOfNode(d, n)]));
  const procIds = new Set((doc.processes ?? []).map((p) => p.id));
  const entityKeys = new Set(doc.models.flatMap((m) => m.entities.map((e) => `${m.id}|${e.id}`)));
  const seq = d.flows.filter((f) => f.kind === 'sequence');
  const incMap = new Map<Id, BpmnFlow[]>();
  const outMap = new Map<Id, BpmnFlow[]>();
  for (const f of seq) {
    (incMap.get(f.targetId) ?? incMap.set(f.targetId, []).get(f.targetId)!).push(f);
    (outMap.get(f.sourceId) ?? outMap.set(f.sourceId, []).get(f.sourceId)!).push(f);
  }
  const usesData = new Set<Id>();
  for (const f of d.flows) if (f.kind === 'data') usesData.add(f.sourceId).add(f.targetId);
  const inc = (id: Id) => incMap.get(id) ?? [];
  const outg = (id: Id) => outMap.get(id) ?? [];
  for (const f of d.flows) {
    if ((!byId.has(f.sourceId) && !pools.has(f.sourceId)) || (!byId.has(f.targetId) && !pools.has(f.targetId))) {
      add('error', `${FLOW_LABEL[f.kind]} "${f.name ?? f.id}" has a missing end.`, f.id);
      continue;
    }
    const problem = flowProblem(f.kind, byId.get(f.sourceId), byId.get(f.targetId));
    if (problem) add('error', `${FLOW_LABEL[f.kind]} ${f.name?.trim() ? `"${f.name.trim()}" ` : ''}is not allowed here: ${problem}. It is left out of BPMN exports.`, f.id);
  }
  // One process per pool (or the whole diagram when there are no pools).
  const groups = new Map<string, BpmnNode[]>();
  for (const n of d.nodes) {
    if (!isFlowNode(n.kind)) continue;
    const p = poolOf.get(n.id);
    if (d.pools.length && !p) add('error', `${label(n)} lies outside every pool: move it into a pool.`, n.id);
    const key = p?.id ?? '';
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  for (const [key, nodes] of groups) {
    const where = key ? `Pool "${pools.get(key)!.name}"` : `Process "${d.name}"`;
    if (!nodes.some((n) => n.kind === 'startEvent')) add('warning', `${where} has no start event.`, key || undefined);
    if (!nodes.some((n) => n.kind === 'endEvent')) add('warning', `${where} has no end event.`, key || undefined);
  }
  for (const n of d.nodes) {
    if (!isFlowNode(n.kind)) continue;
    const i = inc(n.id);
    const o = outg(n.id);
    if (n.kind === 'startEvent' && i.length) add('error', `${label(n)} has an incoming sequence flow.`, n.id);
    if (n.kind === 'endEvent' && o.length) add('error', `${label(n)} has an outgoing sequence flow.`, n.id);
    if (n.kind !== 'startEvent' && !i.length) add('warning', `${label(n)} has no incoming sequence flow.`, n.id);
    if (n.kind !== 'endEvent' && !o.length) add('warning', `${label(n)} has no outgoing sequence flow.`, n.id);
    if (isActivity(n.kind) && !n.name.trim()) add('info', 'An activity has no name.', n.id);
    const defaults = o.filter((f) => f.isDefault);
    if (defaults.length > 1) add('error', `${label(n)} has ${defaults.length} default flows; one at most.`, n.id);
    if (defaults.length && !(isActivity(n.kind) || n.kind === 'exclusiveGateway' || n.kind === 'inclusiveGateway')) {
      add('warning', `${label(n)}: only activities and exclusive or inclusive gateways have a default flow.`, n.id);
    }
    if ((n.kind === 'exclusiveGateway' || n.kind === 'inclusiveGateway') && o.length > 1) {
      for (const f of o) {
        if (!f.condition?.trim() && !f.isDefault) {
          const target = byId.get(f.targetId);
          add('warning', `${label(n)}: the flow to ${target ? label(target) : 'its target'} has no condition and is not the default.`, f.id);
        }
      }
    }
    if (n.kind === 'parallelGateway' && o.some((f) => f.condition?.trim())) add('warning', `${label(n)}: conditions on the flows out of a parallel gateway are ignored.`, n.id);
    if (n.kind === 'eventBasedGateway') {
      for (const f of o) {
        const t = byId.get(f.targetId);
        if (t && !(t.kind === 'receiveTask' || (t.kind === 'intermediateEvent' && !t.throwing))) {
          add('error', `${label(n)} must lead to catching intermediate events or receive tasks, not to ${label(t)}.`, f.id);
        }
      }
    }
    if (isActivity(n.kind)) {
      if (n.processId && !procIds.has(n.processId)) add('warning', `${label(n)} is linked to a business process that no longer exists.`, n.id);
      else if (usesData.has(n.id) && !n.processId) add('info', `${label(n)} uses data but is not linked to a business process, so its data use does not reach the CRUD matrix.`, n.id);
    }
  }
  for (const f of seq) {
    const sp = byId.has(f.sourceId) ? poolOf.get(f.sourceId) : undefined;
    const tp = byId.has(f.targetId) ? poolOf.get(f.targetId) : undefined;
    if (sp && tp && sp.id !== tp.id) add('error', `A sequence flow crosses from pool "${sp.name}" to pool "${tp.name}"; use a message flow.`, f.id);
  }
  for (const f of d.flows) {
    if (f.kind !== 'message') continue;
    const sp = pools.get(f.sourceId) ?? (byId.has(f.sourceId) ? poolOf.get(f.sourceId) : undefined);
    const tp = pools.get(f.targetId) ?? (byId.has(f.targetId) ? poolOf.get(f.targetId) : undefined);
    if (!sp || !tp) add('error', 'A message flow must connect two pools (or elements in two pools).', f.id);
    else if (sp.id === tp.id) add('error', `A message flow stays inside pool "${sp.name}"; use a sequence flow.`, f.id);
  }
  if (d.pools.length && diagramParents(doc).has(d.id)) add('warning', 'This diagram is the content of a sub-process: its pools and message flows are not written to BPMN files.');
  for (const n of d.nodes) {
    if (!isData(n.kind)) continue;
    const refs = n.entities ?? [];
    const missing = refs.filter((r) => !entityKeys.has(`${r.modelId}|${r.entityId}`));
    if (missing.length) add('warning', `${label(n)} refers to ${missing.length} entit${missing.length === 1 ? 'y' : 'ies'} that no longer exist.`, n.id);
    else if (!refs.length) add('info', `${label(n)} is not linked to an entity of a data model.`, n.id);
  }
  return out;
}

// --- CRUD matrix --------------------------------------------------------------------------------

/**
 * Adds what the diagram shows to the CRUD matrix: for every data association between an activity
 * linked to a business process and a data object or store linked to entities, the association's
 * letters are added to the process's cells. Letters are only added, never removed. With `deep`,
 * the contents of sub-processes count too.
 */
export function crudFromDiagram(doc: ModelDocument, root: ProcessDiagram, deep = true): { cells: number; unlinked: string[] } {
  const procs = new Map((doc.processes ?? []).map((p) => [p.id, p]));
  const unlinked = new Set<string>();
  const changed = new Set<string>();
  for (const d of deep ? diagramTree(doc, root.id) : [root]) {
    const byId = new Map(d.nodes.map((n) => [n.id, n]));
    for (const f of d.flows) {
      if (f.kind !== 'data' || !f.crud) continue;
      const s = byId.get(f.sourceId);
      const t = byId.get(f.targetId);
      if (!s || !t) continue;
      const [act, data] = isData(s.kind) ? [t, s] : [s, t];
      if (!isActivity(act.kind) || !isData(data.kind)) continue;
      const p = act.processId ? procs.get(act.processId) : undefined;
      if (!p) {
        unlinked.add(act.name.trim() || BPMN_META[act.kind].label);
        continue;
      }
      for (const ref of data.entities ?? []) {
        if (!doc.models.find((m) => m.id === ref.modelId)?.entities.some((e) => e.id === ref.entityId)) continue;
        const now = cellOps(p, ref.modelId, ref.entityId);
        const next = normalizeOps(now + f.crud);
        if (next !== now) {
          setCell(p, ref.modelId, ref.entityId, next);
          changed.add(`${p.id}|${ref.modelId}|${ref.entityId}`);
        }
      }
    }
  }
  return { cells: changed.size, unlinked: [...unlinked] };
}

/** Drops links to entities and business processes that no longer exist. */
export function pruneProcessDiagrams(doc: ModelDocument): void {
  const procIds = new Set((doc.processes ?? []).map((p) => p.id));
  const entityKeys = new Set(doc.models.flatMap((m) => m.entities.map((e) => `${m.id}|${e.id}`)));
  for (const d of doc.processDiagrams ?? []) {
    for (const n of d.nodes) {
      if (n.entities) {
        const kept = n.entities.filter((r) => entityKeys.has(`${r.modelId}|${r.entityId}`));
        if (kept.length !== n.entities.length) n.entities = kept;
        if (!n.entities.length) delete n.entities;
      }
      if (n.processId && !procIds.has(n.processId)) delete n.processId;
    }
  }
}

/** One row per activity, for reports. */
export function processActivities(doc: ModelDocument, d: ProcessDiagram): { name: string; type: string; lane: string; process: string; data: string }[] {
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  const entityName = (modelId: Id, entityId: Id) => doc.models.find((m) => m.id === modelId)?.entities.find((e) => e.id === entityId)?.name;
  return d.nodes
    .filter((n) => isActivity(n.kind))
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((n) => {
      const where = laneOfNode(d, n);
      const pool = poolOfNode(d, n);
      const data = d.flows
        .filter((f) => f.kind === 'data' && (f.sourceId === n.id || f.targetId === n.id))
        .flatMap((f) => {
          const other = byId.get(f.sourceId === n.id ? f.targetId : f.sourceId);
          const names = (other?.entities ?? []).map((r) => entityName(r.modelId, r.entityId)).filter((x): x is string => !!x);
          const what = names.length ? names : other?.name.trim() ? [other.name.trim()] : [];
          return what.map((w) => `${w} (${f.crud ?? ''})`);
        });
      return {
        name: n.name.trim() || BPMN_META[n.kind].label,
        type: BPMN_META[n.kind].label,
        lane: where ? `${where.pool.name} / ${where.lane.name}` : pool?.name ?? '',
        process: (doc.processes ?? []).find((p) => p.id === n.processId)?.name ?? '',
        data: data.join(', '),
      };
    });
}

// --- BPMN 2.0 XML export ------------------------------------------------------------------------

export const BPMN_NS = 'http://www.omg.org/spec/BPMN/20100524/MODEL';
const BPMNDI_NS = 'http://www.omg.org/spec/BPMN/20100524/DI';
const DC_NS = 'http://www.omg.org/spec/DD/20100524/DC';
const DI_NS = 'http://www.omg.org/spec/DD/20100524/DI';
const XSI_NS = 'http://www.w3.org/2001/XMLSchema-instance';
export const MODELER_NS = 'urn:modeler:bpmn:1';
/** Written to exporterVersion; the app's version. */
export const BPMN_EXPORTER_VERSION = '1.1.0';

const BAD_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
const esc = (s: string): string => s.replace(BAD_XML, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (v: number): string => String(Math.round(v * 100) / 100);

const EVENT_DEF_TAG: Record<BpmnEventDef, string> = {
  message: 'messageEventDefinition', timer: 'timerEventDefinition', error: 'errorEventDefinition', signal: 'signalEventDefinition',
  escalation: 'escalationEventDefinition', conditional: 'conditionalEventDefinition', terminate: 'terminateEventDefinition',
  compensation: 'compensateEventDefinition',
};

function nodeTag(n: BpmnNode): string {
  if (n.kind === 'intermediateEvent') return n.throwing ? 'intermediateThrowEvent' : 'intermediateCatchEvent';
  if (n.kind === 'dataObject') return 'dataObjectReference';
  if (n.kind === 'dataStore') return 'dataStoreReference';
  if (n.kind === 'annotation') return 'textAnnotation';
  return n.kind;
}

const NODE_PREFIX: Record<string, string> = { event: 'Event', activity: 'Activity', gateway: 'Gateway', artifact: 'TextAnnotation' };
const nodePrefix = (n: BpmnNode): string =>
  n.kind === 'dataObject' ? 'DataObjectReference' : n.kind === 'dataStore' ? 'DataStoreReference' : NODE_PREFIX[groupOf(n.kind)];
/** Internal ids may hold any character: XML ids keep letters, digits, '_', '-' and '.'. */
const ncName = (s: string): string => s.replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 80) || 'x';

/**
 * BPMN 2.0 XML of one diagram, with diagram interchange (positions) and Open Modeler's links as
 * extensions. Sub-processes that have a content diagram carry it inside them, with its own
 * BPMNDiagram, as BPMN editors that drill down into collapsed sub-processes expect.
 */
export function bpmnXml(doc: ModelDocument, root: ProcessDiagram): string {
  const all = new Map((doc.processDiagrams ?? []).map((x) => [x.id, x]));
  const used = new Set<string>();
  const claim = (base: string): string => {
    const b = ncName(base);
    let id = b;
    for (let i = 2; used.has(id); i++) id = `${b}_${i}`;
    used.add(id);
    return id;
  };
  const ext = (items: string[]): string => (items.length ? `<bpmn:extensionElements>${items.join('')}</bpmn:extensionElements>` : '');
  const docEl = (text?: string): string => (text?.trim() ? `<bpmn:documentation>${esc(text.trim())}</bpmn:documentation>` : '');
  const sfx = (x: string): string => x.slice(x.indexOf('_') + 1);

  interface Scope {
    d: ProcessDiagram;
    nested: boolean;
    plane: string;
    byId: Map<Id, BpmnNode>;
    xid: Map<Id, string>;
    flows: BpmnFlow[];
    /** Flows written, by source and by target. */
    from: Map<Id, BpmnFlow[]>;
    to: Map<Id, BpmnFlow[]>;
  }
  const scopes: Scope[] = [];
  const emitted = new Set<string>();
  const visited = new Set<Id>([root.id]);
  const dataStores: string[] = [];

  const scopeOf = (d: ProcessDiagram, nested: boolean): Scope => {
    const byId = new Map(d.nodes.map((n) => [n.id, n]));
    const poolIds = new Set(nested ? [] : d.pools.map((p) => p.id));
    // Only flows BPMN allows are written; message flows need a collaboration, which only the top diagram has.
    const flows = d.flows.filter((f) => {
      const ends = [f.sourceId, f.targetId].every((e) => byId.has(e) || poolIds.has(e));
      if (!ends || flowProblem(f.kind, byId.get(f.sourceId), byId.get(f.targetId))) return false;
      if (f.kind === 'message') return !nested && d.pools.length > 0;
      return byId.has(f.sourceId) && byId.has(f.targetId);
    });
    const xid = new Map<Id, string>();
    for (const n of d.nodes) xid.set(n.id, claim(`${nodePrefix(n)}_${n.id}`));
    if (!nested) for (const p of d.pools) xid.set(p.id, claim(`Participant_${p.id}`));
    for (const f of flows) {
      const base = f.kind === 'sequence' ? 'Flow' : f.kind === 'message' ? 'MessageFlow' : f.kind === 'association' ? 'Association'
        : isData(byId.get(f.sourceId)!.kind) ? 'DataInputAssociation' : 'DataOutputAssociation';
      xid.set(f.id, claim(`${base}_${f.id}`));
    }
    const from = new Map<Id, BpmnFlow[]>();
    const to = new Map<Id, BpmnFlow[]>();
    for (const f of flows) {
      (from.get(f.sourceId) ?? from.set(f.sourceId, []).get(f.sourceId)!).push(f);
      (to.get(f.targetId) ?? to.set(f.targetId, []).get(f.targetId)!).push(f);
    }
    const sc: Scope = { d, nested, plane: '', byId, xid, flows, from, to };
    scopes.push(sc);
    return sc;
  };

  const assocLine = (s: Scope, f: BpmnFlow): string => {
    emitted.add(s.xid.get(f.id)!);
    return `<bpmn:association id="${s.xid.get(f.id)}" sourceRef="${s.xid.get(f.sourceId)}" targetRef="${s.xid.get(f.targetId)}" />`;
  };
  const annotationLine = (s: Scope, n: BpmnNode): string => `<bpmn:textAnnotation id="${s.xid.get(n.id)}"><bpmn:text>${esc(n.name)}</bpmn:text></bpmn:textAnnotation>`;

  /** Flow elements, then artifacts, of `nodes` (all in scope `s`), at indentation `ind`. */
  const container = (s: Scope, nodes: BpmnNode[], ind: string, depth: number): string[] => {
    const out: string[] = [];
    const ids = new Set(nodes.map((n) => n.id));
    for (const n of nodes) {
      if (n.kind === 'annotation') continue;
      const x = s.xid.get(n.id)!;
      const tag = nodeTag(n);
      const attrs = [`id="${x}"`];
      if (n.name.trim()) attrs.push(`name="${esc(n.name)}"`);
      const fromN = s.from.get(n.id) ?? [];
      const toN = s.to.get(n.id) ?? [];
      const outgoing = fromN.filter((f) => f.kind === 'sequence');
      const incoming = toN.filter((f) => f.kind === 'sequence');
      const def = outgoing.find((f) => f.isDefault);
      if (def && (isActivity(n.kind) || n.kind === 'exclusiveGateway' || n.kind === 'inclusiveGateway')) attrs.push(`default="${s.xid.get(def.id)}"`);
      if (n.kind === 'dataObject') attrs.push(`dataObjectRef="DataObject_${sfx(x)}"`);
      if (n.kind === 'dataStore') {
        attrs.push(`dataStoreRef="DataStore_${sfx(x)}"`);
        dataStores.push(`  <bpmn:dataStore id="DataStore_${sfx(x)}"${n.name.trim() ? ` name="${esc(n.name)}"` : ''} />`);
      }
      const extItems: string[] = [];
      if (isActivity(n.kind) && n.processId) {
        const p = (doc.processes ?? []).find((q) => q.id === n.processId);
        if (p) extItems.push(`<modeler:process ref="${esc(p.id)}" name="${esc(p.name)}" />`);
      }
      for (const r of n.entities ?? []) {
        const m = doc.models.find((q) => q.id === r.modelId);
        const e = m?.entities.find((q) => q.id === r.entityId);
        if (m && e) extItems.push(`<modeler:entity model="${esc(m.id)}" entity="${esc(e.id)}" label="${esc(`${m.name} / ${e.name}`)}" />`);
      }
      const body: string[] = [docEl(n.documentation), ext(extItems)];
      if (isFlowNode(n.kind)) {
        for (const f of incoming) body.push(`<bpmn:incoming>${s.xid.get(f.id)}</bpmn:incoming>`);
        for (const f of outgoing) body.push(`<bpmn:outgoing>${s.xid.get(f.id)}</bpmn:outgoing>`);
      }
      // flowProblem has already left out the data associations BPMN does not allow.
      const dataIn = toN.filter((f) => f.kind === 'data');
      const dataOut = fromN.filter((f) => f.kind === 'data');
      const assoc = (f: BpmnFlow, inner: string) => {
        emitted.add(s.xid.get(f.id)!);
        const t = f.sourceId === n.id ? 'dataOutputAssociation' : 'dataInputAssociation';
        return `<bpmn:${t} id="${s.xid.get(f.id)}">${ext(f.crud ? [`<modeler:crud ops="${esc(f.crud)}" />`] : [])}${inner}</bpmn:${t}>`;
      };
      if (isActivity(n.kind)) {
        if (dataIn.length) body.push(`<bpmn:property id="Property_${sfx(x)}" name="__targetRef_placeholder" />`);
        for (const f of dataIn) body.push(assoc(f, `<bpmn:sourceRef>${s.xid.get(f.sourceId)}</bpmn:sourceRef><bpmn:targetRef>Property_${sfx(x)}</bpmn:targetRef>`));
        for (const f of dataOut) body.push(assoc(f, `<bpmn:targetRef>${s.xid.get(f.targetId)}</bpmn:targetRef>`));
      } else if (isEvent(n.kind)) {
        if (isCatching(n)) for (const f of dataOut) body.push(assoc(f, `<bpmn:targetRef>${s.xid.get(f.targetId)}</bpmn:targetRef>`));
        else {
          if (dataIn.length) body.push(`<bpmn:dataInput id="DataInput_${sfx(x)}" />`);
          for (const f of dataIn) body.push(assoc(f, `<bpmn:sourceRef>${s.xid.get(f.sourceId)}</bpmn:sourceRef><bpmn:targetRef>DataInput_${sfx(x)}</bpmn:targetRef>`));
        }
        if (n.eventDef && !(n.eventDef === 'terminate' && n.kind !== 'endEvent')) {
          const t = EVENT_DEF_TAG[n.eventDef];
          body.push(n.eventDef === 'conditional'
            ? `<bpmn:${t} id="EventDefinition_${sfx(x)}"><bpmn:condition xsi:type="bpmn:tFormalExpression" /></bpmn:${t}>`
            : `<bpmn:${t} id="EventDefinition_${sfx(x)}" />`);
        }
      }
      // The content of a sub-process follows its own elements (BPMN puts flow elements after them).
      let content: string[] = [];
      const child = n.kind === 'subProcess' && n.childId ? all.get(n.childId) : undefined;
      if (child && !visited.has(child.id) && depth < BPMN_LIMITS.depth) {
        visited.add(child.id);
        const cs = scopeOf(child, true);
        cs.plane = x;
        content = container(cs, child.nodes, ind + '  ', depth + 1);
      }
      const inner = body.join('');
      if (content.length) out.push(`${ind}<bpmn:${tag} ${attrs.join(' ')}>${inner}`, ...content, `${ind}</bpmn:${tag}>`);
      else out.push(inner ? `${ind}<bpmn:${tag} ${attrs.join(' ')}>${inner}</bpmn:${tag}>` : `${ind}<bpmn:${tag} ${attrs.join(' ')} />`);
      if (n.kind === 'dataObject') out.push(`${ind}<bpmn:dataObject id="DataObject_${sfx(x)}" />`);
    }
    for (const f of s.flows) {
      if (f.kind !== 'sequence' || !ids.has(f.sourceId)) continue;
      const fx = s.xid.get(f.id)!;
      emitted.add(fx);
      const attrs = [`id="${fx}"`, f.name?.trim() ? `name="${esc(f.name)}"` : '', `sourceRef="${s.xid.get(f.sourceId)}"`, `targetRef="${s.xid.get(f.targetId)}"`].filter(Boolean).join(' ');
      out.push(f.condition?.trim() && !f.isDefault
        ? `${ind}<bpmn:sequenceFlow ${attrs}><bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">${esc(f.condition.trim())}</bpmn:conditionExpression></bpmn:sequenceFlow>`
        : `${ind}<bpmn:sequenceFlow ${attrs} />`);
    }
    for (const n of nodes) if (n.kind === 'annotation') out.push(ind + annotationLine(s, n));
    for (const f of s.flows) {
      if (f.kind !== 'association' || emitted.has(s.xid.get(f.id)!)) continue;
      // An association sits with its text annotation, or else with its source.
      const a = s.byId.get(f.sourceId)!;
      const b = s.byId.get(f.targetId)!;
      const anchor = a.kind === 'annotation' ? a : b.kind === 'annotation' ? b : a;
      if (ids.has(anchor.id)) out.push(ind + assocLine(s, f));
    }
    return out;
  };

  const top = scopeOf(root, false);
  const d = root;
  const definitions = claim(`Definitions_${d.id}`);
  const out: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<bpmn:definitions xmlns:bpmn="${BPMN_NS}" xmlns:bpmndi="${BPMNDI_NS}" xmlns:dc="${DC_NS}" xmlns:di="${DI_NS}" xmlns:xsi="${XSI_NS}" ` +
      `xmlns:modeler="${MODELER_NS}" id="${definitions}" name="${esc(d.name)}" targetNamespace="urn:modeler:process" exporter="Open Modeler" exporterVersion="${BPMN_EXPORTER_VERSION}">`,
  ];
  // Which process each node of the top diagram belongs to: one per pool, or one for the whole diagram.
  const procOf = new Map<Id, string>();
  const processes: { id: string; name: string; pool?: BpmnPool }[] = [];
  const poolProc = new Map(d.pools.map((p) => [p.id, claim(`Process_${p.id}`)]));
  for (const p of d.pools) processes.push({ id: poolProc.get(p.id)!, name: p.name, pool: p });
  let freeProcess = '';
  const free = () => (freeProcess ||= claim(`Process_${d.id}`));
  const collabArtifacts: BpmnNode[] = [];
  for (const n of d.nodes) {
    const pool = d.pools.length ? poolOfNode(d, n) : undefined;
    if (pool) procOf.set(n.id, poolProc.get(pool.id)!);
    else if (!d.pools.length) procOf.set(n.id, free());
    else if (n.kind === 'annotation') collabArtifacts.push(n);
    else if (n.kind === 'dataStore') procOf.set(n.id, poolProc.get(d.pools[0].id)!);
    else procOf.set(n.id, free());
  }
  if (!d.pools.length) free();
  if (freeProcess) processes.push({ id: freeProcess, name: d.name });
  const collaboration = d.pools.length ? claim(`Collaboration_${d.id}`) : '';
  top.plane = collaboration || freeProcess;

  if (collaboration) {
    // The diagram's documentation is kept on the collaboration (definitions have no documentation).
    out.push(`  <bpmn:collaboration id="${collaboration}">${docEl(d.documentation)}`);
    for (const p of d.pools) out.push(`    <bpmn:participant id="${top.xid.get(p.id)}" name="${esc(p.name)}" processRef="${poolProc.get(p.id)}" />`);
    for (const f of top.flows) {
      if (f.kind !== 'message') continue;
      const fx = top.xid.get(f.id)!;
      emitted.add(fx);
      out.push(`    <bpmn:messageFlow id="${fx}"${f.name?.trim() ? ` name="${esc(f.name)}"` : ''} sourceRef="${top.xid.get(f.sourceId)}" targetRef="${top.xid.get(f.targetId)}" />`);
    }
    for (const n of collabArtifacts) out.push('    ' + annotationLine(top, n));
    const inCollab = new Set(collabArtifacts.map((n) => n.id));
    for (const f of top.flows) if (f.kind === 'association' && (inCollab.has(f.sourceId) || inCollab.has(f.targetId))) out.push('    ' + assocLine(top, f));
    out.push('  </bpmn:collaboration>');
  }
  const laneXid = new Map<Id, string>();
  for (const proc of processes) {
    const nodes = d.nodes.filter((n) => procOf.get(n.id) === proc.id);
    out.push(`  <bpmn:process id="${proc.id}" name="${esc(proc.name)}" isExecutable="false">${!collaboration ? docEl(d.documentation) : ''}`);
    if (proc.pool?.lanes.length) {
      out.push(`    <bpmn:laneSet id="${claim(`LaneSet_${proc.pool.id}`)}">`);
      for (const r of laneRects(proc.pool)) {
        const lx = claim(`Lane_${r.lane.id}`);
        laneXid.set(r.lane.id, lx);
        const members = nodes.filter((n) => isFlowNode(n.kind) && laneOfNode(d, n)?.lane.id === r.lane.id);
        out.push(`      <bpmn:lane id="${lx}" name="${esc(r.lane.name)}">${members.map((n) => `<bpmn:flowNodeRef>${top.xid.get(n.id)}</bpmn:flowNodeRef>`).join('')}</bpmn:lane>`);
      }
      out.push('    </bpmn:laneSet>');
    }
    out.push(...container(top, nodes, '    ', 0));
    out.push('  </bpmn:process>');
  }
  out.push(...dataStores);

  // Diagram interchange: the top diagram, then one diagram per sub-process content.
  const bounds = (r: Rect) => `<dc:Bounds x="${num(r.x)}" y="${num(r.y)}" width="${num(r.w)}" height="${num(r.h)}" />`;
  for (const sc of scopes) {
    const idx = routeIndex(sc.d);
    out.push(`  <bpmndi:BPMNDiagram id="${claim(`BPMNDiagram_${sc.d.id}`)}" name="${esc(sc.d.name)}">`, `    <bpmndi:BPMNPlane id="${claim(`BPMNPlane_${sc.d.id}`)}" bpmnElement="${sc.plane}">`);
    if (!sc.nested) {
      for (const p of sc.d.pools) {
        out.push(`      <bpmndi:BPMNShape id="${claim(`${sc.xid.get(p.id)}_di`)}" bpmnElement="${sc.xid.get(p.id)}" isHorizontal="true">${bounds(p)}</bpmndi:BPMNShape>`);
        for (const r of laneRects(p)) {
          const lx = laneXid.get(r.lane.id);
          if (lx) out.push(`      <bpmndi:BPMNShape id="${claim(`${lx}_di`)}" bpmnElement="${lx}" isHorizontal="true">${bounds(r)}</bpmndi:BPMNShape>`);
        }
      }
    }
    for (const n of sc.d.nodes) {
      const extra = n.kind === 'subProcess' ? ' isExpanded="false"' : n.kind === 'exclusiveGateway' ? ' isMarkerVisible="true"' : '';
      out.push(`      <bpmndi:BPMNShape id="${claim(`${sc.xid.get(n.id)}_di`)}" bpmnElement="${sc.xid.get(n.id)}"${extra}>${bounds(n)}</bpmndi:BPMNShape>`);
    }
    for (const f of sc.flows) {
      const fx = sc.xid.get(f.id)!;
      if (!emitted.has(fx)) continue;
      const pts = flowRoute(sc.d, f, idx);
      if (pts.length < 2) continue;
      out.push(`      <bpmndi:BPMNEdge id="${claim(`${fx}_di`)}" bpmnElement="${fx}">${pts.map((p) => `<di:waypoint x="${num(p.x)}" y="${num(p.y)}" />`).join('')}</bpmndi:BPMNEdge>`);
    }
    out.push('    </bpmndi:BPMNPlane>', '  </bpmndi:BPMNDiagram>');
  }
  out.push('</bpmn:definitions>');
  return out.join('\n') + '\n';
}

// --- XML reader ---------------------------------------------------------------------------------

/** Text of an XML file: a byte order mark or the encoding in the XML declaration decides; UTF-8 otherwise. */
export function decodeXml(bytes: Uint8Array): string {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return new TextDecoder('utf-8').decode(bytes.subarray(3));
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  let head = '';
  for (let i = 0; i < Math.min(bytes.length, 256); i++) head += String.fromCharCode(bytes[i]);
  const label = /^<\?xml[^>]*?encoding\s*=\s*["']([A-Za-z0-9._-]{1,40})["']/.exec(head)?.[1].toLowerCase();
  if (label && label !== 'utf-8' && label !== 'utf8') {
    try {
      return new TextDecoder(label).decode(bytes);
    } catch {
      /* an encoding this runtime does not know: read as UTF-8 */
    }
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export interface XmlEl {
  name: string;
  local: string;
  ns: string;
  attrs: Map<string, string>;
  children: XmlEl[];
  text: string;
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

/** Minimal namespace-aware XML parser. No DTD, no external entities, no processing of PIs. */
export function parseXml(src: string): XmlEl {
  if (src.length > 64 * 1024 * 1024) throw new Error('The file is too large.');
  let i = src.charCodeAt(0) === 0xfeff ? 1 : 0;
  let elements = 0;
  const lineAt = (at: number) => src.slice(0, at).split('\n').length;
  const fail = (msg: string, at = i): never => {
    throw new Error(`Not well-formed XML (line ${lineAt(at)}): ${msg}`);
  };
  const decode = (s: string, at: number): string =>
    s.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[A-Za-z]+);/g, (_, e: string) => {
      if (e[0] !== '#') {
        if (!(e in ENTITIES)) fail(`unknown entity &${e};`, at);
        return ENTITIES[e];
      }
      const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      if (!(code === 0x9 || code === 0xa || code === 0xd || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff))) {
        fail('character reference to a character XML does not allow', at);
      }
      return String.fromCodePoint(code);
    });
  const stack: { el: XmlEl; scope: Map<string, string> }[] = [];
  let root: XmlEl | null = null;
  const NAME = /^[A-Za-z_:À-￯][\w.\-:·À-￯]*/;
  while (i < src.length) {
    const lt = src.indexOf('<', i);
    const textEnd = lt < 0 ? src.length : lt;
    if (textEnd > i) {
      const raw = src.slice(i, textEnd);
      if (stack.length) stack[stack.length - 1].el.text += decode(raw, i);
      else if (raw.trim()) fail('text outside the root element');
    }
    if (lt < 0) break;
    i = lt;
    if (src.startsWith('<?', i)) {
      const end = src.indexOf('?>', i + 2);
      if (end < 0) fail('a processing instruction is not closed');
      i = end + 2;
    } else if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4);
      if (end < 0) fail('a comment is not closed');
      i = end + 3;
    } else if (src.startsWith('<![CDATA[', i)) {
      const end = src.indexOf(']]>', i + 9);
      if (end < 0) fail('a CDATA section is not closed');
      if (!stack.length) fail('CDATA outside the root element');
      stack[stack.length - 1].el.text += src.slice(i + 9, end);
      i = end + 3;
    } else if (src.startsWith('<!', i)) {
      fail('DOCTYPE and entity declarations are not allowed');
    } else if (src.startsWith('</', i)) {
      const m = NAME.exec(src.slice(i + 2, i + 2 + 512));
      if (!m) fail('bad closing tag');
      const top = stack.pop();
      if (!top || top.el.name !== m![0]) fail(`closing tag </${m![0]}> does not match`);
      i += 2 + m![0].length;
      while (/\s/.test(src[i] ?? '')) i++;
      if (src[i] !== '>') fail('bad closing tag');
      i++;
    } else {
      const m = NAME.exec(src.slice(i + 1, i + 1 + 512));
      if (!m) fail('bad tag');
      if (root && !stack.length) fail('more than one root element');
      if (++elements > 500000) fail('too many elements');
      if (stack.length >= 256) fail('nested too deeply');
      const name = m![0];
      i += 1 + name.length;
      const rawAttrs: [string, string][] = [];
      let selfClose = false;
      for (;;) {
        const ws = /^\s*/.exec(src.slice(i, i + 4096))![0].length;
        i += ws;
        if (src[i] === '>') {
          i++;
          break;
        }
        if (src.startsWith('/>', i)) {
          i += 2;
          selfClose = true;
          break;
        }
        if (!ws) fail('attributes must be separated by spaces');
        const an = NAME.exec(src.slice(i, i + 512));
        if (!an) fail('bad attribute');
        i += an![0].length;
        while (/\s/.test(src[i] ?? '')) i++;
        if (src[i] !== '=') fail(`attribute ${an![0]} has no value`);
        i++;
        while (/\s/.test(src[i] ?? '')) i++;
        const q = src[i];
        if (q !== '"' && q !== "'") fail('attribute values must be quoted');
        const end = src.indexOf(q, i + 1);
        if (end < 0) fail('an attribute value is not closed');
        const rawVal = src.slice(i + 1, end);
        if (rawVal.includes('<')) fail('"<" in an attribute value');
        if (rawAttrs.some(([k]) => k === an![0])) fail(`attribute ${an![0]} appears twice`);
        if (rawAttrs.length > 256) fail('too many attributes');
        rawAttrs.push([an![0], decode(rawVal.replace(/[\t\n\r]/g, ' '), i)]);
        i = end + 1;
      }
      const parentScope = stack.length ? stack[stack.length - 1].scope : new Map<string, string>([['xml', 'http://www.w3.org/XML/1998/namespace']]);
      let scope = parentScope;
      for (const [k, v] of rawAttrs) {
        if (k === 'xmlns' || k.startsWith('xmlns:')) {
          if (scope === parentScope) scope = new Map(parentScope);
          scope.set(k === 'xmlns' ? '' : k.slice(6), v);
        }
      }
      const colon = name.indexOf(':');
      const prefix = colon < 0 ? '' : name.slice(0, colon);
      const ns = scope.get(prefix) ?? '';
      if (prefix && !scope.has(prefix)) fail(`undeclared namespace prefix ${prefix}`);
      const el: XmlEl = { name, local: colon < 0 ? name : name.slice(colon + 1), ns, attrs: new Map(rawAttrs), children: [], text: '' };
      if (stack.length) stack[stack.length - 1].el.children.push(el);
      else root = el;
      if (!selfClose) stack.push({ el, scope });
    }
  }
  if (stack.length) fail(`element <${stack[stack.length - 1].el.name}> is not closed`, src.length);
  if (!root) fail('no root element');
  return root!;
}

// --- BPMN 2.0 XML import ------------------------------------------------------------------------

const TAG_KIND: Record<string, BpmnNodeKind> = {
  startEvent: 'startEvent', endEvent: 'endEvent', intermediateCatchEvent: 'intermediateEvent', intermediateThrowEvent: 'intermediateEvent',
  boundaryEvent: 'intermediateEvent', task: 'task', userTask: 'userTask', serviceTask: 'serviceTask', scriptTask: 'scriptTask',
  manualTask: 'manualTask', businessRuleTask: 'businessRuleTask', sendTask: 'sendTask', receiveTask: 'receiveTask',
  subProcess: 'subProcess', adHocSubProcess: 'subProcess', transaction: 'subProcess', callActivity: 'subProcess',
  exclusiveGateway: 'exclusiveGateway', parallelGateway: 'parallelGateway', inclusiveGateway: 'inclusiveGateway',
  eventBasedGateway: 'eventBasedGateway', complexGateway: 'inclusiveGateway',
  dataObjectReference: 'dataObject', dataStoreReference: 'dataStore', textAnnotation: 'annotation',
};
const DEF_KIND: Record<string, BpmnEventDef> = {
  messageEventDefinition: 'message', timerEventDefinition: 'timer', errorEventDefinition: 'error', signalEventDefinition: 'signal',
  escalationEventDefinition: 'escalation', conditionalEventDefinition: 'conditional', terminateEventDefinition: 'terminate',
  compensateEventDefinition: 'compensation',
};

export interface BpmnImportResult {
  /** The top diagram; sub-process contents are further diagrams, linked from their sub-processes. */
  diagram: ProcessDiagram;
  /** Every diagram the import added, the top one first. */
  diagrams: ProcessDiagram[];
  notes: string[];
}

/** Elements that carry no drawing of their own, or that Open Modeler keeps elsewhere: not reported as skipped. */
const QUIET = new Set([
  'laneSet', 'participant', 'messageFlow', 'dataObject', 'documentation', 'extensionElements', 'property', 'ioSpecification',
  'incoming', 'outgoing', 'dataInputAssociation', 'dataOutputAssociation', 'multiInstanceLoopCharacteristics', 'standardLoopCharacteristics',
  'auditing', 'monitoring', 'conversation', 'conversationLink', 'group', 'category',
]);

/**
 * Reads a BPMN 2.0 file into new process diagrams of `doc` (pushed to doc.processDiagrams): one
 * for the file, one more for the content of each sub-process. Links written by Open Modeler (business
 * processes, entities, CRUD letters) are restored by id, then by name; a business process that
 * cannot be found is created.
 */
export function importBpmn(doc: ModelDocument, text: string, fallbackName = 'Imported process'): BpmnImportResult {
  const root = parseXml(text);
  if (root.local !== 'definitions' || root.ns !== BPMN_NS) throw new Error('Not a BPMN 2.0 file: the root element is not definitions in the BPMN 2.0 namespace.');
  const room = BPMN_LIMITS.diagrams - (doc.processDiagrams ?? []).length;
  if (room <= 0) throw new Error(`A document holds at most ${BPMN_LIMITS.diagrams} process diagrams.`);
  const notes: string[] = [];
  const bpmn = (el: XmlEl) => el.ns === BPMN_NS;
  const kids = (el: XmlEl, local: string) => el.children.filter((c) => c.local === local && bpmn(c));
  const kid = (el: XmlEl, local: string) => el.children.find((c) => c.local === local && bpmn(c));
  const attr = (el: XmlEl, n: string) => el.attrs.get(n);
  const all: XmlEl[] = [];
  const walk = (el: XmlEl) => {
    all.push(el);
    el.children.forEach(walk);
  };
  walk(root);
  const refName = (v: string | undefined) => (v ?? '').trim().replace(/^.*:/, '');
  // Diagram interchange: bounds of every shape, from every plane (sub-process contents may have their own).
  const bounds = new Map<string, Rect>();
  for (const el of all) {
    if (el.local !== 'BPMNShape' || el.ns !== BPMNDI_NS) continue;
    const b = el.children.find((c) => c.local === 'Bounds' && c.ns === DC_NS);
    const target = refName(el.attrs.get('bpmnElement'));
    if (!b || !target || bounds.has(target)) continue;
    const r = { x: Number(b.attrs.get('x')), y: Number(b.attrs.get('y')), w: Number(b.attrs.get('width')), h: Number(b.attrs.get('height')) };
    if ([r.x, r.y, r.w, r.h].every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6) && r.w > 0 && r.h > 0) bounds.set(target, r);
  }
  const collab = kid(root, 'collaboration');
  const processEls = kids(root, 'process');
  const names = new Set((doc.processDiagrams ?? []).map((d) => d.name.toLowerCase()));
  const created: ProcessDiagram[] = [];
  const oneLine = (v: string | undefined) => (v ?? '').replace(/\s+/g, ' ').trim().slice(0, 255);
  const newDiagram = (name: string): ProcessDiagram => {
    const d: ProcessDiagram = { id: uid(), name: uniqueName(oneLine(name) || fallbackName, [...names], ' '), pools: [], nodes: [], flows: [] };
    names.add(d.name.toLowerCase());
    created.push(d);
    return d;
  };
  const top = newDiagram(attr(root, 'name') || attr(collab ?? root, 'name') || attr(processEls[0] ?? root, 'name') || fallbackName);
  const topDoc = (collab ? kid(collab, 'documentation') : processEls.length === 1 ? kid(processEls[0], 'documentation') : undefined)?.text.trim();
  if (topDoc) top.documentation = topDoc.slice(0, 20000);

  const idOf = new Map<string, Id>(); // XML id -> new node or pool id
  const home = new Map<Id, ProcessDiagram>(); // new node or pool id -> its diagram
  const poolOfProcess = new Map<string, BpmnPool>();
  for (const part of collab ? kids(collab, 'participant') : []) {
    if (top.pools.length >= MAX_POOLS) break;
    const xid = attr(part, 'id') ?? '';
    const b = bounds.get(xid) ?? { x: 0, y: top.pools.reduce((m, p) => Math.max(m, p.y + p.h + 40), 0), w: 900, h: 240 };
    const pool: BpmnPool = { id: uid(), name: oneLine(attr(part, 'name')), x: b.x, y: b.y, w: Math.max(b.w, 200), h: Math.max(b.h, 60), lanes: [] };
    top.pools.push(pool);
    if (xid) idOf.set(xid, pool.id);
    home.set(pool.id, top);
    const pref = refName(attr(part, 'processRef'));
    if (pref) poolOfProcess.set(pref, pool);
  }
  const processByName = (name: string) => (doc.processes ?? []).find((p) => p.name.toLowerCase() === name.toLowerCase());
  // Flows are resolved once every element exists; both ends must then sit in the same diagram.
  const pending: { el: XmlEl; d: ProcessDiagram; kind: 'sequence' | 'association' }[] = [];
  const pendingData: { owner: string; dataRef: string; input: boolean; crud?: string }[] = [];
  const pendingDefaults = new Map<string, string>(); // flow XML id -> source XML id
  let unknown = 0;
  let overLimit = 0;
  let autoPlaced = 0;
  let total = 0;
  let crossDropped = 0;
  const extOf = (el: XmlEl) => el.children.find((c) => c.local === 'extensionElements' && bpmn(c))?.children.filter((c) => c.ns === MODELER_NS) ?? [];
  const slots = new Map<ProcessDiagram, { x: number; y: number }>();
  const place = (d: ProcessDiagram, kind: BpmnNodeKind, xid: string): Rect => {
    const b = bounds.get(xid);
    if (b) return b;
    autoPlaced++;
    const slot = slots.get(d) ?? { x: 80, y: 80 };
    const m = BPMN_META[kind];
    const r = { x: slot.x, y: slot.y, w: m.w, h: m.h };
    slot.x += 160;
    if (slot.x > 1500) {
      slot.x = 80;
      slot.y += 140;
    }
    slots.set(d, slot);
    return r;
  };

  const readNode = (el: XmlEl, kind: BpmnNodeKind, d: ProcessDiagram, depth: number): void => {
    const xid = attr(el, 'id') ?? '';
    if (!xid) return;
    if (d.nodes.length >= MAX_NODES || total >= MAX_NODES * 10) {
      overLimit++;
      return;
    }
    const r = place(d, kind, xid);
    const node: BpmnNode = {
      id: uid(), kind, name: (kind === 'annotation' ? kid(el, 'text')?.text ?? '' : attr(el, 'name') ?? '').slice(0, 2000),
      x: r.x, y: r.y, w: r.w, h: r.h,
    };
    total++;
    const label2 = node.name || xid;
    if (el.local === 'intermediateThrowEvent') node.throwing = true;
    if (el.local === 'boundaryEvent') notes.push(`Boundary event "${label2}" was imported as a free intermediate event.`);
    if (el.local === 'callActivity') notes.push(`Call activity "${label2}" was imported as a collapsed sub-process.`);
    if (el.local === 'complexGateway') notes.push(`Complex gateway "${label2}" was imported as an inclusive gateway.`);
    if (isEvent(kind)) {
      const defs = el.children.filter((c) => bpmn(c) && DEF_KIND[c.local]);
      const def = defs.find((c) => !(DEF_KIND[c.local] === 'terminate' && kind !== 'endEvent'));
      if (def) node.eventDef = DEF_KIND[def.local];
      if (defs.length > 1) notes.push(`Event "${label2}" has several event definitions; only the first was kept.`);
    }
    const docText = kid(el, 'documentation')?.text.trim();
    if (docText) node.documentation = docText.slice(0, 20000);
    for (const x of extOf(el)) {
      if (x.local === 'process' && isActivity(kind)) {
        const ref = x.attrs.get('ref') ?? '';
        const name = (x.attrs.get('name') ?? '').trim().slice(0, 255);
        let p = (doc.processes ?? []).find((q) => q.id === ref) ?? (name ? processByName(name) : undefined);
        if (!p && name) {
          p = addProcess(doc, name);
          notes.push(`Business process "${p.name}" was created for activity "${node.name}".`);
        }
        if (p) node.processId = p.id;
      }
      if (x.local === 'entity' && isData(kind)) {
        const m = doc.models.find((q) => q.id === x.attrs.get('model'));
        let e = m?.entities.find((q) => q.id === x.attrs.get('entity'));
        let mid = m?.id;
        if (!e) {
          const [mn, en] = (x.attrs.get('label') ?? '').split(' / ');
          const m2 = doc.models.find((q) => q.name === mn);
          e = m2?.entities.find((q) => q.name === en);
          mid = m2?.id;
        }
        if (e && mid && !node.entities?.some((q) => q.modelId === mid && q.entityId === e!.id)) (node.entities ??= []).push({ modelId: mid, entityId: e.id });
        else if (!e || !mid) notes.push(`Data "${node.name}": ${x.attrs.get('label') ?? 'an entity'} is not in this document; the link was dropped.`);
      }
    }
    d.nodes.push(node);
    idOf.set(xid, node.id);
    home.set(node.id, d);
    // Data associations live inside activities and events.
    for (const c of el.children) {
      if (!bpmn(c) || (c.local !== 'dataInputAssociation' && c.local !== 'dataOutputAssociation')) continue;
      const crud = extOf(c).find((x) => x.local === 'crud')?.attrs.get('ops');
      if (c.local === 'dataInputAssociation') for (const sr of kids(c, 'sourceRef')) pendingData.push({ owner: xid, dataRef: sr.text.trim(), input: true, crud });
      else {
        const t = kid(c, 'targetRef');
        if (t) pendingData.push({ owner: xid, dataRef: t.text.trim(), input: false, crud });
      }
    }
    const def = attr(el, 'default');
    if (def) pendingDefaults.set(def, xid);
    // The content of a sub-process becomes a diagram of its own.
    if (kind === 'subProcess' && el.children.some((c) => bpmn(c) && (TAG_KIND[c.local] || c.local === 'sequenceFlow'))) {
      if (depth >= BPMN_LIMITS.depth || created.length >= room) {
        notes.push(`The content of sub-process "${label2}" was not imported: ${depth >= BPMN_LIMITS.depth ? `more than ${BPMN_LIMITS.depth} levels deep` : `the document would pass ${BPMN_LIMITS.diagrams} diagrams`}.`);
      } else {
        const child = newDiagram(node.name || 'Sub-process');
        const cdoc = kid(el, 'documentation')?.text.trim();
        if (cdoc) child.documentation = cdoc.slice(0, 20000);
        node.childId = child.id;
        if (kid(el, 'laneSet')) notes.push(`Lanes inside sub-process "${label2}" were not imported.`);
        readContainer(el, child, depth + 1);
      }
    }
  };

  const readContainer = (c: XmlEl, d: ProcessDiagram, depth: number): void => {
    for (const el of c.children) {
      if (!bpmn(el)) continue;
      const kind = TAG_KIND[el.local];
      if (kind) readNode(el, kind, d, depth);
      else if (el.local === 'sequenceFlow') pending.push({ el, d, kind: 'sequence' });
      else if (el.local === 'association') pending.push({ el, d, kind: 'association' });
      else if (!QUIET.has(el.local) && !DEF_KIND[el.local]) unknown++;
    }
  };

  for (const proc of processEls) {
    const pool = poolOfProcess.get(attr(proc, 'id') ?? '');
    const laneSet = kid(proc, 'laneSet');
    const laneEls = laneSet ? kids(laneSet, 'lane') : [];
    if (pool && laneEls.length) {
      const lanes = laneEls.map((l) => ({ name: oneLine(attr(l, 'name')), b: bounds.get(attr(l, 'id') ?? '') }));
      const withBounds = lanes.every((l) => l.b);
      const ordered = withBounds ? [...lanes].sort((a, b) => a.b!.y - b.b!.y) : lanes;
      setLanes(pool, ordered.map((l) => ({ name: l.name || 'Lane', h: withBounds ? l.b!.h : pool.h / lanes.length })));
      if (laneEls.some((l) => kid(l, 'childLaneSet'))) notes.push(`Pool "${pool.name}": nested lanes were flattened to one level.`);
    }
    if (!pool && top.pools.length) notes.push(`Process "${attr(proc, 'name') ?? attr(proc, 'id')}" has no pool in the collaboration; its elements were placed as drawn.`);
    readContainer(proc, top, 0);
  }
  if (collab) readContainer(collab, top, 0);

  const node = (xid: string) => idOf.get(refName(xid));
  const sameDiagram = (a: Id, b: Id, d: ProcessDiagram) => home.get(a) === d && home.get(b) === d;
  // An element inside a sub-process's content, seen from diagram `d`: the sub-process holding it.
  const ownerOf = new Map<Id, Id>(); // content diagram id -> sub-process node id
  for (const d of created) for (const n of d.nodes) if (n.childId) ownerOf.set(n.childId, n.id);
  let lifted = 0;
  const lift = (id: Id, d: ProcessDiagram): Id | undefined => {
    let cur: Id | undefined = id;
    for (let i = 0; cur && home.get(cur) !== d && i <= BPMN_LIMITS.depth + 1; i++) cur = ownerOf.get(home.get(cur)?.id ?? '');
    return cur && home.get(cur) === d ? cur : undefined;
  };
  const xidOfFlow = new Map<string, Id>();
  for (const p of pending) {
    const s2 = node(attr(p.el, 'sourceRef') ?? '');
    const t2 = node(attr(p.el, 'targetRef') ?? '');
    if (!s2 || !t2 || s2 === t2 || p.d.flows.length >= MAX_FLOWS) {
      if (p.kind === 'sequence') notes.push(`Sequence flow ${attr(p.el, 'id') ?? ''} was skipped: an end is missing.`);
      continue;
    }
    if (!sameDiagram(s2, t2, p.d)) {
      crossDropped++;
      continue;
    }
    const f: BpmnFlow = { id: uid(), kind: p.kind, sourceId: s2, targetId: t2 };
    if (p.kind === 'sequence') {
      const name = attr(p.el, 'name');
      if (name?.trim()) f.name = name.slice(0, 1000);
      const cond = kid(p.el, 'conditionExpression')?.text.trim();
      if (cond) f.condition = cond.slice(0, 4000);
      xidOfFlow.set(attr(p.el, 'id') ?? '', f.id);
    }
    p.d.flows.push(f);
  }
  for (const [flowXid, srcXid] of pendingDefaults) {
    const id = xidOfFlow.get(flowXid);
    const d = id ? home.get(node(srcXid) ?? '') : undefined;
    const f = d?.flows.find((x) => x.id === id);
    if (f && f.sourceId === node(srcXid)) {
      f.isDefault = true;
      delete f.condition;
    }
  }
  for (const el of collab ? kids(collab, 'messageFlow') : []) {
    const s0 = node(attr(el, 'sourceRef') ?? '');
    const t0 = node(attr(el, 'targetRef') ?? '');
    // A message flow into a sub-process's content is drawn to the sub-process.
    const s2 = s0 && lift(s0, top);
    const t2 = t0 && lift(t0, top);
    if (!s2 || !t2 || s2 === t2 || top.flows.length >= MAX_FLOWS) {
      notes.push(`Message flow ${attr(el, 'id') ?? ''} was skipped: an end is missing.`);
      continue;
    }
    if (s2 !== s0 || t2 !== t0) lifted++;
    if (top.flows.some((f) => f.kind === 'message' && f.sourceId === s2 && f.targetId === t2)) continue;
    const f: BpmnFlow = { id: uid(), kind: 'message', sourceId: s2, targetId: t2 };
    const name = attr(el, 'name');
    if (name?.trim()) f.name = name.slice(0, 1000);
    top.flows.push(f);
  }
  // A data association may name the data object itself rather than a drawn reference to it.
  const refOfObject = new Map<string, string>();
  for (const el of all) {
    if (el.local !== 'dataObjectReference' || !bpmn(el)) continue;
    const obj = refName(el.attrs.get('dataObjectRef'));
    if (obj && !refOfObject.has(obj)) refOfObject.set(obj, el.attrs.get('id') ?? '');
  }
  const dataNode = (xid: string) => node(xid) ?? node(refOfObject.get(refName(xid)) ?? '');
  for (const p of pendingData) {
    const data = dataNode(p.dataRef);
    const d = data ? home.get(data) : undefined;
    const o0 = node(p.owner);
    // An activity inside a sub-process that uses data of the outer process: the sub-process uses it.
    const owner = o0 && d ? lift(o0, d) : undefined;
    if (!o0 || !data || !d || d.flows.length >= MAX_FLOWS) continue;
    if (!owner || !sameDiagram(owner, data, d)) {
      crossDropped++;
      continue;
    }
    if (owner !== o0) lifted++;
    const crud = normalizeOps(p.crud ?? (p.input ? 'R' : 'U')) || (p.input ? 'R' : 'U');
    const [from, to] = p.input ? [data, owner] : [owner, data];
    const same = d.flows.find((f) => f.kind === 'data' && f.sourceId === from && f.targetId === to);
    if (same) same.crud = normalizeOps((same.crud ?? '') + crud);
    else d.flows.push({ id: uid(), kind: 'data', sourceId: from, targetId: to, crud });
  }
  if (lifted) notes.push(`${lifted} flow(s) to elements inside sub-processes were drawn to the sub-process itself.`);
  if (crossDropped) notes.push(`${crossDropped} flow(s) between a sub-process's content and the outside were not imported.`);
  if (unknown) notes.push(`${unknown} element(s) of kinds Open Modeler does not draw were skipped.`);
  if (overLimit) notes.push(`${overLimit} element(s) beyond the limit of ${MAX_NODES} per diagram were skipped.`);
  if (autoPlaced) notes.push(`${autoPlaced} element(s) had no position in the file and were laid out in rows.`);
  if (!top.nodes.length && !top.pools.length) throw new Error('The BPMN file has no process elements.');
  (doc.processDiagrams ??= []).push(...created);
  return { diagram: top, diagrams: created, notes };
}
