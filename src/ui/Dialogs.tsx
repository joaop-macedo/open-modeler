import { useMemo, useState } from 'react';
import type {
  Cardinality, Domain, Id, ModelKind, NamingStandards, Notation, Platform, RefAction, RelType,
} from '../core/types';
import { CARDINALITIES, KIND_LABEL, NOTATIONS, PLATFORM_LABEL, PLATFORMS, REF_ACTIONS } from '../core/types';
import type { SubtypeStrategy } from '../core/subtypes';
import { applyOps, compareModels, describeOp, opsToSql } from '../core/compare';
import { formatType, LOGICAL_TYPES } from '../core/datatypes';
import { DEFAULT_DDL, domainTypeName, generateDDL, type DdlOptions } from '../core/ddl';
import {
  addSubmodel, applyDomains, convertModelPlatform, createModel, deleteRelationship, setSubmodelEntities,
  updateRelationship,
} from '../core/model';
import { applyNaming } from '../core/naming';
import { applyDomainChecks } from '../core/patterns';
import { deriveModel } from '../core/physical';
import { detectPlatform, importSql, type ImportResult } from '../core/sqlimport';
import { uid, uniqueName } from '../core/util';
import { applyFixes, validateModel, type Severity } from '../core/validate';
import {
  activeModel, activeSubmodel, centerOn, getState, requestFit, selectModel, setUI, toast, updateDoc, updateModel,
  useStore,
} from '../state/store';
import { deleteModel, deleteSubmodel } from './actions';
import { Check, closeDialog, Field, LinesField, Modal, NumInput, Tabs } from './common';
import { buildScene } from './Diagram';
import { copyText, openTextFile, saveFile, SQL_FILE } from './files';

const PlatformSelect = ({ value, onChange }: { value: Platform; onChange: (p: Platform) => void }) => (
  <select value={value} onChange={(e) => onChange(e.target.value as Platform)} data-testid="platform">
    {PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}
  </select>
);

const modelLabel = (m: { name: string; kind: ModelKind; platform?: Platform }): string =>
  `${m.name} (${m.kind === 'physical' && m.platform ? PLATFORM_LABEL[m.platform] : KIND_LABEL[m.kind]})`;

function ScriptBox({ text, fileName }: { text: string; fileName: string }) {
  return (
    <>
      <textarea className="code" readOnly value={text} rows={16} spellCheck={false} aria-label="Generated script" data-testid="script" />
      <div className="row end">
        <button onClick={async () => toast((await copyText(text)) ? 'Copied to clipboard' : 'Copy failed')}>Copy</button>
        <button onClick={() => void saveFile(fileName, text, SQL_FILE)}>Save as .sql…</button>
      </div>
    </>
  );
}

export function RelationshipEditor({ id }: { id: Id }) {
  const model = useStore((s) => activeModel(s));
  const rel = model.relationships.find((r) => r.id === id);
  const [name, setName] = useState(rel?.name ?? '');
  const [type, setType] = useState<RelType>(rel?.type ?? 'non-identifying');
  const [optional, setOptional] = useState(rel?.optional ?? false);
  const [cardinality, setCardinality] = useState<Cardinality>(rel?.cardinality ?? 'zero-or-more');
  const [verbPhrase, setVerb] = useState(rel?.verbPhrase ?? '');
  const [inversePhrase, setInverse] = useState(rel?.inversePhrase ?? '');
  const [onDelete, setOnDelete] = useState<RefAction>(rel?.onDelete ?? 'NO ACTION');
  const [onUpdate, setOnUpdate] = useState<RefAction>(rel?.onUpdate ?? 'NO ACTION');
  const [embedded, setEmbedded] = useState(rel?.embedded ?? false);
  if (!rel) return null;
  const parent = model.entities.find((e) => e.id === rel.parentId);
  const child = model.entities.find((e) => e.id === rel.childId);
  const recursive = rel.parentId === rel.childId;
  const save = () => {
    let note: string | undefined;
    updateModel((m) => {
      note = updateRelationship(m, id, {
        name: name.trim() || rel.name, type, optional, cardinality,
        verbPhrase: verbPhrase.trim() || undefined, inversePhrase: inversePhrase.trim() || undefined, onDelete, onUpdate,
        embedded: embedded || undefined,
      });
    });
    if (note) toast(note);
    closeDialog();
  };
  return (
    <Modal
      title="Relationship Editor"
      width={640}
      footer={
        <>
          <button className="danger" onClick={() => updateModel((m) => deleteRelationship(m, id), { dialog: null })}>Delete relationship</button>
          <span className="grow" />
          <button onClick={closeDialog}>Cancel</button>
          <button className="primary" onClick={save} data-testid="rel-ok">OK</button>
        </>
      }
    >
      <p className="muted">
        Parent <b>{parent?.name}</b> → child <b>{child?.name}</b>
      </p>
      <Field label={model.kind === 'physical' ? 'Foreign key constraint name' : 'Name'} wide>
        <input data-autofocus value={name} maxLength={255} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="row">
        <Field label="Type">
          <select value={type} onChange={(e) => setType(e.target.value as RelType)} data-testid="rel-type">
            <option value="identifying" disabled={recursive}>Identifying</option>
            <option value="non-identifying">Non-identifying</option>
            {model.kind !== 'physical' && <option value="many-to-many">Many-to-many</option>}
          </select>
        </Field>
        <Field label="Child cardinality">
          <select value={cardinality} onChange={(e) => setCardinality(e.target.value as Cardinality)}>
            {CARDINALITIES.map((c) => <option key={c} value={c}>{c.replace(/-/g, ' ')}</option>)}
          </select>
        </Field>
        <Check label="Optional parent (nullable foreign key)" checked={type === 'non-identifying' && (optional || recursive)} disabled={type !== 'non-identifying' || recursive} onChange={setOptional} />
      </div>
      <div className="row">
        <Field label="Verb phrase (parent to child)"><input value={verbPhrase} maxLength={255} onChange={(e) => setVerb(e.target.value)} /></Field>
        <Field label="Inverse phrase"><input value={inversePhrase} maxLength={255} onChange={(e) => setInverse(e.target.value)} /></Field>
      </div>
      <div className="row">
        <Field label="On delete">
          <select value={onDelete} onChange={(e) => setOnDelete(e.target.value as RefAction)}>{REF_ACTIONS.map((a) => <option key={a}>{a}</option>)}</select>
        </Field>
        <Field label="On update">
          <select value={onUpdate} onChange={(e) => setOnUpdate(e.target.value as RefAction)}>{REF_ACTIONS.map((a) => <option key={a}>{a}</option>)}</select>
        </Field>
      </div>
      <Check
        label="Embed the child inside the parent document (MongoDB containment)"
        checked={embedded && type !== 'many-to-many' && !recursive}
        disabled={type === 'many-to-many' || recursive}
        onChange={setEmbedded}
      />
      <table className="grid static">
        <thead><tr><th>Parent key</th><th>Child foreign key</th><th>Type</th></tr></thead>
        <tbody>
          {rel.pairs.map((p) => {
            const pa = parent?.attributes.find((a) => a.id === p.parentAttrId);
            const ca = child?.attributes.find((a) => a.id === p.childAttrId);
            return <tr key={p.parentAttrId}><td>{pa?.name}</td><td>{ca?.name}{p.roleNamed ? ' (role name)' : ''}</td><td>{ca ? formatType(ca) : ''}</td></tr>;
          })}
          {!rel.pairs.length && <tr><td colSpan={3} className="muted pad">{rel.type === 'many-to-many' ? 'Resolved into an associative table when a physical model is generated.' : 'The parent has no primary key yet.'}</td></tr>}
        </tbody>
      </table>
      <p className="muted">Rename a foreign key in the child's editor to give it a role name.</p>
    </Modal>
  );
}

