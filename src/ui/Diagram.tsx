import { memo, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Annotation, DataModel, Entity, EntityGroup, Id, Notation, Point, Relationship, Submodel, SubtypeCluster } from '../core/types';
import { ENTITY_ROLES } from '../core/types';
import { formatType } from '../core/datatypes';
import {
  attrLabel, boundsOf, computeRoutes, FONT_FAMILY, FONT_SIZE, HEADER_H, intersects, measureEntity, PAD, textWidth, wrapText,
  type DisplayOptions, type EntityLayout, type Rect, type Route, type Side,
} from '../core/layout';
import { dependentEntityIds, fkAttrIds, mainSubmodel, submodelEntities } from '../core/model';

const INK = '#334155';
const SELECT = '#2563eb';

// Layout cache: an entity object is immutable, so its layout only depends on display options
// and on which of its attributes are foreign keys.
const layoutCache = new WeakMap<Entity, { key: string; layout: EntityLayout }>();

export function layoutFor(e: Entity, fkIds: Set<Id>, d: DisplayOptions): EntityLayout {
  let key = `${d.level}|${d.showTypes ? 1 : 0}|${d.showNulls ? 1 : 0}|${d.attrMarks ? 1 : 0}|`;
  for (const a of e.attributes) key += fkIds.has(a.id) ? '1' : '0';
  const hit = layoutCache.get(e);
  if (hit && hit.key === key) return hit.layout;
  const layout = measureEntity(e, fkIds, d);
  layoutCache.set(e, { key, layout });
  return layout;
}

interface BoxProps {
  e: Entity;
  x: number;
  y: number;
  l: EntityLayout;
  selected: boolean;
  armed: boolean;
  rounded: boolean;
  showTypes: boolean;
  showNulls: boolean;
  /** Low level of detail: zoomed out so far that text is unreadable; draw the box only. */
  lod: boolean;
  /** Classification tag name -> colour, for the governance overlay. */
  tagColors?: Map<string, string>;
  /** Barker notation: attribute marks (# * o). */
  marks?: boolean;
}

const ROLE_COLOR: Record<string, string> = { Dimensional: '#0f766e', 'Data Vault': '#6d28d9', Other: '#475569' };
const tagColor = (tags: string[], colors?: Map<string, string>): string => colors?.get(tags[0]) ?? '#64748b';

