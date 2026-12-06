// Drawing of BPMN 2.0 process diagrams: shapes with their markers, flows, pools and lanes.
// Used by the editor canvas, the SVG/PNG/JPEG exports, printing and the HTML report.
import { memo, useMemo } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BpmnEventDef, BpmnFlow, BpmnNode, BpmnNodeKind, BpmnPool, Id, ProcessDiagram } from '../core/types';
import { diagramBounds, groupOf, isActivity, isGateway, isThrowing, LANE_HEAD, laneRects, POOL_HEAD, routeBetween } from '../core/bpmn';

type Box = { x: number; y: number; w: number; h: number };

export const INK = '#1c2533';
export const SEL = '#0f766e';
export const ARMED = '#2563eb';
const CRUD_INK = '#5b54a8';

/** Splits text into at most `lines` lines of about `max` characters; the last line ends with … when cut. */
export function wrap(text: string, max: number, lines = 4): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of text.trim().split(/\s+/)) {
    if (!word) continue;
    if (!cur) cur = word;
    else if ((cur + ' ' + word).length <= max) cur += ' ' + word;
    else {
      out.push(cur);
      cur = word;
    }
  }
  if (cur) out.push(cur);
  const cut = out.slice(0, lines).map((l) => (l.length > max + 4 ? l.slice(0, max + 3) + '…' : l));
  if (out.length > lines) cut[lines - 1] = cut[lines - 1].replace(/.?$/, '…');
  return cut;
}

const clipText = (s: string, room: number): string => (s.length > room ? s.slice(0, Math.max(1, room - 1)) + '…' : s);

function Label({ lines, x, y, size = 11, halo = false }: { lines: string[]; x: number; y: number; size?: number; halo?: boolean }) {
  // A white halo keeps a label under a shape readable where a line passes behind it.
  return (
    <text x={x} y={y} fontSize={size} textAnchor="middle" fill={INK} {...(halo ? { stroke: '#fff', strokeWidth: 3, paintOrder: 'stroke' } : {})}>
      {lines.map((l, i) => <tspan key={i} x={x} dy={i ? size + 2 : 0}>{l}</tspan>)}
    </text>
  );
}

function EventIcon({ def, cx, cy, filled }: { def: BpmnEventDef; cx: number; cy: number; filled: boolean }) {
  const fill = filled ? INK : 'none';
  switch (def) {
    case 'message':
      return (
        <g>
          <rect x={cx - 8} y={cy - 5.5} width={16} height={11} fill={filled ? INK : '#fff'} stroke={INK} strokeWidth={1.2} />
          <path d={`M${cx - 8} ${cy - 5.5} L${cx} ${cy + 1} L${cx + 8} ${cy - 5.5}`} fill="none" stroke={filled ? '#fff' : INK} strokeWidth={1.2} />
        </g>
      );
    case 'timer':
      return (
        <g fill="none" stroke={INK} strokeWidth={1.2}>
          <circle cx={cx} cy={cy} r={10} fill="#fff" />
          <path d={`M${cx} ${cy} L${cx} ${cy - 7} M${cx} ${cy} L${cx + 5} ${cy + 2}`} />
        </g>
      );
    case 'error':
      return <path d={`M${cx - 8} ${cy + 7} L${cx - 3} ${cy - 7} L${cx + 2} ${cy + 1} L${cx + 8} ${cy - 7} L${cx + 3} ${cy + 7} L${cx - 2} ${cy - 1} Z`} fill={fill} stroke={INK} strokeWidth={1.2} />;
    case 'signal':
      return <path d={`M${cx} ${cy - 9} L${cx + 8} ${cy + 6} L${cx - 8} ${cy + 6} Z`} fill={fill} stroke={INK} strokeWidth={1.2} />;
    case 'escalation':
      return <path d={`M${cx} ${cy - 9} L${cx + 7} ${cy + 8} L${cx} ${cy + 2} L${cx - 7} ${cy + 8} Z`} fill={fill} stroke={INK} strokeWidth={1.2} />;
    case 'conditional':
      return (
        <g fill="#fff" stroke={INK} strokeWidth={1.1}>
          <rect x={cx - 6} y={cy - 8} width={12} height={16} />
          <path d={`M${cx - 4} ${cy - 4} h8 M${cx - 4} ${cy} h8 M${cx - 4} ${cy + 4} h8`} />
        </g>
      );
    case 'terminate':
      return <circle cx={cx} cy={cy} r={10} fill={INK} />;
    case 'compensation':
      return <path d={`M${cx - 9} ${cy} L${cx - 1} ${cy - 6} L${cx - 1} ${cy + 6} Z M${cx - 1} ${cy} L${cx + 7} ${cy - 6} L${cx + 7} ${cy + 6} Z`} fill={fill} stroke={INK} strokeWidth={1.1} />;
  }
}