export function DeriveDialog() {
  const doc = useStore((s) => s.doc);
  const src = useStore((s) => activeModel(s));
  const [kind, setKind] = useState<ModelKind>(src.kind === 'conceptual' ? 'logical' : 'physical');
  const [platform, setPlatform] = useState<Platform>(src.platform ?? 'sqlserver');
  const [name, setName] = useState('');
  const [subtypes, setSubtypes] = useState<SubtypeStrategy>('tables');
  const defaultName = kind === 'physical' ? `Physical - ${PLATFORM_LABEL[platform]}` : KIND_LABEL[kind];
  const run = () => {
    const notes: string[] = [];
    const target = deriveModel(doc, src, kind, kind === 'physical' ? platform : undefined, uniqueName(name.trim() || defaultName, doc.models.map((m) => m.name), ' '), { subtypes, notes });
    updateDoc((d) => void d.models.push(target), { dialog: null });
    selectModel(target.id);
    toast(`Generated ${target.entities.length} ${kind === 'physical' ? 'tables' : 'entities'} from ${src.name}${notes.length ? `. ${notes.join(' ')}` : ''}`);
  };
  return (
    <Modal title="Generate Model" width={560} footer={<><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={run} data-testid="derive-ok">Generate</button></>}>
      <p className="muted">Source: <b>{modelLabel(src)}</b></p>
      <div className="row">
        <Field label="Generate">
          <select value={kind} onChange={(e) => setKind(e.target.value as ModelKind)}>
            {src.kind !== 'logical' && <option value="logical">Logical model</option>}
            <option value="physical">Physical model</option>
          </select>
        </Field>
        {kind === 'physical' && <Field label="Database platform"><PlatformSelect value={platform} onChange={setPlatform} /></Field>}
      </div>
      <Field label="Model name" wide><input value={name} placeholder={defaultName} maxLength={255} onChange={(e) => setName(e.target.value)} /></Field>
      {kind === 'physical' && (src.clusters?.length ?? 0) > 0 && (
        <Field label="Supertype / subtype clusters become" wide>
          <select value={subtypes} onChange={(e) => setSubtypes(e.target.value as SubtypeStrategy)} data-testid="subtype-strategy">
            <option value="tables">One table per entity (subtypes reference the supertype one-to-one)</option>
            <option value="rollup">Roll up: one table per cluster, subtype columns nullable, discriminator column</option>
            <option value="rolldown">Roll down: one table per subtype, supertype columns copied into each</option>
          </select>
        </Field>
      )}
      {src.kind !== 'physical' && kind === 'physical' && (
        <p className="muted">Names follow the naming standards (Tools &gt; Naming Standards), data types are mapped to the platform, and many-to-many relationships become associative tables. Generated objects stay linked to their logical source for Compare.</p>
      )}
    </Modal>
  );
}

export function NewModelDialog() {
  const doc = useStore((s) => s.doc);
  const [kind, setKind] = useState<ModelKind>('physical');
  const [platform, setPlatform] = useState<Platform>('sqlserver');
  const [name, setName] = useState('');
  const run = () => {
    const model = createModel(kind, uniqueName(name.trim() || KIND_LABEL[kind], doc.models.map((m) => m.name), ' '), platform);
    updateDoc((d) => void d.models.push(model), { dialog: null });
    selectModel(model.id);
  };
  return (
    <Modal title="New Model" width={520} footer={<><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={run}>Create</button></>}>
      <div className="row">
        <Field label="Type">
          <select value={kind} onChange={(e) => setKind(e.target.value as ModelKind)} data-testid="new-kind"><option value="conceptual">Conceptual</option><option value="logical">Logical</option><option value="physical">Physical</option></select>
        </Field>
        {kind === 'physical' && <Field label="Database platform"><PlatformSelect value={platform} onChange={setPlatform} /></Field>}
      </div>
      <Field label="Name" wide><input data-autofocus value={name} maxLength={255} onChange={(e) => setName(e.target.value)} /></Field>
    </Modal>
  );
}