export const EntityBox = memo(function EntityBox({ e, x, y, l, selected, armed, rounded, showTypes, showNulls, lod, tagColors, marks }: BoxProps) {
  const role = e.role ? ENTITY_ROLES.find((r) => r.role === e.role) : undefined;
  const view = e.kind === 'view';
  const head = e.color ?? (view ? '#e7defa' : '#dbe7f6');
  const stroke = selected ? SELECT : armed ? '#d97706' : INK;
  const rx = rounded ? 10 : 2;
  if (lod) {
    return (
      <g data-eid={e.id} transform={`translate(${x},${y})`}>
        <rect width={l.w} height={l.h} fill="#ffffff" stroke={stroke} strokeWidth={selected || armed ? 6 : 3} />
        <rect width={l.w} height={Math.min(HEADER_H, l.h)} fill={head} stroke={stroke} strokeWidth={selected || armed ? 6 : 3} />
      </g>
    );
  }
  return (
    <g data-eid={e.id} transform={`translate(${x},${y})`}>
      <rect width={l.w} height={l.h} rx={rx} fill="#ffffff" stroke={stroke} strokeWidth={selected || armed ? 2 : 1} strokeDasharray={view ? '6 3' : undefined} />
      <path d={`M1,${HEADER_H} V${rx} Q1,1 ${rx},1 H${l.w - rx} Q${l.w - 1},1 ${l.w - 1},${rx} V${HEADER_H} Z`} fill={head} />
      {l.h > HEADER_H && <line x1={0.5} y1={HEADER_H} x2={l.w - 0.5} y2={HEADER_H} stroke={INK} strokeWidth={1} />}
      <text x={l.w / 2} y={16.5} textAnchor="middle" fontWeight="bold" fill="#0f172a">
        {l.title}
      </text>
      {role && (
        <g>
          <title>{role.group}: {role.label}</title>
          <rect x={5} y={5} width={15} height={15} rx={3} fill={ROLE_COLOR[role.group]} />
          <text x={12.5} y={16} textAnchor="middle" fontSize={10} fontWeight="bold" fill="#ffffff">{role.badge}</text>
        </g>
      )}
      {e.tags && e.tags.length > 0 && (
        <path d={`M${l.w - 15},1.5 H${l.w - 1.5} V15 Z`} fill={tagColor(e.tags, tagColors)}>
          <title>Classification: {e.tags.join(', ')}</title>
        </path>
      )}
      {view && l.rows.length === 0 && l.sepY !== null && (
        <text x={PAD} y={HEADER_H + 14} fill="#7c6aa6" fontStyle="italic">view</text>
      )}
      {l.sepY !== null && !view && <line x1={0.5} y1={l.sepY} x2={l.w - 0.5} y2={l.sepY} stroke={INK} strokeWidth={0.75} />}
      {l.rows.map((r) => (
        <g key={r.attr.id}>
          {r.attr.tags && r.attr.tags.length > 0 && (
            <rect x={1.5} y={r.y - 10.5} width={3.5} height={13} fill={tagColor(r.attr.tags, tagColors)}>
              <title>Classification: {r.attr.tags.join(', ')}</title>
            </rect>
          )}
          <text x={PAD} y={r.y} fill={r.fk ? '#1d4ed8' : '#0f172a'} fontWeight={r.attr.isPK ? 600 : undefined}>
            {attrLabel(r.attr, r.fk, marks)}
          </text>
          {showTypes && <text x={l.typeX} y={r.y} fill="#64748b">{formatType(r.attr)}</text>}
          {showNulls && <text x={l.nullX} y={r.y} fill="#94a3b8">{r.attr.nullable ? 'NULL' : 'NOT NULL'}</text>}
        </g>
      ))}
    </g>
  );
});

const DIR: Record<Side, Point> = { l: { x: -1, y: 0 }, r: { x: 1, y: 0 }, t: { x: 0, y: -1 }, b: { x: 0, y: 1 } };

type Mark = 'one' | 'zero-one' | 'many-zero' | 'many-one' | 'many' | 'dot' | 'diamond' | 'diamond-filled' | 'bar' | 'none';

function endMark(p: Point, side: Side, mark: Mark, color: string, key: string, label?: string): ReactNode {
  const d = DIR[side];
  const n = { x: -d.y, y: d.x };
  const at = (k: number, o = 0) => ({ x: p.x + d.x * k + n.x * o, y: p.y + d.y * k + n.y * o });
  const line = (a: Point, b: Point, i: number) => <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={1.25} />;
  const bar = (k: number, i: number) => line(at(k, -5), at(k, 5), i);
  const circle = (k: number, i: number, fill = '#ffffff', r = 4) => {
    const c = at(k);
    return <circle key={i} cx={c.x} cy={c.y} r={r} fill={fill} stroke={color} strokeWidth={1.25} />;
  };
  const crow = [line(at(12), at(0, -6), 10), line(at(12), at(0, 6), 11)];
  const parts: ReactNode[] = [];
  if (mark === 'one') parts.push(bar(6, 0), bar(10, 1));
  else if (mark === 'zero-one') parts.push(bar(6, 0), circle(13, 1));
  else if (mark === 'many-zero') parts.push(...crow, circle(17, 1));
  else if (mark === 'many-one') parts.push(...crow, bar(16, 1));
  else if (mark === 'many') parts.push(...crow);
  else if (mark === 'dot') parts.push(circle(4, 0, color));
  else if (mark === 'bar') parts.push(bar(8, 0));
  else if (mark === 'diamond' || mark === 'diamond-filled') {
    const pts = [at(0), at(7, -4.5), at(14), at(7, 4.5)].map((q) => `${q.x},${q.y}`).join(' ');
    parts.push(<polygon key={0} points={pts} fill={mark === 'diamond' ? '#ffffff' : color} stroke={color} strokeWidth={1.25} />);
  }
  if (label) {
    const q = at(mark === 'diamond-filled' ? 24 : 15, 11);
    parts.push(<text key="t" x={q.x} y={q.y + 4} textAnchor="middle" fontSize={11} fill={color}>{label}</text>);
  }
  return <g key={key}>{parts}</g>;
}