function TaskIcon({ kind, x, y }: { kind: BpmnNodeKind; x: number; y: number }) {
  const s = { fill: 'none', stroke: INK, strokeWidth: 1.1 };
  switch (kind) {
    case 'userTask':
      return <g {...s}><circle cx={x + 8} cy={y + 5} r={3.5} /><path d={`M${x + 1} ${y + 16} C${x + 1} ${y + 9} ${x + 15} ${y + 9} ${x + 15} ${y + 16} Z`} /></g>;
    case 'serviceTask':
      return <g {...s}><circle cx={x + 8} cy={y + 8} r={6} strokeDasharray="2.4 1.6" strokeWidth={3} /><circle cx={x + 8} cy={y + 8} r={2.5} /></g>;
    case 'scriptTask':
      return <g {...s}><path d={`M${x + 3} ${y} h10 c-3 4 3 8 0 16 h-10 c3 -8 -3 -12 0 -16 Z`} /><path d={`M${x + 5} ${y + 5} h6 M${x + 5} ${y + 9} h6`} /></g>;
    case 'manualTask':
      return <g {...s}><path d={`M${x} ${y + 6} h5 l3 -5 h8 v3 h-6 M${x + 10} ${y + 4} h7 v3 h-7 M${x + 10} ${y + 7} h7 v3 h-7 M${x + 10} ${y + 10} h5 v3 h-15 Z`} /></g>;
    case 'businessRuleTask':
      return <g {...s}><rect x={x} y={y + 2} width={16} height={12} /><path d={`M${x} ${y + 6} h16 M${x + 5} ${y + 6} v8`} /></g>;
    case 'sendTask':
      return <g><rect x={x} y={y + 3} width={16} height={11} fill={INK} /><path d={`M${x} ${y + 3} L${x + 8} ${y + 9} L${x + 16} ${y + 3}`} fill="none" stroke="#fff" strokeWidth={1.1} /></g>;
    case 'receiveTask':
      return <g {...s}><rect x={x} y={y + 3} width={16} height={11} fill="#fff" /><path d={`M${x} ${y + 3} L${x + 8} ${y + 9} L${x + 16} ${y + 3}`} /></g>;
    default:
      return null;
  }
}

