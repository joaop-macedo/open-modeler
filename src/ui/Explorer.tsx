import { useCallback, useMemo, useState } from 'react';
import type { DataModel, Id } from '../core/types';
import { KIND_LABEL, PLATFORM_LABEL } from '../core/types';
import { activeSubmodel, centerOn, getState, selectModel, setUI, useStore } from '../state/store';
import { buildScene } from './Diagram';
import { ProcessExplorer } from './Process';

function reveal(model: DataModel, entityId: Id): void {
  const s = getState();
  const rect = buildScene(model, activeSubmodel(s), s.ui.prefs).rects.get(entityId);
  if (rect) centerOn({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });
}

function Section({ title, count, children, defaultOpen = true }: { title: string; count: number; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="tree-section">
      <button className="tree-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="caret">{open ? '▾' : '▸'}</span> {title} <span className="muted">({count})</span>
      </button>
      {open && <div className="tree-items">{children}</div>}
    </div>
  );
}

/** Model explorer: models, submodels, entities, views, relationships, process diagrams and the data dictionary. */
export function Explorer() {
  const doc = useStore((s) => s.doc);
  // Narrow subscriptions: the explorer must not re-render while the canvas pans or zooms.
  const modelId = useStore((s) => s.ui.modelId);
  const submodelId = useStore((s) => s.ui.submodelId);
  const selEntityIds = useStore((s) => s.ui.selEntities);
  const selRelIds = useStore((s) => s.ui.selRels);
  const selEntities = useMemo(() => new Set(selEntityIds), [selEntityIds]);
  const selRels = useMemo(() => new Set(selRelIds), [selRelIds]);
  const [filter, setFilter] = useState('');
  const needle = filter.trim().toLowerCase();
  const match = useCallback((name: string) => !needle || name.toLowerCase().includes(needle), [needle]);
  const LIMIT = 500;

  return (
    <aside className="explorer" aria-label="Model explorer">
      <div className="explorer-title" title={doc.name}>{doc.name}</div>
      <input className="explorer-filter" placeholder="Filter objects…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter objects" />
      <div className="tree">
        {doc.models.map((m) => {
          const active = m.id === modelId;
          const tables = m.entities.filter((e) => e.kind === 'table' && match(e.name));
          const views = m.entities.filter((e) => e.kind === 'view' && match(e.name));
          const rels = m.relationships.filter((r) => match(r.name));
          return (
            <div key={m.id} className={active ? 'tree-model active' : 'tree-model'}>
              <div className="tree-model-head">
                <button className="tree-model-name" onClick={() => selectModel(m.id)} title="Switch to this model" data-testid={`model-${m.name}`}>
                  <span className={`badge ${m.baselineOf ? 'baseline' : m.kind}`} title={m.baselineOf ? 'Baseline (snapshot)' : KIND_LABEL[m.kind]}>{m.baselineOf ? 'B' : KIND_LABEL[m.kind][0]}</span>
                  {m.name}
                </button>
                <button className="icon-btn" title="Model properties" onClick={() => setUI({ dialog: { type: 'model', id: m.id } })}>⋯</button>
              </div>
              {active && (
                <>
                  <div className="tree-sub muted">{m.kind === 'physical' && m.platform ? PLATFORM_LABEL[m.platform] : `${KIND_LABEL[m.kind]} model`}{m.baselineOf ? ' · baseline' : ''}</div>
                  <Section title="Submodels" count={m.submodels.length}>
                    {m.submodels.map((s) => (
                      <div key={s.id} className="tree-row">
                        <button className={s.id === submodelId ? 'tree-item sel' : 'tree-item'} onClick={() => selectModel(m.id, s.id)}>{s.name}</button>
                        {!s.isMain && <button className="icon-btn" title="Edit submodel" onClick={() => setUI({ dialog: { type: 'submodel', id: s.id } })}>⋯</button>}
                      </div>
                    ))}
                    <button className="tree-item add" onClick={() => setUI({ dialog: { type: 'submodel' } })}>+ New submodel…</button>
                  </Section>
                  <Section title={m.kind === 'physical' ? 'Tables' : 'Entities'} count={tables.length}>
                    {tables.slice(0, LIMIT).map((e) => (
                      <button
                        key={e.id} className={selEntities.has(e.id) ? 'tree-item sel' : 'tree-item'}
                        onClick={() => { setUI({ selEntities: [e.id], selRels: [], processId: null }); reveal(m, e.id); }}
                        onDoubleClick={() => setUI({ dialog: { type: 'entity', id: e.id } })}
                        title="Click to locate, double-click to edit"
                      >
                        {e.name}
                      </button>
                    ))}
                    {tables.length > LIMIT && <div className="tree-item muted">…{tables.length - LIMIT} more, use the filter</div>}
                  </Section>
                  {views.length > 0 && (
                    <Section title="Views" count={views.length}>
                      {views.slice(0, LIMIT).map((e) => (
                        <button key={e.id} className={selEntities.has(e.id) ? 'tree-item sel' : 'tree-item'} onClick={() => { setUI({ selEntities: [e.id], selRels: [], processId: null }); reveal(m, e.id); }} onDoubleClick={() => setUI({ dialog: { type: 'entity', id: e.id } })}>
                          {e.name}
                        </button>
                      ))}
                    </Section>
                  )}
                  {m.kind === 'physical' && (
                    <button className="tree-head" onClick={() => setUI({ dialog: { type: 'objects' } })} title="Sequences, triggers, procedures, functions, materialized views...">
                      <span className="caret">▸</span> Schema objects <span className="muted">({m.objects?.length ?? 0})</span>
                    </button>
                  )}
                  <Section title="Relationships" count={rels.length} defaultOpen={false}>
                    {rels.slice(0, LIMIT).map((r) => (
                      <button
                        key={r.id} className={selRels.has(r.id) ? 'tree-item sel' : 'tree-item'}
                        onClick={() => { setUI({ selRels: [r.id], selEntities: [], processId: null }); reveal(m, r.childId); }}
                        onDoubleClick={() => setUI({ dialog: { type: 'relationship', id: r.id } })}
                      >
                        {r.name}
                      </button>
                    ))}
                  </Section>
                </>
              )}
            </div>
          );
        })}
        <ProcessExplorer match={match} />
        <div className="tree-model">
          <div className="tree-model-head">
            <button className="tree-model-name" onClick={() => setUI({ dialog: { type: 'domains' } })}>
              <span className="badge dict">D</span>Data Dictionary <span className="muted">({doc.domains.length} domains)</span>
            </button>
          </div>
          <div className="tree-model-head">
            <button className="tree-model-name" onClick={() => setUI({ dialog: { type: 'glossary' } })}>
              <span className="badge dict">G</span>Business Glossary <span className="muted">({doc.glossary.length} terms)</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
