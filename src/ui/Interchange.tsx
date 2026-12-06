import { useState } from 'react';
import type { Id } from '../core/types';
import { detectInterop, importInterop, INTEROP_FORMATS, type InteropFormat, type InteropResult } from '../core/interop';
import { uniqueName } from '../core/util';
import { activeSubmodel, requestFit, selectModel, updateDoc, updateModel, useStore } from '../state/store';
import { closeDialog, Field, Modal } from './common';
import { openSchemaFile } from './files';

/** Imports JSON Schema, OpenAPI, Avro, Protocol Buffers, a dbt manifest or a Parquet file's schema as a new model. */
export function SchemaImportDialog() {
  const doc = useStore((s) => s.doc);
  const [text, setText] = useState('');
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [format, setFormat] = useState<InteropFormat | 'auto'>('auto');
  const [name, setName] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<InteropResult | null>(null);
  const guessed: InteropFormat | null = bytes ? 'parquet' : text.trim() ? detectInterop(text, fileName) : null;
  const effective = format === 'auto' ? guessed : format;
  const load = async () => {
    setError('');
    try {
      const file = await openSchemaFile();
      if (!file) return;
      setBytes(file.bytes ?? null);
      setText(file.text ?? '');
      setFileName(file.name);
      if (!name) setName(file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setError((err as Error).message);
    }
  };
  const run = () => {
    setError('');
    if (!effective) {
      setError('The format could not be recognised. Pick it in the list.');
      return;
    }
    let res: InteropResult;
    try {
      res = importInterop(effective, bytes ?? text, name.trim() || undefined, fileName.replace(/\.[^.]+$/, '') || undefined);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    res.model.name = uniqueName(name.trim() || res.model.name, doc.models.map((m) => m.name), ' ');
    updateDoc((d) => {
      d.models.push(res.model);
      d.mappings.push(...res.mappings);
    });
    selectModel(res.model.id);
    requestFit();
    setResult(res);
  };
  if (result) {
    return (
      <Modal title="Import Schema File - Result" width={640} footer={<button className="primary" onClick={closeDialog} data-testid="schema-done">Done</button>}>
        <p data-testid="schema-summary">Imported <b>{result.entities}</b> entities and <b>{result.relationships}</b> relationships into model <b>{result.model.name}</b>{result.mappings.length ? <>, with <b>{result.mappings.length}</b> lineage links</> : null}.</p>
        {result.notes.length > 0 && (
          <>
            <p>{result.notes.length} note(s):</p>
            <ul className="issues">{result.notes.map((n, i) => <li key={i} className="info">{n}</li>)}</ul>
          </>
        )}
      </Modal>
    );
  }
  return (
    <Modal
      title="Import Schema File"
      width={860}
      footer={<><span className="error" data-testid="schema-error">{error}</span><button onClick={closeDialog}>Cancel</button><button className="primary" disabled={!bytes && !text.trim()} onClick={run} data-testid="schema-ok">Import</button></>}
    >
      <div className="row">
        <Field label="Format">
          <select value={format} onChange={(e) => setFormat(e.target.value as InteropFormat | 'auto')} data-testid="schema-format">
            <option value="auto">Detect{guessed ? ` (${INTEROP_FORMATS.find((f) => f.id === guessed)!.label})` : ''}</option>
            {INTEROP_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </Field>
        <Field label="New model name" wide><input value={name} maxLength={255} placeholder="Taken from the file" onChange={(e) => setName(e.target.value)} /></Field>
        <button onClick={() => void load()}>Load file…</button>
      </div>
      {bytes ? (
        <div className="binary-file" data-testid="schema-binary">
          <p>Parquet file <b>{fileName}</b>: its footer ({bytes.length.toLocaleString()} bytes) was read. The data in the file is not loaded.</p>
          <button onClick={() => { setBytes(null); setFileName(''); }}>Paste text instead</button>
        </div>
      ) : (
        <textarea
          className="code" rows={18} spellCheck={false} value={text} data-testid="schema-text"
          placeholder="Paste a JSON Schema or an OpenAPI / Swagger document (JSON or YAML), an Avro schema, a .proto file or a dbt manifest.json - or load a .parquet file"
          onChange={(e) => setText(e.target.value)}
        />
      )}
      <p className="muted">Nested objects, structures and arrays become child entities linked by relationships; maps become JSON columns. JSON Schema, OpenAPI, Avro, Protobuf and Parquet give a logical model. DBML gives a physical model for its Project database_type; a dbt manifest gives one for its adapter, with its tests as keys and its model dependencies as lineage.</p>
    </Modal>
  );
}

const NOTE_COLORS = ['#fef9c3', '#dcfce7', '#dbeafe', '#fce7f3', '#f1f5f9'];

/** Text and colour of a diagram note. */
export function NoteEditor({ id }: { id: Id }) {
  const sub = useStore((s) => activeSubmodel(s));
  const note = sub.notes?.find((n) => n.id === id);
  const [text, setText] = useState(note?.text ?? '');
  const [color, setColor] = useState(note?.color ?? NOTE_COLORS[0]);
  if (!note) return null;
  const save = () => {
    updateModel((m) => {
      const n = m.submodels.find((x) => x.id === sub.id)?.notes?.find((x) => x.id === id);
      if (!n) return;
      n.text = text.slice(0, 20000);
      n.color = color === NOTE_COLORS[0] ? undefined : color;
    }, { dialog: null });
  };
  const remove = () => {
    updateModel((m) => {
      const target = m.submodels.find((x) => x.id === sub.id);
      if (!target?.notes) return;
      target.notes = target.notes.filter((x) => x.id !== id);
      if (!target.notes.length) delete target.notes;
    }, { dialog: null, selNote: null });
  };
  return (
    <Modal
      title="Note"
      width={520}
      onClose={() => {
        // An empty note that was just placed and never written is not worth keeping.
        if (!note.text && !text.trim()) remove();
        else closeDialog();
      }}
      footer={<><button className="danger" onClick={remove}>Delete note</button><span className="grow" /><button onClick={closeDialog}>Cancel</button><button className="primary" onClick={save} data-testid="note-ok">OK</button></>}
    >
      <Field label="Text" wide>
        <textarea data-autofocus rows={7} value={text} maxLength={20000} onChange={(e) => setText(e.target.value)} data-testid="note-text" />
      </Field>
      <div className="field">
        <span>Color</span>
        <div className="swatches">
          {NOTE_COLORS.map((c) => (
            <button key={c} title={c} aria-label={`Note color ${c}`} className={color === c ? 'swatch on' : 'swatch'} style={{ background: c }} onClick={() => setColor(c)} />
          ))}
        </div>
      </div>
      <p className="muted">Drag the note to move it; drag its corner handle to resize it. Notes belong to this submodel and appear in exported diagrams.</p>
    </Modal>
  );
}
