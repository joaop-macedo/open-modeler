import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Id, Point, RelType } from '../core/types';
import { boundsOf, intersects, type Rect } from '../core/layout';
import { addEntity, addRelationship } from '../core/model';
import { addSubtype } from '../core/subtypes';
import {
  activeModel, activeSubmodel, getState, onFitRequest, setUI, toast, updateModel, useStore, viewport, zoomAt,
} from '../state/store';
import { uid } from '../core/util';
import { buildScene, DiagramContent, type LiveEdit, type Scene } from './Diagram';

const GRID = 10;
const snapTo = (v: number, on: boolean) => (on ? Math.round(v / GRID) * GRID : Math.round(v));

type Gesture =
  | { type: 'pan'; sx: number; sy: number; vx: number; vy: number }
  | { type: 'move'; start: Point; moved: boolean }
  | { type: 'marquee'; start: Point; additive: boolean }
  | { type: 'note'; id: Id; start: Point; resize: boolean; moved: boolean }
  | { type: 'bend'; id: Id; start: Point; orig: number; horizontal: boolean; moved: boolean };

const REL_TOOL: Record<string, { type: RelType; optional: boolean }> = {
  'rel-identifying': { type: 'identifying', optional: false },
  'rel-mandatory': { type: 'non-identifying', optional: false },
  'rel-optional': { type: 'non-identifying', optional: true },
  'rel-m2m': { type: 'many-to-many', optional: false },
};

/** Zooms and pans so the whole diagram is visible. */
export function fitToWindow(scene?: Scene): void {
  const s = getState();
  const sc = scene ?? buildScene(activeModel(s), activeSubmodel(s), s.ui.prefs);
  const b = boundsOf([...sc.rects.values(), ...sc.notes]);
  if (!b) {
    setUI({ view: { x: 0, y: 0, zoom: 1 } });
    return;
  }
  const pad = 40;
  const zoom = Math.min(1, Math.max(0.08, Math.min((viewport.w - 2 * pad) / b.w, (viewport.h - 2 * pad) / b.h)));
  setUI({
    view: { zoom, x: (viewport.w - b.w * zoom) / 2 - b.x * zoom, y: (viewport.h - b.h * zoom) / 2 - b.y * zoom },
  });
}