export function ModelDialog({ id }: { id: Id }) {
  const doc = useStore((s) => s.doc);
  const model = doc.models.find((m) => m.id === id);
  const [name, setName] = useState(model?.name ?? '');
  const [docName, setDocName] = useState(doc.name);
  const [notation, setNotation] = useState<Notation>(model?.notation ?? 'ie');
  const [platform, setPlatform] = useState<Platform>(model?.platform ?? 'sqlserver');
  const [preSql, setPreSql] = useState(model?.preSql ?? '');
  const [postSql, setPostSql] = useState(model?.postSql ?? '');
  if (!model) return null;
  const save = () => {
    updateDoc((d) => {
      const m = d.models.find((x) => x.id === id);
      if (!m) return;
      d.name = docName.trim() || d.name;
      m.name = name.trim() || m.name;
      m.notation = notation;
      if (m.kind === 'physical') {
        convertModelPlatform(m, platform);
        m.preSql = preSql.trim() ? preSql : undefined;
        m.postSql = postSql.trim() ? postSql : undefined;
      }
    }, { dialog: null });
  };
  return (
    <Modal
      title="Model Properties"
      width={560}
      footer={<><button className="danger" onClick={() => { closeDialog(); deleteModel(id); }}>Delete model</button><span className="grow" /><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save}>OK</button></>}
    >
      <Field label="Document name" wide><input value={docName} maxLength={255} onChange={(e) => setDocName(e.target.value)} /></Field>
      <Field label="Model name" wide><input data-autofocus value={name} maxLength={255} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="row">
        <Field label="Notation">
          <select value={notation} onChange={(e) => setNotation(e.target.value as Notation)} data-testid="notation">
            {NOTATIONS.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
          </select>
        </Field>
        {model.kind === 'physical' && <Field label="Database platform"><PlatformSelect value={platform} onChange={setPlatform} /></Field>}
      </div>
      {model.kind === 'physical' && platform !== model.platform && <p className="muted">Changing the platform converts every column data type to its {PLATFORM_LABEL[platform]} equivalent.</p>}
      {model.baselineOf && <p className="muted">Baseline taken {model.baselineAt ? new Date(model.baselineAt).toLocaleString() : ''}. Compare it with the live model in Tools &gt; Compare and Merge.</p>}
      {model.kind === 'physical' && (
        <>
          <Field label="Pre-deployment SQL (emitted before the generated DDL)" wide>
            <textarea className="mono" rows={3} value={preSql} spellCheck={false} onChange={(e) => setPreSql(e.target.value)} data-testid="pre-sql" />
          </Field>
          <Field label="Post-deployment SQL (emitted after it)" wide>
            <textarea className="mono" rows={3} value={postSql} spellCheck={false} onChange={(e) => setPostSql(e.target.value)} />
          </Field>
        </>
      )}
    </Modal>
  );
}

export function DdlDialog() {
  const model = useStore((s) => activeModel(s));
  const selection = useStore((s) => s.ui.selEntities);
  const domains = useStore((s) => s.doc.domains);
  const [opts, setOpts] = useState<DdlOptions>(DEFAULT_DDL);
  const [onlySelected, setOnlySelected] = useState(false);
  const script = useMemo(() => {
    if (model.kind !== 'physical') return '';
    try {
      return generateDDL(model, { ...opts, domains }, onlySelected && selection.length ? selection : undefined);
    } catch (err) {
      return `-- ${(err as Error).message}`;
    }
  }, [model, opts, onlySelected, selection, domains]);
  const set = (patch: Partial<DdlOptions>) => setOpts((o) => ({ ...o, ...patch }));
  if (model.kind !== 'physical') {
    return (
      <Modal title="Generate Database (DDL)" width={520} footer={<><button onClick={closeDialog}>Close</button><button className="primary" onClick={() => setUI({ dialog: { type: 'derive' } })}>Generate Physical Model…</button></>}>
        <p>DDL is generated from a physical model. <b>{model.name}</b> is a logical model: generate a physical model for your database platform first.</p>
      </Modal>
    );
  }
  return (
    <Modal title={`Generate Database (DDL) - ${modelLabel(model)}`} width={900} footer={<button onClick={closeDialog}>Close</button>}>
      <div className="row wrap">
        <Check label="DROP statements" checked={opts.dropFirst} onChange={(v) => set({ dropFirst: v })} />
        <Check label="Foreign keys" checked={opts.foreignKeys} onChange={(v) => set({ foreignKeys: v })} />
        <Check label="Indexes" checked={opts.indexes} onChange={(v) => set({ indexes: v })} />
        <Check label="Definitions as comments" checked={opts.comments} onChange={(v) => set({ comments: v })} />
        <Check label="Quote all identifiers" checked={opts.quoteAll} onChange={(v) => set({ quoteAll: v })} />
        <Check label={`Selected objects only (${selection.length})`} checked={onlySelected} disabled={!selection.length} onChange={setOnlySelected} />
      </div>
      <ScriptBox text={script} fileName={`${model.name}.sql`} />
    </Modal>
  );
}