// Shapes and lines are memoized: panning redraws none of them, dragging only those that move.
const NodeShape = memo(function NodeShape({ n, selected, armed, lod }: { n: BpmnNode; selected: boolean; armed: boolean; lod?: boolean }) {
  const stroke = armed ? ARMED : selected ? SEL : INK;
  const sw = selected || armed ? 2.4 : 1.4;
  const cx = n.x + n.w / 2;
  const cy = n.y + n.h / 2;
  const g = groupOf(n.kind);
  if (lod) {
    // Far zoomed out: outlines only, no text or markers.
    const fill = selected || armed ? '#d7efec' : '#fff';
    return (
      <g data-bid={n.id} className="bpmn-node">
        {g === 'event' ? <circle cx={cx} cy={cy} r={Math.min(n.w, n.h) / 2} fill={fill} stroke={stroke} strokeWidth={sw} />
          : g === 'gateway' ? <path d={`M${cx} ${n.y} L${n.x + n.w} ${cy} L${cx} ${n.y + n.h} L${n.x} ${cy} Z`} fill={fill} stroke={stroke} strokeWidth={sw} />
          : <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={g === 'activity' ? 10 : 0} fill={fill} stroke={stroke} strokeWidth={sw} />}
      </g>
    );
  }
  let shape: JSX.Element;
  let below: string[] = [];
  if (g === 'event') {
    const r = Math.min(n.w, n.h) / 2;
    const width = n.kind === 'endEvent' ? 3.5 : 1.5;
    shape = (
      <>
        <circle cx={cx} cy={cy} r={r} fill="#fff" stroke={stroke} strokeWidth={selected || armed ? Math.max(width, 2.4) : width} />
        {n.kind === 'intermediateEvent' && <circle cx={cx} cy={cy} r={Math.max(1, r - 3)} fill="none" stroke={stroke} strokeWidth={1.2} />}
        {n.eventDef && <EventIcon def={n.eventDef} cx={cx} cy={cy} filled={isThrowing(n)} />}
      </>
    );
    below = wrap(n.name, 18, 3);
  } else if (g === 'activity') {
    const lines = wrap(n.name, Math.max(8, Math.floor(n.w / 7)), Math.max(1, Math.floor((n.h - 20) / 13)));
    shape = (
      <>
        <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={10} fill="#fff" stroke={stroke} strokeWidth={sw} />
        <TaskIcon kind={n.kind} x={n.x + 6} y={n.y + 5} />
        {n.kind === 'subProcess' && (
          // The collapsed sub-process marker; in the editor, clicking it opens the content.
          <g fill="#fff" stroke={INK} strokeWidth={1.1} data-drill={n.id} className="drill">
            <rect x={cx - 7} y={n.y + n.h - 16} width={14} height={14} />
            <path d={`M${cx} ${n.y + n.h - 13} v8 M${cx - 4} ${n.y + n.h - 9} h8`} fill="none" />
          </g>
        )}
        <Label lines={lines} x={cx} y={cy - ((lines.length - 1) * 13) / 2 + 4} />
      </>
    );
  } else if (g === 'gateway') {
    const d = `M${cx} ${n.y} L${n.x + n.w} ${cy} L${cx} ${n.y + n.h} L${n.x} ${cy} Z`;
    shape = (
      <>
        <path d={d} fill="#fff" stroke={stroke} strokeWidth={sw} />
        {n.kind === 'exclusiveGateway' && <path d={`M${cx - 8} ${cy - 8} L${cx + 8} ${cy + 8} M${cx + 8} ${cy - 8} L${cx - 8} ${cy + 8}`} stroke={INK} strokeWidth={3} />}
        {n.kind === 'parallelGateway' && <path d={`M${cx} ${cy - 11} V${cy + 11} M${cx - 11} ${cy} H${cx + 11}`} stroke={INK} strokeWidth={3} />}
        {n.kind === 'inclusiveGateway' && <circle cx={cx} cy={cy} r={10} fill="none" stroke={INK} strokeWidth={2.5} />}
        {n.kind === 'eventBasedGateway' && (
          <g fill="none" stroke={INK} strokeWidth={1.1}>
            <circle cx={cx} cy={cy} r={12} />
            <circle cx={cx} cy={cy} r={9.5} />
            <path d={`M${cx} ${cy - 6} L${cx + 5.7} ${cy - 1.9} L${cx + 3.5} ${cy + 4.9} L${cx - 3.5} ${cy + 4.9} L${cx - 5.7} ${cy - 1.9} Z`} />
          </g>
        )}
      </>
    );
    below = wrap(n.name, 18, 3);
  } else if (n.kind === 'dataObject') {
    const fold = Math.min(10, n.w / 3, n.h / 3);
    shape = (
      <>
        <path d={`M${n.x} ${n.y} H${n.x + n.w - fold} L${n.x + n.w} ${n.y + fold} V${n.y + n.h} H${n.x} Z`} fill="#fff" stroke={stroke} strokeWidth={sw} />
        <path d={`M${n.x + n.w - fold} ${n.y} V${n.y + fold} H${n.x + n.w}`} fill="none" stroke={stroke} strokeWidth={1.1} />
      </>
    );
    below = wrap(n.name, 18, 3);
  } else if (n.kind === 'dataStore') {
    const rx = n.w / 2;
    const ry = Math.min(7, n.h / 6);
    shape = (
      <>
        <path d={`M${n.x} ${n.y + ry} V${n.y + n.h - ry} A${rx} ${ry} 0 0 0 ${n.x + n.w} ${n.y + n.h - ry} V${n.y + ry}`} fill="#fff" stroke={stroke} strokeWidth={sw} />
        <ellipse cx={cx} cy={n.y + ry} rx={rx} ry={ry} fill="#fff" stroke={stroke} strokeWidth={sw} />
        <path d={`M${n.x} ${n.y + ry + 5} A${rx} ${ry} 0 0 0 ${n.x + n.w} ${n.y + ry + 5} M${n.x} ${n.y + ry + 10} A${rx} ${ry} 0 0 0 ${n.x + n.w} ${n.y + ry + 10}`} fill="none" stroke={stroke} strokeWidth={1.1} />
      </>
    );
    below = wrap(n.name, 18, 3);
  } else {
    const lines = wrap(n.name, Math.max(8, Math.floor(n.w / 6.5)), Math.max(1, Math.floor((n.h - 6) / 13)));
    shape = (
      <>
        <rect x={n.x} y={n.y} width={n.w} height={n.h} fill="rgba(255,255,255,0.01)" stroke={selected || armed ? stroke : 'none'} strokeDasharray="3 3" />
        <path d={`M${n.x + 14} ${n.y} H${n.x} V${n.y + n.h} H${n.x + 14}`} fill="none" stroke={stroke} strokeWidth={sw} />
        <text x={n.x + 8} y={n.y + 15} fontSize={11} fill={INK}>{lines.map((l, i) => <tspan key={i} x={n.x + 8} dy={i ? 13 : 0}>{l}</tspan>)}</text>
      </>
    );
  }
  return (
    <g data-bid={n.id} className="bpmn-node">
      {shape}
      {below.length > 0 && <Label lines={below} x={cx} y={n.y + n.h + 13} halo />}
      {n.documentation && <title>{n.documentation}</title>}
    </g>
  );
});

