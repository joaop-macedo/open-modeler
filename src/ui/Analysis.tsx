import { useMemo, useRef, useState } from 'react';
import type { BusinessProcess, Id } from '../core/types';
import { lineageGraph, type GraphNode } from '../core/governance';
import { CRUD_LETTERS, cellOps, crudGaps, normalizeOps } from '../core/process';
import { clone, uid, uniqueName } from '../core/util';
import { activeModel, getState, selectModel, setUI, toast, updateDoc, useStore } from '../state/store';
import { exportCrudCsv } from './actions';
import { Check, closeDialog, Field, Modal } from './common';
import { saveFile, SVG_FILE } from './files';

const NODE_W = 190;
const NODE_H = 42;
const COL_GAP = 110;
const ROW_GAP = 18;
const PALETTE = ['#0f766e', '#475569', '#1d4ed8', '#7c3aed', '#b45309', '#be123c', '#15803d', '#0369a1'];

/** Graphical lineage: models from left (sources) to right (targets), one box per entity. */
export function LineageDialog({ id }: { id?: Id }) {
  const doc = useStore((s) => s.doc);
  const model = useStore((s) => activeModel(s));
  const [focused, setFocused] = useState(!!id);
  const svgRef = useRef<SVGSVGElement>(null);
  const focus = focused && id ? { modelId: model.id, entityId: id } : undefined;
  const graph = useMemo(() => lineageGraph(doc, focus), [doc, focus?.modelId, focus?.entityId]); // eslint-disable-line react-hooks/exhaustive-deps
  const colors = useMemo(() => {
    const names = [...new Set(graph.nodes.map((n) => n.modelName))];
    return new Map(names.map((n, i) => [n, PALETTE[i % PALETTE.length]]));
  }, [graph]);
  const pos = (n: GraphNode) => ({ x: 20 + n.col * (NODE_W + COL_GAP), y: 20 + n.row * (NODE_H + ROW_GAP) });
  const byKey = new Map(graph.nodes.map((n) => [n.key, n]));
  const width = Math.max(400, 40 + graph.cols * NODE_W + Math.max(0, graph.cols - 1) * COL_GAP);
  const height = Math.max(120, 40 + graph.rows * NODE_H + Math.max(0, graph.rows - 1) * ROW_GAP);
  const entity = id ? model.entities.find((e) => e.id === id) : undefined;
  const go = (n: GraphNode) => {
    if (n.ref.modelId !== getState().ui.modelId) selectModel(n.ref.modelId);
    setUI({ selEntities: [n.ref.entityId], selRels: [], dialog: null });
    toast(`Selected ${n.modelName} / ${n.label}`);
  };
  const saveSvg = () => {
    const el = svgRef.current;
    if (!el) return;
    const markup = el.outerHTML.includes('xmlns=') ? el.outerHTML : el.outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    void saveFile('lineage.svg', markup, SVG_FILE);
  };
  return (
    <Modal
      title="Lineage Diagram"
      width={1100}
      footer={<><button onClick={saveSvg} disabled={!graph.nodes.length}>Save as SVG…</button><span className="grow" /><button onClick={closeDialog}>Close</button></>}
    >
      <div className="row">
        <p className="muted grow">Sources on the left, targets on the right. Dashed: generated from another model. Solid: documented mapping (the number is how many column mappings it holds). Click a box to go to it.</p>
        {entity && <Check label={`Only what flows into or out of ${entity.name}`} checked={focused} onChange={setFocused} />}
      </div>
      <div className="legend">
        {[...colors].map(([name, color]) => <span key={name}><i style={{ background: color }} />{name}</span>)}
      </div>
      <div className="lineage-graph" data-testid="lineage-graph">
        {!graph.nodes.length ? (
          <p className="muted pad">No lineage yet. Generate a model from another one (Model &gt; Generate) or document mappings (Governance &gt; Source-to-Target Mappings).</p>
        ) : (
          <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} fontFamily="Segoe UI, system-ui, sans-serif">
            <defs>
              <marker id="lg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill="#64748b" />
              </marker>
            </defs>
            <rect width={width} height={height} fill="#ffffff" />
            {graph.edges.map((e) => {
              const a = byKey.get(e.from)!;
              const b = byKey.get(e.to)!;
              const p = pos(a);
              const q = pos(b);
              const x1 = p.x + NODE_W;
              const y1 = p.y + NODE_H / 2;
              const back = b.col <= a.col;
              const x2 = back ? q.x + NODE_W : q.x;
              const y2 = q.y + NODE_H / 2;
              const bend = back ? 60 : Math.max(40, (x2 - x1) / 2);
              const d = back
                ? `M${x1},${y1} C${x1 + bend},${y1} ${x2 + bend},${y2} ${x2},${y2}`
                : `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`;
              return (
                <g key={`${e.from}>${e.to}>${e.via}`} data-testid={`lineage-edge-${e.via}`}>
                  <title>{e.details.join('\n') || e.via}</title>
                  <path d={d} fill="none" stroke={e.via === 'mapping' ? '#0f766e' : '#94a3b8'} strokeWidth={e.via === 'mapping' ? 1.8 : 1.2} strokeDasharray={e.via === 'generated' ? '6 4' : undefined} markerEnd="url(#lg-arrow)" />
                  {e.count > 1 && (
                    <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 4} fontSize={11} textAnchor="middle" fill="#0f766e" stroke="#fff" strokeWidth={3} paintOrder="stroke">{e.count}</text>
                  )}
                </g>
              );
            })}
            {graph.nodes.map((n) => {
              const p = pos(n);
              const color = colors.get(n.modelName)!;
              const isFocus = focus && n.ref.entityId === focus.entityId && n.ref.modelId === focus.modelId;
              return (
                <g key={n.key} className="lg-node" data-testid="lineage-node" onClick={() => go(n)} role="button" aria-label={`${n.modelName} / ${n.label}`}>
                  <rect x={p.x} y={p.y} width={NODE_W} height={NODE_H} rx={4} fill={isFocus ? '#d7efec' : '#ffffff'} stroke={color} strokeWidth={isFocus ? 2.5 : 1.3} />
                  <rect x={p.x} y={p.y} width={5} height={NODE_H} fill={color} />
                  <text x={p.x + 12} y={p.y + 17} fontSize={12} fontWeight={600} fill="#1c2533">{n.label.length > 26 ? n.label.slice(0, 25) + '…' : n.label}</text>
                  <text x={p.x + 12} y={p.y + 33} fontSize={11} fill="#667387">{n.modelName.length > 30 ? n.modelName.slice(0, 29) + '…' : n.modelName}</text>
                  <title>{`${n.modelName} / ${n.label}`}</title>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </Modal>
  );
}

/** Processes x entities of the active model, with Create / Read / Update / Delete per cell. */
export function CrudDialog() {
  const doc = useStore((s) => s.doc);
  const model = useStore((s) => activeModel(s));
  const [list, setList] = useState<BusinessProcess[]>(() => clone(doc.processes ?? []));
  const [sel, setSel] = useState<Id | null>(list[0]?.id ?? null);
  const tables = model.entities.filter((e) => e.kind === 'table');
  const draftDoc = useMemo(() => ({ ...doc, processes: list }), [doc, list]);
  const gaps = useMemo(() => crudGaps(draftDoc, model), [draftDoc, model]);
  const edit = (pid: Id, fn: (p: BusinessProcess) => void) =>
    setList((l) => l.map((p) => {
      if (p.id !== pid) return p;
      const copy = clone(p);
      fn(copy);
      return copy;
    }));
  const toggle = (pid: Id, entityId: Id, letter: string) =>
    edit(pid, (p) => {
      const now = cellOps(p, model.id, entityId);
      const ops = normalizeOps(now.includes(letter) ? now.replace(letter, '') : now + letter);
      p.usage = p.usage.filter((u) => !(u.modelId === model.id && u.entityId === entityId));
      if (ops) p.usage.push({ modelId: model.id, entityId, ops });
    });
  const add = () => {
    const p: BusinessProcess = { id: uid(), name: uniqueName('Process', list.map((x) => x.name), ' '), usage: [] };
    setList((l) => [...l, p]);
    setSel(p.id);
  };
  const save = (thenExport = false) => {
    updateDoc((d) => {
      const clean = list.map((p) => ({ ...p, name: p.name.trim() || 'Process', description: p.description?.trim() || undefined }));
      if (clean.length) d.processes = clean;
      else delete d.processes;
    }, { dialog: null });
    if (thenExport) void exportCrudCsv();
  };
  const current = list.find((p) => p.id === sel);
  return (
    <Modal
      title={`CRUD Matrix - ${model.name}`}
      width={1180}
      footer={<><button onClick={() => save(true)} disabled={!list.length}>OK and export CSV…</button><span className="grow" /><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={() => save()} data-testid="crud-ok">OK</button></>}
    >
      <p className="muted">One row per business process. Click C, R, U or D to say what the process does to each {model.kind === 'physical' ? 'table' : 'entity'}. Processes are shared by every model of the document.</p>
      {!tables.length ? (
        <p className="muted pad">This model has no {model.kind === 'physical' ? 'tables' : 'entities'} yet.</p>
      ) : (
        <div className="grid-wrap crud-wrap">
          <table className="grid crud" data-testid="crud-table">
            <thead>
              <tr>
                <th className="crud-proc">Process</th>
                {tables.map((e) => <th key={e.id} className="crud-col" title={e.name}><span>{e.name}</span></th>)}
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={p.id === sel ? 'sel' : ''} onClick={() => setSel(p.id)}>
                  <td className="crud-proc"><input value={p.name} maxLength={255} aria-label="Process name" data-testid="crud-name" onChange={(e) => edit(p.id, (x) => void (x.name = e.target.value))} /></td>
                  {tables.map((e) => {
                    const ops = cellOps(p, model.id, e.id);
                    return (
                      <td key={e.id} className="crud-cell">
                        {CRUD_LETTERS.map((l) => (
                          <button
                            key={l} className={ops.includes(l) ? 'crud-op on' : 'crud-op'} aria-pressed={ops.includes(l)}
                            aria-label={`${p.name} ${l} ${e.name}`} data-testid={`crud-${e.name}-${l}`}
                            onClick={() => toggle(p.id, e.id, l)}
                          >
                            {l}
                          </button>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {!list.length && <tr><td colSpan={tables.length + 1} className="muted pad">No processes yet. Click "+ Add process".</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <div className="row">
        <button onClick={add} data-testid="crud-add">+ Add process</button>
        <button disabled={!current} onClick={() => { setList((l) => l.filter((p) => p.id !== sel)); setSel(null); }}>Delete process</button>
        {current && (
          <Field label={`Description of ${current.name || 'process'}`} wide>
            <input value={current.description ?? ''} maxLength={8000} onChange={(e) => edit(current.id, (x) => void (x.description = e.target.value))} />
          </Field>
        )}
      </div>
      <div className="h3">Findings ({gaps.length})</div>
      <ul className="issues" data-testid="crud-gaps">
        {gaps.map((g, i) => <li key={i} className="info">{g.message}</li>)}
        {!gaps.length && <li className="muted">{list.length ? 'Every table is created and read by some process.' : 'Add processes to see which data is never created or never read.'}</li>}
      </ul>
    </Modal>
  );
}
