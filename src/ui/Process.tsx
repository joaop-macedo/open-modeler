// BPMN 2.0 process diagrams: the editor canvas, element and diagram dialogs, the explorer list.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BpmnEventDef, BpmnFlow, BpmnNode, BpmnNodeKind, BpmnPool, Id, Point, ProcessDiagram } from '../core/types';
import { BPMN_EVENT_DEFS, BPMN_LIMITS } from '../core/types';
import {
  addNode, addPool, BPMN_META, bpmnIssuesDeep, connect, crudFromDiagram, deleteElements, deleteProcessDiagram, diagramBounds, diagramTree, elementRect,
  EVENT_DEF_LABEL, FLOW_LABEL, groupOf, isActivity, isData, isEvent, POOL_HEAD, resizePool, setDefaultFlow, setLanes, moveElements,
} from '../core/bpmn';
import { addProcess } from '../core/process';
import { getState, setUI, toast, updateDoc, useStore } from '../state/store';
import { Check, closeDialog, Field, Modal } from './common';
import { BpmnContent, SEL } from './BpmnDraw';
import {
  diagramOf, editDiagram, exportBpmn, importBpmnFile, liveSelection, newProcessDiagram, openProcessDiagram, openSubProcess, parentsOf,
  processCanvas,
} from './bpmnActions';

type Rect = { x: number; y: number; w: number; h: number };
type Tool = 'select' | 'connect' | 'pool' | BpmnNodeKind;

const PALETTE: { tool: Tool; label: string; key?: string }[] = [
  { tool: 'select', label: 'Select', key: 'v' },
  { tool: 'connect', label: 'Connect', key: 'c' },
  { tool: 'startEvent', label: 'Start', key: 's' },
  { tool: 'intermediateEvent', label: 'Intermediate', key: 'i' },
  { tool: 'endEvent', label: 'End', key: 'e' },
  { tool: 'task', label: 'Task', key: 't' },
  { tool: 'subProcess', label: 'Sub-process', key: 'b' },
  { tool: 'exclusiveGateway', label: 'Exclusive', key: 'x' },
  { tool: 'parallelGateway', label: 'Parallel', key: 'p' },
  { tool: 'inclusiveGateway', label: 'Inclusive', key: 'o' },
  { tool: 'eventBasedGateway', label: 'Event-based', key: 'g' },
  { tool: 'dataObject', label: 'Data object', key: 'j' },
  { tool: 'dataStore', label: 'Data store', key: 'd' },
  { tool: 'annotation', label: 'Note', key: 'a' },
  { tool: 'pool', label: 'Pool', key: 'l' },
];
const TOOL_BY_KEY = new Map(PALETTE.filter((p) => p.key).map((p) => [p.key!, p.tool]));
const toolTitle = (t: Tool): string => (t === 'select' ? 'Select and move' : t === 'connect' ? 'Connect two elements' : t === 'pool' ? 'Pool (participant)' : BPMN_META[t].label);

type Gesture =
  | { type: 'pan'; sx: number; sy: number; vx: number; vy: number }
  | { type: 'move'; start: Point; moved: boolean }
  | { type: 'marquee'; start: Point; base: Id[] }
  | { type: 'resize'; poolId: Id; start: Point; w: number; h: number };

function hitOf(t: EventTarget | null): { node?: Id; flow?: Id; pool?: Id; handle?: Id; drill?: Id } {
  const el = t as Element | null;
  if (!el?.closest) return {};
  return {
    drill: el.closest('[data-drill]')?.getAttribute('data-drill') ?? undefined,
    node: el.closest('[data-bid]')?.getAttribute('data-bid') ?? undefined,
    flow: el.closest('[data-fid]')?.getAttribute('data-fid') ?? undefined,
    pool: el.closest('[data-pid]')?.getAttribute('data-pid') ?? undefined,
    handle: el.closest('[data-presize]')?.getAttribute('data-presize') ?? undefined,
  };
}

/** Nodes whose centre lies inside one of `pools`: they move with their pool. */
function carried(d: ProcessDiagram, ids: Set<Id>): Set<Id> {
  const out = new Set(ids);
  for (const p of d.pools) {
    if (!ids.has(p.id)) continue;
    for (const n of d.nodes) {
      const cx = n.x + n.w / 2;
      const cy = n.y + n.h / 2;
      if (cx >= p.x && cx <= p.x + p.w && cy >= p.y && cy <= p.y + p.h) out.add(n.id);
    }
  }
  return out;
}