const PoolShape = memo(function PoolShape({ pool, selected, lod }: { pool: BpmnPool; selected: boolean; lod?: boolean }) {
  const stroke = selected ? SEL : INK;
  const width = selected ? 2.4 : 1.4;
  const tx = pool.x + POOL_HEAD / 2 + 4;
  if (lod) {
    return (
      <g className="bpmn-pool">
        <rect x={pool.x} y={pool.y} width={pool.w} height={pool.h} fill="#fff" stroke={stroke} strokeWidth={width} />
        <rect data-pid={pool.id} x={pool.x} y={pool.y} width={POOL_HEAD} height={pool.h} fill="#f1f5f9" stroke={stroke} strokeWidth={width} className="pool-head" />
        {laneRects(pool).map((r, i) => (i > 0 ? <line key={r.lane.id} x1={r.x} y1={r.y} x2={r.x + r.w} y2={r.y} stroke={INK} strokeWidth={1.2} /> : null))}
      </g>
    );
  }
  return (
    <g className="bpmn-pool">
      <rect x={pool.x} y={pool.y} width={pool.w} height={pool.h} fill="#fff" stroke={stroke} strokeWidth={width} />
      <rect data-pid={pool.id} x={pool.x} y={pool.y} width={POOL_HEAD} height={pool.h} fill="#f1f5f9" stroke={stroke} strokeWidth={width} className="pool-head" />
      <text x={tx} y={pool.y + pool.h / 2} fontSize={12} fontWeight={600} textAnchor="middle" fill={INK} transform={`rotate(-90 ${tx} ${pool.y + pool.h / 2})`}>
        {clipText(pool.name, Math.floor(pool.h / 7))}
      </text>
      {laneRects(pool).map((r, i) => {
        const lx = r.x + LANE_HEAD / 2 + 4;
        return (
          <g key={r.lane.id}>
            {i > 0 && <line x1={r.x} y1={r.y} x2={r.x + r.w} y2={r.y} stroke={INK} strokeWidth={1.2} />}
            <line x1={r.x + LANE_HEAD} y1={r.y} x2={r.x + LANE_HEAD} y2={r.y + r.h} stroke={INK} strokeWidth={1.2} />
            <text x={lx} y={r.y + r.h / 2} fontSize={11} textAnchor="middle" fill={INK} transform={`rotate(-90 ${lx} ${r.y + r.h / 2})`}>
              {clipText(r.lane.name, Math.floor(r.h / 6.5))}
            </text>
          </g>
        );
      })}
    </g>
  );
});

