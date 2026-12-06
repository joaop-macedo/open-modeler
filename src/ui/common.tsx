import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PropertyDef, TagDef } from '../core/types';
import { setUI } from '../state/store';

export const closeDialog = (): void => setUI({ dialog: null });

interface ModalProps {
  title: string;
  width?: number;
  onClose?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Modal dialog: focus moves inside on open, Tab stays inside, Escape closes. */
export function Modal({ title, width = 720, onClose = closeDialog, footer, children }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const el = ref.current!;
    const focusables = () =>
      [...el.querySelectorAll<HTMLElement>('button, input, select, textarea, [tabindex]')].filter(
        (x) => !x.hasAttribute('disabled') && x.tabIndex >= 0,
      );
    // Deferred: a dialog opened by a mouse press would otherwise lose focus again to the
    // browser's own handling of that press.
    const timer = setTimeout(() => {
      if (el.contains(document.activeElement)) return;
      const first = el.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0];
      first?.focus();
    }, 0);
    // Window-level, so the keys work even when focus is not inside the dialog.
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        closeRef.current();
        return;
      }
      if (ev.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!el.contains(active)) {
        ev.preventDefault();
        first.focus();
      } else if (ev.shiftKey && active === first) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && active === last) {
        ev.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" ref={ref} role="dialog" aria-modal="true" aria-label={title} style={{ width }}>
        <div className="modal-title">
          <span>{title}</span>
          <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={wide ? 'field wide' : 'field'}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map(([id, label]) => (
        <button key={id} role="tab" aria-selected={value === id} className={value === id ? 'tab active' : 'tab'} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Check({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

/** Number input that maps the empty string to undefined. */
export function NumInput(props: { value: number | undefined; onChange: (v: number | undefined) => void; disabled?: boolean; min?: number; title?: string; className?: string; label?: string }) {
  return (
    <input
      type="number"
      className={props.className}
      title={props.title}
      aria-label={props.label}
      min={props.min}
      disabled={props.disabled}
      value={props.value ?? ''}
      onChange={(e) => {
        const v = e.target.value.trim();
        const n = Number(v);
        props.onChange(v === '' || !Number.isFinite(n) ? undefined : Math.trunc(n));
      }}
    />
  );
}

/** Toggle chips for classification tags. */
export function TagChips({ all, value, onChange, disabled }: { all: TagDef[]; value: string[] | undefined; onChange: (tags: string[] | undefined) => void; disabled?: boolean }) {
  const on = new Set(value ?? []);
  // Tags that are assigned but no longer in the catalogue stay visible so they can be removed.
  const extra = (value ?? []).filter((t) => !all.some((d) => d.name === t)).map((name) => ({ name, color: '#64748b' }));
  return (
    <div className="chips">
      {[...all, ...extra].map((t) => (
        <button
          key={t.name} type="button" disabled={disabled} title={(t as TagDef).description ?? ''}
          className={on.has(t.name) ? 'chip tagchip on' : 'chip tagchip'} style={{ borderLeftColor: t.color }} aria-pressed={on.has(t.name)}
          onClick={() => {
            const next = on.has(t.name) ? (value ?? []).filter((x) => x !== t.name) : [...(value ?? []), t.name];
            onChange(next.length ? next : undefined);
          }}
        >
          {t.name}
        </button>
      ))}
      {!all.length && !extra.length && <span className="muted">No tags defined (Governance &gt; Classification Tags).</span>}
    </div>
  );
}

/**
 * Editor for user-defined properties. Properties defined in the document (Governance >
 * Property Definitions) come first as typed fields; any other name = value pair follows as free
 * text. Reports a clean map (empty values dropped). Give it a `key` that changes with the object.
 */
export function PropsEditor({ value, onChange, disabled, defs = [], applies }: {
  value: Record<string, string> | undefined; onChange: (v: Record<string, string> | undefined) => void; disabled?: boolean;
  defs?: PropertyDef[]; applies?: 'entity' | 'attribute';
}) {
  const mine = defs.filter((d) => !applies || d.appliesTo === 'both' || d.appliesTo === applies);
  const defined = new Set(mine.map((d) => d.name));
  const [typed, setTyped] = useState<Record<string, string>>(() => Object.fromEntries(mine.map((d) => [d.name, value?.[d.name] ?? ''])));
  const [rows, setRows] = useState<[string, string][]>(() => Object.entries(value ?? {}).filter(([k]) => !defined.has(k)));
  const commit = (nextTyped: Record<string, string>, nextRows: [string, string][]) => {
    setTyped(nextTyped);
    setRows(nextRows);
    const out: Record<string, string> = {};
    for (const [k, v] of nextRows) {
      const key = k.trim().slice(0, 64);
      if (key && key !== '__proto__' && key !== 'constructor' && key !== 'prototype' && !defined.has(key)) out[key] = v.slice(0, 4000);
    }
    for (const [k, v] of Object.entries(nextTyped)) if (v !== '') out[k] = v.slice(0, 4000);
    onChange(Object.keys(out).length ? out : undefined);
  };
  const setTypedValue = (name: string, v: string) => commit({ ...typed, [name]: v }, rows);
  return (
    <div className="props">
      {mine.map((d) => {
        const v = typed[d.name] ?? '';
        const label = `${d.name}${d.required ? ' *' : ''}`;
        return (
          <label className="props-row typed" key={d.id} title={d.description ?? ''}>
            <span>{label}</span>
            {d.type === 'list' ? (
              <select value={v} disabled={disabled} onChange={(e) => setTypedValue(d.name, e.target.value)} aria-label={d.name}>
                <option value="">—</option>
                {(d.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                {v && !(d.options ?? []).includes(v) && <option value={v}>{v} (not allowed)</option>}
              </select>
            ) : d.type === 'boolean' ? (
              <select value={v} disabled={disabled} onChange={(e) => setTypedValue(d.name, e.target.value)} aria-label={d.name}>
                <option value="">—</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            ) : (
              <input
                type={d.type === 'number' ? 'number' : d.type === 'date' ? 'date' : 'text'} value={v} disabled={disabled} maxLength={4000} aria-label={d.name}
                onChange={(e) => setTypedValue(d.name, e.target.value)}
              />
            )}
            <span />
          </label>
        );
      })}
      {rows.map(([k, v], i) => (
        <div className="props-row" key={i}>
          <input value={k} placeholder="Property" maxLength={64} disabled={disabled} aria-label="Property name" onChange={(e) => commit(typed, rows.map((r, j) => (j === i ? [e.target.value, r[1]] : r)))} />
          <input value={v} placeholder="Value" maxLength={4000} disabled={disabled} aria-label="Property value" onChange={(e) => commit(typed, rows.map((r, j) => (j === i ? [r[0], e.target.value] : r)))} />
          <button type="button" disabled={disabled} aria-label="Remove property" onClick={() => commit(typed, rows.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" disabled={disabled} onClick={() => setRows([...rows, ['', '']])} data-testid="prop-add">+ Property</button>
    </div>
  );
}

/** Textarea for a list of values, one per line. Blank lines are kept while typing, dropped in the result. */
export function LinesField({ value, onChange, rows = 4, placeholder, testId }: { value: string[] | undefined; onChange: (v: string[] | undefined) => void; rows?: number; placeholder?: string; testId?: string }) {
  const [text, setText] = useState((value ?? []).join('\n'));
  return (
    <textarea
      rows={rows} value={text} placeholder={placeholder} spellCheck={false} data-testid={testId}
      onChange={(e) => {
        setText(e.target.value);
        const list = [...new Set(e.target.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))];
        onChange(list.length ? list : undefined);
      }}
    />
  );
}