const UML_CARD: Record<string, string> = { 'zero-or-more': '0..*', 'one-or-more': '1..*', 'zero-or-one': '0..1', 'exactly-one': '1' };

interface Marks {
  parent: Mark;
  child: Mark;
  label?: string;
  parentLabel?: string;
  /** Which halves of the line are dashed: [parent half, child half]. */
  dash: [boolean, boolean];
}

function marksFor(r: Relationship, notation: Notation): Marks {
  const whole: [boolean, boolean] = [r.type === 'non-identifying', r.type === 'non-identifying'];
  const m2m = r.type === 'many-to-many';
  if (notation === 'uml') {
    // Association with multiplicities; an identifying relationship is a composition.
    return {
      parent: r.type === 'identifying' ? 'diamond-filled' : 'none', child: 'none', dash: [false, false],
      parentLabel: m2m ? '0..*' : r.optional ? '0..1' : '1', label: m2m ? '0..*' : UML_CARD[r.cardinality],
    };
  }
  if (notation === 'barker') {
    // Each half is solid when that end "must be" and dashed when it "may be"; a bar marks an
    // identifying (UID) relationship.
    const many = m2m || r.cardinality === 'zero-or-more' || r.cardinality === 'one-or-more';
    const child: Mark = many ? (r.type === 'identifying' ? 'many-one' : 'many') : r.type === 'identifying' ? 'bar' : 'none';
    return { parent: m2m ? 'many' : 'none', child, dash: [m2m || r.cardinality.startsWith('zero'), m2m || r.optional] };
  }
  return { ...marksForIe(r, notation), dash: whole };
}

function marksForIe(r: Relationship, notation: Notation): { parent: Mark; child: Mark; label?: string } {
  if (notation === 'idef1x') {
    if (r.type === 'many-to-many') return { parent: 'dot', child: 'dot' };
    const label = r.cardinality === 'one-or-more' ? 'P' : r.cardinality === 'zero-or-one' ? 'Z' : r.cardinality === 'exactly-one' ? '1' : undefined;
    return { parent: r.optional ? 'diamond' : 'none', child: 'dot', label };
  }
  if (r.type === 'many-to-many') return { parent: 'many', child: 'many' };
  const child: Mark =
    r.cardinality === 'zero-or-more' ? 'many-zero' : r.cardinality === 'one-or-more' ? 'many-one' : r.cardinality === 'zero-or-one' ? 'zero-one' : 'one';
  return { parent: r.optional ? 'zero-one' : 'one', child };
}

interface RelProps {
  r: Relationship;
  route: Route;
  notation: Notation;
  selected: boolean;
  lod: boolean;
  /** Paint only the parts of the line inside this rectangle (see clippedPath). */
  window?: Rect;
  /** Draw without dashes (used while panning a view that shows very many lines). */
  plain?: boolean;
}

/**
 * Path data for an orthogonal route, limited to a window. Dashing a line that runs for tens of
 * thousands of pixels off-screen is slow, so on screen only the nearby part of each segment is
 * emitted.
 */
