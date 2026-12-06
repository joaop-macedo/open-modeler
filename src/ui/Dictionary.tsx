import { useMemo, useState } from 'react';
import type { Attribute, Entity, EntityGroup, Id, Platform, PropertyDef, PropertyType, Role } from '../core/types';
import { PLATFORM_LABEL, PROPERTY_TYPES } from '../core/types';
import { findMatches, importDictionaryCsv, replaceAll, type DictionaryImportResult, type FindOptions } from '../core/bulk';
import { formatType, parseType, typeNames } from '../core/datatypes';
import { fkAttrIds, replaceEntity } from '../core/model';
import { applyDomainChecks } from '../core/patterns';
import { clone, uid, uniqueName } from '../core/util';
import { activeModel, getState, setUI, toast, updateDoc, updateModel, useStore } from '../state/store';
import { exportDictionaryCsv } from './actions';
import { Check, closeDialog, Field, LinesField, Modal, Tabs } from './common';
import { CSV_FILE, openTextFile } from './files';

const TYPE_LABEL: Record<PropertyType, string> = { text: 'Text', number: 'Number', date: 'Date', boolean: 'Yes / no', list: 'List of values' };

/** Typed user-defined properties: what each means, where it applies, whether it is required. */
export function PropertyDefsDialog() {
  const doc = useStore((s) => s.doc);
  const [list, setList] = useState<PropertyDef[]>(() => clone(doc.propertyDefs ?? []));
  const [sel, setSel] = useState<Id | null>(list[0]?.id ?? null);
  const [error, setError] = useState('');
  const current = list.find((d) => d.id === sel);
  const patch = (p: Partial<PropertyDef>) => setList((l) => l.map((d) => (d.id === sel ? { ...d, ...p } : d)));
  const add = () => {
    const d: PropertyDef = { id: uid(), name: uniqueName('Property', list.map((x) => x.name), ' '), type: 'text', appliesTo: 'both' };
    setList((l) => [...l, d]);
    setSel(d.id);
  };
  const save = () => {
    const seen = new Set<string>();
    for (const d of list) {
      const n = d.name.trim();
      if (!n) return setError('Every property needs a name.');
      if (['__proto__', 'constructor', 'prototype'].includes(n)) return setError(`"${n}" cannot be used as a name.`);
      if (seen.has(n.toLowerCase())) return setError(`Duplicate property "${n}".`);
      seen.add(n.toLowerCase());
      if (d.type === 'list' && !d.options?.length) return setError(`List property "${n}" needs at least one value.`);
    }
    updateDoc((x) => {
      const clean = list.map((d) => ({ ...d, name: d.name.trim().slice(0, 64), options: d.type === 'list' ? d.options : undefined }));
      if (clean.length) x.propertyDefs = clean;
      else delete x.propertyDefs;
    }, { dialog: null });
  };
  return (
    <Modal title="Property Definitions" width={760} footer={<><span className="error">{error}</span><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save} data-testid="propdefs-ok">OK</button></>}>
      <p className="muted">Defined properties appear as typed fields in the entity and attribute editors, and validation reports missing required values and values of the wrong type.</p>
      <div className="split">
        <div className="list-pane">
          <div className="list">
            {list.map((d) => (
              <button key={d.id} className={d.id === sel ? 'list-item sel' : 'list-item'} onClick={() => setSel(d.id)}>
                {d.name}{d.required ? ' *' : ''} <span className="muted">{TYPE_LABEL[d.type]}</span>
              </button>
            ))}
            {!list.length && <span className="muted pad">No properties defined.</span>}
          </div>
          <div className="row">
            <button onClick={add} data-testid="propdef-add">+ Add</button>
            <button disabled={!current} onClick={() => { setList((l) => l.filter((d) => d.id !== sel)); setSel(null); }}>Delete</button>
          </div>
        </div>
        {current ? (
          <div className="form-pane" key={current.id}>
            <Field label="Name" wide><input value={current.name} maxLength={64} onChange={(e) => patch({ name: e.target.value })} data-testid="propdef-name" /></Field>
            <div className="row">
              <Field label="Type">
                <select value={current.type} onChange={(e) => patch({ type: e.target.value as PropertyType })} data-testid="propdef-type">
                  {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                </select>
              </Field>
              <Field label="Applies to">
                <select value={current.appliesTo} onChange={(e) => patch({ appliesTo: e.target.value as PropertyDef['appliesTo'] })} data-testid="propdef-applies">
                  <option value="both">Entities and attributes</option>
                  <option value="entity">Entities / tables</option>
                  <option value="attribute">Attributes / columns</option>
                </select>
              </Field>
              <Check label="Required" checked={!!current.required} onChange={(v) => patch({ required: v || undefined })} />
            </div>
            {current.type === 'list' && (
              <Field label="Allowed values (one per line)" wide>
                <LinesField key={current.id} value={current.options} rows={4} testId="propdef-options" onChange={(options) => patch({ options })} />
              </Field>
            )}
            <Field label="Description" wide><textarea rows={3} value={current.description ?? ''} maxLength={2000} onChange={(e) => patch({ description: e.target.value || undefined })} /></Field>
          </div>
        ) : (
          <div className="form-pane muted">Select or add a property.</div>
        )}
      </div>
    </Modal>
  );
}

