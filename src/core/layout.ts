import type { Attribute, Entity, Id, Point, Relationship } from './types';
import { formatType } from './datatypes';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type DisplayLevel = 'all' | 'keys' | 'pk' | 'none';

export interface DisplayOptions {
  level: DisplayLevel;
  showTypes: boolean;
  showNulls: boolean;
  /** Barker notation: prefix attributes with # (key), * (mandatory) or o (optional). */
  attrMarks?: boolean;
}

export const DEFAULT_DISPLAY: DisplayOptions = { level: 'all', showTypes: true, showNulls: false };

export const FONT_FAMILY = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
export const FONT_SIZE = 12;
export const HEADER_H = 24;
export const ROW_H = 18;
export const PAD = 8;

let ctx: CanvasRenderingContext2D | null | undefined;
const widthCache = new Map<string, number>();

/** Text width in px. Uses canvas metrics in the browser and an estimate elsewhere (tests). */
export function textWidth(text: string, bold = false): number {
  const key = (bold ? 'b' : 'n') + text;
  const hit = widthCache.get(key);
  if (hit !== undefined) return hit;
  if (ctx === undefined) {
    ctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  }
  let w: number;
  if (ctx) {
    ctx.font = `${bold ? 'bold ' : ''}${FONT_SIZE}px ${FONT_FAMILY}`;
    w = ctx.measureText(text).width;
  } else {
    w = text.length * (bold ? 7.2 : 6.6);
  }
  if (widthCache.size > 50000) widthCache.clear();
  widthCache.set(key, w);
  return w;
}

export interface RowLayout {
  attr: Attribute;
  y: number;
  fk: boolean;
}

export interface EntityLayout {
  w: number;
  h: number;
  title: string;
  rows: RowLayout[];
  sepY: number | null;
  typeX: number;
  nullX: number;
}

/** Splits note text into lines that fit a width. Long words are broken. */
export function wrapText(text: string, width: number, maxLines = 200): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '';
    for (let word of paragraph.split(/\s+/)) {
      while (textWidth(word) > width && word.length > 1) {
        // a single word wider than the box: cut it where it stops fitting
        let cut = word.length - 1;
        while (cut > 1 && textWidth((line ? line + ' ' : '') + word.slice(0, cut)) > width) cut--;
        lines.push((line ? line + ' ' : '') + word.slice(0, cut));
        line = '';
        word = word.slice(cut);
        if (lines.length >= maxLines) return lines;
      }
      const next = line ? `${line} ${word}` : word;
      if (line && textWidth(next) > width) {
        lines.push(line);
        line = word;
        if (lines.length >= maxLines) return lines;
      } else {
        line = next;
      }
    }
    lines.push(line);
    if (lines.length >= maxLines) return lines;
  }
  return lines;
}

export const attrLabel = (a: Attribute, fk: boolean, marks = false): string =>
  (marks ? (a.isPK ? '# ' : a.nullable ? 'o ' : '* ') : '') + (fk ? `${a.name} (FK)` : a.name);

export function measureEntity(e: Entity, fkIds: Set<Id>, d: DisplayOptions): EntityLayout {
  const title = e.schema ? `${e.schema}.${e.name}` : e.name;
  const attrs = e.attributes.filter(
    (a) => d.level === 'all' || (d.level === 'keys' && (a.isPK || fkIds.has(a.id))) || (d.level === 'pk' && a.isPK),
  );
  let nameW = 0;
  let typeW = 0;
  for (const a of attrs) {
    nameW = Math.max(nameW, textWidth(attrLabel(a, fkIds.has(a.id), d.attrMarks), a.isPK));
    if (d.showTypes) typeW = Math.max(typeW, textWidth(formatType(a)));
  }
  const nullW = d.showNulls && attrs.length ? textWidth('NOT NULL') : 0;
  const typeX = PAD + nameW + 16;
  const nullX = typeX + (typeW ? typeW + 14 : 0);
  const contentW = attrs.length ? nullX + (nullW ? nullW : -14) + PAD : 0;
  // A role badge sits left of the centred title, so reserve room for it on both sides.
  const badge = e.role ? 36 : 0;
  const w = Math.ceil(Math.max(textWidth(title, true) + 2 * PAD + 8 + badge, contentW, 100) / 10) * 10;
  const rows: RowLayout[] = [];
  let y = HEADER_H;
  let sepY: number | null = null;
  if (d.level !== 'none') {
    const pk = attrs.filter((a) => a.isPK);
    const rest = attrs.filter((a) => !a.isPK);
    y += 2;
    for (const a of pk) {
      y += ROW_H;
      rows.push({ attr: a, y: y - 5, fk: fkIds.has(a.id) });
    }
    y += pk.length ? 4 : 8;
    sepY = y;
    y += 2;
    for (const a of rest) {
      y += ROW_H;
      rows.push({ attr: a, y: y - 5, fk: fkIds.has(a.id) });
    }
    y += rest.length ? 6 : 8;
  }
  return { w, h: y, title, rows, sepY, typeX, nullX };
}

