import { useMemo, useState } from 'react';
import type { Id, Mapping, TagDef, Term } from '../core/types';
import { nodeLabel, termUsage, traceLineage, validMappings, whereUsed, type LineageStep, type NodeRef } from '../core/governance';
import { uid, uniqueName } from '../core/util';
import { activeModel, getState, selectModel, setUI, toast, updateDoc, useStore } from '../state/store';
import { exportMappingsCsv } from './actions';
import { closeDialog, Field, Modal } from './common';

export function GlossaryDialog() {
  const doc = useStore((s) => s.doc);
  const [list, setList] = useState<Term[]>(doc.glossary);
  const [sel, setSel] = useState<Id | null>(doc.glossary[0]?.id ?? null);
  const [filter, setFilter] = useState('');
  const current = list.find((t) => t.id === sel);
  const patch = (p: Partial<Term>) => setList((l) => l.map((t) => (t.id === sel ? { ...t, ...p } : t)));
  const usage = useMemo(() => (sel ? termUsage(doc, sel) : []), [doc, sel]);
  const add = () => {
    const t: Term = { id: uid(), name: uniqueName('New term', list.map((x) => x.name), ' ') };
    setList((l) => [...l, t]);
    setSel(t.id);
  };
  const save = () => {
    const kept = new Set(list.map((t) => t.id));
    const removed = doc.glossary.some((t) => !kept.has(t.id));
    updateDoc((d) => {
      d.glossary = list.map((t) => ({ ...t, name: t.name.trim() || 'Term', parentId: t.parentId && kept.has(t.parentId) && t.parentId !== t.id ? t.parentId : undefined }));
      if (!removed) return;
      for (const m of d.models) {
        for (const e of m.entities) {
          if (e.termId && !kept.has(e.termId)) e.termId = undefined;
          for (const a of e.attributes) if (a.termId && !kept.has(a.termId)) a.termId = undefined;
        }
      }
    }, { dialog: null });
  };
  const shown = list.filter((t) => `${t.name} ${t.synonyms ?? ''}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <Modal title="Business Glossary" width={820} footer={<><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save} data-testid="glossary-ok">OK</button></>}>
      <p className="muted">Business terms with one agreed definition. Bind entities and attributes to a term in their editor; the binding follows them into generated models.</p>
      <div className="split">
        <div className="list-pane">
          <input placeholder="Filter terms…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter terms" />
          <div className="list">
            {shown.map((t) => (
              <button key={t.id} className={t.id === sel ? 'list-item sel' : 'list-item'} onClick={() => setSel(t.id)}>
                {t.parentId ? '↳ ' : ''}{t.name}
              </button>
            ))}
          </div>
          <div className="row">
            <button onClick={add} data-testid="term-add">+ Add</button>
            <button disabled={!current} onClick={() => { setList((l) => l.filter((t) => t.id !== sel)); setSel(null); }}>Delete</button>
          </div>
        </div>
        {current ? (
          <div className="form-pane">
            <Field label="Term" wide><input value={current.name} maxLength={255} data-testid="term-name" onChange={(e) => patch({ name: e.target.value })} /></Field>
            <Field label="Definition" wide><textarea rows={4} value={current.definition ?? ''} data-testid="term-def" onChange={(e) => patch({ definition: e.target.value || undefined })} /></Field>
            <div className="row">
              <Field label="Synonyms and acronyms" wide><input value={current.synonyms ?? ''} maxLength={2000} onChange={(e) => patch({ synonyms: e.target.value || undefined })} /></Field>
              <Field label="Steward"><input value={current.steward ?? ''} maxLength={255} onChange={(e) => patch({ steward: e.target.value || undefined })} /></Field>
            </div>
            <Field label="Broader term" wide>
              <select value={current.parentId ?? ''} onChange={(e) => patch({ parentId: e.target.value || undefined })}>
                <option value="">(top level)</option>
                {list.filter((t) => t.id !== current.id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
            <div className="h3">Used by ({usage.length})</div>
            <ul className="lineage">
              {usage.slice(0, 200).map((u, i) => <li key={i}>{u}</li>)}
              {!usage.length && <li className="muted">Not bound to any model object yet.</li>}
            </ul>
          </div>
        ) : (
          <div className="form-pane muted">Select or add a term.</div>
        )}
      </div>
    </Modal>
  );
}

interface TagRow extends TagDef {
  /** Name the tag had when the dialog opened; assignments are renamed to follow. */
  was?: string;
  key: string;
}

export function TagsDialog() {
  const doc = useStore((s) => s.doc);
  const [rows, setRows] = useState<TagRow[]>(doc.tags.map((t) => ({ ...t, was: t.name, key: uid() })));
  const [error, setError] = useState('');
  const patch = (key: string, p: Partial<TagRow>) => setRows((r) => r.map((t) => (t.key === key ? { ...t, ...p } : t)));
  const save = () => {
    const names = rows.map((r) => r.name.trim().toLowerCase());
    if (names.some((n) => !n)) return setError('Every tag needs a name.');
    if (new Set(names).size !== names.length) return setError('Tag names must be unique.');
    const rename = new Map<string, string | null>();
    for (const t of doc.tags) rename.set(t.name, null); // deleted unless a row still claims it
    for (const r of rows) if (r.was) rename.set(r.was, r.name.trim());
    const changed = [...rename].some(([from, to]) => from !== to);
    updateDoc((d) => {
      d.tags = rows.map((r) => ({ name: r.name.trim(), color: r.color, description: r.description?.trim() || undefined }));
      if (!changed) return;
      const fix = (tags?: string[]) => {
        if (!tags) return undefined;
        const next = [...new Set(tags.map((t) => (rename.has(t) ? rename.get(t) : t)).filter((t): t is string => !!t))];
        return next.length ? next : undefined;
      };
      for (const m of d.models) {
        for (const e of m.entities) {
          if (e.tags) e.tags = fix(e.tags);
          for (const a of e.attributes) if (a.tags) a.tags = fix(a.tags);
        }
      }
    }, { dialog: null });
  };
  return (
    <Modal title="Classification Tags" width={720} footer={<><span className="error">{error}</span><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save} data-testid="tags-ok">OK</button></>}>
      <p className="muted">Tags classify sensitive data (privacy law, security tier, retention, masking). Tagged attributes get a coloured marker on the diagram and appear in reports, exports and search. Renaming a tag here renames it everywhere.</p>
      <div className="grid-wrap">
        <table className="grid">
          <thead><tr><th>Colour</th><th>Tag</th><th>Meaning</th><th /></tr></thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.key}>
                <td className="c"><input type="color" value={t.color} aria-label={`Colour of ${t.name}`} onChange={(e) => patch(t.key, { color: e.target.value })} /></td>
                <td><input value={t.name} maxLength={64} aria-label="Tag name" onChange={(e) => { setError(''); patch(t.key, { name: e.target.value }); }} /></td>
                <td><input value={t.description ?? ''} maxLength={2000} aria-label={`Meaning of ${t.name || 'the tag'}`} onChange={(e) => patch(t.key, { description: e.target.value })} /></td>
                <td className="c"><button onClick={() => setRows((r) => r.filter((x) => x.key !== t.key))}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row"><button onClick={() => setRows((r) => [...r, { name: '', color: '#2563eb', key: uid() }])} data-testid="tag-add">+ Add tag</button></div>
    </Modal>
  );
}

export function MappingsDialog() {
  const doc = useStore((s) => s.doc);
  const target = useStore((s) => activeModel(s));
  const selected = useStore((s) => s.ui.selEntities);
  const live = doc.models.filter((m) => !m.baselineOf && m.entities.length > 0);
  const [rows, setRows] = useState<Mapping[]>(() => validMappings(doc).filter((m) => m.targetModelId === target.id));
  const patch = (id: Id, p: Partial<Mapping>) => setRows((r) => r.map((m) => (m.id === id ? { ...m, ...p } : m)));
  const entitiesOf = (modelId: Id) => doc.models.find((m) => m.id === modelId)?.entities ?? [];
  const attrsOf = (modelId: Id, entityId: Id) => entitiesOf(modelId).find((e) => e.id === entityId)?.attributes ?? [];
  const add = () => {
    const targetEntity = target.entities.find((e) => selected.includes(e.id)) ?? target.entities[0];
    const sourceModel = live.find((m) => m.id !== target.id) ?? live[0];
    if (!targetEntity || !sourceModel) return;
    setRows((r) => [...r, {
      id: uid(), targetModelId: target.id, targetEntityId: targetEntity.id, targetAttrId: targetEntity.attributes[0]?.id,
      sourceModelId: sourceModel.id, sourceEntityId: sourceModel.entities[0].id, sourceAttrId: sourceModel.entities[0].attributes[0]?.id,
    }]);
  };
  const save = (thenExport = false) => {
    updateDoc((d) => {
      d.mappings = [...d.mappings.filter((m) => m.targetModelId !== target.id), ...rows.map((m) => ({
        ...m, expression: m.expression?.trim() || undefined, notes: m.notes?.trim() || undefined,
        join: m.join?.trim() || undefined, filter: m.filter?.trim() || undefined, assertion: m.assertion?.trim() || undefined,
      }))];
    }, { dialog: null });
    if (thenExport) void exportMappingsCsv();
  };
  if (!target.entities.length) {
    return <Modal title="Source-to-Target Mappings" width={520} footer={<button onClick={closeDialog}>Close</button>}><p>The active model has no entities to map into yet.</p></Modal>;
  }
  return (
    <Modal
      title={`Source-to-Target Mappings into ${target.name}`}
      width={1320}
      footer={<><button onClick={() => save(true)}>OK and export CSV…</button><span className="grow" /><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={() => save()} data-testid="map-ok">OK</button></>}
    >
      <p className="muted">Each row documents where a column of <b>{target.name}</b> gets its data, how it is joined and filtered, how it is transformed, and what must hold afterwards. Rows feed Lineage and Impact, the report and the mapping specification export.</p>
      <div className="grid-wrap">
        <table className="grid">
          <thead><tr><th>Target entity</th><th>Target attribute</th><th>Source model</th><th>Source entity</th><th>Source attribute</th><th>Transformation</th><th>Join</th><th>Filter</th><th>Assertion</th><th>Notes</th><th /></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td>
                  <select value={m.targetEntityId} onChange={(e) => patch(m.id, { targetEntityId: e.target.value, targetAttrId: attrsOf(target.id, e.target.value)[0]?.id })}>
                    {target.entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </select>
                </td>
                <td>
                  <select value={m.targetAttrId ?? ''} onChange={(e) => patch(m.id, { targetAttrId: e.target.value || undefined })}>
                    <option value="">(whole entity)</option>
                    {attrsOf(target.id, m.targetEntityId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </td>
                <td>
                  <select
                    value={m.sourceModelId}
                    onChange={(e) => {
                      const first = entitiesOf(e.target.value)[0];
                      patch(m.id, { sourceModelId: e.target.value, sourceEntityId: first?.id ?? '', sourceAttrId: first?.attributes[0]?.id });
                    }}
                  >
                    {live.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                </td>
                <td>
                  <select value={m.sourceEntityId} data-testid="map-source-entity" onChange={(e) => patch(m.id, { sourceEntityId: e.target.value, sourceAttrId: attrsOf(m.sourceModelId, e.target.value)[0]?.id })}>
                    {entitiesOf(m.sourceModelId).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </select>
                </td>
                <td>
                  <select value={m.sourceAttrId ?? ''} onChange={(e) => patch(m.id, { sourceAttrId: e.target.value || undefined })}>
                    <option value="">(whole entity)</option>
                    {attrsOf(m.sourceModelId, m.sourceEntityId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </td>
                <td><input className="mono" value={m.expression ?? ''} maxLength={8000} placeholder="e.g. UPPER(TRIM(src))" data-testid="map-expr" onChange={(e) => patch(m.id, { expression: e.target.value })} /></td>
                <td><input className="mono" value={m.join ?? ''} maxLength={8000} placeholder="a.id = b.id" data-testid="map-join" onChange={(e) => patch(m.id, { join: e.target.value })} /></td>
                <td><input className="mono" value={m.filter ?? ''} maxLength={8000} placeholder="status = 'A'" data-testid="map-filter" onChange={(e) => patch(m.id, { filter: e.target.value })} /></td>
                <td><input className="mono" value={m.assertion ?? ''} maxLength={8000} placeholder="row count = source" data-testid="map-assert" onChange={(e) => patch(m.id, { assertion: e.target.value })} /></td>
                <td><input value={m.notes ?? ''} maxLength={8000} onChange={(e) => patch(m.id, { notes: e.target.value })} /></td>
                <td className="c"><button onClick={() => setRows((r) => r.filter((x) => x.id !== m.id))} aria-label="Delete mapping">×</button></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={11} className="muted pad">No mappings yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="row"><button onClick={add} data-testid="map-add">+ Add mapping</button><span className="muted">A selected entity on the diagram becomes the default target.</span></div>
    </Modal>
  );
}

const VIA: Record<LineageStep['via'], string> = { generated: 'generated', mapping: 'mapping' };

export function ImpactDialog({ id }: { id: Id }) {
  const doc = useStore((s) => s.doc);
  const model = useStore((s) => activeModel(s));
  const entity = model.entities.find((e) => e.id === id);
  const ref: NodeRef = { modelId: model.id, entityId: id };
  const up = useMemo(() => traceLineage(doc, ref, 'upstream'), [doc, model.id, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const down = useMemo(() => traceLineage(doc, ref, 'downstream'), [doc, model.id, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const used = useMemo(() => whereUsed(doc, ref), [doc, model.id, id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!entity) return null;
  const go = (n: NodeRef) => {
    if (n.modelId !== getState().ui.modelId) selectModel(n.modelId);
    setUI({ selEntities: [n.entityId], selRels: [], dialog: null });
    toast(`Selected ${nodeLabel(doc, n)}`);
  };
  const list = (steps: LineageStep[], empty: string) => (
    <ul className="lineage">
      {steps.map((s, i) => (
        <li key={i} style={{ paddingLeft: 8 + (s.depth - 1) * 18 }}>
          <span className="via">{VIA[s.via]}</span>
          <button className="link" onClick={() => go(s.node)}>{s.label}</button>
          {s.detail && <span className="muted"> · {s.detail}</span>}
        </li>
      ))}
      {!steps.length && <li className="muted">{empty}</li>}
    </ul>
  );
  return (
    <Modal title={`Lineage and Impact - ${entity.name}`} width={760} footer={<button onClick={closeDialog}>Close</button>}>
      <p className="muted">Follows generation links between models and documented source-to-target mappings, to any depth. Change or drop this object and everything under "Downstream" and "Where used" is affected.</p>
      <div className="h3">Upstream: where it comes from ({up.length})</div>
      <div data-testid="impact-up">{list(up, 'No upstream source is recorded.')}</div>
      <div className="h3">Downstream: what depends on it ({down.length})</div>
      <div data-testid="impact-down">{list(down, 'Nothing downstream is recorded.')}</div>
      <div className="h3">Where used in {model.name} ({used.length})</div>
      <ul className="lineage" data-testid="impact-used">
        {used.map((u, i) => <li key={i}><span className="via">{u.kind}</span>{u.label}</li>)}
        {!used.length && <li className="muted">No other object in this model refers to it.</li>}
      </ul>
    </Modal>
  );
}