export function ProcessCanvas() {
  const d = useStore((s) => diagramOf(s.doc, s.ui.processId));
  const selIds = useStore((s) => s.ui.bpmnSel);
  const dialogOpen = useStore((s) => !!s.ui.dialog);
  const grid = useStore((s) => s.ui.prefs.grid);
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState({ x: 40, y: 40, zoom: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [tool, setTool] = useState<Tool>('select');
  const [armed, setArmed] = useState<Id | null>(null);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [resize, setResize] = useState<{ id: Id; w: number; h: number } | null>(null);
  const [size, setSize] = useState({ w: 1200, h: 800 });
  const [moving, setMoving] = useState(false);
  const movingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gesture = useRef<Gesture | null>(null);
  const lastDown = useRef({ id: '', t: 0, x: 0, y: 0 });
  const space = useRef(false);
  const diagramId = d?.id;

  const live = useMemo(() => (d ? liveSelection(d, selIds) : []), [d, selIds]);
  const liveSel = useMemo(() => new Set(live), [live]);
  const setSel = (ids: Id[]) => setUI({ bpmnSel: ids });

  const fitTo = (b: Rect | null, maxZoom = 1.5) => {
    const host = hostRef.current;
    if (!host) return;
    if (!b) {
      setView({ x: 40, y: 40, zoom: 1 });
      return;
    }
    const zoom = Math.min(maxZoom, Math.max(0.1, Math.min((host.clientWidth - 80) / Math.max(b.w, 1), (host.clientHeight - 80) / Math.max(b.h, 1))));
    setView({ zoom, x: (host.clientWidth - b.w * zoom) / 2 - b.x * zoom, y: (host.clientHeight - b.h * zoom) / 2 - b.y * zoom });
  };
  const zoomBy = (factor: number, at?: Point) => {
    const host = hostRef.current;
    if (!host) return;
    const v = viewRef.current;
    const zoom = Math.min(3, Math.max(0.1, v.zoom * factor));
    const px = at?.x ?? host.clientWidth / 2;
    const py = at?.y ?? host.clientHeight / 2;
    setView({ zoom, x: px - ((px - v.x) / v.zoom) * zoom, y: py - ((py - v.y) / v.zoom) * zoom });
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const ro = new ResizeObserver(() => setSize({ w: host.clientWidth, h: host.clientHeight }));
    ro.observe(host);
    return () => ro.disconnect();
  }, [diagramId]);

  // What is drawn: the visible area widened to a coarse grid, so it changes once per few hundred
  // pixels of panning rather than on every frame; far zoomed out, outlines only.
  const lod = view.zoom < 0.35;
  const Q = 400 / view.zoom;
  const wx = Math.floor(-view.x / view.zoom / Q) * Q - Q;
  const wy = Math.floor(-view.y / view.zoom / Q) * Q - Q;
  const ww = Math.ceil(((size.w - view.x) / view.zoom) / Q) * Q + Q - wx;
  const wh = Math.ceil(((size.h - view.y) / view.zoom) / Q) * Q + Q - wy;
  const clip = useMemo(() => ({ x: wx, y: wy, w: ww, h: wh }), [wx, wy, ww, wh]);

  /**
   * The view is moving: big diagrams draw dashed lines solid until it stops (they are slow to
   * paint). A pointer gesture keeps the flag until it ends; a wheel turn, for a moment.
   */
  const nudgeMoving = () => {
    setMoving(true);
    clearTimeout(movingTimer.current);
    if (!gesture.current) movingTimer.current = setTimeout(() => setMoving(false), 160);
  };
  useEffect(() => () => clearTimeout(movingTimer.current), []);

  // Wheel: Ctrl/Cmd + wheel zooms at the cursor, plain wheel scrolls. A non-passive listener, so the
  // browser does not zoom or scroll the page instead.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      nudgeMoving();
      if (ev.ctrlKey || ev.metaKey) {
        const r = svg.getBoundingClientRect();
        zoomBy(Math.exp(-ev.deltaY * 0.0015), { x: ev.clientX - r.left, y: ev.clientY - r.top });
      } else setView((v) => ({ ...v, x: v.x - (ev.shiftKey ? ev.deltaY : ev.deltaX), y: v.y - (ev.shiftKey ? 0 : ev.deltaY) }));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
    // zoomBy and nudgeMoving only touch refs and state setters: the first ones stay valid.
  }, [diagramId]);

  // Menus and the checks dialog drive the view through this registry.
  useEffect(() => {
    const cur = () => diagramOf(getState().doc, getState().ui.processId);
    processCanvas.current = {
      zoomBy: (f) => zoomBy(f),
      fit: () => {
        const x = cur();
        fitTo(x ? diagramBounds(x) : null);
      },
      actualSize: () => zoomBy(1 / viewRef.current.zoom),
      zoomToSelection: () => {
        const x = cur();
        if (!x) return;
        const rects = liveSelection(x, getState().ui.bpmnSel).map((id) => elementRect(x, id)).filter((r): r is NonNullable<typeof r> => !!r);
        if (!rects.length) return;
        const x1 = Math.min(...rects.map((r) => r.x));
        const y1 = Math.min(...rects.map((r) => r.y));
        const x2 = Math.max(...rects.map((r) => r.x + r.w));
        const y2 = Math.max(...rects.map((r) => r.y + r.h));
        fitTo({ x: x1 - 40, y: y1 - 40, w: x2 - x1 + 80, h: y2 - y1 + 80 }, 1.25);
      },
    };
    return () => {
      processCanvas.current = null;
    };
  }, []);

  // A newly opened diagram starts in select mode, fitted to the window or showing its selection.
  useEffect(() => {
    setTool('select');
    setArmed(null);
    const id = requestAnimationFrame(() => {
      const x = diagramOf(getState().doc, getState().ui.processId);
      if (x && liveSelection(x, getState().ui.bpmnSel).length) processCanvas.current?.zoomToSelection();
      else processCanvas.current?.fit();
    });
    return () => cancelAnimationFrame(id);
  }, [diagramId]);

  // Keys that belong to the canvas; Delete, arrows and Ctrl+A/C/X/V/D are global shortcuts.
  useEffect(() => {
    if (!diagramId || dialogOpen) return;
    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (ev.key === ' ') {
        space.current = ev.type === 'keydown';
        if (ev.type === 'keydown' && t?.tagName !== 'BUTTON') ev.preventDefault();
        return;
      }
      if (ev.type !== 'keydown') return;
      const mod = ev.ctrlKey || ev.metaKey;
      if (mod && ev.key === '0') {
        ev.preventDefault();
        processCanvas.current?.fit();
        return;
      }
      if (mod || ev.altKey) return;
      const sel = liveSelection(diagramOfState(), getState().ui.bpmnSel);
      if (ev.key === 'Escape') {
        setTool('select');
        setArmed(null);
        setSel([]);
      } else if ((ev.key === 'Enter' || ev.key === 'F2') && sel.length === 1) {
        ev.preventDefault();
        setUI({ dialog: { type: 'bpmn', diagramId, id: sel[0] } });
      } else if (ev.key === '+' || ev.key === '=') zoomBy(1.25);
      else if (ev.key === '-') zoomBy(0.8);
      else if (TOOL_BY_KEY.has(ev.key.toLowerCase())) {
        setTool(TOOL_BY_KEY.get(ev.key.toLowerCase())!);
        setArmed(null);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  }, [diagramId, dialogOpen]);

  if (!d) return null;

  const toWorld = (cx: number, cy: number): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (cx - r.left - v.x) / v.zoom, y: (cy - r.top - v.y) / v.zoom };
  };

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current!;
    if (ev.button === 1 || (ev.button === 0 && space.current)) {
      ev.preventDefault();
      svg.setPointerCapture(ev.pointerId);
      gesture.current = { type: 'pan', sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y };
      return;
    }
    if (ev.button !== 0) return;
    const pt = toWorld(ev.clientX, ev.clientY);
    const hit = hitOf(ev.target);
    const target = hit.node ?? hit.flow ?? hit.pool ?? '';
    const now = Date.now();
    const dbl = tool === 'select' && target !== '' && lastDown.current.id === target && now - lastDown.current.t < 450 &&
      Math.abs(ev.clientX - lastDown.current.x) + Math.abs(ev.clientY - lastDown.current.y) < 8;
    lastDown.current = { id: tool === 'select' && !dbl ? target : '', t: now, x: ev.clientX, y: ev.clientY };
    if (hit.handle) {
      const pool = d.pools.find((p) => p.id === hit.handle);
      if (pool) {
        svg.setPointerCapture(ev.pointerId);
        gesture.current = { type: 'resize', poolId: pool.id, start: pt, w: pool.w, h: pool.h };
      }
      return;
    }
    if (tool === 'connect') {
      const end = hit.node ?? hit.pool;
      if (!end) {
        setArmed(null);
        return;
      }
      if (!armed) {
        setArmed(end);
        return;
      }
      let note: string | undefined;
      let created: Id | undefined;
      const from = armed;
      editDiagram(d.id, (x) => {
        const res = connect(x, from, end);
        note = res.note;
        created = res.flow?.id;
      });
      if (note) toast(note);
      setArmed(null);
      if (created) setSel([created]);
      if (!ev.shiftKey) setTool('select');
      return;
    }
    if (tool !== 'select') {
      if (tool === 'pool' ? d.pools.length >= BPMN_LIMITS.pools : d.nodes.length >= BPMN_LIMITS.nodes) {
        toast(tool === 'pool' ? `A diagram holds at most ${BPMN_LIMITS.pools} pools.` : `A diagram holds at most ${BPMN_LIMITS.nodes} elements.`);
        return;
      }
      let created: Id | undefined;
      const placing = tool;
      editDiagram(d.id, (x) => {
        created = placing === 'pool' ? addPool(x, { x: pt.x - POOL_HEAD, y: pt.y - 20 }).id : addNode(x, placing, pt).id;
      });
      if (created) setSel([created]);
      if (!ev.shiftKey) setTool('select');
      return;
    }
    if (dbl) {
      setUI({ dialog: { type: 'bpmn', diagramId: d.id, id: target } });
      return;
    }
    if (hit.drill && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey) {
      openSubProcess(d.id, hit.drill);
      return;
    }
    if (target) {
      const multi = ev.shiftKey || ev.ctrlKey || ev.metaKey;
      if (multi) setSel(liveSel.has(target) ? live.filter((x) => x !== target) : [...live, target]);
      else if (!liveSel.has(target)) setSel([target]);
      if (hit.node || hit.pool) {
        svg.setPointerCapture(ev.pointerId);
        gesture.current = { type: 'move', start: pt, moved: false };
      }
      return;
    }
    const base = ev.shiftKey || ev.ctrlKey || ev.metaKey ? live : [];
    if (!base.length && live.length) setSel([]);
    svg.setPointerCapture(ev.pointerId);
    gesture.current = { type: 'marquee', start: pt, base };
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g) return;
    if (g.type === 'pan') {
      nudgeMoving();
      setView((v) => ({ ...v, x: g.vx + ev.clientX - g.sx, y: g.vy + ev.clientY - g.sy }));
      return;
    }
    const pt = toWorld(ev.clientX, ev.clientY);
    if (g.type === 'move') {
      const dx = pt.x - g.start.x;
      const dy = pt.y - g.start.y;
      if (!g.moved && Math.abs(dx) + Math.abs(dy) < 4 / viewRef.current.zoom) return;
      g.moved = true;
      nudgeMoving();
      setDrag({ dx: Math.round(dx / 10) * 10, dy: Math.round(dy / 10) * 10 });
    } else if (g.type === 'marquee') {
      setMarquee({ x: Math.min(g.start.x, pt.x), y: Math.min(g.start.y, pt.y), w: Math.abs(pt.x - g.start.x), h: Math.abs(pt.y - g.start.y) });
    } else if (g.type === 'resize') {
      setResize({ id: g.poolId, w: Math.max(200, g.w + pt.x - g.start.x), h: Math.max(60, g.h + pt.y - g.start.y) });
    }
  };

  const onPointerUp = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    clearTimeout(movingTimer.current);
    movingTimer.current = setTimeout(() => setMoving(false), 160);
    if (g.type === 'move' && drag && (drag.dx || drag.dy)) {
      const ids = live;
      const { dx, dy } = drag;
      editDiagram(d.id, (x) => moveElements(x, ids, dx, dy));
    } else if (g.type === 'marquee' && marquee && marquee.w + marquee.h > 4) {
      const m = marquee;
      const inBox = (r: Rect) => r.x >= m.x && r.y >= m.y && r.x + r.w <= m.x + m.w && r.y + r.h <= m.y + m.h;
      const picked = [...d.nodes.filter(inBox).map((n) => n.id), ...d.pools.filter(inBox).map((p) => p.id)];
      setSel([...new Set([...g.base, ...picked])]);
    } else if (g.type === 'resize' && resize) {
      const r = resize;
      editDiagram(d.id, (x) => {
        const p = x.pools.find((q) => q.id === r.id);
        if (p) resizePool(p, r.w, r.h);
      });
    }
    setDrag(null);
    setMarquee(null);
    setResize(null);
  };

  // What is drawn: the stored diagram, with a drag or a pool resize in progress applied.
  let shown = d;
  if (drag && (drag.dx || drag.dy)) {
    const moving = carried(d, liveSel);
    shown = {
      ...d,
      nodes: d.nodes.map((n) => (moving.has(n.id) ? { ...n, x: n.x + drag.dx, y: n.y + drag.dy } : n)),
      pools: d.pools.map((p) => (moving.has(p.id) ? { ...p, x: p.x + drag.dx, y: p.y + drag.dy } : p)),
    };
  } else if (resize) {
    shown = {
      ...d,
      pools: d.pools.map((p) => {
        if (p.id !== resize.id) return p;
        const copy = { ...p, lanes: p.lanes.map((l) => ({ ...l })) };
        resizePool(copy, resize.w, resize.h);
        return copy;
      }),
    };
  }
  const selectedPool = live.length === 1 ? shown.pools.find((p) => p.id === live[0]) : undefined;
  const hint = tool === 'connect'
    ? armed ? 'Now click the element to connect to. For a whole pool, click its name band. Esc cancels.' : 'Click the element the flow starts from.'
    : tool !== 'select' ? `Click where the ${toolTitle(tool).toLowerCase()} goes. Hold Shift to place several.` : '';
  const gridSize = 20 * view.zoom;

  return (
    <div className="process-workspace">
      <div className="bpmn-palette" role="toolbar" aria-label="Process elements">
        {PALETTE.map((p) => (
          <button
            key={p.tool}
            className={tool === p.tool ? 'tool on' : 'tool'}
            aria-pressed={tool === p.tool}
            title={`${toolTitle(p.tool)}${p.key ? ` (${p.key.toUpperCase()})` : ''}`}
            data-testid={`bpmn-tool-${p.tool}`}
            onClick={() => {
              setTool(p.tool);
              setArmed(null);
            }}
          >
            {p.label}
          </button>
        ))}
        <span className="grow" />
        <button onClick={() => setUI({ dialog: { type: 'processDiagram', id: d.id } })} data-testid="bpmn-check" title="Name, documentation and BPMN checks of this diagram">Check…</button>
      </div>
      <div className="canvas-host process-host" ref={hostRef}>
        <svg
          ref={svgRef}
          className="canvas"
          data-testid="process-canvas"
          role="application"
          aria-label={`Process diagram ${d.name}`}
          aria-roledescription="BPMN process diagram editor"
          style={{ cursor: space.current ? 'grab' : tool === 'select' ? 'default' : 'crosshair' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onAuxClick={(e) => e.preventDefault()}
        >
          <defs>
            <pattern id="bpmn-grid" width={gridSize} height={gridSize} patternUnits="userSpaceOnUse" x={view.x % gridSize} y={view.y % gridSize}>
              <circle cx={0.75} cy={0.75} r={0.75} fill="#c4ccd8" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="#ffffff" />
          {grid && gridSize >= 8 && <rect width="100%" height="100%" fill="url(#bpmn-grid)" />}
          <g transform={`translate(${view.x},${view.y}) scale(${view.zoom})`} fontFamily="Segoe UI, Arial, sans-serif">
            <BpmnContent d={shown} sel={liveSel} armed={armed} clip={clip} lod={lod} plain={moving && d.flows.length > 100} />
            {selectedPool && (
              <rect
                data-presize={selectedPool.id} x={selectedPool.x + selectedPool.w - 6} y={selectedPool.y + selectedPool.h - 6} width={12} height={12}
                fill={SEL} className="presize"
              >
                <title>Drag to resize the pool</title>
              </rect>
            )}
            {marquee && <rect x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} fill="rgba(15,118,110,0.08)" stroke={SEL} strokeDasharray="4 3" />}
          </g>
        </svg>
        {hint && <div className="canvas-banner" role="status">{hint}</div>}
        {!d.nodes.length && !d.pools.length && tool === 'select' && (
          <div className="canvas-hint">
            <span>This process diagram is empty.</span>
            <span>Pick an element in the palette above and click to place it. Press C to connect two elements.</span>
          </div>
        )}
      </div>
    </div>
  );
}