export function ImportDialog() {
  const doc = useStore((s) => s.doc);
  const [sql, setSql] = useState('');
  const [platform, setPlatform] = useState<Platform>('sqlserver');
  const [name, setName] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');
  const [infer, setInfer] = useState(true);
  const load = async () => {
    try {
      const file = await openTextFile(SQL_FILE);
      if (!file) return;
      setSql(file.text);
      setPlatform(detectPlatform(file.text));
      if (!name) setName(file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setError((err as Error).message);
    }
  };
  const run = () => {
    setError('');
    const res = importSql(sql, platform, uniqueName(name.trim() || `Imported - ${PLATFORM_LABEL[platform]}`, doc.models.map((m) => m.name), ' '), { inferRelationships: infer });
    if (!res.tables && !res.views) {
      setError('No CREATE TABLE or CREATE VIEW statements were found in the script.');
      return;
    }
    updateDoc((d) => void d.models.push(res.model));
    selectModel(res.model.id);
    setResult(res);
  };
  if (result) {
    return (
      <Modal title="Reverse Engineer - Result" width={640} footer={<button className="primary" onClick={closeDialog} data-testid="import-done">Done</button>}>
        <p data-testid="import-summary">Imported <b>{result.tables}</b> tables, <b>{result.views}</b> views and <b>{result.relationships}</b> relationships into model <b>{result.model.name}</b>.</p>
        {result.warnings.length > 0 && (
          <>
            <p>{result.warnings.length} warning(s):</p>
            <ul className="issues">{result.warnings.map((w, i) => <li key={i} className="warning">{w}</li>)}</ul>
          </>
        )}
      </Modal>
    );
  }
  return (
    <Modal
      title="Reverse Engineer from SQL Script"
      width={860}
      footer={<><span className="error">{error}</span><button onClick={closeDialog}>Cancel</button><button className="primary" disabled={!sql.trim()} onClick={run} data-testid="import-ok">Import</button></>}
    >
      <div className="row">
        <Field label="Database platform"><PlatformSelect value={platform} onChange={setPlatform} /></Field>
        <Field label="New model name" wide><input value={name} placeholder={`Imported - ${PLATFORM_LABEL[platform]}`} maxLength={255} onChange={(e) => setName(e.target.value)} /></Field>
        <button onClick={() => void load()}>Load .sql file…</button>
      </div>
      <textarea
        className="code" rows={18} spellCheck={false} placeholder="Paste a DDL script here (CREATE TABLE, ALTER TABLE ... ADD CONSTRAINT, CREATE INDEX, CREATE VIEW)"
        value={sql} data-testid="import-sql"
        onChange={(e) => setSql(e.target.value)}
        onPaste={(e) => setPlatform(detectPlatform(e.clipboardData.getData('text')))}
      />
      <Check label="If the script declares no foreign keys, infer relationships from column names" checked={infer} onChange={setInfer} />
      <p className="muted">The script is parsed locally in this window. Oracle "/" blocks and MySQL DELIMITER blocks are read as stored programs. To reverse engineer a live database, export its schema as a DDL script first, or for PostgreSQL use the command line (modeler db-import). JSON Schema, OpenAPI, Avro, Protobuf and dbt files: Tools &gt; Import Schema File.</p>
    </Modal>
  );
}

export function CompareDialog() {
  const doc = useStore((s) => s.doc);
  const active = useStore((s) => activeModel(s));
  const others = doc.models.filter((m) => m.id !== active.id);
  const linked = others.find((m) => m.sourceModelId === active.id || active.sourceModelId === m.id) ?? others[0];
  const [sourceId, setSourceId] = useState(active.id);
  const [targetId, setTargetId] = useState(linked?.id ?? '');
  const [off, setOff] = useState<Set<number>>(new Set());
  const [showSql, setShowSql] = useState(false);
  const source = doc.models.find((m) => m.id === sourceId);
  const target = doc.models.find((m) => m.id === targetId);
  const ops = useMemo(() => {
    if (!source || !target || source.id === target.id) return [];
    const rename = source.kind !== 'physical' && target.kind === 'physical' ? (n: string) => applyNaming(n, doc.naming) : undefined;
    return compareModels(source, target, rename);
  }, [source, target, doc.naming]);
  const chosen = ops.filter((_, i) => !off.has(i));
  const pick = (setter: (id: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    setter(e.target.value);
    setOff(new Set());
  };
  if (doc.models.length < 2) {
    return (
      <Modal title="Compare and Merge" width={520} footer={<button onClick={closeDialog}>Close</button>}>
        <p>Comparing needs two models in this document. Generate a physical model, or reverse engineer a SQL script of the database you want to compare against.</p>
      </Modal>
    );
  }
  const merge = () => {
    if (!target) return;
    updateDoc((d) => {
      const t = d.models.find((m) => m.id === target.id);
      if (t) applyOps(t, chosen);
    });
    setOff(new Set());
    toast(`Merged ${chosen.length} change(s) into ${target.name}`);
  };
  return (
    <Modal title="Compare and Merge" width={900} footer={<button onClick={closeDialog}>Close</button>}>
      <div className="row">
        <Field label="Source (the model that is right)" wide>
          <select value={sourceId} onChange={pick(setSourceId)} data-testid="cmp-source">{doc.models.map((m) => <option key={m.id} value={m.id}>{modelLabel(m)}</option>)}</select>
        </Field>
        <button title="Swap source and target" onClick={() => { setSourceId(targetId); setTargetId(sourceId); setOff(new Set()); }}>⇄</button>
        <Field label="Target (the model or database to change)" wide>
          <select value={targetId} onChange={pick(setTargetId)} data-testid="cmp-target">{doc.models.map((m) => <option key={m.id} value={m.id}>{modelLabel(m)}</option>)}</select>
        </Field>
      </div>
      {sourceId === targetId ? (
        <p className="muted">Pick two different models.</p>
      ) : (
        <>
          <p data-testid="cmp-count">
            <b>{ops.length}</b> difference(s). Each line is a change to apply to <b>{target?.name}</b> so that it matches <b>{source?.name}</b>.
            {ops.length > 0 && <> <button className="link" onClick={() => setOff(new Set())}>Select all</button> · <button className="link" onClick={() => setOff(new Set(ops.map((_, i) => i)))}>none</button></>}
          </p>
          <div className="diff-list">
            {ops.map((op, i) => (
              <label key={i} className={`diff ${op.kind.startsWith('drop') ? 'drop' : op.kind.startsWith('add') ? 'add' : 'change'}`}>
                <input type="checkbox" checked={!off.has(i)} onChange={(e) => setOff((prev) => { const next = new Set(prev); if (e.target.checked) next.delete(i); else next.add(i); return next; })} />
                <span>{describeOp(op)}</span>
              </label>
            ))}
            {!ops.length && <p className="muted pad">The models match.</p>}
          </div>
          <div className="row end">
            <span className="grow" />
            <button disabled={!chosen.length || target?.kind !== 'physical'} onClick={() => setShowSql((v) => !v)} title={target?.kind !== 'physical' ? 'The target must be a physical model' : ''} data-testid="cmp-sql">
              {showSql ? 'Hide' : 'Show'} ALTER script
            </button>
            <button className="primary" disabled={!chosen.length} onClick={merge} data-testid="cmp-merge">Merge {chosen.length} into target model</button>
          </div>
          {showSql && target?.kind === 'physical' && target.platform && chosen.length > 0 && (
            <ScriptBox text={opsToSql(chosen, target.platform)} fileName={`alter ${target.name}.sql`} />
          )}
        </>
      )}
    </Modal>
  );
}

export function ValidateDialog() {
  const model = useStore((s) => activeModel(s));
  const rules = useStore((s) => s.doc.rules);
  const naming = useStore((s) => s.doc.naming);
  const propertyDefs = useStore((s) => s.doc.propertyDefs);
  const [showInfo, setShowInfo] = useState(false);
  const issues = useMemo(() => validateModel(model, rules, { naming, propertyDefs }), [model, rules, naming, propertyDefs]);
  const setRule = (rule: string, level: Severity | 'off' | '') =>
    updateDoc((d) => {
      const next = { ...(d.rules ?? {}) };
      if (level === '') delete next[rule];
      else next[rule] = level;
      d.rules = Object.keys(next).length ? next : undefined;
    });
  const count = (sev: string) => issues.filter((i) => i.severity === sev).length;
  const shown = issues.filter((i) => showInfo || i.severity !== 'info');
  const fixable = issues.filter((i) => i.fix);
  const fixAll = () => {
    let n = 0;
    updateModel((m) => {
      n = applyFixes(m, fixable);
    });
    toast(`${n} problem(s) fixed. Ctrl+Z undoes the change.`);
  };
  const go = (entityId?: Id, relId?: Id) => {
    const s = getState();
    const scene = buildScene(model, activeSubmodel(s), s.ui.prefs);
    const targetId = entityId ?? model.relationships.find((r) => r.id === relId)?.childId;
    const rect = targetId ? scene.rects.get(targetId) : undefined;
    setUI({ selEntities: entityId ? [entityId] : [], selRels: relId ? [relId] : [] });
    if (rect) centerOn({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });
    else if (targetId) toast('That object is not on this submodel.');
  };
  return (
    <Modal title={`Validate Model - ${model.name}`} width={760} footer={<button onClick={closeDialog}>Close</button>}>
      <div className="row">
        <span data-testid="validate-summary"><b>{count('error')}</b> errors · <b>{count('warning')}</b> warnings · <b>{count('info')}</b> notes</span>
        <span className="grow" />
        {fixable.length > 0 && <button onClick={fixAll} data-testid="fix-all" title="Creates the missing foreign key indexes">Fix {fixable.length} automatically</button>}
        <Check label="Show notes" checked={showInfo} onChange={setShowInfo} />
      </div>
      <ul className="issues tall">
        {shown.map((i, n) => (
          <li key={n} className={i.severity}>
            <button className="link" onClick={() => go(i.entityId, i.relId)}>{i.message}</button>
            <select className="rule-level" aria-label="Treat this rule as" title="Change how this rule is treated in this document" value={rules?.[i.rule] ?? ''} onChange={(e) => setRule(i.rule, e.target.value as Severity | 'off' | '')}>
              <option value="">default</option><option value="error">error</option><option value="warning">warning</option><option value="info">note</option><option value="off">off</option>
            </select>
          </li>
        ))}
        {!shown.length && <li className="ok">No problems found.</li>}
      </ul>
      {rules && (
        <details data-testid="rule-overrides">
          <summary>{Object.keys(rules).length} rule(s) customised in this document</summary>
          <ul className="lineage">
            {Object.entries(rules).map(([rule, level]) => (
              <li key={rule}><span className="via">{level}</span>{rule} <button className="link" onClick={() => setRule(rule, '')}>reset</button></li>
            ))}
          </ul>
        </details>
      )}
    </Modal>
  );
}

export function DomainsDialog() {
  const doc = useStore((s) => s.doc);
  const [list, setList] = useState<Domain[]>(doc.domains);
  const [sel, setSel] = useState<Id | null>(doc.domains[0]?.id ?? null);
  const current = list.find((d) => d.id === sel);
  const patch = (p: Partial<Domain>) => setList((l) => l.map((d) => (d.id === sel ? { ...d, ...p } : d)));
  const add = () => {
    const d: Domain = { id: uid(), name: uniqueName('Domain', list.map((x) => x.name), ' '), dataType: 'VARCHAR', length: 50, nullable: true };
    setList((l) => [...l, d]);
    setSel(d.id);
  };
  const save = () => {
    updateDoc((d) => {
      d.domains = list.map((x) => ({ ...x, name: x.name.trim() || 'Domain', dataType: x.dataType.trim().toUpperCase() || 'VARCHAR' }));
      applyDomains(d);
      // Reference values reach existing physical models too, not only newly generated ones.
      for (const m of d.models) if (!m.baselineOf) applyDomainChecks(m, d.domains);
    }, { dialog: null });
  };
  return (
    <Modal title="Data Dictionary - Domains" width={760} footer={<><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save}>OK</button></>}>
      <p className="muted">A domain is a reusable attribute definition. Attributes bound to a domain follow it in every model; in physical models the type is mapped to the platform.</p>
      <div className="split">
        <div className="list-pane">
          <div className="list">
            {list.map((d) => (
              <button key={d.id} className={d.id === sel ? 'list-item sel' : 'list-item'} onClick={() => setSel(d.id)}>
                {d.name} <span className="muted">{formatType(d)}</span>
              </button>
            ))}
          </div>
          <div className="row">
            <button onClick={add}>+ Add</button>
            <button disabled={!current} onClick={() => { setList((l) => l.filter((d) => d.id !== sel)); setSel(null); }}>Delete</button>
          </div>
        </div>
        {current ? (
          <div className="form-pane">
            <Field label="Name" wide><input value={current.name} maxLength={255} onChange={(e) => patch({ name: e.target.value })} /></Field>
            <div className="row">
              <Field label="Logical data type">
                <select value={current.dataType} onChange={(e) => patch({ dataType: e.target.value })}>
                  {!(current.dataType in LOGICAL_TYPES) && <option>{current.dataType}</option>}
                  {Object.keys(LOGICAL_TYPES).map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Length"><NumInput value={current.length} onChange={(v) => patch({ length: v })} /></Field>
              <Field label="Scale"><NumInput value={current.scale} onChange={(v) => patch({ scale: v })} /></Field>
            </div>
            <div className="row">
              <Check label="Allows NULL" checked={current.nullable} onChange={(v) => patch({ nullable: v })} />
              <Field label="Default" wide><input value={current.defaultValue ?? ''} maxLength={4000} onChange={(e) => patch({ defaultValue: e.target.value || undefined })} /></Field>
            </div>
            <Field label="Definition" wide><textarea rows={3} value={current.definition ?? ''} onChange={(e) => patch({ definition: e.target.value || undefined })} /></Field>
            <Field label="Reference values (one per line). Physical models get a CHECK ... IN (...) on every bound column." wide>
              <LinesField key={current.id} value={current.values} rows={4} placeholder={'e.g.\nNEW\nPAID\nSHIPPED'} testId="domain-values" onChange={(values) => patch({ values })} />
            </Field>
            <Field label="Rule: a condition on the word VALUE. Physical models get it as a CHECK on every bound column." wide>
              <input className="mono" value={current.rule ?? ''} maxLength={4000} placeholder="e.g. VALUE > 0" data-testid="domain-rule" onChange={(e) => patch({ rule: e.target.value || undefined })} />
            </Field>
            <Check
              label={`Declare as a database type where the platform has one (PostgreSQL CREATE DOMAIN, SQL Server CREATE TYPE), named ${domainTypeName(current)}`}
              checked={!!current.dbType} onChange={(v) => patch({ dbType: v || undefined })}
            />
          </div>
        ) : (
          <div className="form-pane muted">Select or add a domain.</div>
        )}
      </div>
    </Modal>
  );
}

export function NamingDialog() {
  const naming = useStore((s) => s.doc.naming);
  const [ns, setNs] = useState<NamingStandards>(naming);
  const [abbr, setAbbr] = useState(naming.abbreviations.map((a) => `${a.word}=${a.abbr}`).join('\n'));
  const [sample, setSample] = useState('Customer Order Line Number');
  const [classWords, setClassWords] = useState((naming.classWords ?? []).join(', '));
  const parsed = useMemo<NamingStandards>(() => ({
    ...ns,
    abbreviations: abbr.split('\n').map((l) => l.split('=')).filter((p) => p.length === 2 && p[0].trim()).map(([w, a]) => ({ word: w.trim(), abbr: a.trim() })),
    classWords: (() => {
      const words = [...new Set(classWords.split(/[\s,;]+/).filter((w) => /^[\p{L}\p{N}]{1,40}$/u.test(w)))];
      return words.length ? words : undefined;
    })(),
  }), [ns, abbr, classWords]);
  return (
    <Modal title="Naming Standards" width={620} footer={<><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={() => updateDoc((d) => void (d.naming = parsed), { dialog: null })}>OK</button></>}>
      <p className="muted">Used when a physical model is generated from a logical model: logical names are split into words, abbreviated, joined and cased.</p>
      <div className="row">
        <Field label="Case">
          <select value={ns.case} onChange={(e) => setNs({ ...ns, case: e.target.value as NamingStandards['case'] })}>
            <option value="upper">UPPER</option><option value="lower">lower</option><option value="preserve">Preserve</option>
          </select>
        </Field>
        <Field label="Word separator">
          <select value={ns.separator} onChange={(e) => setNs({ ...ns, separator: e.target.value })}>
            <option value="_">_ (underscore)</option><option value="">(none)</option>
          </select>
        </Field>
        <Field label="Max length (0 = none)"><NumInput value={ns.maxLength} min={0} onChange={(v) => setNs({ ...ns, maxLength: Math.max(0, v ?? 0) })} /></Field>
        <Field label="Table prefix"><input value={ns.tablePrefix ?? ''} maxLength={30} placeholder="e.g. T_" onChange={(e) => setNs({ ...ns, tablePrefix: e.target.value.replace(/[^A-Za-z0-9_]/g, '') || undefined })} data-testid="table-prefix" /></Field>
      </div>
      <div className="row">
        <Field label="Primary key name" wide><input className="mono" value={ns.pkTemplate ?? ''} maxLength={100} placeholder="PK_{table}" onChange={(e) => setNs({ ...ns, pkTemplate: e.target.value.replace(/[^A-Za-z0-9_{}]/g, '') || undefined })} /></Field>
        <Field label="Foreign key name" wide><input className="mono" value={ns.fkTemplate ?? ''} maxLength={100} placeholder="FK_{child}_{parent}" data-testid="fk-template" onChange={(e) => setNs({ ...ns, fkTemplate: e.target.value.replace(/[^A-Za-z0-9_{}]/g, '') || undefined })} /></Field>
        <Field label="Index name" wide><input className="mono" value={ns.ixTemplate ?? ''} maxLength={100} placeholder="IX_{table}_{columns}" onChange={(e) => setNs({ ...ns, ixTemplate: e.target.value.replace(/[^A-Za-z0-9_{}]/g, '') || undefined })} /></Field>
      </div>
      <Field label="Class words: every logical attribute name must end with one of them (empty = rule off)" wide>
        <input value={classWords} placeholder="e.g. ID, Code, Name, Date, Amount, Number, Flag" data-testid="class-words" onChange={(e) => setClassWords(e.target.value)} />
      </Field>
      <Field label="Abbreviations (one per line: Word=ABBR)" wide>
        <textarea className="mono" rows={8} value={abbr} onChange={(e) => setAbbr(e.target.value)} spellCheck={false} />
      </Field>
      <div className="row">
        <Field label="Try a logical name" wide><input value={sample} onChange={(e) => setSample(e.target.value)} /></Field>
        <Field label="Physical name" wide><input readOnly value={applyNaming(sample, parsed)} /></Field>
      </div>
    </Modal>
  );
}

export function SubmodelDialog({ id }: { id?: Id }) {
  const model = useStore((s) => activeModel(s));
  const selection = useStore((s) => s.ui.selEntities);
  const existing = model.submodels.find((s) => s.id === id && !s.isMain);
  const [name, setName] = useState(existing?.name ?? '');
  const [picked, setPicked] = useState<Set<Id>>(new Set(existing ? existing.entityIds : selection));
  const [filter, setFilter] = useState('');
  const shown = model.entities.filter((e) => e.name.toLowerCase().includes(filter.toLowerCase()));
  const toggle = (eid: Id, on: boolean) => setPicked((p) => { const n = new Set(p); if (on) n.add(eid); else n.delete(eid); return n; });
  const save = () => {
    const ids = model.entities.filter((e) => picked.has(e.id)).map((e) => e.id);
    let subId = existing?.id;
    updateModel((m) => {
      if (existing) setSubmodelEntities(m, existing.id, name, ids);
      else subId = addSubmodel(m, name || 'Submodel', ids).id;
    }, { dialog: null });
    if (subId) setUI({ submodelId: subId, selEntities: [], selRels: [] });
    requestFit();
  };
  return (
    <Modal
      title={existing ? 'Edit Submodel' : 'New Submodel'}
      width={520}
      footer={<>{existing && <button className="danger" onClick={() => { closeDialog(); deleteSubmodel(existing.id); }}>Delete submodel</button>}<span className="grow" /><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save} data-testid="submodel-ok">OK</button></>}
    >
      <p className="muted">A submodel is a diagram of part of the model, with its own layout. Objects are shared with the main model.</p>
      <Field label="Name" wide><input data-autofocus value={name} placeholder="Submodel" maxLength={255} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="row">
        <Field label="Filter" wide><input value={filter} onChange={(e) => setFilter(e.target.value)} /></Field>
        <button onClick={() => setPicked(new Set([...picked, ...shown.map((e) => e.id)]))}>All</button>
        <button onClick={() => setPicked(new Set())}>None</button>
      </div>
      <div className="checklist">
        {shown.map((e) => <Check key={e.id} label={e.name} checked={picked.has(e.id)} onChange={(v) => toggle(e.id, v)} />)}
      </div>
      <p className="muted">{picked.size} of {model.entities.length} selected</p>
    </Modal>
  );
}

export function FindDialog() {
  const doc = useStore((s) => s.doc);
  const activeId = useStore((s) => s.ui.modelId);
  const [q, setQ] = useState('');
  const [everywhere, setEverywhere] = useState(true);
  // Searches names, definitions, classification tags and bound glossary terms, in every live model.
  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    const term = new Map(doc.glossary.map((t) => [t.id, `${t.name} ${t.synonyms ?? ''}`.toLowerCase()]));
    const hit = (name: string, definition?: string, tags?: string[], termId?: Id): string | null => {
      if (name.toLowerCase().includes(needle)) return '';
      if (tags?.some((t) => t.toLowerCase().includes(needle))) return `tag ${tags.join(', ')}`;
      if (termId && term.get(termId)?.includes(needle)) return 'business term';
      if (definition?.toLowerCase().includes(needle)) return 'definition';
      return null;
    };
    const out: { modelId: Id; entityId: Id; label: string; detail: string }[] = [];
    for (const m of doc.models) {
      if (m.baselineOf || (!everywhere && m.id !== activeId)) continue;
      const prefix = everywhere ? `${m.name} / ` : '';
      for (const e of m.entities) {
        const why = hit(e.name, e.definition, e.tags, e.termId);
        if (why !== null) out.push({ modelId: m.id, entityId: e.id, label: prefix + e.name, detail: why || (e.kind === 'view' ? 'view' : m.kind === 'physical' ? 'table' : 'entity') });
        for (const a of e.attributes) {
          const whyAttr = hit(a.name, a.definition, a.tags, a.termId);
          if (whyAttr !== null) out.push({ modelId: m.id, entityId: e.id, label: `${prefix}${e.name}.${a.name}`, detail: whyAttr || formatType(a) });
        }
        if (out.length > 400) return out;
      }
    }
    return out;
  }, [q, doc, everywhere, activeId]);
  const go = (modelId: Id, entityId: Id) => {
    const model = doc.models.find((m) => m.id === modelId);
    if (!model) return;
    if (modelId !== getState().ui.modelId) {
      selectModel(modelId);
      setUI({ selEntities: [entityId], selRels: [], dialog: null });
      return;
    }
    const s = getState();
    let sub = activeSubmodel(s);
    if (!sub.isMain && !sub.entityIds.includes(entityId)) {
      sub = model.submodels.find((x) => x.isMain) ?? sub;
      setUI({ submodelId: sub.id });
    }
    const rect = buildScene(model, sub, s.ui.prefs).rects.get(entityId);
    setUI({ selEntities: [entityId], selRels: [], dialog: null });
    if (rect) centerOn({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });
  };
  return (
    <Modal title="Find" width={600} footer={<button onClick={closeDialog}>Close</button>}>
      <div className="row">
        <input data-autofocus className="wide-input" placeholder="Name, definition, classification tag or business term" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && results[0] && go(results[0].modelId, results[0].entityId)} data-testid="find-input" />
        <Check label="All models" checked={everywhere} onChange={setEverywhere} />
      </div>
      <div className="list tall">
        {results.map((r, i) => (
          <button key={i} className="list-item" onClick={() => go(r.modelId, r.entityId)}>{r.label} <span className="muted">{r.detail}</span></button>
        ))}
        {q.trim() && !results.length && <p className="muted pad">Nothing found.</p>}
      </div>
    </Modal>
  );
}