export type Side = 'l' | 'r' | 't' | 'b';

export interface Route {
  relId: Id;
  points: Point[];
  parentSide: Side;
  childSide: Side;
}

function pickSides(p: Rect, c: Rect): [Side, Side] {
  const gapX = Math.max(c.x - (p.x + p.w), p.x - (c.x + c.w));
  const gapY = Math.max(c.y - (p.y + p.h), p.y - (c.y + c.h));
  // Prefer top/bottom connections whenever the boxes are clearly stacked: the horizontal run
  // then travels in the gap between rows instead of through neighbouring boxes.
  const horizontal = gapY >= 30 ? false : gapX > 0 ? true : gapY <= 0;
  if (horizontal) return p.x + p.w / 2 <= c.x + c.w / 2 ? ['r', 'l'] : ['l', 'r'];
  return p.y + p.h / 2 <= c.y + c.h / 2 ? ['b', 't'] : ['t', 'b'];
}

/**
 * Orthogonal routes for every relationship whose two ends are on the diagram.
 * `bends` moves the middle segment of a line away from the half-way position (manual routing).
 */
export function computeRoutes(rels: Relationship[], rects: Map<Id, Rect>, bends?: Record<Id, number>): Map<Id, Route> {
  // Hot path while boxes are dragged on large models: plain arrays and per-entity side lists,
  // no string keys. Anchors on one side of a box are spread evenly, ordered by where the other
  // end of each line is (then by relationship id, so the order is stable).
  const n = rels.length;
  const sideP: Side[] = new Array(n);
  const sideC: Side[] = new Array(n);
  const pts = new Float64Array(n * 4); // parent x, y, child x, y
  const live = new Uint8Array(n);
  interface End { i: number; child: boolean; other: number; id: Id }
  const lists = new Map<Id, Partial<Record<Side, End[]>>>();
  const push = (entityId: Id, side: Side, e: End) => {
    let bySide = lists.get(entityId);
    if (!bySide) lists.set(entityId, (bySide = {}));
    (bySide[side] ??= []).push(e);
  };
  for (let i = 0; i < n; i++) {
    const r = rels[i];
    const p = rects.get(r.parentId);
    const c = rects.get(r.childId);
    if (!p || !c) continue;
    live[i] = 1;
    const [sp, sc] = r.parentId === r.childId ? (['r', 't'] as [Side, Side]) : pickSides(p, c);
    sideP[i] = sp;
    sideC[i] = sc;
    push(r.parentId, sp, { i, child: false, other: sp === 'l' || sp === 'r' ? c.y + c.h / 2 : c.x + c.w / 2, id: r.id });
    push(r.childId, sc, { i, child: true, other: sc === 'l' || sc === 'r' ? p.y + p.h / 2 : p.x + p.w / 2, id: r.id });
  }
  for (const [entityId, bySide] of lists) {
    const rect = rects.get(entityId)!;
    for (const side of ['l', 'r', 't', 'b'] as Side[]) {
      const list = bySide[side];
      if (!list) continue;
      if (list.length > 1) list.sort((a, b) => a.other - b.other || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const k = list.length + 1;
      for (let j = 0; j < list.length; j++) {
        const t = (j + 1) / k;
        const e = list[j];
        const x = side === 'l' ? rect.x : side === 'r' ? rect.x + rect.w : rect.x + rect.w * t;
        const y = side === 't' ? rect.y : side === 'b' ? rect.y + rect.h : rect.y + rect.h * t;
        const o = e.i * 4 + (e.child ? 2 : 0);
        pts[o] = x;
        pts[o + 1] = y;
      }
    }
  }
  const routes = new Map<Id, Route>();
  for (let i = 0; i < n; i++) {
    if (!live[i]) continue;
    const r = rels[i];
    const a = { x: pts[i * 4], y: pts[i * 4 + 1] };
    const b = { x: pts[i * 4 + 2], y: pts[i * 4 + 3] };
    let points: Point[];
    if (r.parentId === r.childId) {
      const rect = rects.get(r.parentId)!;
      const out = rect.x + rect.w + 28;
      const top = rect.y - 28;
      points = [a, { x: out, y: a.y }, { x: out, y: top }, { x: b.x, y: top }, b];
    } else if (sideP[i] === 'l' || sideP[i] === 'r') {
      const mid = (a.x + b.x) / 2 + (bends?.[r.id] ?? 0);
      points = [a, { x: mid, y: a.y }, { x: mid, y: b.y }, b];
    } else {
      const mid = (a.y + b.y) / 2 + (bends?.[r.id] ?? 0);
      points = [a, { x: a.x, y: mid }, { x: b.x, y: mid }, b];
    }
    routes.set(r.id, { relId: r.id, points, parentSide: sideP[i], childSide: sideC[i] });
  }
  return routes;
}

export function boundsOf(rects: Iterable<Rect>): Rect | null {
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  for (const r of rects) {
    x1 = Math.min(x1, r.x);
    y1 = Math.min(y1, r.y);
    x2 = Math.max(x2, r.x + r.w);
    y2 = Math.max(y2, r.y + r.h);
  }
  return x1 === Infinity ? null : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export const intersects = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Nearest position to `start` where a w x h box overlaps none of `taken` (searched in rings). */
export function findFreeSpot(taken: Rect[], w: number, h: number, start: Point, margin = 30): Point {
  const free = (x: number, y: number) =>
    !taken.some((r) => intersects({ x: x - margin, y: y - margin, w: w + 2 * margin, h: h + 2 * margin }, r));
  const snap = (v: number) => Math.round(v / 10) * 10;
  const sx = snap(start.x);
  const sy = snap(start.y);
  if (free(sx, sy)) return { x: sx, y: sy };
  const STEP = 40;
  for (let ring = 1; ring <= 60; ring++) {
    for (let i = -ring; i <= ring; i++) {
      const candidates: [number, number][] = [[i, ring], [i, -ring], [ring, i], [-ring, i]];
      for (const [cx, cy] of candidates) {
        const x = sx + cx * STEP;
        const y = sy + cy * STEP;
        if (free(x, y)) return { x, y };
      }
    }
  }
  return { x: sx, y: sy };
}

export interface LayoutNode {
  id: Id;
  w: number;
  h: number;
}

/**
 * Hierarchical (layered) auto layout: parents above children, barycenter ordering to reduce
 * crossings, unrelated entities in a grid underneath. Deterministic and iterative (no recursion).
 */
export function autoLayout(nodes: LayoutNode[], edges: [Id, Id][], origin: Point = { x: 40, y: 40 }): Record<Id, Point> {
  const HGAP = 60;
  const VGAP = 80;
  const ids = new Set(nodes.map((n) => n.id));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = new Map<Id, Id[]>();
  const inc = new Map<Id, Id[]>();
  const indeg = new Map<Id, number>();
  const seen = new Set<string>();
  const connected = new Set<Id>();
  for (const [p, c] of edges) {
    if (p === c || !ids.has(p) || !ids.has(c) || seen.has(`${p}>${c}`) || seen.has(`${c}>${p}`)) continue;
    seen.add(`${p}>${c}`);
    out.set(p, [...(out.get(p) ?? []), c]);
    inc.set(c, [...(inc.get(c) ?? []), p]);
    indeg.set(c, (indeg.get(c) ?? 0) + 1);
    connected.add(p);
    connected.add(c);
  }
  const graph = nodes.filter((n) => connected.has(n.id));
  const isolated = nodes.filter((n) => !connected.has(n.id));

  // Layer assignment: longest path, breaking cycles at the node with the fewest open parents.
  const layer = new Map<Id, number>();
  const done = new Set<Id>();
  const queue = graph.filter((n) => !indeg.get(n.id)).map((n) => n.id);
  let qi = 0;
  while (done.size < graph.length) {
    if (qi >= queue.length) {
      let best: Id | undefined;
      for (const n of graph) {
        if (done.has(n.id)) continue;
        if (best === undefined || (indeg.get(n.id) ?? 0) < (indeg.get(best) ?? 0)) best = n.id;
      }
      indeg.set(best!, 0);
      queue.push(best!);
    }
    const u = queue[qi++];
    if (done.has(u)) continue;
    done.add(u);
    if (!layer.has(u)) layer.set(u, 0);
    for (const v of out.get(u) ?? []) {
      if (done.has(v)) continue;
      layer.set(v, Math.max(layer.get(v) ?? 0, layer.get(u)! + 1));
      indeg.set(v, (indeg.get(v) ?? 1) - 1);
      if ((indeg.get(v) ?? 0) <= 0) queue.push(v);
    }
  }
  const layers: Id[][] = [];
  for (const n of graph) {
    const l = layer.get(n.id) ?? 0;
    (layers[l] ??= []).push(n.id);
  }
  for (let i = 0; i < layers.length; i++) layers[i] ??= [];

  // Barycenter ordering, a few sweeps down and up.
  const index = new Map<Id, number>();
  const reindex = () => layers.forEach((row) => row.forEach((id, i) => index.set(id, i)));
  reindex();
  const bary = (id: Id, neighbours: Map<Id, Id[]>): number => {
    const ns = neighbours.get(id) ?? [];
    if (!ns.length) return index.get(id)!;
    return ns.reduce((sum, n) => sum + index.get(n)!, 0) / ns.length;
  };
  for (let sweep = 0; sweep < 4; sweep++) {
    for (let i = 1; i < layers.length; i++) {
      const keyed = layers[i].map((id) => ({ id, k: bary(id, inc) }));
      keyed.sort((a, b) => a.k - b.k);
      layers[i] = keyed.map((x) => x.id);
      reindex();
    }
    for (let i = layers.length - 2; i >= 0; i--) {
      const keyed = layers[i].map((id) => ({ id, k: bary(id, out) }));
      keyed.sort((a, b) => a.k - b.k);
      layers[i] = keyed.map((x) => x.id);
      reindex();
    }
  }

  // Finish with a downward sweep so childless entities end up next to their siblings.
  for (let i = 1; i < layers.length; i++) {
    const keyed = layers[i].map((id) => ({ id, k: bary(id, inc) }));
    keyed.sort((a, b) => a.k - b.k);
    layers[i] = keyed.map((x) => x.id);
    reindex();
  }

  // Coordinates. Very wide layers wrap onto extra rows.
  const area = nodes.reduce((s, n) => s + (n.w + HGAP) * (n.h + VGAP), 0);
  const maxRowW = Math.max(1400, Math.sqrt(area) * 1.8);
  const rows: Id[][] = [];
  for (const row of layers) {
    let cur: Id[] = [];
    let w = 0;
    for (const id of row) {
      const nw = byId.get(id)!.w + HGAP;
      if (cur.length && w + nw > maxRowW) {
        rows.push(cur);
        cur = [];
        w = 0;
      }
      cur.push(id);
      w += nw;
    }
    if (cur.length) rows.push(cur);
  }
  const rowW = (row: Id[]) => row.reduce((s, id) => s + byId.get(id)!.w, 0) + HGAP * Math.max(0, row.length - 1);
  const widest = rows.reduce((m, r) => Math.max(m, rowW(r)), 0);
  const pos: Record<Id, Point> = {};
  const snap = (v: number) => Math.round(v / 10) * 10;
  let y = origin.y;
  for (const row of rows) {
    let x = origin.x + (widest - rowW(row)) / 2;
    let h = 0;
    for (const id of row) {
      const n = byId.get(id)!;
      pos[id] = { x: snap(x), y: snap(y) };
      x += n.w + HGAP;
      h = Math.max(h, n.h);
    }
    y += h + VGAP;
  }
  if (isolated.length) {
    const cols = Math.max(1, Math.ceil(Math.sqrt(isolated.length * 1.6)));
    const cellW = isolated.reduce((m, n) => Math.max(m, n.w), 0) + HGAP;
    let rowH = 0;
    isolated.forEach((n, i) => {
      const col = i % cols;
      if (col === 0 && i > 0) {
        y += rowH + 40;
        rowH = 0;
      }
      pos[n.id] = { x: snap(origin.x + col * cellW), y: snap(y) };
      rowH = Math.max(rowH, n.h);
    });
  }
  return pos;
}

/** Convenience: lay out a set of entities using their measured sizes. */
export function layoutEntities(
  entities: Entity[], rels: Relationship[], fkIds: Set<Id>, display: DisplayOptions = DEFAULT_DISPLAY, style: LayoutStyle = 'hierarchical',
): Record<Id, Point> {
  const nodes = entities.map((e) => {
    const l = measureEntity(e, fkIds, display);
    return { id: e.id, w: l.w, h: l.h };
  });
  const edges = rels.map((r) => [r.parentId, r.childId] as [Id, Id]);
  if (style === 'circular') return circularLayout(nodes, edges);
  if (style === 'grid') return gridLayout(nodes);
  if (style === 'force') return forceLayout(nodes, edges);
  return autoLayout(nodes, edges);
}

export type LayoutStyle = 'hierarchical' | 'circular' | 'grid' | 'force';

/**
 * Force-directed layout: related entities pull together, all entities push apart, then any
 * remaining overlap is removed. Deterministic (no random start). Quadratic in the number of
 * entities, so large diagrams fall back to the hierarchical layout.
 */
export function forceLayout(nodes: LayoutNode[], edges: [Id, Id][], origin: Point = { x: 40, y: 40 }): Record<Id, Point> {
  const n = nodes.length;
  if (n === 0) return {};
  if (n > 400) return autoLayout(nodes, edges, origin);
  const index = new Map(nodes.map((node, i) => [node.id, i]));
  const links = edges
    .map(([a, b]) => [index.get(a), index.get(b)] as [number | undefined, number | undefined])
    .filter((e): e is [number, number] => e[0] !== undefined && e[1] !== undefined && e[0] !== e[1]);
  const avg = nodes.reduce((sum, node) => sum + Math.max(node.w, node.h), 0) / n;
  const k = avg + 110; // ideal distance between centres
  const radius = (k * Math.max(2, n)) / (2 * Math.PI);
  const x = nodes.map((_, i) => radius * Math.cos((2 * Math.PI * i) / n));
  const y = nodes.map((_, i) => radius * Math.sin((2 * Math.PI * i) / n));
  let temperature = radius / 2 + k;
  const rounds = 220;
  for (let round = 0; round < rounds; round++) {
    const dx = new Array<number>(n).fill(0);
    const dy = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let vx = x[i] - x[j];
        let vy = y[i] - y[j];
        let dist = Math.hypot(vx, vy);
        if (dist < 0.01) {
          vx = (i - j) * 0.01 + 0.01;
          vy = 0.01;
          dist = Math.hypot(vx, vy);
        }
        const force = (k * k) / dist;
        dx[i] += (vx / dist) * force;
        dy[i] += (vy / dist) * force;
        dx[j] -= (vx / dist) * force;
        dy[j] -= (vy / dist) * force;
      }
    }
    for (const [a, b] of links) {
      const vx = x[a] - x[b];
      const vy = y[a] - y[b];
      const dist = Math.max(0.01, Math.hypot(vx, vy));
      const force = (dist * dist) / k;
      dx[a] -= (vx / dist) * force;
      dy[a] -= (vy / dist) * force;
      dx[b] += (vx / dist) * force;
      dy[b] += (vy / dist) * force;
    }
    for (let i = 0; i < n; i++) {
      // A weak pull to the centre keeps unconnected groups from drifting away.
      dx[i] -= x[i] * 0.02;
      dy[i] -= y[i] * 0.02;
      const len = Math.max(0.01, Math.hypot(dx[i], dy[i]));
      const step = Math.min(len, temperature);
      x[i] += (dx[i] / len) * step;
      y[i] += (dy[i] / len) * step;
    }
    temperature *= 0.97;
  }
  // Boxes are not points: push overlapping pairs apart along the axis that needs the smaller move.
  const gap = 40;
  for (let pass = 0; pass < 200; pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const ox = (nodes[i].w + nodes[j].w) / 2 + gap - Math.abs(x[i] - x[j]);
        const oy = (nodes[i].h + nodes[j].h) / 2 + gap - Math.abs(y[i] - y[j]);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        if (ox < oy) {
          const s = x[i] <= x[j] ? -1 : 1;
          x[i] += (s * ox) / 2;
          x[j] -= (s * ox) / 2;
        } else {
          const s = y[i] <= y[j] ? -1 : 1;
          y[i] += (s * oy) / 2;
          y[j] -= (s * oy) / 2;
        }
      }
    }
    if (!moved) break;
  }
  const minX = Math.min(...nodes.map((node, i) => x[i] - node.w / 2));
  const minY = Math.min(...nodes.map((node, i) => y[i] - node.h / 2));
  const out: Record<Id, Point> = {};
  nodes.forEach((node, i) => {
    out[node.id] = { x: Math.round(x[i] - node.w / 2 - minX + origin.x), y: Math.round(y[i] - node.h / 2 - minY + origin.y) };
  });
  return out;
}