function clippedPath(pts: Point[], w: Rect): string {
  const x2 = w.x + w.w;
  const y2 = w.y + w.h;
  let d = '';
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (a.y === b.y) {
      if (a.y < w.y || a.y > y2) continue;
      const lo = Math.max(Math.min(a.x, b.x), w.x);
      const hi = Math.min(Math.max(a.x, b.x), x2);
      if (lo <= hi) d += a.x <= b.x ? `M${lo},${a.y}L${hi},${a.y}` : `M${hi},${a.y}L${lo},${a.y}`;
    } else {
      if (a.x < w.x || a.x > x2) continue;
      const lo = Math.max(Math.min(a.y, b.y), w.y);
      const hi = Math.min(Math.max(a.y, b.y), y2);
      if (lo <= hi) d += a.y <= b.y ? `M${a.x},${lo}L${a.x},${hi}` : `M${a.x},${hi}L${a.x},${lo}`;
    }
  }
  return d;
}

/** Splits a polyline at half its length. */
function halves(pts: Point[]): [Point[], Point[]] {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y);
  let walked = 0;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y);
    if (walked + seg >= total / 2 && seg > 0) {
      const t = (total / 2 - walked) / seg;
      const mid = { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
      return [[...pts.slice(0, i), mid], [mid, ...pts.slice(i)]];
    }
    walked += seg;
  }
  return [pts, []];
}

export const RelLine = memo(function RelLine({ r, route, notation, selected, lod, window, plain }: RelProps) {
  const pts = route.points;
  const toPath = (list: Point[]) => (window && !lod ? clippedPath(list, window) : list.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' '));
  const d = toPath(pts);
  const color = selected ? SELECT : INK;
  if (lod) {
    // Zoomed far out: one solid stroke. Dashes and end marks are sub-pixel and expensive to paint.
    return (
      <g data-rid={r.id}>
        <path d={d} fill="none" stroke={color} strokeWidth={selected ? 8 : 4} />
      </g>
    );
  }
  const m = marksFor(r, notation);
  const a = pts[Math.floor((pts.length - 1) / 2)];
  const b = pts[Math.floor((pts.length - 1) / 2) + 1];
  return (
    <g data-rid={r.id}>
      {!plain && <path d={d} fill="none" stroke="transparent" strokeWidth={12} />}
      {m.dash[0] === m.dash[1] ? (
        <path d={d} fill="none" stroke={color} strokeWidth={selected ? 2 : 1.25} strokeDasharray={m.dash[0] && !plain ? '7 4' : undefined} />
      ) : (
        halves(pts).map((half, i) => (
          <path key={i} d={toPath(half)} fill="none" stroke={color} strokeWidth={selected ? 2 : 1.25} strokeDasharray={m.dash[i] && !plain ? '7 4' : undefined} />
        ))
      )}
      {endMark(pts[0], route.parentSide, m.parent, color, 'p', m.parentLabel)}
      {endMark(pts[pts.length - 1], route.childSide, m.child, color, 'c', m.label)}
      {r.verbPhrase && (
        <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 5} textAnchor="middle" fontSize={11} fill="#475569" stroke="#ffffff" strokeWidth={3} paintOrder="stroke">
          {r.verbPhrase}
        </text>
      )}
    </g>
  );
}, sameRel);

function sameRel(a: RelProps, b: RelProps): boolean {
  if (a.r !== b.r || a.notation !== b.notation || a.selected !== b.selected || a.lod !== b.lod || a.window !== b.window || a.plain !== b.plain) return false;
  const p = a.route.points;
  const q = b.route.points;
  if (p.length !== q.length || a.route.parentSide !== b.route.parentSide || a.route.childSide !== b.route.childSide) return false;
  for (let i = 0; i < p.length; i++) if (p[i].x !== q[i].x || p[i].y !== q[i].y) return false;
  return true;
}

/** Geometry of one supertype/subtype cluster: stem from the supertype, symbol, branches to subtypes. */
export interface ClusterShape {
  cluster: SubtypeCluster;
  center: Point;
  side: Side;
  stem: Point[];
  branches: Point[][];
}

const SYMBOL_R = 9;