function BpmnDefs() {
  return (
    <defs>
      <marker id="bpmn-seq" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="10" markerHeight="10" orient="auto" markerUnits="userSpaceOnUse">
        <path d="M0 1 L10 5 L0 9 Z" fill={INK} />
      </marker>
      <marker id="bpmn-seq-sel" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="10" markerHeight="10" orient="auto" markerUnits="userSpaceOnUse">
        <path d="M0 1 L10 5 L0 9 Z" fill={SEL} />
      </marker>
      <marker id="bpmn-msg-end" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="11" markerHeight="11" orient="auto" markerUnits="userSpaceOnUse">
        <path d="M0 1 L10 5 L0 9 Z" fill="#fff" stroke={INK} strokeWidth={1} />
      </marker>
      <marker id="bpmn-msg-start" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="9" markerHeight="9" orient="auto" markerUnits="userSpaceOnUse">
        <circle cx="5" cy="5" r="4" fill="#fff" stroke={INK} strokeWidth={1} />
      </marker>
      <marker id="bpmn-data" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="10" markerHeight="10" orient="auto" markerUnits="userSpaceOnUse">
        <path d="M0 1 L10 5 L0 9" fill="none" stroke={INK} strokeWidth={1.2} />
      </marker>
      <marker id="bpmn-cond" viewBox="0 0 14 10" refX="0" refY="5" markerWidth="14" markerHeight="10" orient="auto" markerUnits="userSpaceOnUse">
        <path d="M0 5 L7 1 L14 5 L7 9 Z" fill="#fff" stroke={INK} strokeWidth={1} />
      </marker>
    </defs>
  );
}

type Pt = { x: number; y: number };

/** The parts of a polyline inside a rectangle (Liang-Barsky on each segment). */
export function clipPolyline(pts: Pt[], c: Box): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] | null = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    let t0 = 0;
    let t1 = 1;
    let inside = true;
    for (const [p, q] of [[-dx, a.x - c.x], [dx, c.x + c.w - a.x], [-dy, a.y - c.y], [dy, c.y + c.h - a.y]] as const) {
      if (p === 0) {
        if (q < 0) inside = false;
      } else {
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
      }
    }
    if (!inside || t0 > t1) {
      cur = null;
      continue;
    }
    const s0 = { x: a.x + dx * t0, y: a.y + dy * t0 };
    const s1 = { x: a.x + dx * t1, y: a.y + dy * t1 };
    if (cur && t0 === 0) cur.push(s1);
    else {
      cur = [s0, s1];
      out.push(cur);
    }
    if (t1 < 1) cur = null;
  }
  return out;
}

interface FlowProps {
  f: BpmnFlow;
  a: Box;
  b: Box;
  aPool: boolean;
  bPool: boolean;
  aGateway: boolean;
  bGateway: boolean;
  fromActivity: boolean;
  selected: boolean;
  lod?: boolean;
  /** No dash patterns: long dashed lines are slow to paint while the view moves. */
  plain?: boolean;
  /** Dashed lines are cut to this rectangle: a dash pattern costs in proportion to the line's length. */
  clip?: Box;
}