const SHORTCUTS: [string, string][] = [
  ['Double-click', 'Open the entity or relationship editor'],
  ['Drag', 'Move selected entities; drag on empty space selects an area'],
  ['Shift/Ctrl + click', 'Add to or remove from the selection'],
  ['Space + drag, middle mouse', 'Pan'],
  ['Ctrl + wheel', 'Zoom at the cursor (plain wheel scrolls)'],
  ['Ctrl+0', 'Fit the diagram to the window'],
  ['E, R, I, O, M, S, V, N', 'Tools: Entity, Identifying, Non-identifying mandatory, Optional, Many-to-many, Subtype, View, Note'],
  ['Drag a relationship line', 'Move its middle segment (Layout > Reset Line Routing undoes all)'],
  ['F4, F6, F7', 'Lineage and impact of the selected entity; lineage diagram; validate the model'],
  ['F8, F9', 'Compare and merge; generate the database DDL'],
  ['Ctrl+C, Ctrl+X, Ctrl+V', 'Copy, cut and paste entities, also into another model (types are converted)'],
  ['Ctrl+H, Ctrl+P', 'Find and replace across the model; print the diagram'],
  ['Shift + click with a tool', 'Keep the tool active for the next object'],
  ['Delete', 'Delete the selection (in a submodel: remove from the submodel; Shift+Delete deletes from the model)'],
  ['Ctrl+Z / Ctrl+Y', 'Undo / redo (200 steps)'],
  ['Ctrl+S / Ctrl+Shift+S / Ctrl+O', 'Save / save as / open'],
  ['Ctrl+A, Ctrl+D, Ctrl+F', 'Select all, duplicate, find'],
  ['Arrow keys', 'Nudge the selection'],
  ['Esc', 'Cancel the current tool or close a dialog'],
];