export function Canvas() {
  const model = useStore((s) => activeModel(s));
  const sub = useStore((s) => activeSubmodel(s));
  const ui = useStore((s) => s.ui);
  const { view, prefs, tool } = ui;
  const tagDefs = useStore((s) => s.doc.tags);
  const tagColors = useMemo(() => new Map(tagDefs.map((t) => [t.name, t.color])), [tagDefs]);
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const lastDown = useRef({ id: '', t: 0, x: 0, y: 0 });
  const spaceDown = useRef(false);
  // Live gesture values are kept in refs as well: pointerup can arrive before React has
  // re-rendered the last pointermove, so handlers must not read them from render state.
  const [drag, setDragState] = useState<{ dx: number; dy: number } | null>(null);
  const [marquee, setMarqueeState] = useState<Rect | null>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const marqueeRef = useRef<Rect | null>(null);
  const setDrag = (d: { dx: number; dy: number } | null) => {
    dragRef.current = d;
    setDragState(d);
  };
  const setMarquee = (m: Rect | null) => {
    marqueeRef.current = m;
    setMarqueeState(m);
  };
  const [live, setLiveState] = useState<LiveEdit | null>(null);
  const liveRef = useRef<LiveEdit | null>(null);
  const setLive = (l: LiveEdit | null) => {
    liveRef.current = l;
    setLiveState(l);
  };
  const [mouse, setMouse] = useState<Point | null>(null);
  const [size, setSize] = useState({ w: viewport.w, h: viewport.h });
  // True while the view is being panned or scrolled; lets dense diagrams drop detail mid-motion.
  const [moving, setMoving] = useState(false);
  const movingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const markMoving = useCallback(() => {
    setMoving(true);
    clearTimeout(movingTimer.current);
    movingTimer.current = setTimeout(() => setMoving(false), 160);
  }, []);

  const selEntities = useMemo(() => new Set(ui.selEntities), [ui.selEntities]);
  const selRels = useMemo(() => new Set(ui.selRels), [ui.selRels]);
  const display = useMemo(
    () => ({ level: prefs.level, showTypes: prefs.showTypes, showNulls: prefs.showNulls }),
    [prefs.level, prefs.showTypes, prefs.showNulls],
  );
  const scene = useMemo(
    () => buildScene(model, sub, display, drag ? { ids: selEntities, dx: drag.dx, dy: drag.dy } : undefined, live ?? undefined),
    [model, sub, display, drag, selEntities, live],
  );

  // Track canvas size; zoom-to-fit on request (model switch, import, auto layout).
  useEffect(() => {
    const host = hostRef.current!;
    const measure = () => {
      viewport.w = host.clientWidth || 1200;
      viewport.h = host.clientHeight || 800;
      setSize({ w: viewport.w, h: viewport.h });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    const off = onFitRequest(() => fitToWindow());
    return () => {
      ro.disconnect();
      off();
    };
  }, []);

  // Wheel: Ctrl/Cmd + wheel zooms at the cursor, plain wheel scrolls.
  useEffect(() => {
    const svg = svgRef.current!;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      markMoving();
      const rect = svg.getBoundingClientRect();
      if (ev.ctrlKey || ev.metaKey) {
        zoomAt(Math.exp(-ev.deltaY * 0.0015), ev.clientX - rect.left, ev.clientY - rect.top);
      } else {
        const v = getState().ui.view;
        const dx = ev.shiftKey ? ev.deltaY : ev.deltaX;
        const dy = ev.shiftKey ? 0 : ev.deltaY;
        setUI({ view: { ...v, x: v.x - dx, y: v.y - dy } });
      }
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [markMoving]);

  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    const down = (ev: KeyboardEvent) => {
      if (ev.code === 'Space' && !typing(ev.target)) {
        spaceDown.current = true;
        if (ev.target === document.body) ev.preventDefault();
      }
    };
    const up = (ev: KeyboardEvent) => {
      if (ev.code === 'Space') spaceDown.current = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const toWorld = useCallback((ev: { clientX: number; clientY: number }): Point => {
    const rect = svgRef.current!.getBoundingClientRect();
    const v = getState().ui.view;
    return { x: (ev.clientX - rect.left - v.x) / v.zoom, y: (ev.clientY - rect.top - v.y) / v.zoom };
  }, []);

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    const s = getState();
    const target = ev.target as Element;
    const eid = target.closest('[data-eid]')?.getAttribute('data-eid') ?? null;
    const rid = target.closest('[data-rid]')?.getAttribute('data-rid') ?? null;
    const cid = target.closest('[data-cid]')?.getAttribute('data-cid') ?? null;
    const nid = target.closest('[data-nid]')?.getAttribute('data-nid') ?? null;
    const resizing = !!target.closest('[data-nresize]');
    const pt = toWorld(ev);
    (document.activeElement as HTMLElement | null)?.blur?.();
    svgRef.current!.setPointerCapture(ev.pointerId);

    if (ev.button === 1 || (ev.button === 0 && (s.ui.tool === 'pan' || spaceDown.current))) {
      gesture.current = { type: 'pan', sx: ev.clientX, sy: ev.clientY, vx: s.ui.view.x, vy: s.ui.view.y };
      ev.preventDefault();
      return;
    }
    if (ev.button !== 0) return;

    // Double click (detected here because pointer capture retargets click events).
    const now = Date.now();
    const hit = eid ? `e:${eid}` : rid ? `r:${rid}` : cid ? `c:${cid}` : nid ? `n:${nid}` : '';
    const toolClick = s.ui.tool !== 'select';
    const dbl =
      !toolClick && hit !== '' && lastDown.current.id === hit && now - lastDown.current.t < 400 &&
      Math.abs(ev.clientX - lastDown.current.x) + Math.abs(ev.clientY - lastDown.current.y) < 8;
    // A click consumed by a tool never counts as the first half of a double click.
    lastDown.current = { id: toolClick ? '' : hit, t: now, x: ev.clientX, y: ev.clientY };

    if (s.ui.tool === 'entity' || s.ui.tool === 'view') {
      const kind = s.ui.tool === 'view' ? 'view' : 'table';
      let created: Id | null = null;
      updateModel((m) => {
        created = addEntity(m, s.ui.submodelId, { x: snapTo(pt.x, s.ui.prefs.snap), y: snapTo(pt.y, s.ui.prefs.snap) }, kind).id;
      });
      setUI({ tool: ev.shiftKey ? s.ui.tool : 'select', selEntities: created ? [created] : [], selRels: [] });
      return;
    }
    if (s.ui.tool === 'note') {
      const id = uid();
      updateModel((m) => {
        const target = m.submodels.find((x) => x.id === s.ui.submodelId);
        if (target) (target.notes ??= []).push({ id, text: '', x: snapTo(pt.x, s.ui.prefs.snap), y: snapTo(pt.y, s.ui.prefs.snap), w: 200, h: 90 });
      });
      setUI({ tool: 'select', selEntities: [], selRels: [], selNote: id, dialog: { type: 'note', id } });
      return;
    }
    if (nid && s.ui.tool === 'select') {
      if (dbl) {
        setUI({ dialog: { type: 'note', id: nid }, selNote: nid, selEntities: [], selRels: [] });
        return;
      }
      setUI({ selNote: nid, selEntities: [], selRels: [] });
      gesture.current = { type: 'note', id: nid, start: pt, resize: resizing, moved: false };
      return;
    }
    if (s.ui.selNote) setUI({ selNote: null });
    if (s.ui.tool === 'subtype') {
      if (!eid) {
        setUI({ relFrom: null });
        return;
      }
      if (!s.ui.relFrom) {
        setUI({ relFrom: eid, selEntities: [], selRels: [] });
        return;
      }
      let note: string | undefined;
      const supertypeId = s.ui.relFrom;
      updateModel((m) => {
        note = addSubtype(m, supertypeId, eid).note;
      });
      if (note) toast(note);
      // Stay armed on the same supertype with Shift, to add several subtypes in a row.
      setUI({ relFrom: ev.shiftKey ? supertypeId : null, tool: ev.shiftKey ? 'subtype' : 'select' });
      return;
    }
    if (cid && s.ui.tool === 'select') {
      if (dbl) setUI({ dialog: { type: 'cluster', id: cid }, selEntities: [], selRels: [] });
      return;
    }
    const relTool = REL_TOOL[s.ui.tool];
    if (relTool) {
      if (!eid) {
        setUI({ relFrom: null });
        return;
      }
      if (!s.ui.relFrom) {
        setUI({ relFrom: eid, selEntities: [], selRels: [] });
        return;
      }
      let note: string | undefined;
      let created: Id | null = null;
      const parentId = s.ui.relFrom;
      updateModel((m) => {
        const res = addRelationship(m, parentId, eid, relTool.type, relTool.optional);
        note = res.note;
        created = res.relationship?.id ?? null;
      });
      if (note) toast(note);
      setUI({ relFrom: null, tool: ev.shiftKey ? s.ui.tool : 'select', selRels: created ? [created] : [], selEntities: [] });
      return;
    }
    if (eid) {
      if (dbl) {
        setUI({ dialog: { type: 'entity', id: eid }, selEntities: [eid], selRels: [] });
        return;
      }
      const multi = ev.shiftKey || ev.ctrlKey || ev.metaKey;
      const selected = s.ui.selEntities.includes(eid);
      if (multi) setUI({ selEntities: selected ? s.ui.selEntities.filter((x) => x !== eid) : [...s.ui.selEntities, eid] });
      else if (!selected) setUI({ selEntities: [eid], selRels: [] });
      gesture.current = { type: 'move', start: pt, moved: false };
      return;
    }
    if (rid) {
      if (dbl) {
        setUI({ dialog: { type: 'relationship', id: rid }, selRels: [rid], selEntities: [] });
        return;
      }
      setUI({ selRels: ev.shiftKey ? [...new Set([...s.ui.selRels, rid])] : [rid], selEntities: ev.shiftKey ? s.ui.selEntities : [] });
      // Dragging a line moves its middle segment (manual routing). Recursive lines have none.
      const route = buildScene(activeModel(s), activeSubmodel(s), s.ui.prefs).routes.get(rid);
      if (route && route.points.length === 4 && !ev.shiftKey) {
        gesture.current = {
          type: 'bend', id: rid, start: pt, orig: activeSubmodel(s).bends?.[rid] ?? 0,
          horizontal: route.parentSide === 'l' || route.parentSide === 'r', moved: false,
        };
      }
      return;
    }
    if (!ev.shiftKey) setUI({ selEntities: [], selRels: [] });
    gesture.current = { type: 'marquee', start: pt, additive: ev.shiftKey };
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (getState().ui.relFrom) setMouse(toWorld(ev));
    if (!g) return;
    if (g.type === 'pan') {
      markMoving();
      const v = getState().ui.view;
      setUI({ view: { zoom: v.zoom, x: g.vx + ev.clientX - g.sx, y: g.vy + ev.clientY - g.sy } });
      return;
    }
    const pt = toWorld(ev);
    if (g.type === 'note' || g.type === 'bend') {
      const dx = pt.x - g.start.x;
      const dy = pt.y - g.start.y;
      if (!g.moved && Math.abs(dx) + Math.abs(dy) < 3 / getState().ui.view.zoom) return;
      g.moved = true;
      const snap = getState().ui.prefs.snap;
      if (g.type === 'note') {
        setLive({ note: g.resize ? { id: g.id, dx: 0, dy: 0, dw: snapTo(dx, snap), dh: snapTo(dy, snap) } : { id: g.id, dx: snapTo(dx, snap), dy: snapTo(dy, snap), dw: 0, dh: 0 } });
      } else {
        setLive({ bend: { id: g.id, value: Math.max(-5000, Math.min(5000, snapTo(g.orig + (g.horizontal ? dx : dy), snap))) } });
      }
      return;
    }
    if (g.type === 'move') {
      const dx = pt.x - g.start.x;
      const dy = pt.y - g.start.y;
      if (!g.moved && Math.abs(dx) + Math.abs(dy) < 3 / getState().ui.view.zoom) return;
      g.moved = true;
      const snap = getState().ui.prefs.snap;
      setDrag({ dx: snapTo(dx, snap), dy: snapTo(dy, snap) });
    } else {
      setMarquee({
        x: Math.min(g.start.x, pt.x), y: Math.min(g.start.y, pt.y),
        w: Math.abs(pt.x - g.start.x), h: Math.abs(pt.y - g.start.y),
      });
    }
  };

  const endGesture = (ev: React.PointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    gesture.current = null;
    if (svgRef.current?.hasPointerCapture(ev.pointerId)) svgRef.current.releasePointerCapture(ev.pointerId);
    if (!g) return;
    const d = dragRef.current;
    const box = marqueeRef.current;
    const edit = liveRef.current;
    if ((g.type === 'note' || g.type === 'bend') && g.moved && edit) {
      const s = getState();
      updateModel((m) => {
        const target = m.submodels.find((x) => x.id === s.ui.submodelId);
        if (!target) return;
        const n = edit.note && target.notes?.find((x) => x.id === edit.note!.id);
        if (n && edit.note) {
          n.x += edit.note.dx;
          n.y += edit.note.dy;
          n.w = Math.max(60, n.w + edit.note.dw);
          n.h = Math.max(30, n.h + edit.note.dh);
        }
        if (edit.bend) {
          if (edit.bend.value) (target.bends ??= {})[edit.bend.id] = edit.bend.value;
          else if (target.bends) delete target.bends[edit.bend.id];
        }
      });
    }
    setLive(null);
    if (g.type === 'move' && g.moved && d && (d.dx || d.dy)) {
      const s = getState();
      const ids = s.ui.selEntities;
      updateModel((m) => {
        const target = m.submodels.find((x) => x.id === s.ui.submodelId);
        if (!target) return;
        for (const id of ids) {
          const p = target.positions[id] ?? { x: 0, y: 0 };
          target.positions[id] = { x: p.x + d.dx, y: p.y + d.dy };
        }
      });
    }
    if (g.type === 'marquee' && box && (box.w > 2 || box.h > 2)) {
      const s = getState();
      const hits: Id[] = [];
      const rects = buildScene(activeModel(s), activeSubmodel(s), s.ui.prefs).rects;
      for (const [id, r] of rects) if (intersects(r, box)) hits.push(id);
      setUI({ selEntities: g.additive ? [...new Set([...s.ui.selEntities, ...hits])] : hits, selRels: [] });
    }
    setDrag(null);
    setMarquee(null);
  };

  const clip: Rect = {
    x: -view.x / view.zoom - 200,
    y: -view.y / view.zoom - 200,
    w: size.w / view.zoom + 400,
    h: size.h / view.zoom + 400,
  };
  const armedRect = ui.relFrom ? scene.rects.get(ui.relFrom) : undefined;
  const cursor =
    tool === 'pan' ? 'grab' : tool === 'entity' || tool === 'view' || tool === 'note' ? 'copy' : tool.startsWith('rel-') || tool === 'subtype' ? 'crosshair' : 'default';
  const gridSize = GRID * 2 * view.zoom;

  return (
    <div className="canvas-host" ref={hostRef}>
      <svg
        ref={svgRef}
        className="canvas"
        data-testid="canvas"
        style={{ cursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onAuxClick={(e) => e.preventDefault()}
      >
        <defs>
          <pattern id="grid" width={gridSize} height={gridSize} patternUnits="userSpaceOnUse" x={view.x % gridSize} y={view.y % gridSize}>
            <circle cx={0.75} cy={0.75} r={0.75} fill="#c4ccd8" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="#ffffff" />
        {prefs.grid && gridSize >= 8 && <rect width="100%" height="100%" fill="url(#grid)" />}
        <g transform={`translate(${view.x},${view.y}) scale(${view.zoom})`}>
          <DiagramContent
            scene={scene}
            notation={model.notation}
            display={display}
            selEntities={selEntities}
            selRels={selRels}
            selNote={ui.selNote}
            armedId={ui.relFrom}
            clip={clip}
            lod={view.zoom < 0.22}
            moving={moving}
            tagColors={tagColors}
          />
          {armedRect && mouse && (
            <line
              x1={armedRect.x + armedRect.w / 2} y1={armedRect.y + armedRect.h / 2} x2={mouse.x} y2={mouse.y}
              stroke="#d97706" strokeWidth={1.5 / view.zoom} strokeDasharray="6 4" pointerEvents="none"
            />
          )}
          {marquee && (
            <rect
              x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h}
              fill="rgba(37,99,235,0.08)" stroke="#2563eb" strokeWidth={1 / view.zoom} pointerEvents="none"
            />
          )}
        </g>
      </svg>
      {scene.entities.length === 0 && scene.notes.length === 0 && (
        <div className="canvas-hint">
          <b>This diagram is empty.</b>
          <span>Pick the Entity tool and click here, import a SQL script (Tools &gt; Reverse Engineer), or open the sample (File &gt; Open Sample).</span>
        </div>
      )}
      {tool.startsWith('rel-') && (
        <div className="canvas-banner">{ui.relFrom ? 'Now click the child entity' : 'Click the parent entity'} &middot; Esc cancels</div>
      )}
      {tool === 'note' && <div className="canvas-banner">Click where the note goes &middot; Esc cancels</div>}
      {tool === 'subtype' && (
        <div className="canvas-banner">{ui.relFrom ? 'Now click a subtype (Shift+click to add several)' : 'Click the supertype'} &middot; Esc cancels</div>
      )}
      {prefs.overview && (scene.entities.length > 0 || scene.notes.length > 0) && <Overview scene={scene} size={size} />}
    </div>
  );
}

function Overview({ scene, size }: { scene: Scene; size: { w: number; h: number } }) {
  const view = useStore((s) => s.ui.view);
  const W = 190;
  const H = 130;
  const vp: Rect = { x: -view.x / view.zoom, y: -view.y / view.zoom, w: size.w / view.zoom, h: size.h / view.zoom };
  const b = boundsOf([...scene.rects.values(), ...scene.notes, vp])!;
  const k = Math.min(W / b.w, H / b.h);
  const ox = (W - b.w * k) / 2 - b.x * k;
  const oy = (H - b.h * k) / 2 - b.y * k;
  const jump = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.type === 'pointermove' && ev.buttons !== 1) return;
    ev.stopPropagation();
    const r = ev.currentTarget.getBoundingClientRect();
    const wx = (ev.clientX - r.left - ox) / k;
    const wy = (ev.clientY - r.top - oy) / k;
    const v = getState().ui.view;
    setUI({ view: { zoom: v.zoom, x: viewport.w / 2 - wx * v.zoom, y: viewport.h / 2 - wy * v.zoom } });
  };
  return (
    <svg className="overview" width={W} height={H} onPointerDown={jump} onPointerMove={jump} data-testid="overview">
      <g transform={`translate(${ox},${oy}) scale(${k})`}>
        {[...scene.rects.entries()].map(([id, r]) => (
          <rect key={id} x={r.x} y={r.y} width={r.w} height={r.h} fill="#94a3b8" />
        ))}
        <rect x={vp.x} y={vp.y} width={vp.w} height={vp.h} fill="rgba(37,99,235,0.1)" stroke="#2563eb" strokeWidth={1.5 / k} />
      </g>
    </svg>
  );
}