/** Entities on a circle, most connected first so related ones tend to sit together. */
export function circularLayout(nodes: LayoutNode[], edges: [Id, Id][], origin: Point = { x: 40, y: 40 }): Record<Id, Point> {
  const pos: Record<Id, Point> = {};
  if (!nodes.length) return pos;
  // Order by a walk over the graph so neighbours end up adjacent on the circle.
  const adj = new Map<Id, Id[]>();
  for (const [a, b] of edges) {
    adj.set(a, [...(adj.get(a) ?? []), b]);
    adj.set(b, [...(adj.get(b) ?? []), a]);
  }
  const order: LayoutNode[] = [];
  const seen = new Set<Id>();
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const start of [...nodes].sort((a, b) => (adj.get(b.id)?.length ?? 0) - (adj.get(a.id)?.length ?? 0))) {
    const stack = [start.id];
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id) || !byId.has(id)) continue;
      seen.add(id);
      order.push(byId.get(id)!);
      for (const n of adj.get(id) ?? []) if (!seen.has(n)) stack.push(n);
    }
  }
  const perimeter = order.reduce((s, n) => s + Math.max(n.w, n.h) + 60, 0);
  const radius = Math.max(160, perimeter / (2 * Math.PI));
  const maxW = order.reduce((m, n) => Math.max(m, n.w), 0);
  const maxH = order.reduce((m, n) => Math.max(m, n.h), 0);
  order.forEach((n, i) => {
    const angle = (2 * Math.PI * i) / order.length - Math.PI / 2;
    pos[n.id] = {
      x: Math.round((origin.x + maxW / 2 + radius + radius * Math.cos(angle) - n.w / 2) / 10) * 10,
      y: Math.round((origin.y + maxH / 2 + radius + radius * Math.sin(angle) - n.h / 2) / 10) * 10,
    };
  });
  return pos;
}

/** Entities in rows of equal column width, in their current order. */
export function gridLayout(nodes: LayoutNode[], origin: Point = { x: 40, y: 40 }): Record<Id, Point> {
  const pos: Record<Id, Point> = {};
  const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length * 1.5)));
  const cellW = nodes.reduce((m, n) => Math.max(m, n.w), 0) + 60;
  let y = origin.y;
  let rowH = 0;
  nodes.forEach((n, i) => {
    if (i > 0 && i % cols === 0) {
      y += rowH + 60;
      rowH = 0;
    }
    pos[n.id] = { x: Math.round((origin.x + (i % cols) * cellW) / 10) * 10, y: Math.round(y / 10) * 10 };
    rowH = Math.max(rowH, n.h);
  });
  return pos;
}