const PROCESS_SHORTCUTS: [string, string][] = [
  ['S, I, E', 'Start, intermediate and end event'],
  ['T, B', 'Task, sub-process (change the task type in its editor: user, service, script...)'],
  ['X, P, O, G', 'Exclusive, parallel, inclusive and event-based gateway'],
  ['J, D, A, L', 'Data object, data store, text annotation, pool'],
  ['C', 'Connect: click the source, then the target. The flow kind follows BPMN: sequence, message (between pools), data association, association'],
  ['V or Esc', 'Back to the select tool'],
  ['Double-click, Enter, F2', 'Edit the element: name, type, trigger, condition, default flow, CRUD letters, linked tables'],
  ['Pool name band', 'Click to select and drag the pool with its contents; drag the corner square to resize'],
];

export function HelpDialog() {
  const [tab, setTab] = useState<'models' | 'processes'>(() => (getState().ui.processId ? 'processes' : 'models'));
  return (
    <Modal title="Help - Open Modeler 1.1.0" width={720} footer={<button onClick={closeDialog}>Close</button>}>
      <Tabs tabs={[['models', 'Data models'], ['processes', 'Process diagrams (BPMN 2.0)']]} value={tab} onChange={setTab} />
      {tab === 'models' ? (
        <>
          <p>
            Work top-down: design a <b>logical</b> model, <b>Model &gt; Generate Physical Model</b> for a platform, then <b>Tools &gt; Generate Database (DDL)</b>.
            Or bottom-up: <b>Tools &gt; Reverse Engineer</b> a DDL script, then <b>Tools &gt; Compare and Merge</b> it with your model to get an ALTER script.
          </p>
          <table className="grid static">
            <tbody>{SHORTCUTS.map(([k, v]) => <tr key={k}><td className="nowrap"><b>{k}</b></td><td>{v}</td></tr>)}</tbody>
          </table>
        </>
      ) : (
        <>
          <p>
            Start from <b>Explorer &gt; Process Diagrams</b> or <b>Tools &gt; New Process Diagram</b>. Link activities to business processes and
            data objects or stores to tables; then <b>Check… &gt; Update CRUD Matrix</b> fills the CRUD matrix from the diagram. A sub-process has
            its own diagram: click its + marker to open it, and the toolbar button to go back up.
          </p>
          <p>
            <b>File &gt; Export Process Diagram</b> writes a standard BPMN 2.0 file with its layout, for other BPMN tools;
            <b> Tools &gt; Import BPMN 2.0 Process</b> reads one.
          </p>
          <table className="grid static">
            <tbody>{PROCESS_SHORTCUTS.map(([k, v]) => <tr key={k}><td className="nowrap"><b>{k}</b></td><td>{v}</td></tr>)}</tbody>
          </table>
        </>
      )}
      <p className="muted">Everything runs locally in this window. The app makes no network requests; models are saved as .dmj (JSON) files, and unsaved work is kept in this browser's local storage for crash recovery.</p>
    </Modal>
  );
}