function clusterShapes(model: DataModel, rects: Map<Id, Rect>): ClusterShape[] {
  const out: ClusterShape[] = [];
  for (const cluster of model.clusters ?? []) {
    const sup = rects.get(cluster.supertypeId);
    const kids = model.relationships.filter((r) => r.clusterId === cluster.id).map((r) => rects.get(r.childId)).filter((r): r is Rect => !!r);
    if (!sup || !kids.length) continue;
    const mid = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    const s = mid(sup);
    const cx = kids.reduce((t, k) => t + mid(k).x, 0) / kids.length - s.x;
    const cy = kids.reduce((t, k) => t + mid(k).y, 0) / kids.length - s.y;
    const side: Side = Math.abs(cy) * sup.w >= Math.abs(cx) * sup.h ? (cy >= 0 ? 'b' : 't') : cx >= 0 ? 'r' : 'l';
    const d = DIR[side];
    const anchor = { x: s.x + (d.x * sup.w) / 2, y: s.y + (d.y * sup.h) / 2 };
    const center = { x: anchor.x + d.x * 30, y: anchor.y + d.y * 30 };
    const start = { x: center.x + d.x * SYMBOL_R, y: center.y + d.y * SYMBOL_R };
    const bus = { x: start.x + d.x * 16, y: start.y + d.y * 16 };
    const branches = kids.map((k) => {
      const m = mid(k);
      if (d.y !== 0) {
        const edge = d.y > 0 ? k.y : k.y + k.h;
        return (edge - bus.y) * d.y > 4 ? [start, { x: start.x, y: bus.y }, { x: m.x, y: bus.y }, { x: m.x, y: edge }] : [start, m];
      }
      const edge = d.x > 0 ? k.x : k.x + k.w;
      return (edge - bus.x) * d.x > 4 ? [start, { x: bus.x, y: start.y }, { x: bus.x, y: m.y }, { x: edge, y: m.y }] : [start, m];
    });
    out.push({ cluster, center, side, stem: [anchor, { x: center.x - d.x * SYMBOL_R, y: center.y - d.y * SYMBOL_R }], branches });
  }
  return out;
}

const ClusterView = memo(function ClusterView({ shape, notation }: { shape: ClusterShape; notation: Notation }) {
  const { cluster: c, center, side } = shape;
  const d = DIR[side];
  const n = { x: -d.y, y: d.x };
  const line = (pts: Point[], key: string) => <polyline key={key} points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={INK} strokeWidth={1.25} />;
  const bar = (k: number) => {
    const a = { x: center.x + d.x * k - n.x * 9, y: center.y + d.y * k - n.y * 9 };
    const b = { x: center.x + d.x * k + n.x * 9, y: center.y + d.y * k + n.y * 9 };
    return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={INK} strokeWidth={1.25} />;
  };
  const tip = { x: center.x - d.x * SYMBOL_R, y: center.y - d.y * SYMBOL_R };
  const base = (o: number) => `${center.x + d.x * SYMBOL_R + n.x * o},${center.y + d.y * SYMBOL_R + n.y * o}`;
  return (
    <g data-cid={c.id} style={{ cursor: 'pointer' }}>
      <title>{`Subtype cluster: ${c.complete ? 'complete' : 'incomplete'}, ${c.exclusive ? 'exclusive' : 'inclusive'} (double-click to edit)`}</title>
      {line(shape.stem, 'stem')}
      {shape.branches.map((b, i) => line(b, `b${i}`))}
      {notation === 'uml' ? (
        <polygon points={`${tip.x},${tip.y} ${base(-10)} ${base(10)}`} fill="#ffffff" stroke={INK} strokeWidth={1.25} />
      ) : (
        <>
          <circle cx={center.x} cy={center.y} r={SYMBOL_R} fill="#ffffff" stroke={INK} strokeWidth={1.25} />
          {c.exclusive && (
            <path d={`M${center.x - 5},${center.y - 5} L${center.x + 5},${center.y + 5} M${center.x + 5},${center.y - 5} L${center.x - 5},${center.y + 5}`} stroke={INK} strokeWidth={1.25} />
          )}
          {bar(SYMBOL_R + 3)}
          {c.complete && bar(SYMBOL_R + 6)}
        </>
      )}
      <circle cx={center.x} cy={center.y} r={SYMBOL_R + 4} fill="transparent" />
    </g>
  );
});

