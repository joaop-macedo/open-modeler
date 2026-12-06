import { useState } from 'react';
import type { Id, SchemaObject, SchemaObjectKind } from '../core/types';
import { SCHEMA_OBJECT_KINDS } from '../core/types';
import { deleteRelationship } from '../core/model';
import { clusterMembers, deleteCluster } from '../core/subtypes';
import { uid, uniqueName } from '../core/util';
import { activeModel, updateModel, useStore } from '../state/store';
import { Check, closeDialog, Field, Modal } from './common';

export function ClusterEditor({ id }: { id: Id }) {
  const model = useStore((s) => activeModel(s));
  const cluster = model.clusters?.find((c) => c.id === id);
  const [complete, setComplete] = useState(cluster?.complete ?? false);
  const [exclusive, setExclusive] = useState(cluster?.exclusive ?? true);
  const [discriminator, setDiscriminator] = useState(cluster?.discriminatorAttrId ?? '');
  if (!cluster) return null;
  const sup = model.entities.find((e) => e.id === cluster.supertypeId);
  const members = clusterMembers(model, id);
  const save = () =>
    updateModel((m) => {
      const c = m.clusters?.find((x) => x.id === id);
      if (!c) return;
      c.complete = complete;
      c.exclusive = exclusive;
      c.discriminatorAttrId = discriminator || undefined;
    }, { dialog: null });
  return (
    <Modal
      title={`Subtype Cluster of ${sup?.name ?? ''}`}
      width={600}
      footer={
        <>
          <button className="danger" title="Keeps the entities; the links become ordinary identifying relationships" onClick={() => updateModel((m) => deleteCluster(m, id), { dialog: null })}>Dissolve cluster</button>
          <span className="grow" />
          <button onClick={closeDialog}>Cancel</button>
          <button className="primary" onClick={save} data-testid="cluster-ok">OK</button>
        </>
      }
    >
      <p className="muted">Each subtype inherits the primary key of <b>{sup?.name}</b> and adds its own attributes. When a physical model is generated you choose whether the cluster becomes one table per entity, one rolled-up table, or one table per subtype.</p>
      <div className="row wrap">
        <Check label="Complete (every instance is one of the subtypes)" checked={complete} onChange={setComplete} />
        <Check label="Exclusive (an instance is at most one subtype)" checked={exclusive} onChange={setExclusive} />
      </div>
      <Field label="Discriminator attribute of the supertype" wide>
        <select value={discriminator} onChange={(e) => setDiscriminator(e.target.value)} data-testid="cluster-discriminator">
          <option value="">(none: one is added on roll-up)</option>
          {sup?.attributes.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      <table className="grid static">
        <thead><tr><th>Subtypes ({members.length})</th><th /></tr></thead>
        <tbody>
          {members.map((r) => (
            <tr key={r.id}>
              <td>{model.entities.find((e) => e.id === r.childId)?.name}</td>
              <td className="c"><button onClick={() => updateModel((m) => deleteRelationship(m, r.id))}>Remove from cluster</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Add subtypes with the Subtype tool: click this supertype, then the entity.</p>
    </Modal>
  );
}

const TEMPLATE: Partial<Record<SchemaObjectKind, string>> = {
  sequence: 'CREATE SEQUENCE {name} START WITH 1 INCREMENT BY 1',
  'materialized view': 'CREATE MATERIALIZED VIEW {name} AS\nSELECT ...',
  synonym: 'CREATE SYNONYM {name} FOR ...',
  grant: 'GRANT SELECT ON ... TO ...',
  schema: 'CREATE SCHEMA {name}',
};

export function SchemaObjectsDialog() {
  const model = useStore((s) => activeModel(s));
  const [list, setList] = useState<SchemaObject[]>(model.objects ?? []);
  const [sel, setSel] = useState<Id | null>(model.objects?.[0]?.id ?? null);
  const current = list.find((o) => o.id === sel);
  const patch = (p: Partial<SchemaObject>) => setList((l) => l.map((o) => (o.id === sel ? { ...o, ...p } : o)));
  const add = () => {
    const name = uniqueName('new_object', list.map((o) => o.name), '_');
    const o: SchemaObject = { id: uid(), kind: 'sequence', name, sql: TEMPLATE.sequence!.replace('{name}', name) };
    setList((l) => [...l, o]);
    setSel(o.id);
  };
  const save = () =>
    updateModel((m) => {
      const kept = list.filter((o) => o.sql.trim()).map((o) => ({ ...o, name: o.name.trim() || 'object' }));
      m.objects = kept.length ? kept : undefined;
    }, { dialog: null });
  if (model.kind !== 'physical') {
    return <Modal title="Schema Objects" width={520} footer={<button onClick={closeDialog}>Close</button>}><p>Schema objects belong to physical models.</p></Modal>;
  }
  return (
    <Modal title={`Schema Objects - ${model.name}`} width={900} footer={<><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save} data-testid="objects-ok">OK</button></>}>
      <p className="muted">Sequences, materialized views, functions, procedures, triggers, synonyms and grants, each kept as its own SQL statement. They are written into the DDL script in dependency order: schemas and sequences before the tables, the rest after the views, grants last. The SQL is emitted as written, in your platform's dialect.</p>
      <div className="split">
        <div className="list-pane">
          <div className="list">
            {list.map((o) => (
              <button key={o.id} className={o.id === sel ? 'list-item sel' : 'list-item'} onClick={() => setSel(o.id)}>
                {o.name} <span className="muted">{o.kind}</span>
              </button>
            ))}
          </div>
          <div className="row">
            <button onClick={add} data-testid="object-add">+ Add</button>
            <button disabled={!current} onClick={() => { setList((l) => l.filter((o) => o.id !== sel)); setSel(null); }}>Delete</button>
          </div>
        </div>
        {current ? (
          <div className="form-pane">
            <div className="row">
              <Field label="Kind">
                <select
                  value={current.kind} data-testid="object-kind"
                  onChange={(e) => {
                    const kind = e.target.value as SchemaObjectKind;
                    const untouched = Object.values(TEMPLATE).some((t) => t!.replace('{name}', current.name) === current.sql);
                    patch({ kind, sql: untouched && TEMPLATE[kind] ? TEMPLATE[kind]!.replace('{name}', current.name) : current.sql });
                  }}
                >
                  {SCHEMA_OBJECT_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </Field>
              <Field label="Name" wide><input value={current.name} maxLength={255} data-testid="object-name" onChange={(e) => patch({ name: e.target.value })} /></Field>
            </div>
            <Field label="SQL statement" wide>
              <textarea className="code" rows={14} spellCheck={false} value={current.sql} data-testid="object-sql" onChange={(e) => patch({ sql: e.target.value })} />
            </Field>
          </div>
        ) : (
          <div className="form-pane muted">Select or add an object.</div>
        )}
      </div>
    </Modal>
  );
}