// --- Bulk editor --------------------------------------------------------------------------------

type BulkTab = 'attrs' | 'find' | 'csv';
const SHOW = 400;

/** Attributes of every table in one grid, find and replace across models, and the CSV round trip. */
export function BulkEditorDialog({ initial = 'attrs' }: { initial?: BulkTab }) {
  const [tab, setTab] = useState<BulkTab>(initial);
  return (
    <Modal title="Bulk Editor" width={1180} footer={tab === 'attrs' ? undefined : <button onClick={closeDialog}>Close</button>}>
      <Tabs tabs={[['attrs', 'Attributes'], ['find', 'Find and Replace'], ['csv', 'Import from CSV']]} value={tab} onChange={setTab} />
      {tab === 'attrs' && <BulkAttributes />}
      {tab === 'find' && <FindReplace />}
      {tab === 'csv' && <CsvImport />}
    </Modal>
  );
}

function BulkAttributes() {
  const model = useStore((s) => activeModel(s));
  const doc = useStore((s) => s.doc);
  const [draft, setDraft] = useState<Entity[]>(() => clone(model.entities.filter((e) => e.kind === 'table')));
  const [filter, setFilter] = useState('');
  const [picked, setPicked] = useState<Set<Id>>(new Set());
  const [setType, setSetType] = useState('');
  const [error, setError] = useState('');
  const fk = useMemo(() => fkAttrIds(model), [model]);
  const physical = model.kind === 'physical';
  const needle = filter.trim().toLowerCase();
  const rows = useMemo(() => {
    const out: { e: Entity; a: Attribute }[] = [];
    for (const e of draft) {
      for (const a of e.attributes) {
        if (!needle || `${e.name}.${a.name} ${formatType(a)}`.toLowerCase().includes(needle)) out.push({ e, a });
      }
    }
    return out;
  }, [draft, needle]);
  const edit = (attrId: Id, fn: (a: Attribute) => void) =>
    setDraft((d) => d.map((e) => (e.attributes.some((a) => a.id === attrId) ? { ...e, attributes: e.attributes.map((a) => (a.id === attrId ? (() => { const c = { ...a }; fn(c); return c; })() : a)) } : e)));
  const editPicked = (fn: (a: Attribute) => void) =>
    setDraft((d) => d.map((e) => ({ ...e, attributes: e.attributes.map((a) => (picked.has(a.id) && !fk.has(a.id) ? (() => { const c = { ...a }; fn(c); return c; })() : a)) })));
  const save = () => {
    for (const e of draft) {
      const names = new Set<string>();
      for (const a of e.attributes) {
        const n = a.name.trim().toLowerCase();
        if (!n) return setError(`${e.name}: every ${physical ? 'column' : 'attribute'} needs a name.`);
        if (names.has(n)) return setError(`${e.name}: duplicate name "${a.name}".`);
        names.add(n);
        if (!a.dataType.trim()) return setError(`${e.name}.${a.name}: no data type.`);
      }
    }
    const originals = new Map(model.entities.map((e) => [e.id, JSON.stringify(e)]));
    let changed = 0;
    updateModel((m, d) => {
      for (const e of draft) {
        if (originals.get(e.id) === JSON.stringify(e)) continue;
        replaceEntity(m, { ...e, attributes: e.attributes.map((a) => ({ ...a, name: a.name.trim(), dataType: a.dataType.trim().toUpperCase() })) });
        changed++;
      }
      applyDomainChecks(m, d.domains);
    }, { dialog: null });
    toast(changed ? `${changed} ${physical ? 'table(s)' : 'entit(ies)'} updated. Ctrl+Z undoes.` : 'No changes.');
  };
  const types = typeNames(model.platform);
  return (
    <>
      <div className="grid-toolbar">
        <input className="wide-input" placeholder="Filter: table, column or type" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter attributes" data-testid="bulk-filter" />
        <span className="muted">{rows.length} {physical ? 'column(s)' : 'attribute(s)'}{rows.length > SHOW ? `, first ${SHOW} shown` : ''} · {picked.size} selected</span>
      </div>
      <div className="row">
        <Field label="Set data type of selected">
          <input list="bulk-types" value={setType} placeholder="e.g. varchar(100)" onChange={(e) => setSetType(e.target.value)} data-testid="bulk-type" />
        </Field>
        <button
          disabled={!picked.size || !setType.trim()} data-testid="bulk-apply-type"
          onClick={() => {
            const t = parseType(setType);
            editPicked((a) => {
              if (a.domainId) return;
              a.dataType = t.dataType;
              a.length = t.length;
              a.scale = t.scale;
            });
          }}
        >
          Apply type
        </button>
        <button disabled={!picked.size} onClick={() => editPicked((a) => void (!a.isPK && (a.nullable = true)))}>Allow NULL</button>
        <button disabled={!picked.size} onClick={() => editPicked((a) => void (a.nullable = false))}>NOT NULL</button>
        <Field label="Bind selected to domain">
          <select
            value="" disabled={!picked.size} data-testid="bulk-domain"
            onChange={(e) => {
              const id = e.target.value;
              if (!id) return;
              editPicked((a) => void (a.domainId = id === '-' ? undefined : id));
            }}
          >
            <option value="">Choose…</option>
            <option value="-">(no domain)</option>
            {doc.domains.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <datalist id="bulk-types">{types.map((t) => <option key={t} value={t} />)}</datalist>
      </div>
      <div className="grid-wrap bulk-wrap">
        <table className="grid" data-testid="bulk-grid">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox" aria-label="Select all shown" checked={rows.length > 0 && rows.slice(0, SHOW).every((r) => picked.has(r.a.id))}
                  onChange={(e) => setPicked(e.target.checked ? new Set(rows.slice(0, SHOW).map((r) => r.a.id)) : new Set())}
                />
              </th>
              <th>{physical ? 'Table' : 'Entity'}</th><th>Name</th><th>Data type</th><th>Len</th><th>Scale</th><th>Null</th><th>Default</th><th>Domain</th><th>Definition</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, SHOW).map(({ e, a }) => {
              const locked = fk.has(a.id);
              const bound = !!a.domainId;
              return (
                <tr key={a.id} className={picked.has(a.id) ? 'sel' : ''}>
                  <td className="c"><input type="checkbox" aria-label={`Select ${e.name}.${a.name}`} checked={picked.has(a.id)} onChange={(ev) => setPicked((p) => { const n = new Set(p); if (ev.target.checked) n.add(a.id); else n.delete(a.id); return n; })} /></td>
                  <td className="nowrap">{e.name}</td>
                  <td><input value={a.name} maxLength={255} onChange={(ev) => edit(a.id, (x) => void (x.name = ev.target.value))} aria-label="Name" /></td>
                  <td>
                    <input
                      list="bulk-types" value={a.dataType} disabled={locked || bound} maxLength={128} aria-label="Data type"
                      onChange={(ev) => edit(a.id, (x) => void (x.dataType = ev.target.value))}
                      onBlur={(ev) => { if (ev.target.value.includes('(')) { const t = parseType(ev.target.value); edit(a.id, (x) => { x.dataType = t.dataType; x.length = t.length; x.scale = t.scale; }); } }}
                    />
                  </td>
                  <td><input className="num" type="number" value={a.length ?? ''} disabled={locked || bound} aria-label="Length" onChange={(ev) => edit(a.id, (x) => void (x.length = ev.target.value === '' ? undefined : Math.trunc(Number(ev.target.value))))} /></td>
                  <td><input className="num" type="number" value={a.scale ?? ''} disabled={locked || bound} aria-label="Scale" onChange={(ev) => edit(a.id, (x) => void (x.scale = ev.target.value === '' ? undefined : Math.trunc(Number(ev.target.value))))} /></td>
                  <td className="c"><input type="checkbox" checked={a.nullable} disabled={locked || a.isPK} aria-label="Allows NULL" onChange={(ev) => edit(a.id, (x) => void (x.nullable = ev.target.checked))} /></td>
                  <td><input value={a.defaultValue ?? ''} maxLength={4000} aria-label="Default" onChange={(ev) => edit(a.id, (x) => void (x.defaultValue = ev.target.value || undefined))} /></td>
                  <td>
                    <select value={a.domainId ?? ''} disabled={locked} aria-label="Domain" onChange={(ev) => edit(a.id, (x) => void (x.domainId = ev.target.value || undefined))}>
                      <option value="">—</option>
                      {doc.domains.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </td>
                  <td><input value={a.definition ?? ''} maxLength={100000} aria-label="Definition" onChange={(ev) => edit(a.id, (x) => void (x.definition = ev.target.value || undefined))} /></td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={10} className="muted pad">Nothing matches the filter.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="modal-footer inline">
        <span className="error">{error}</span>
        <span className="muted grow">Foreign key columns follow their parent; columns bound to a domain follow the domain.</span>
        <button onClick={closeDialog}>Cancel</button>
        <button className="primary" onClick={save} data-testid="bulk-ok">OK</button>
      </div>
    </>
  );
}

function FindReplace() {
  const doc = useStore((s) => s.doc);
  const modelId = useStore((s) => s.ui.modelId);
  const [opts, setOpts] = useState<FindOptions>({ find: '', replace: '', matchCase: false, wholeWord: false, names: true, definitions: true, notes: false, modelIds: [modelId] });
  const [allModels, setAllModels] = useState(false);
  const effective = useMemo(() => ({ ...opts, modelIds: allModels ? doc.models.filter((m) => !m.baselineOf).map((m) => m.id) : [modelId] }), [opts, allModels, doc.models, modelId]);
  const matches = useMemo(() => findMatches(doc, effective, 1000), [doc, effective]);
  const set = (p: Partial<FindOptions>) => setOpts((o) => ({ ...o, ...p }));
  const run = () => {
    let res = { changed: 0, skipped: 0 };
    updateDoc((d) => {
      res = replaceAll(d, effective);
      for (const m of d.models) if (effective.modelIds.includes(m.id)) applyDomainChecks(m, d.domains);
    });
    toast(`${res.changed} replacement(s)${res.skipped ? `, ${res.skipped} skipped (empty or duplicate name)` : ''}. Ctrl+Z undoes.`);
  };
  const usable = matches.filter((m) => !m.blocked).length;
  return (
    <>
      <div className="row">
        <Field label="Find" wide><input data-autofocus value={opts.find} onChange={(e) => set({ find: e.target.value })} data-testid="find-text" /></Field>
        <Field label="Replace with" wide><input value={opts.replace} onChange={(e) => set({ replace: e.target.value })} data-testid="replace-text" /></Field>
      </div>
      <div className="row wrap">
        <Check label="Match case" checked={opts.matchCase} onChange={(v) => set({ matchCase: v })} />
        <Check label="Whole word" checked={opts.wholeWord} onChange={(v) => set({ wholeWord: v })} />
        <Check label="Names" checked={opts.names} onChange={(v) => set({ names: v })} />
        <Check label="Definitions" checked={opts.definitions} onChange={(v) => set({ definitions: v })} />
        <Check label="Notes" checked={opts.notes} onChange={(v) => set({ notes: v })} />
        <Check label="All models (baselines excluded)" checked={allModels} onChange={setAllModels} />
      </div>
      <div className="diff-list tall" data-testid="find-results">
        {matches.slice(0, 300).map((m, i) => (
          <div key={i} className={m.blocked ? 'diff drop' : 'diff'}>
            <span className="muted nowrap">{allModels ? `${m.modelName} / ` : ''}{m.path} · {m.field}</span>
            <span className="grow">{m.before.length > 80 ? m.before.slice(0, 80) + '…' : m.before} → {m.after.length > 80 ? m.after.slice(0, 80) + '…' : m.after}</span>
            {m.blocked && <span className="error nowrap">skipped: {m.blocked}</span>}
          </div>
        ))}
        {!matches.length && <div className="muted pad">{opts.find ? 'No matches.' : 'Type the text to find.'}</div>}
      </div>
      <div className="row">
        <span className="muted grow" data-testid="find-count">{matches.length} match(es){matches.length > 300 ? ', first 300 listed' : ''}</span>
        <button className="primary" disabled={!usable} onClick={run} data-testid="replace-all">Replace all ({usable})</button>
      </div>
    </>
  );
}

function CsvImport() {
  const [result, setResult] = useState<DictionaryImportResult | null>(null);
  const [error, setError] = useState('');
  const load = async () => {
    setError('');
    try {
      const file = await openTextFile(CSV_FILE);
      if (!file) return;
      let res: DictionaryImportResult | null = null;
      updateDoc((d) => {
        res = importDictionaryCsv(d, file.text);
      });
      setResult(res);
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <>
      <p>Edit the data dictionary in a spreadsheet and bring the changes back:</p>
      <ol>
        <li>Export it: <button className="link" onClick={() => void exportDictionaryCsv()}>File &gt; Data Dictionary (CSV for Excel)</button>.</li>
        <li>Change definitions, classification, business terms, owner, steward, masking, retention, properties, and for columns that are not foreign keys their type, nullability, default or domain. Leave the Model, Entity and Attribute columns as they are: they identify each row.</li>
        <li>Save as CSV and load it here. Every change can be undone with Ctrl+Z.</li>
      </ol>
      <div className="row"><button className="primary" onClick={() => void load()} data-testid="csv-load">Load CSV…</button><span className="error">{error}</span></div>
      {result && (
        <div data-testid="csv-result">
          <p><b>{(result as DictionaryImportResult).rows}</b> row(s) read, <b>{(result as DictionaryImportResult).updated}</b> object(s) changed.</p>
          {[...(result as DictionaryImportResult).errors, ...(result as DictionaryImportResult).unmatched].length > 0 && (
            <ul className="issues">
              {(result as DictionaryImportResult).errors.map((e, i) => <li key={`e${i}`} className="warning">{e}</li>)}
              {(result as DictionaryImportResult).unmatched.map((e, i) => <li key={`u${i}`} className="info">{e}</li>)}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

// --- Roles and privileges -----------------------------------------------------------------------

const PRIV: [string, string][] = [['S', 'Select'], ['I', 'Insert'], ['U', 'Update'], ['D', 'Delete']];

/** Database roles of a physical model and their privileges on each table and view. */
export function RolesDialog() {
  const model = useStore((s) => activeModel(s));
  const [roles, setRoles] = useState<Role[]>(() => clone(model.roles ?? []));
  const [sel, setSel] = useState<Id | null>(roles[0]?.id ?? null);
  const [error, setError] = useState('');
  const current = roles.find((r) => r.id === sel);
  const objects = model.entities;
  const patch = (fn: (r: Role) => void) => setRoles((rs) => rs.map((r) => (r.id === sel ? (() => { const c = clone(r); fn(c); return c; })() : r)));
  const opsOf = (r: Role, entityId: Id) => r.privileges.find((p) => p.entityId === entityId)?.ops ?? '';
  const setOps = (r: Role, entityId: Id, ops: string) => {
    const clean = [...'SIUD'].filter((l) => ops.includes(l)).join('');
    r.privileges = r.privileges.filter((p) => p.entityId !== entityId);
    if (clean) r.privileges.push({ entityId, ops: clean });
  };
  const add = () => {
    const r: Role = { id: uid(), name: uniqueName('app_reader', roles.map((x) => x.name), '_'), privileges: [] };
    setRoles((rs) => [...rs, r]);
    setSel(r.id);
  };
  const save = () => {
    const seen = new Set<string>();
    for (const r of roles) {
      const n = r.name.trim();
      if (!n) return setError('Every role needs a name.');
      if (seen.has(n.toLowerCase())) return setError(`Duplicate role "${n}".`);
      seen.add(n.toLowerCase());
    }
    updateModel((m) => {
      const clean = roles.map((r) => ({ ...r, name: r.name.trim(), description: r.description?.trim() || undefined }));
      if (clean.length) m.roles = clean;
      else delete m.roles;
    }, { dialog: null });
  };
  if (model.kind !== 'physical') {
    return <Modal title="Security Roles" width={520} footer={<button onClick={closeDialog}>Close</button>}><p>Roles and privileges belong to physical models. Switch to a physical model first.</p></Modal>;
  }
  return (
    <Modal title={`Security Roles - ${model.name}`} width={980} footer={<><span className="error">{error}</span><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save} data-testid="roles-ok">OK</button></>}>
      <p className="muted">Roles become CREATE ROLE and GRANT statements in the generated DDL, in the syntax of {PLATFORM_LABEL[model.platform as Platform] ?? model.platform}.</p>
      <div className="split">
        <div className="list-pane">
          <div className="list">
            {roles.map((r) => (
              <button key={r.id} className={r.id === sel ? 'list-item sel' : 'list-item'} onClick={() => setSel(r.id)}>
                {r.name} <span className="muted">{r.privileges.length} object(s)</span>
              </button>
            ))}
            {!roles.length && <span className="muted pad">No roles yet.</span>}
          </div>
          <div className="row">
            <button onClick={add} data-testid="role-add">+ Add role</button>
            <button disabled={!current} onClick={() => { setRoles((rs) => rs.filter((r) => r.id !== sel)); setSel(null); }}>Delete</button>
          </div>
        </div>
        {current ? (
          <div className="form-pane">
            <div className="row">
              <Field label="Role name"><input value={current.name} maxLength={128} onChange={(e) => patch((r) => void (r.name = e.target.value))} data-testid="role-name" /></Field>
              <Field label="Description" wide><input value={current.description ?? ''} maxLength={2000} onChange={(e) => patch((r) => void (r.description = e.target.value))} /></Field>
            </div>
            <div className="grid-wrap roles-wrap">
              <table className="grid" data-testid="role-grid">
                <thead>
                  <tr>
                    <th>Table or view</th>
                    {PRIV.map(([l, label]) => (
                      <th key={l} className="c">
                        <button
                          className="link" title={`Toggle ${label} on every object`}
                          onClick={() => patch((r) => {
                            const all = objects.every((e) => opsOf(r, e.id).includes(l));
                            for (const e of objects) setOps(r, e.id, all ? opsOf(r, e.id).replace(l, '') : opsOf(r, e.id) + l);
                          })}
                        >
                          {label}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {objects.map((e) => (
                    <tr key={e.id}>
                      <td>{e.name}{e.kind === 'view' ? <span className="muted"> (view)</span> : null}</td>
                      {PRIV.map(([l, label]) => (
                        <td key={l} className="c">
                          <input
                            type="checkbox" aria-label={`${label} on ${e.name}`} data-testid={`priv-${e.name}-${l}`}
                            checked={opsOf(current, e.id).includes(l)}
                            onChange={(ev) => patch((r) => setOps(r, e.id, ev.target.checked ? opsOf(r, e.id) + l : opsOf(r, e.id).replace(l, '')))}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="form-pane muted">Select or add a role.</div>
        )}
      </div>
    </Modal>
  );
}

// --- Business data objects ----------------------------------------------------------------------

export const GROUP_COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#b45309', '#be123c', '#475569'];

/** Name, colour, description and members of a business data object (entity group). */
export function GroupEditor({ id }: { id: Id }) {
  const model = useStore((s) => activeModel(s));
  const group = model.groups?.find((g) => g.id === id);
  const [draft, setDraft] = useState<EntityGroup | undefined>(() => (group ? clone(group) : undefined));
  if (!group || !draft) return null;
  const save = () => {
    updateModel((m) => {
      const g = m.groups?.find((x) => x.id === id);
      if (!g) return;
      g.name = draft.name.trim() || 'Group';
      g.color = draft.color;
      g.description = draft.description?.trim() || undefined;
      g.entityIds = draft.entityIds;
    }, { dialog: null });
  };
  const remove = () => {
    updateModel((m) => {
      m.groups = (m.groups ?? []).filter((g) => g.id !== id);
      if (!m.groups.length) delete m.groups;
    }, { dialog: null });
  };
  return (
    <Modal
      title="Business Data Object" width={640}
      footer={<><button className="danger" onClick={remove}>Delete (entities stay)</button><span className="grow" /><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save} data-testid="group-ok">OK</button></>}
    >
      <Field label="Name" wide><input data-autofocus value={draft.name} maxLength={255} onChange={(e) => setDraft({ ...draft, name: e.target.value })} data-testid="group-name" /></Field>
      <div className="field">
        <span>Color</span>
        <div className="swatches">
          {GROUP_COLORS.map((c) => (
            <button key={c} className={(draft.color ?? GROUP_COLORS[0]) === c ? 'swatch on' : 'swatch'} style={{ background: c }} aria-label={`Color ${c}`} onClick={() => setDraft({ ...draft, color: c === GROUP_COLORS[0] ? undefined : c })} />
          ))}
        </div>
      </div>
      <Field label="Description" wide><textarea rows={3} value={draft.description ?? ''} maxLength={8000} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
      <div className="field">
        <span>Members ({draft.entityIds.length})</span>
        <div className="checklist">
          {model.entities.map((e) => (
            <Check
              key={e.id} label={e.name} checked={draft.entityIds.includes(e.id)}
              onChange={(v) => setDraft({ ...draft, entityIds: v ? [...draft.entityIds, e.id] : draft.entityIds.filter((x) => x !== e.id) })}
            />
          ))}
        </div>
      </div>
    </Modal>
  );
}

/** Groups the selected entities into a new business data object and opens it. */
export function groupSelection(): void {
  const s = getState();
  const ids = s.ui.selEntities;
  if (!ids.length) return;
  const g: EntityGroup = { id: uid(), name: uniqueName('Business Object', (activeModel(s).groups ?? []).map((x) => x.name), ' '), entityIds: [...ids] };
  updateModel((m) => void (m.groups ??= []).push(g), { dialog: { type: 'group', id: g.id } });
}

export const openBulkEditor = (): void => setUI({ dialog: { type: 'bulk' } });