export interface Scene {
  entities: Entity[];
  rels: Relationship[];
  clusters: ClusterShape[];
  layouts: Map<Id, EntityLayout>;
  rects: Map<Id, Rect>;
  routes: Map<Id, Route>;
  dependents: Set<Id>;
  notes: Annotation[];
  groups: GroupShape[];
}

/** A business data object drawn around its members: a dashed frame and a title tab. */
export interface GroupShape {
  group: EntityGroup;
  rect: Rect;
  members: Id[];
}

const GROUP_TAB = 22;
const GROUP_PAD = 16;

export const GroupBox = memo(function GroupBox({ shape, selected }: { shape: GroupShape; selected: boolean }) {
  const c = shape.group.color ?? '#0f766e';
  const r = shape.rect;
  const tab = Math.min(r.w, textWidth(shape.group.name, true) + 20);
  return (
    <g>
      <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={6} fill={c} fillOpacity={0.05} stroke={c} strokeWidth={selected ? 2 : 1.2} strokeDasharray="6 3" pointerEvents="none" />
      <g data-gid={shape.group.id} style={{ cursor: 'move' }}>
        <title>{shape.group.description ? `${shape.group.name}: ${shape.group.description}` : shape.group.name}</title>
        <rect x={r.x} y={r.y} width={tab} height={GROUP_TAB} rx={4} fill={c} />
        <text x={r.x + 10} y={r.y + 15} fill="#ffffff" fontWeight={600}>{shape.group.name}</text>
      </g>
    </g>
  );
});

const NOTE_FILL = '#fef9c3';
const NOTE_LINE = 15;

/** A free text note on the diagram. */
export const NoteBox = memo(function NoteBox({ note, selected }: { note: Annotation; selected: boolean }) {
  const lines = wrapText(note.text, note.w - 16, Math.max(1, Math.floor((note.h - 10) / NOTE_LINE)));
  return (
    <g data-nid={note.id}>
      <rect x={note.x} y={note.y} width={note.w} height={note.h} rx={3} fill={note.color ?? NOTE_FILL} stroke={selected ? SELECT : '#94a3b8'} strokeWidth={selected ? 2 : 1} />
      <path d={`M${note.x + note.w - 12},${note.y} L${note.x + note.w},${note.y + 12}`} stroke="#94a3b8" strokeWidth={1} fill="none" />
      <text x={note.x + 8} y={note.y + 6} fontSize={12} fill="#1e293b">
        {lines.map((line, i) => <tspan key={i} x={note.x + 8} dy={NOTE_LINE}>{line || ' '}</tspan>)}
      </text>
      {selected && <rect data-nresize={note.id} x={note.x + note.w - 9} y={note.y + note.h - 9} width={10} height={10} fill="#ffffff" stroke={SELECT} strokeWidth={1.5} style={{ cursor: 'nwse-resize' }} />}
    </g>
  );
});

/** Live, uncommitted edits shown while a gesture is in progress. */
export interface LiveEdit {
  note?: { id: Id; dx: number; dy: number; dw: number; dh: number };
  bend?: { id: Id; value: number };
}

