import { useState } from 'react';
import { REPORT_SECTIONS, reportWants, type ReportSection } from '../core/report';
import { KIND_LABEL, PLATFORM_LABEL } from '../core/types';
import { useStore } from '../state/store';
import { Check, closeDialog, Field, Modal } from './common';
import { exportDocx, exportReport } from './actions';

/** Report builder: which models and sections go into the HTML or Word data dictionary. */
export function ReportDialog({ format: initial }: { format: 'html' | 'docx' }) {
  const doc = useStore((s) => s.doc);
  const [format, setFormat] = useState(initial);
  const [title, setTitle] = useState(doc.name);
  const [models, setModels] = useState<Set<string>>(() => new Set(doc.models.map((m) => m.id)));
  const [sections, setSections] = useState<Record<ReportSection, boolean>>(
    () => Object.fromEntries(REPORT_SECTIONS.map((s) => [s.id, reportWants(undefined, s.id)])) as Record<ReportSection, boolean>,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toggle = (id: string, on: boolean) => {
    const next = new Set(models);
    if (on) next.add(id);
    else next.delete(id);
    setModels(next);
  };
  const run = async () => {
    setBusy(true);
    setError('');
    try {
      const options = { title: title.trim() || doc.name, modelIds: doc.models.filter((m) => models.has(m.id)).map((m) => m.id), sections };
      await (format === 'html' ? exportReport(options) : exportDocx(options));
      closeDialog();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Generate Report"
      width={720}
      footer={<><span className="error">{error}</span><button onClick={closeDialog}>Cancel</button><button className="primary" disabled={busy || !models.size} onClick={() => void run()} data-testid="report-ok">Generate…</button></>}
    >
      <div className="row">
        <Field label="Format">
          <select value={format} onChange={(e) => setFormat(e.target.value as 'html' | 'docx')} data-testid="report-format">
            <option value="html">HTML (open in a browser, print to PDF)</option>
            <option value="docx">Word document (.docx)</option>
          </select>
        </Field>
        <Field label="Title" wide><input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} data-testid="report-title" /></Field>
      </div>
      <div className="report-cols">
        <fieldset>
          <legend>Models ({models.size} of {doc.models.length})</legend>
          <div className="row tight">
            <button onClick={() => setModels(new Set(doc.models.map((m) => m.id)))}>All</button>
            <button onClick={() => setModels(new Set())}>None</button>
          </div>
          {doc.models.map((m) => (
            <Check
              key={m.id}
              label={`${m.name} (${m.kind === 'physical' && m.platform ? PLATFORM_LABEL[m.platform] : KIND_LABEL[m.kind]})`}
              checked={models.has(m.id)}
              onChange={(v) => toggle(m.id, v)}
            />
          ))}
        </fieldset>
        <fieldset>
          <legend>Sections</legend>
          {REPORT_SECTIONS.map((s) => (
            <Check
              key={s.id}
              label={s.htmlOnly ? `${s.label} (HTML only)` : s.label}
              checked={sections[s.id] && !(s.htmlOnly && format !== 'html')}
              disabled={s.htmlOnly && format !== 'html'}
              onChange={(v) => setSections({ ...sections, [s.id]: v })}
            />
          ))}
        </fieldset>
      </div>
    </Modal>
  );
}