const diagramOfState = (): ProcessDiagram => diagramOf(getState().doc, getState().ui.processId) ?? { id: '', name: '', pools: [], nodes: [], flows: [] };

// --- Dialogs ------------------------------------------------------------------------------------

const KIND_GROUPS: Record<string, BpmnNodeKind[]> = {
  event: ['startEvent', 'intermediateEvent', 'endEvent'],
  activity: ['task', 'userTask', 'serviceTask', 'scriptTask', 'manualTask', 'businessRuleTask', 'sendTask', 'receiveTask', 'subProcess'],
  gateway: ['exclusiveGateway', 'parallelGateway', 'inclusiveGateway', 'eventBasedGateway'],
  data: ['dataObject', 'dataStore'],
  artifact: ['annotation'],
};

const deleteButton = (diagramId: Id, id: Id, label: string) => (
  <button className="danger" onClick={() => editDiagram(diagramId, (x) => deleteElements(x, [id]), { dialog: null, bpmnSel: [] })}>{label}</button>
);

function NodeEditor({ d, n }: { d: ProcessDiagram; n: BpmnNode }) {
  const doc = useStore((s) => s.doc);
  const [name, setName] = useState(n.name);
  const [kind, setKind] = useState(n.kind);
  const [eventDef, setEventDef] = useState<BpmnEventDef | ''>(n.eventDef ?? '');
  const [throwing, setThrowing] = useState(!!n.throwing);
  const [documentation, setDocumentation] = useState(n.documentation ?? '');
  const [processId, setProcessId] = useState(n.processId ?? '');
  const [entities, setEntities] = useState<Set<string>>(() => new Set((n.entities ?? []).map((r) => `${r.modelId}|${r.entityId}`)));
  const [filter, setFilter] = useState('');
  const group = groupOf(n.kind);
  const all = useMemo(
    () => doc.models.filter((m) => !m.baselineOf).flatMap((m) => m.entities.filter((e) => e.kind === 'table').map((e) => ({ key: `${m.id}|${e.id}`, label: `${m.name} / ${e.name}` }))),
    [doc.models],
  );
  const known = useMemo(() => new Set(all.map((x) => x.key)), [all]);
  const needle = filter.trim().toLowerCase();
  const shown = all.filter((x) => entities.has(x.key) || !needle || x.label.toLowerCase().includes(needle)).slice(0, 400);
  const save = () => {
    editDiagram(d.id, (x, xdoc) => {
      const node = x.nodes.find((q) => q.id === n.id);
      if (!node) return;
      node.name = name.slice(0, 2000);
      if (kind !== node.kind) {
        const m = BPMN_META[kind];
        const cx = node.x + node.w / 2;
        const cy = node.y + node.h / 2;
        node.kind = kind;
        // Only a sub-process has content: its diagram stays, as a diagram of its own.
        if (kind !== 'subProcess') delete node.childId;
        // Activities keep a size the user chose; other shapes take their standard size.
        if (groupOf(kind) !== 'activity') {
          node.w = m.w;
          node.h = m.h;
          node.x = Math.round(cx - m.w / 2);
          node.y = Math.round(cy - m.h / 2);
        }
      }
      if (isEvent(kind) && eventDef && !(eventDef === 'terminate' && kind !== 'endEvent')) node.eventDef = eventDef;
      else delete node.eventDef;
      if (kind === 'intermediateEvent' && throwing) node.throwing = true;
      else delete node.throwing;
      if (documentation.trim()) node.documentation = documentation.slice(0, 20000);
      else delete node.documentation;
      if (isActivity(kind)) {
        if (processId === '+') node.processId = addProcess(xdoc, name.trim() || BPMN_META[kind].label).id;
        else if (processId && (xdoc.processes ?? []).some((p) => p.id === processId)) node.processId = processId;
        else delete node.processId;
      } else delete node.processId;
      const refs = [...entities].filter((k) => known.has(k)).map((k) => ({ modelId: k.split('|')[0], entityId: k.split('|')[1] }));
      if (isData(kind) && refs.length) node.entities = refs;
      else delete node.entities;
    }, { dialog: null });
  };
  const content = n.childId ? doc.processDiagrams?.find((x) => x.id === n.childId) : undefined;
  return (
    <Modal
      title={`${BPMN_META[n.kind].label}${d.name ? ` · ${d.name}` : ''}`}
      width={640}
      footer={
        <>
          {deleteButton(d.id, n.id, 'Delete')}
          <span className="grow" />
          <button onClick={closeDialog}>Cancel</button>
          <button className="primary" onClick={save} data-testid="bpmn-ok">OK</button>
        </>
      }
    >
      <Field label={n.kind === 'annotation' ? 'Text' : 'Name'} wide>
        {n.kind === 'annotation' || isActivity(n.kind)
          ? <textarea data-autofocus rows={3} value={name} maxLength={2000} onChange={(e) => setName(e.target.value)} data-testid="bpmn-name" />
          : <input data-autofocus value={name} maxLength={2000} onChange={(e) => setName(e.target.value)} data-testid="bpmn-name" />}
      </Field>
      {group !== 'artifact' && (
        <div className="row">
          <Field label="Type">
            <select value={kind} onChange={(e) => setKind(e.target.value as BpmnNodeKind)} data-testid="bpmn-kind">
              {KIND_GROUPS[group].map((k) => <option key={k} value={k}>{BPMN_META[k].label}</option>)}
            </select>
          </Field>
          {isEvent(kind) && (
            <Field label="Trigger or result">
              <select value={eventDef === 'terminate' && kind !== 'endEvent' ? '' : eventDef} onChange={(e) => setEventDef(e.target.value as BpmnEventDef | '')} data-testid="bpmn-eventdef">
                <option value="">None</option>
                {BPMN_EVENT_DEFS.filter((x) => x !== 'terminate' || kind === 'endEvent').map((x) => <option key={x} value={x}>{EVENT_DEF_LABEL[x]}</option>)}
              </select>
            </Field>
          )}
          {kind === 'intermediateEvent' && <Check label="Throwing (otherwise catching)" checked={throwing} onChange={setThrowing} />}
        </div>
      )}
      {isActivity(kind) && (
        <Field label="Business process (row of the CRUD matrix)" wide>
          <select value={processId} onChange={(e) => setProcessId(e.target.value)} data-testid="bpmn-process">
            <option value="">None</option>
            {(doc.processes ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="+">New business process named after this activity</option>
          </select>
        </Field>
      )}
      {isData(kind) && (
        <div className="field wide">
          <span>Tables and entities this data holds ({[...entities].filter((k) => known.has(k)).length})</span>
          <input placeholder="Filter" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter tables and entities" />
          <div className="checklist" data-testid="bpmn-entities">
            {shown.map((x) => (
              <Check
                key={x.key}
                label={x.label}
                checked={entities.has(x.key)}
                onChange={(v) => {
                  const next = new Set(entities);
                  if (v) next.add(x.key);
                  else next.delete(x.key);
                  setEntities(next);
                }}
              />
            ))}
            {!all.length && <span className="muted">No tables or entities in this document yet.</span>}
          </div>
        </div>
      )}
      {n.kind === 'subProcess' && kind === 'subProcess' && (
        <div className="row">
          <span className="muted">{content ? `Content: diagram "${content.name}" (${content.nodes.length} elements).` : 'No content yet: opening it creates a diagram with a start and an end event.'}</span>
          <span className="grow" />
          <button
            onClick={() => {
              save();
              openSubProcess(d.id, n.id);
            }}
            data-testid="bpmn-open-sub"
          >
            {content ? 'Save and open content' : 'Save and create content'}
          </button>
        </div>
      )}
      <Field label="Documentation" wide>
        <textarea rows={3} value={documentation} maxLength={20000} onChange={(e) => setDocumentation(e.target.value)} data-testid="bpmn-doc" />
      </Field>
    </Modal>
  );
}

function FlowEditor({ d, f }: { d: ProcessDiagram; f: BpmnFlow }) {
  const src = d.nodes.find((n) => n.id === f.sourceId);
  const [name, setName] = useState(f.name ?? '');
  const [condition, setCondition] = useState(f.condition ?? '');
  const [isDefault, setIsDefault] = useState(!!f.isDefault);
  const [crud, setCrud] = useState(f.crud ?? '');
  const canDefault = f.kind === 'sequence' && !!src && (isActivity(src.kind) || src.kind === 'exclusiveGateway' || src.kind === 'inclusiveGateway');
  const endName = (id: Id): string => {
    const n = d.nodes.find((x) => x.id === id);
    if (n) return n.name.trim() || BPMN_META[n.kind].label;
    return d.pools.find((p) => p.id === id)?.name || 'Pool';
  };
  const save = () => {
    editDiagram(d.id, (x) => {
      const flow = x.flows.find((q) => q.id === f.id);
      if (!flow) return;
      if (name.trim()) flow.name = name.slice(0, 1000);
      else delete flow.name;
      if (flow.kind === 'sequence') {
        const dflt = canDefault && isDefault;
        setDefaultFlow(x, flow.id, dflt);
        if (!dflt && condition.trim()) flow.condition = condition.slice(0, 4000);
        else delete flow.condition;
      }
      if (flow.kind === 'data') {
        if (crud) flow.crud = crud;
        else delete flow.crud;
      }
    }, { dialog: null });
  };
  return (
    <Modal
      title={FLOW_LABEL[f.kind]}
      width={560}
      footer={
        <>
          {deleteButton(d.id, f.id, 'Delete')}
          <span className="grow" />
          <button onClick={closeDialog}>Cancel</button>
          <button className="primary" onClick={save} data-testid="bpmn-ok">OK</button>
        </>
      }
    >
      <p className="muted">From <b>{endName(f.sourceId)}</b> to <b>{endName(f.targetId)}</b></p>
      {(f.kind === 'sequence' || f.kind === 'message') && (
        <Field label="Name" wide><input data-autofocus value={name} maxLength={1000} onChange={(e) => setName(e.target.value)} data-testid="bpmn-name" /></Field>
      )}
      {f.kind === 'sequence' && (
        <>
          {canDefault && <Check label="Default flow (taken when no other condition holds)" checked={isDefault} onChange={setIsDefault} />}
          <Field label="Condition" wide>
            <input value={isDefault ? '' : condition} disabled={isDefault} maxLength={4000} placeholder="e.g. amount > 1000" onChange={(e) => setCondition(e.target.value)} data-testid="bpmn-condition" />
          </Field>
        </>
      )}
      {f.kind === 'data' && (
        <div className="field">
          <span>What the activity does with the data (adds to the CRUD matrix)</span>
          <div className="row" data-testid="bpmn-crud">
            {(['C', 'R', 'U', 'D'] as const).map((l) => (
              <Check
                key={l}
                label={{ C: 'Create', R: 'Read', U: 'Update', D: 'Delete' }[l]}
                checked={crud.includes(l)}
                onChange={(v) => setCrud(['C', 'R', 'U', 'D'].filter((x) => (x === l ? v : crud.includes(x))).join(''))}
              />
            ))}
          </div>
        </div>
      )}
      {f.kind === 'association' && <p className="muted">An association links a text annotation to the element it explains.</p>}
    </Modal>
  );
}

function PoolEditor({ d, p }: { d: ProcessDiagram; p: BpmnPool }) {
  const [name, setName] = useState(p.name);
  const [lanes, setLaneRows] = useState(() => p.lanes.map((l) => ({ ...l })));
  const save = () => {
    editDiagram(d.id, (x) => {
      const pool = x.pools.find((q) => q.id === p.id);
      if (!pool) return;
      pool.name = name.slice(0, 255);
      setLanes(pool, lanes.map((l) => ({ ...l, id: l.id.startsWith('new:') ? undefined : l.id })));
    }, { dialog: null });
  };
  return (
    <Modal
      title="Pool"
      width={560}
      footer={
        <>
          {deleteButton(d.id, p.id, 'Delete pool')}
          <span className="grow" />
          <button onClick={closeDialog}>Cancel</button>
          <button className="primary" onClick={save} data-testid="bpmn-ok">OK</button>
        </>
      }
    >
      <Field label="Participant name" wide><input data-autofocus value={name} maxLength={255} onChange={(e) => setName(e.target.value)} data-testid="bpmn-name" /></Field>
      <div className="field wide">
        <span>Lanes, top to bottom (heights are scaled to fill the pool)</span>
        <table className="grid static">
          <thead><tr><th>Lane</th><th>Height</th><th><span className="sr-only">Remove</span></th></tr></thead>
          <tbody>
            {lanes.map((l, i) => (
              <tr key={l.id}>
                <td><input value={l.name} maxLength={255} aria-label={`Lane ${i + 1} name`} onChange={(e) => setLaneRows(lanes.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} data-testid="lane-name" /></td>
                <td><input type="number" min={20} value={Math.round(l.h)} aria-label={`Lane ${i + 1} height`} onChange={(e) => setLaneRows(lanes.map((x, k) => (k === i ? { ...x, h: Math.max(20, Number(e.target.value) || 20) } : x)))} /></td>
                <td><button onClick={() => setLaneRows(lanes.filter((_, k) => k !== i))}>Remove</button></td>
              </tr>
            ))}
            {!lanes.length && <tr><td colSpan={3} className="muted pad">No lanes: the pool is one area.</td></tr>}
          </tbody>
        </table>
        <div className="row">
          <button
            disabled={lanes.length >= BPMN_LIMITS.lanes}
            onClick={() => setLaneRows([...lanes, { id: `new:${lanes.length}:${Date.now()}`, name: `Lane ${lanes.length + 1}`, h: Math.round(p.h / Math.max(1, lanes.length + 1)) }])}
            data-testid="lane-add"
          >
            + Add lane
          </button>
        </div>
      </div>
      <p className="muted">Deleting a pool keeps the elements drawn inside it.</p>
    </Modal>
  );
}

/** Editor for one node, flow or pool of a process diagram. */
export function BpmnElementDialog({ diagramId, id }: { diagramId: Id; id: Id }) {
  const d = useStore((s) => diagramOf(s.doc, diagramId));
  if (!d) return null;
  const n = d.nodes.find((x) => x.id === id);
  if (n) return <NodeEditor key={n.id} d={d} n={n} />;
  const f = d.flows.find((x) => x.id === id);
  if (f) return <FlowEditor key={f.id} d={d} f={f} />;
  const p = d.pools.find((x) => x.id === id);
  if (p) return <PoolEditor key={p.id} d={d} p={p} />;
  return null;
}

/** Name, documentation, BPMN checks and the CRUD matrix link of one diagram. */
export function ProcessDiagramDialog({ id }: { id: Id }) {
  const doc = useStore((s) => s.doc);
  const d = diagramOf(doc, id);
  const [name, setName] = useState(d?.name ?? '');
  const [documentation, setDocumentation] = useState(d?.documentation ?? '');
  const issues = useMemo(() => (d ? bpmnIssuesDeep(doc, d) : []), [doc, d]);
  const parent = d ? parentsOf(doc).get(d.id) : undefined;
  const parentDiagram = parent ? diagramOf(doc, parent.diagramId) : undefined;
  const parentNode = parentDiagram?.nodes.find((n) => n.id === parent!.nodeId);
  const below = d ? diagramTree(doc, d.id).length - 1 : 0;
  if (!d) return null;
  const save = () => {
    editDiagram(d.id, (x, xdoc) => {
      const wanted = (name.trim() || x.name).slice(0, 255);
      const taken = new Set((xdoc.processDiagrams ?? []).filter((y) => y.id !== x.id).map((y) => y.name.toLowerCase()));
      let final = wanted;
      for (let i = 2; taken.has(final.toLowerCase()); i++) final = `${wanted.slice(0, 250)} ${i}`;
      x.name = final;
      if (documentation.trim()) x.documentation = documentation.slice(0, 20000);
      else delete x.documentation;
    }, { dialog: null });
  };
  const sync = () => {
    let res: { cells: number; unlinked: string[] } = { cells: 0, unlinked: [] };
    updateDoc((xdoc) => {
      const x = xdoc.processDiagrams?.find((y) => y.id === d.id);
      if (x) res = crudFromDiagram(xdoc, x);
    });
    const unlinked = res.unlinked.length ? ` Activities with data but no business process: ${res.unlinked.slice(0, 5).join(', ')}${res.unlinked.length > 5 ? '…' : ''}.` : '';
    toast(`${res.cells} CRUD matrix cell(s) updated.${unlinked}`);
  };
  const remove = () => {
    const what = below ? ` and the content of its ${below} sub-process(es)` : '';
    if (!window.confirm(`Delete process diagram "${d.name}"${what}? Ctrl+Z brings it back.`)) return;
    updateDoc((xdoc) => deleteProcessDiagram(xdoc, d.id), { dialog: null, processId: parent?.diagramId ?? null, bpmnSel: [] });
  };
  const count = (sev: string) => issues.filter((i) => i.severity === sev).length;
  return (
    <Modal
      title="Process Diagram"
      width={760}
      footer={
        <>
          <button className="danger" onClick={remove} data-testid="process-delete">Delete diagram</button>
          <button onClick={() => void exportBpmn(d.id)}>Export BPMN 2.0…</button>
          <button onClick={sync} data-testid="bpmn-sync" title="Add the CRUD letters of the data associations to the CRUD matrix">Update CRUD Matrix</button>
          <span className="grow" />
          <button onClick={closeDialog}>Cancel</button>
          <button className="primary" onClick={save} data-testid="process-ok">OK</button>
        </>
      }
    >
      <Field label="Name" wide><input data-autofocus value={name} maxLength={255} onChange={(e) => setName(e.target.value)} data-testid="process-name" /></Field>
      <Field label="Documentation" wide><textarea rows={2} value={documentation} maxLength={20000} onChange={(e) => setDocumentation(e.target.value)} /></Field>
      {parentDiagram && (
        <p className="muted">
          Content of sub-process "{parentNode?.name.trim() || 'Sub-process'}" in{' '}
          <button className="link" onClick={() => openProcessDiagram(parentDiagram.id)}>{parentDiagram.name}</button>.
        </p>
      )}
      <p className="muted" data-testid="bpmn-summary">
        {d.nodes.length} elements, {d.flows.length} flows, {d.pools.length} pools · {count('error')} errors · {count('warning')} warnings · {count('info')} notes
      </p>
      <ul className="issues tall" data-testid="bpmn-issues">
        {issues.slice(0, 1000).map((i, k) => (
          <li key={k} className={i.severity}>
            {i.elementId ? (
              <button
                className="link"
                onClick={() => {
                  const target = i.diagramId ?? d.id;
                  const switching = getState().ui.processId !== target;
                  setUI({ processId: target, bpmnSel: [i.elementId!], dialog: null });
                  // A diagram that opens shows its selection by itself.
                  if (!switching) requestAnimationFrame(() => processCanvas.current?.zoomToSelection());
                }}
              >
                {i.message}
              </button>
            ) : i.message}
          </li>
        ))}
        {!issues.length && <li className="info">No problems found.</li>}
      </ul>
      <p className="muted">Update CRUD Matrix adds the letters of every data association between an activity linked to a business process and data linked to tables or entities, here and in the contents of sub-processes. It never removes letters.</p>
    </Modal>
  );
}

/** Explorer entries: the process diagrams of the document, sub-process contents under their diagram. */
export function ProcessExplorer({ match }: { match: (name: string) => boolean }) {
  const diagrams = useStore((s) => s.doc.processDiagrams);
  const doc = useStore((s) => s.doc);
  const open = useStore((s) => s.ui.processId);
  const [expanded, setExpanded] = useState(true);
  const rows = useMemo(() => {
    const parents = parentsOf(doc);
    const filtering = (diagrams ?? []).some((d) => !match(d.name));
    if (filtering) return (diagrams ?? []).filter((d) => match(d.name)).map((d) => ({ d, depth: 0 }));
    const out: { d: ProcessDiagram; depth: number }[] = [];
    const seen = new Set<Id>();
    const visit = (d: ProcessDiagram, depth: number) => {
      if (seen.has(d.id) || depth > BPMN_LIMITS.depth) return;
      seen.add(d.id);
      out.push({ d, depth });
      for (const n of d.nodes) {
        const c = n.childId ? diagramOf(doc, n.childId) : undefined;
        if (c) visit(c, depth + 1);
      }
    };
    for (const d of diagrams ?? []) if (!parents.has(d.id)) visit(d, 0);
    for (const d of diagrams ?? []) if (!seen.has(d.id)) out.push({ d, depth: 0 });
    return out;
    // `match` changes with the filter text, which `diagrams` and `doc` do not capture.
  }, [diagrams, doc, match]);
  return (
    <div className={open ? 'tree-model active' : 'tree-model'}>
      <div className="tree-model-head">
        <button className="tree-model-name" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} data-testid="process-section">
          <span className="badge process">P</span>Process Diagrams <span className="muted">({(diagrams ?? []).length})</span>
        </button>
      </div>
      {expanded && (
        <div className="tree-items">
          {rows.slice(0, 500).map(({ d, depth }) => (
            <div key={d.id} className="tree-row">
              <button
                className={open === d.id ? 'tree-item sel' : 'tree-item'} onClick={() => openProcessDiagram(d.id)}
                style={depth ? { paddingLeft: 32 + 14 * depth } : undefined}
                onDoubleClick={() => setUI({ processId: d.id, dialog: { type: 'processDiagram', id: d.id } })}
                title={depth ? 'Content of a sub-process. Click to open, double-click for properties and checks' : 'Click to open, double-click for properties and checks'}
                data-testid="process-item"
              >
                {depth ? '↳ ' : ''}{d.name}
              </button>
              <button className="icon-btn" title="Properties and checks" aria-label={`Properties of ${d.name}`} onClick={() => setUI({ processId: d.id, dialog: { type: 'processDiagram', id: d.id } })}>⋯</button>
            </div>
          ))}
          <button className="tree-item add" onClick={newProcessDiagram} data-testid="process-new">+ New process diagram…</button>
          <button className="tree-item add" onClick={() => void importBpmnFile()}>+ Import BPMN 2.0 file…</button>
        </div>
      )}
    </div>
  );
}