/** Everything needed to draw one submodel. `offset` moves the listed entities (live drag). */
export function buildScene(
  model: DataModel, sub: Submodel, display: DisplayOptions, offset?: { ids: Set<Id>; dx: number; dy: number }, live?: LiveEdit,
): Scene {
  const fkIds = fkAttrIds(model);
  if (model.notation === 'barker') display = { ...display, attrMarks: true };
  const entities = submodelEntities(model, sub);
  const main = mainSubmodel(model);
  const layouts = new Map<Id, EntityLayout>();
  const rects = new Map<Id, Rect>();
  for (const e of entities) {
    const l = layoutFor(e, fkIds, display);
    const p = sub.positions[e.id] ?? main.positions[e.id] ?? { x: 0, y: 0 };
    const moved = offset?.ids.has(e.id);
    layouts.set(e.id, l);
    rects.set(e.id, { x: p.x + (moved ? offset!.dx : 0), y: p.y + (moved ? offset!.dy : 0), w: l.w, h: l.h });
  }
  // Subtype links are drawn by their cluster, not as individual relationship lines.
  const rels = model.relationships.filter((r) => !r.clusterId && rects.has(r.parentId) && rects.has(r.childId));
  const bends = live?.bend ? { ...(sub.bends ?? {}), [live.bend.id]: live.bend.value } : sub.bends;
  const notes = (sub.notes ?? []).map((n) =>
    live?.note?.id === n.id
      ? { ...n, x: n.x + live.note.dx, y: n.y + live.note.dy, w: Math.max(60, n.w + live.note.dw), h: Math.max(30, n.h + live.note.dh) }
      : n,
  );
  return {
    entities, rels, layouts, rects, routes: computeRoutes(rels, rects, bends), dependents: dependentEntityIds(model),
    clusters: clusterShapes(model, rects), notes, groups: groupShapes(model, rects),
  };
}

function groupShapes(model: DataModel, rects: Map<Id, Rect>): GroupShape[] {
  const groups: GroupShape[] = [];
  for (const g of model.groups ?? []) {
    const members = g.entityIds.filter((id) => rects.has(id));
    const b = boundsOf(members.map((id) => rects.get(id)!));
    if (!b) continue;
    groups.push({ group: g, members, rect: { x: b.x - GROUP_PAD, y: b.y - GROUP_PAD - GROUP_TAB, w: b.w + 2 * GROUP_PAD, h: b.h + 2 * GROUP_PAD + GROUP_TAB } });
  }
  return groups;
}

/**
 * The scene while boxes are dragged: the moved boxes shifted, lines and frames re-routed. Box
 * layouts (text measuring) are reused from the scene at rest, so a drag costs no more than routing.
 */
export function offsetScene(base: Scene, model: DataModel, sub: Submodel, offset: { ids: Set<Id>; dx: number; dy: number }): Scene {
  const rects = new Map(base.rects);
  for (const id of offset.ids) {
    const r = rects.get(id);
    if (r) rects.set(id, { ...r, x: r.x + offset.dx, y: r.y + offset.dy });
  }
  return { ...base, rects, routes: computeRoutes(base.rels, rects, sub.bends), clusters: clusterShapes(model, rects), groups: groupShapes(model, rects) };
}

interface ContentProps {
  scene: Scene;
  notation: Notation;
  display: DisplayOptions;
  selEntities?: Set<Id>;
  selRels?: Set<Id>;
  selNote?: Id | null;
  armedId?: Id | null;
  /** Only objects intersecting this world rectangle are drawn. */
  clip?: Rect;
  /** Low level of detail (far zoomed out). */
  lod?: boolean;
  /** The view is being panned or zoomed right now. */
  moving?: boolean;
  tagColors?: Map<string, string>;
}

/** Above this many visible lines, dashes are dropped while the view is moving. */
const PLAIN_WHILE_MOVING = 120;

function routeVisible(route: Route, clip: Rect): boolean {
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  for (const p of route.points) {
    if (p.x < x1) x1 = p.x;
    if (p.x > x2) x2 = p.x;
    if (p.y < y1) y1 = p.y;
    if (p.y > y2) y2 = p.y;
  }
  return x1 <= clip.x + clip.w && x2 >= clip.x && y1 <= clip.y + clip.h && y2 >= clip.y;
}