const FlowLine = memo(function FlowLine({ f, a, b, aPool, bPool, aGateway, bGateway, fromActivity, selected, lod, plain, clip }: FlowProps) {
  const pts = routeBetween(f.kind, a, b, aPool, bPool, aGateway, bGateway);
  if (pts.length < 2) return null;
  let path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
  let startCut = false;
  let endCut = false;
  if (clip && !pts.every((p) => p.x >= clip.x && p.x <= clip.x + clip.w && p.y >= clip.y && p.y <= clip.y + clip.h)) {
    const parts = clipPolyline(pts, clip);
    if (!parts.length) return null;
    const first = parts[0][0];
    const last = parts[parts.length - 1][parts[parts.length - 1].length - 1];
    startCut = first.x !== pts[0].x || first.y !== pts[0].y;
    endCut = last.x !== pts[pts.length - 1].x || last.y !== pts[pts.length - 1].y;
    path = parts.map((part) => part.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')).join(' ');
  }
  const color = selected ? SEL : INK;
  if (lod) {
    // Outline view: solid lines, lighter for everything but sequence flows.
    return (
      <g data-fid={f.id} className="bpmn-flow">
        <path d={path} fill="none" stroke={selected ? SEL : f.kind === 'sequence' ? INK : '#94a3b8'} strokeWidth={selected ? 3 : 1.3} />
      </g>
    );
  }
  const props: React.SVGProps<SVGPathElement> = { d: path, fill: 'none', stroke: color, strokeWidth: selected ? 2.2 : 1.3 };
  if (f.kind === 'sequence') {
    props.markerEnd = `url(#${selected ? 'bpmn-seq-sel' : 'bpmn-seq'})`;
    // A conditional flow out of an activity carries a small diamond at its start.
    if (f.condition?.trim() && !f.isDefault && fromActivity) props.markerStart = 'url(#bpmn-cond)';
  } else if (f.kind === 'message') {
    if (!plain) props.strokeDasharray = '7 4';
    props.markerEnd = 'url(#bpmn-msg-end)';
    props.markerStart = 'url(#bpmn-msg-start)';
  } else if (f.kind === 'association') {
    if (!plain) props.strokeDasharray = '2 3';
  } else {
    if (!plain) props.strokeDasharray = '2 3';
    props.markerEnd = 'url(#bpmn-data)';
  }
  if (plain && f.kind !== 'sequence') props.strokeOpacity = 0.55;
  // An end cut off by the drawing window is out of sight: no marker there.
  if (startCut) delete props.markerStart;
  if (endCut) delete props.markerEnd;
  const text = f.kind === 'data' ? f.crud ?? '' : f.name?.trim() || (f.kind === 'sequence' && !f.isDefault ? f.condition?.trim() ?? '' : '');
  // Names sit by the first leg of the line, near its source, as BPMN editors place them; CRUD
  // letters by the middle of the line.
  const leg = f.kind === 'data' ? [pts[0], pts[pts.length - 1]] : [pts[0], pts[1]];
  const legMid = { x: (leg[0].x + leg[1].x) / 2, y: (leg[0].y + leg[1].y) / 2 };
  const flat = Math.abs(leg[1].y - leg[0].y) <= Math.abs(leg[1].x - leg[0].x);
  const labelAt = flat ? { x: legMid.x, y: legMid.y - 6, anchor: 'middle' as const } : { x: legMid.x + 6, y: legMid.y + 4, anchor: 'start' as const };
  // Default flow: a short slash across its start.
  let slash: string | null = null;
  if (f.kind === 'sequence' && f.isDefault) {
    const a = pts[0];
    const b = pts[1];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    const px = a.x + ux * 10;
    const py = a.y + uy * 10;
    slash = `M${px - uy * 6 - ux * 4} ${py + ux * 6 - uy * 4} L${px + uy * 6 + ux * 4} ${py - ux * 6 + uy * 4}`;
  }
  return (
    <g data-fid={f.id} className="bpmn-flow">
      <path d={path} fill="none" stroke="transparent" strokeWidth={12} />
      <path {...props} />
      {slash && <path d={slash} stroke={color} strokeWidth={1.4} />}
      {text && (
        <text
          x={labelAt.x} y={labelAt.y} textAnchor={labelAt.anchor} fontSize={f.kind === 'data' ? 10 : 11} fill={f.kind === 'data' ? CRUD_INK : '#475569'}
          fontWeight={f.kind === 'data' ? 700 : undefined} stroke="#fff" strokeWidth={3} paintOrder="stroke"
        >
          {clipText(text, 40)}
        </text>
      )}
    </g>
  );
});

const meets = (r: Box, c: Box, below = 0): boolean => r.x <= c.x + c.w && r.x + r.w >= c.x && r.y <= c.y + c.h && r.y + r.h + below >= c.y;

interface ContentProps {
  d: ProcessDiagram;
  sel?: Set<Id>;
  armed?: Id | null;
  /** Only what meets this world rectangle is drawn (the editor passes the visible area, widened). */
  clip?: Box;
  /** Far zoomed out: outlines only. */
  lod?: boolean;
  /** The view is moving: dashed lines are drawn solid. */
  plain?: boolean;
}

/** The whole diagram as SVG elements in world coordinates: pools, then flows, then nodes. */
export const BpmnContent = memo(function BpmnContent({ d, sel, armed, clip, lod, plain }: ContentProps) {
  const nodeById = useMemo(() => new Map(d.nodes.map((n) => [n.id, n])), [d.nodes]);
  const poolById = useMemo(() => new Map(d.pools.map((p) => [p.id, p])), [d.pools]);
  return (
    <>
      <BpmnDefs />
      {d.pools.map((p) => (clip && !meets(p, clip) ? null : <PoolShape key={p.id} pool={p} selected={!!sel?.has(p.id) || armed === p.id} lod={lod} />))}
      {d.flows.map((f) => {
        const sn = nodeById.get(f.sourceId);
        const a = sn ?? poolById.get(f.sourceId);
        const b = nodeById.get(f.targetId) ?? poolById.get(f.targetId);
        if (!a || !b) return null;
        if (clip) {
          const x = Math.min(a.x, b.x);
          const y = Math.min(a.y, b.y);
          if (!meets({ x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }, clip)) return null;
        }
        return (
          <FlowLine
            key={f.id} f={f} a={a} b={b} aPool={!sn} bPool={!nodeById.has(f.targetId)}
            aGateway={!!sn && isGateway(sn.kind)} bGateway={isGateway(nodeById.get(f.targetId)?.kind ?? 'task')}
            fromActivity={!!sn && isActivity(sn.kind)} selected={!!sel?.has(f.id)} lod={lod} plain={plain}
            clip={f.kind === 'sequence' || lod ? undefined : clip}
          />
        );
      })}
      {d.nodes.map((n) => (clip && !meets(n, clip, 50) ? null : <NodeShape key={n.id} n={n} selected={!!sel?.has(n.id)} armed={armed === n.id} lod={lod} />))}
    </>
  );
});

/**
 * The diagram as a standalone SVG document, for files, printing and reports. The markup comes
 * from renderToStaticMarkup, so every text of the model in it is escaped.
 */
export function processSvg(d: ProcessDiagram): { svg: string; width: number; height: number } {
  const b = diagramBounds(d) ?? { x: 0, y: 0, w: 300, h: 150 };
  const m = 30;
  const width = Math.ceil(b.w + 2 * m);
  const height = Math.ceil(b.h + 2 * m);
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`${b.x - m} ${b.y - m} ${width} ${height}`} fontFamily="Segoe UI, Arial, sans-serif">
      <rect x={b.x - m} y={b.y - m} width={width} height={height} fill="#ffffff" />
      <BpmnContent d={d} />
    </svg>,
  );
  return { svg, width, height };
}