// The line window is the visible area rounded out to a coarse grid, so that it (and therefore
// every memoized line) only changes once per ~1000 px of panning, not on every frame.
let lastWindow: Rect | undefined;
function lineWindow(clip: Rect): Rect {
  const Q = 500;
  const x = Math.floor(clip.x / Q) * Q - Q;
  const y = Math.floor(clip.y / Q) * Q - Q;
  const w = Math.ceil((clip.x + clip.w) / Q) * Q + Q - x;
  const h = Math.ceil((clip.y + clip.h) / Q) * Q + Q - y;
  if (!lastWindow || lastWindow.x !== x || lastWindow.y !== y || lastWindow.w !== w || lastWindow.h !== h) lastWindow = { x, y, w, h };
  return lastWindow;
}

export function DiagramContent({ scene, notation, display, selEntities, selRels, selNote, armedId, clip, lod = false, moving = false, tagColors }: ContentProps) {
  const window = clip && !lod ? lineWindow(clip) : undefined;
  const visible: Relationship[] = [];
  for (const r of scene.rels) {
    const route = scene.routes.get(r.id);
    if (route && (!clip || routeVisible(route, clip))) visible.push(r);
  }
  const plain = moving && visible.length > PLAIN_WHILE_MOVING;
  return (
    <g fontFamily={FONT_FAMILY} fontSize={FONT_SIZE}>
      {scene.groups.map((g) => (clip && !intersects(g.rect, clip) ? null : <GroupBox key={g.group.id} shape={g} selected={!!selEntities && g.members.length > 0 && g.members.every((id) => selEntities.has(id))} />))}
      {!lod && scene.notes.map((n) => (clip && !intersects(n, clip) ? null : <NoteBox key={n.id} note={n} selected={selNote === n.id} />))}
      {visible.map((r) => (
        <RelLine key={r.id} r={r} route={scene.routes.get(r.id)!} notation={notation} selected={!!selRels?.has(r.id)} lod={lod} window={window} plain={plain} />
      ))}
      {scene.clusters.map((shape) => <ClusterView key={shape.cluster.id} shape={shape} notation={notation} />)}
      {scene.entities.map((e) => {
        const rect = scene.rects.get(e.id)!;
        if (clip && !intersects(rect, clip)) return null;
        return (
          <EntityBox
            key={e.id}
            e={e}
            x={rect.x}
            y={rect.y}
            l={scene.layouts.get(e.id)!}
            selected={!!selEntities?.has(e.id)}
            armed={armedId === e.id}
            rounded={notation === 'barker' || (notation === 'idef1x' && scene.dependents.has(e.id))}
            marks={notation === 'barker'}
            showTypes={display.showTypes}
            showNulls={display.showNulls}
            lod={lod}
            tagColors={tagColors}
          />
        );
      })}
    </g>
  );
}

/** Standalone SVG markup of a submodel (for export and reports). */
export function diagramSvg(
  model: DataModel, sub: Submodel, display: DisplayOptions, tagColors?: Map<string, string>,
): { svg: string; width: number; height: number } {
  const scene = buildScene(model, sub, display);
  const all: Rect[] = [...scene.rects.values(), ...scene.notes, ...scene.groups.map((g) => g.rect)];
  for (const route of scene.routes.values()) for (const p of route.points) all.push({ x: p.x, y: p.y, w: 0, h: 0 });
  const b = boundsOf(all) ?? { x: 0, y: 0, w: 200, h: 100 };
  const m = 30;
  const width = Math.ceil(b.w + 2 * m);
  const height = Math.ceil(b.h + 2 * m);
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`${b.x - m} ${b.y - m} ${width} ${height}`}>
      <rect x={b.x - m} y={b.y - m} width={width} height={height} fill="#ffffff" />
      <DiagramContent scene={scene} notation={model.notation} display={display} tagColors={tagColors} />
    </svg>,
  );
  return { svg, width, height };
}
