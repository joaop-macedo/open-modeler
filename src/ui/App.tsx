import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { KIND_LABEL, NOTATIONS, PLATFORM_LABEL } from '../core/types';
import { serializeDocument } from '../core/io';
import {
  activeModel, activeSubmodel, getState, redo, selectModel, setPrefs, setUI, undo, useStore, zoomAt,
  type Dialog, type Tool,
} from '../state/store';
import {
  alignSelection, applyPattern, autoLayoutDiagram, copySelection, cutSelection, deleteSelection, distributeSelection,
  duplicateSelection, exportAvro, exportCrudCsv, exportDbml, exportOwl, exportXsd, exportDbt, exportDictionaryCsv, exportJpeg, exportJsonSchema,
  exportMappingsCsv, exportMongo, exportPng, exportSvg, inferModelRelationships, newDocument, nudgeSelection,
  openDocument, openSample, pasteClipboard, printDiagram, resetRouting, saveBaseline, saveDocument, selectAll, zoomToSelection,
} from './actions';
import { BulkEditorDialog, GroupEditor, groupSelection, PropertyDefsDialog, RolesDialog } from './Dictionary';
import { CrudDialog, LineageDialog } from './Analysis';
import { NoteEditor, SchemaImportDialog } from './Interchange';
import { ReportDialog } from './Report';
import { Canvas, fitToWindow } from './Canvas';
import {
  CompareDialog, DdlDialog, DeriveDialog, DomainsDialog, FindDialog, HelpDialog, ImportDialog, ModelDialog,
  NamingDialog, NewModelDialog, RelationshipEditor, SubmodelDialog, ValidateDialog,
} from './Dialogs';
import { ClusterEditor, SchemaObjectsDialog } from './Modeling';
import { EntityEditor } from './EntityEditor';
import { GlossaryDialog, ImpactDialog, MappingsDialog, TagsDialog } from './Governance';
import { Explorer } from './Explorer';
import { saveFile, MODEL_FILE } from './files';

interface MenuItem {
  label?: string;
  shortcut?: string;
  run?: () => void;
  disabled?: boolean;
  checked?: boolean;
}

const open = (dialog: Dialog) => () => setUI({ dialog });

function useMenus(): [string, MenuItem[]][] {
  const selEntityCount = useStore((s) => s.ui.selEntities.length);
  const selRelCount = useStore((s) => s.ui.selRels.length);
  const p = useStore((s) => s.ui.prefs);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const model = useStore((s) => activeModel(s));
  const hasSel = selEntityCount + selRelCount > 0;
  const oneEntity = useStore((s) => (s.ui.selEntities.length === 1 ? s.ui.selEntities[0] : null));
  const sep: MenuItem = {};
  return [
    ['File', [
      { label: 'New', run: newDocument },
      { label: 'Open…', shortcut: 'Ctrl+O', run: () => void openDocument() },
      { label: 'Open Sample', run: openSample },
      sep,
      { label: 'Save', shortcut: 'Ctrl+S', run: () => void saveDocument() },
      { label: 'Save As…', shortcut: 'Ctrl+Shift+S', run: () => void saveDocument(true) },
      sep,
      { label: 'Export Diagram as SVG…', run: () => void exportSvg() },
      { label: 'Export Diagram as PNG…', run: () => void exportPng() },
      { label: 'Export Diagram as JPEG…', run: () => void exportJpeg() },
      { label: 'Print Diagram…', shortcut: 'Ctrl+P', run: printDiagram },
      { label: 'Data Dictionary Report (HTML)…', run: open({ type: 'report', format: 'html' }) },
      { label: 'Data Dictionary (Word)…', run: open({ type: 'report', format: 'docx' }) },
      { label: 'Data Dictionary (CSV for Excel)…', run: () => void exportDictionaryCsv() },
      { label: 'JSON Schema…', run: () => void exportJsonSchema() },
      { label: 'Avro Schemas…', run: () => void exportAvro() },
      { label: 'MongoDB Validators…', run: () => void exportMongo() },
      { label: 'dbt schema.yml…', run: () => void exportDbt() },
      { label: 'DBML (dbdiagram.io)…', run: () => void exportDbml() },
      { label: 'XML Schema (XSD)…', run: () => void exportXsd() },
      { label: 'OWL Ontology (Turtle)…', run: () => void exportOwl() },
    ]],
    ['Edit', [
      { label: 'Undo', shortcut: 'Ctrl+Z', run: undo, disabled: !canUndo },
      { label: 'Redo', shortcut: 'Ctrl+Y', run: redo, disabled: !canRedo },
      sep,
      { label: 'Cut', shortcut: 'Ctrl+X', run: cutSelection, disabled: !selEntityCount },
      { label: 'Copy', shortcut: 'Ctrl+C', run: () => void copySelection(), disabled: !selEntityCount },
      { label: 'Paste', shortcut: 'Ctrl+V', run: pasteClipboard },
      sep,
      { label: 'Select All', shortcut: 'Ctrl+A', run: selectAll },
      { label: 'Duplicate', shortcut: 'Ctrl+D', run: duplicateSelection, disabled: !selEntityCount },
      { label: 'Delete', shortcut: 'Del', run: () => deleteSelection(), disabled: !hasSel },
      { label: 'Delete from Model', shortcut: 'Shift+Del', run: () => deleteSelection(true), disabled: !hasSel },
      sep,
      { label: 'Find…', shortcut: 'Ctrl+F', run: open({ type: 'find' }) },
      { label: 'Find and Replace…', shortcut: 'Ctrl+H', run: open({ type: 'bulk', tab: 'find' }) },
    ]],
    ['Model', [
      { label: 'New Model…', run: open({ type: 'newModel' }) },
      { label: model.kind === 'logical' ? 'Generate Physical Model…' : 'Generate Model…', run: open({ type: 'derive' }) },
      { label: 'Model Properties…', run: open({ type: 'model', id: model.id }) },
      { label: 'Schema Objects…', run: open({ type: 'objects' }), disabled: model.kind !== 'physical' },
      { label: 'Security Roles…', run: open({ type: 'roles' }), disabled: model.kind !== 'physical' },
      { label: 'Business Data Object from Selection', run: groupSelection, disabled: !selEntityCount },
      { label: 'Save Baseline', run: saveBaseline },
      { label: 'Infer Relationships from Names', run: inferModelRelationships },
      sep,
      { label: 'Add SCD Type 1 Columns to Selection', run: () => applyPattern('scd1'), disabled: !selEntityCount },
      { label: 'Add SCD Type 2 Columns to Selection', run: () => applyPattern('scd2'), disabled: !selEntityCount },
      { label: 'Add Audit Columns to Selection', run: () => applyPattern('audit'), disabled: !selEntityCount },
      sep,
      { label: 'New Submodel…', run: open({ type: 'submodel' }) },
      sep,
      { label: 'Domains…', run: open({ type: 'domains' }) },
      { label: 'Validate Model…', shortcut: 'F7', run: open({ type: 'validate' }) },
    ]],
    ['Tools', [
      { label: 'Generate Database (DDL)…', shortcut: 'F9', run: open({ type: 'ddl' }) },
      { label: 'Reverse Engineer from SQL…', run: open({ type: 'import' }) },
      { label: 'Import Schema File (JSON Schema, OpenAPI, Avro, Protobuf, dbt, Parquet, DBML)…', run: open({ type: 'schemaImport' }) },
      { label: 'Compare and Merge…', shortcut: 'F8', run: open({ type: 'compare' }) },
      sep,
      { label: 'Naming Standards…', run: open({ type: 'naming' }) },
      { label: 'Bulk Editor…', run: open({ type: 'bulk', tab: 'attrs' }) },
      { label: 'Import Data Dictionary (CSV)…', run: open({ type: 'bulk', tab: 'csv' }) },
    ]],
    ['Governance', [
      { label: 'Business Glossary…', run: open({ type: 'glossary' }) },
      { label: 'Classification Tags…', run: open({ type: 'tags' }) },
      { label: 'Property Definitions…', run: open({ type: 'propertyDefs' }) },
      sep,
      { label: 'Source-to-Target Mappings…', run: open({ type: 'mappings' }) },
      { label: 'Lineage and Impact…', shortcut: 'F4', run: () => oneEntity && setUI({ dialog: { type: 'impact', id: oneEntity } }), disabled: !oneEntity },
      { label: 'Lineage Diagram…', shortcut: 'F6', run: () => setUI({ dialog: { type: 'lineage', id: oneEntity ?? undefined } }) },
      { label: 'Export Mapping Specification (CSV)…', run: () => void exportMappingsCsv() },
      sep,
      { label: 'CRUD Matrix…', run: open({ type: 'crud' }) },
      { label: 'Export CRUD Matrix (CSV)…', run: () => void exportCrudCsv() },
    ]],
    ['Layout', [
      { label: 'Auto Layout', run: () => autoLayoutDiagram() },
      { label: 'Circular Layout', run: () => autoLayoutDiagram('circular') },
      { label: 'Grid Layout', run: () => autoLayoutDiagram('grid') },
      { label: 'Force-Directed Layout', run: () => autoLayoutDiagram('force') },
      { label: 'Reset Line Routing', run: resetRouting },
      sep,
      { label: 'Align Left', run: () => alignSelection('left'), disabled: selEntityCount < 2 },
      { label: 'Align Center', run: () => alignSelection('center'), disabled: selEntityCount < 2 },
      { label: 'Align Right', run: () => alignSelection('right'), disabled: selEntityCount < 2 },
      { label: 'Align Top', run: () => alignSelection('top'), disabled: selEntityCount < 2 },
      { label: 'Align Middle', run: () => alignSelection('middle'), disabled: selEntityCount < 2 },
      { label: 'Align Bottom', run: () => alignSelection('bottom'), disabled: selEntityCount < 2 },
      { label: 'Distribute Horizontally', run: () => distributeSelection('h'), disabled: selEntityCount < 3 },
      { label: 'Distribute Vertically', run: () => distributeSelection('v'), disabled: selEntityCount < 3 },
    ]],
    ['View', [
      { label: 'Zoom In', shortcut: '+', run: () => zoomAt(1.25) },
      { label: 'Zoom Out', shortcut: '-', run: () => zoomAt(0.8) },
      { label: 'Fit to Window', shortcut: 'Ctrl+0', run: () => fitToWindow() },
      { label: 'Zoom to Selection', run: zoomToSelection, disabled: !selEntityCount },
      { label: 'Actual Size', run: () => zoomAt(1 / getState().ui.view.zoom) },
      sep,
      { label: 'Show All Attributes', checked: p.level === 'all', run: () => setPrefs({ level: 'all' }) },
      { label: 'Show Keys Only', checked: p.level === 'keys', run: () => setPrefs({ level: 'keys' }) },
      { label: 'Show Primary Keys Only', checked: p.level === 'pk', run: () => setPrefs({ level: 'pk' }) },
      { label: 'Show Names Only', checked: p.level === 'none', run: () => setPrefs({ level: 'none' }) },
      sep,
      { label: 'Data Types', checked: p.showTypes, run: () => setPrefs({ showTypes: !p.showTypes }) },
      { label: 'Null Option', checked: p.showNulls, run: () => setPrefs({ showNulls: !p.showNulls }) },
      sep,
      { label: 'Grid', checked: p.grid, run: () => setPrefs({ grid: !p.grid }) },
      { label: 'Snap to Grid', checked: p.snap, run: () => setPrefs({ snap: !p.snap }) },
      { label: 'Overview Window', checked: p.overview, run: () => setPrefs({ overview: !p.overview }) },
    ]],
    ['Help', [{ label: 'Help and Shortcuts', shortcut: 'F1', run: open({ type: 'help' }) }]],
  ];
}

function MenuBar() {
  const menus = useMenus();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!openMenu) return;
    const close = (ev: MouseEvent) => {
      if (!ref.current?.contains(ev.target as Node)) setOpenMenu(null);
    };
    const key = (ev: KeyboardEvent) => ev.key === 'Escape' && setOpenMenu(null);
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', key);
    };
  }, [openMenu]);
  return (
    <div className="menubar" ref={ref} role="menubar">
      <span className="brand">Modeler</span>
      {menus.map(([name, items]) => (
        <div key={name} className="menu">
          <button
            className={openMenu === name ? 'menu-btn open' : 'menu-btn'} role="menuitem" aria-haspopup="true" aria-expanded={openMenu === name}
            onClick={() => setOpenMenu(openMenu === name ? null : name)}
            onMouseEnter={() => openMenu && setOpenMenu(name)}
          >
            {name}
          </button>
          {openMenu === name && (
            <div className="menu-pop" role="menu">
              {items.map((it, i) =>
                it.label ? (
                  <button key={i} role="menuitem" className="menu-item" disabled={it.disabled} onClick={() => { setOpenMenu(null); it.run?.(); }}>
                    <span className="menu-check">{it.checked ? '✓' : ''}</span>
                    <span className="menu-label">{it.label}</span>
                    <span className="menu-shortcut">{it.shortcut ?? ''}</span>
                  </button>
                ) : (
                  <div key={i} className="menu-sep" />
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const TOOLS: { tool: Tool; label: string; title: string; logicalOnly?: boolean }[] = [
  { tool: 'select', label: 'Select', title: 'Select and move (Esc)' },
  { tool: 'pan', label: 'Pan', title: 'Pan the diagram (or hold Space)' },
  { tool: 'entity', label: 'Entity', title: 'Add an entity / table (E)' },
  { tool: 'view', label: 'View', title: 'Add a view (V)' },
  { tool: 'rel-identifying', label: 'Identifying', title: 'Identifying relationship: click parent, then child (R)' },
  { tool: 'rel-mandatory', label: 'Non-identifying', title: 'Non-identifying, mandatory relationship (I)' },
  { tool: 'rel-optional', label: 'Optional', title: 'Non-identifying, optional relationship (O)' },
  { tool: 'rel-m2m', label: 'Many-to-many', title: 'Many-to-many relationship, conceptual and logical models (M)', logicalOnly: true },
  { tool: 'subtype', label: 'Subtype', title: 'Supertype/subtype: click the supertype, then a subtype (S)', logicalOnly: true },
  { tool: 'note', label: 'Note', title: 'Add a text note to the diagram (N)' },
];

function ToolBar() {
  const tool = useStore((s) => s.ui.tool);
  const model = useStore((s) => activeModel(s));
  const models = useStore((s) => s.doc.models);
  const zoom = useStore((s) => s.ui.view.zoom);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  return (
    <div className="toolbar" role="toolbar" aria-label="Tools">
      <button onClick={() => void openDocument()} title="Open (Ctrl+O)">Open</button>
      <button onClick={() => void saveDocument()} title="Save (Ctrl+S)">Save</button>
      <button onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)">Undo</button>
      <button onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Y)">Redo</button>
      <span className="tb-sep" />
      {TOOLS.filter((t) => !t.logicalOnly || model.kind !== 'physical').map((t) => (
        <button
          key={t.tool} className={tool === t.tool ? 'tool on' : 'tool'} title={t.title} aria-pressed={tool === t.tool}
          data-testid={`tool-${t.tool}`}
          onClick={() => setUI({ tool: t.tool, relFrom: null })}
        >
          {t.tool === 'entity' && model.kind === 'physical' ? 'Table' : t.label}
        </button>
      ))}
      <span className="tb-sep" />
      <button onClick={() => setUI({ dialog: { type: 'ddl' } })} title="Generate the database DDL of a physical model (F9)" data-testid="tb-ddl">DDL</button>
      <button onClick={() => setUI({ dialog: { type: 'validate' } })} title="Validate the model (F7)">Validate</button>
      <span className="tb-sep" />
      <button onClick={() => autoLayoutDiagram()} title="Arrange the diagram automatically">Auto layout</button>
      <button onClick={() => fitToWindow()} title="Fit to window (Ctrl+0)">Fit</button>
      <button onClick={() => zoomAt(0.8)} title="Zoom out" aria-label="Zoom out">−</button>
      <span className="zoom">{Math.round(zoom * 100)}%</span>
      <button onClick={() => zoomAt(1.25)} title="Zoom in" aria-label="Zoom in">+</button>
      <span className="grow" />
      <label className="tb-model">
        Model
        <select value={model.id} onChange={(e) => selectModel(e.target.value)} data-testid="model-select">
          {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </label>
    </div>
  );
}

function StatusBar() {
  const model = useStore((s) => activeModel(s));
  const sub = useStore((s) => activeSubmodel(s));
  const fileName = useStore((s) => s.ui.fileName);
  const dirty = useStore((s) => s.ui.dirty);
  const selected = useStore((s) => s.ui.selEntities.length + s.ui.selRels.length);
  const tables = model.entities.filter((e) => e.kind === 'table').length;
  return (
    <div className="statusbar">
      <span>{fileName || 'Unsaved document'}{dirty ? ' •' : ''}</span>
      <span>{model.name} / {sub.name}</span>
      <span>{model.kind === 'physical' && model.platform ? PLATFORM_LABEL[model.platform] : KIND_LABEL[model.kind]}{model.baselineOf ? ' (baseline)' : ''}</span>
      <span>{NOTATIONS.find((n) => n.id === model.notation)?.label}</span>
      <span>{tables} {model.kind === 'physical' ? 'tables' : 'entities'}, {model.relationships.length} relationships</span>
      <span className="grow" />
      <span>{selected ? `${selected} selected` : ''}</span>
    </div>
  );
}

function SubmodelTabs() {
  const model = useStore((s) => activeModel(s));
  const subId = useStore((s) => s.ui.submodelId);
  return (
    <div className="subtabs">
      <div className="subtab-list" role="tablist" aria-label="Submodels">
        {model.submodels.map((s) => (
          <button key={s.id} role="tab" aria-selected={s.id === subId} className={s.id === subId ? 'subtab on' : 'subtab'} onClick={() => selectModel(model.id, s.id)} onDoubleClick={() => !s.isMain && setUI({ dialog: { type: 'submodel', id: s.id } })}>
            {s.name}
          </button>
        ))}
      </div>
      <button className="subtab add" title="New submodel" aria-label="New submodel" onClick={() => setUI({ dialog: { type: 'submodel' } })}>+</button>
    </div>
  );
}

function DialogHost() {
  const dialog = useStore((s) => s.ui.dialog);
  if (!dialog) return null;
  switch (dialog.type) {
    case 'entity': return <EntityEditor key={dialog.id} id={dialog.id} />;
    case 'relationship': return <RelationshipEditor key={dialog.id} id={dialog.id} />;
    case 'ddl': return <DdlDialog />;
    case 'import': return <ImportDialog />;
    case 'derive': return <DeriveDialog />;
    case 'compare': return <CompareDialog />;
    case 'validate': return <ValidateDialog />;
    case 'domains': return <DomainsDialog />;
    case 'naming': return <NamingDialog />;
    case 'submodel': return <SubmodelDialog key={dialog.id ?? 'new'} id={dialog.id} />;
    case 'model': return <ModelDialog key={dialog.id} id={dialog.id} />;
    case 'newModel': return <NewModelDialog />;
    case 'find': return <FindDialog />;
    case 'help': return <HelpDialog />;
    case 'glossary': return <GlossaryDialog />;
    case 'tags': return <TagsDialog />;
    case 'mappings': return <MappingsDialog />;
    case 'impact': return <ImpactDialog key={dialog.id} id={dialog.id} />;
    case 'cluster': return <ClusterEditor key={dialog.id} id={dialog.id} />;
    case 'objects': return <SchemaObjectsDialog />;
    case 'note': return <NoteEditor key={dialog.id} id={dialog.id} />;
    case 'lineage': return <LineageDialog key={dialog.id ?? 'all'} id={dialog.id} />;
    case 'crud': return <CrudDialog />;
    case 'schemaImport': return <SchemaImportDialog />;
    case 'propertyDefs': return <PropertyDefsDialog />;
    case 'bulk': return <BulkEditorDialog key={dialog.tab ?? 'attrs'} initial={dialog.tab ?? 'attrs'} />;
    case 'report': return <ReportDialog key={dialog.format} format={dialog.format} />;
    case 'roles': return <RolesDialog />;
    case 'group': return <GroupEditor key={dialog.id} id={dialog.id} />;
  }
}

const TOOL_KEYS: Record<string, Tool> = { e: 'entity', v: 'view', r: 'rel-identifying', i: 'rel-mandatory', o: 'rel-optional', m: 'rel-m2m', s: 'subtype', n: 'note' };

function useShortcuts(): void {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const s = getState();
      const t = ev.target as HTMLElement | null;
      const typing = !!t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
      const mod = ev.ctrlKey || ev.metaKey;
      const key = ev.key.toLowerCase();
      if (mod && key === 's') {
        ev.preventDefault();
        void saveDocument(ev.shiftKey);
        return;
      }
      if (mod && key === 'p') {
        ev.preventDefault();
        if (!s.ui.dialog) printDiagram();
        return;
      }
      if (s.ui.dialog || typing) return;
      if (mod) {
        const map: Record<string, () => void> = {
          z: () => (ev.shiftKey ? redo() : undo()), y: redo, a: selectAll, d: duplicateSelection,
          o: () => void openDocument(), f: () => setUI({ dialog: { type: 'find' } }), '0': () => fitToWindow(),
          c: () => void copySelection(), x: cutSelection, v: pasteClipboard, h: () => setUI({ dialog: { type: 'bulk', tab: 'find' } }),
        };
        if (map[key]) {
          ev.preventDefault();
          map[key]();
        }
        return;
      }
      if (ev.key === 'Delete' || ev.key === 'Backspace') {
        ev.preventDefault();
        deleteSelection(ev.shiftKey);
      } else if (ev.key === 'Escape') {
        setUI({ tool: 'select', relFrom: null, selEntities: [], selRels: [], selNote: null });
      } else if (ev.key === 'F1') {
        ev.preventDefault();
        setUI({ dialog: { type: 'help' } });
      } else if (ev.key === 'F4' && s.ui.selEntities.length === 1) {
        ev.preventDefault();
        setUI({ dialog: { type: 'impact', id: s.ui.selEntities[0] } });
      } else if (ev.key === 'F6') {
        ev.preventDefault();
        setUI({ dialog: { type: 'lineage', id: s.ui.selEntities.length === 1 ? s.ui.selEntities[0] : undefined } });
      } else if (ev.key === 'F8') {
        ev.preventDefault();
        setUI({ dialog: { type: 'compare' } });
      } else if (ev.key === 'F9') {
        ev.preventDefault();
        setUI({ dialog: { type: 'ddl' } });
      } else if (ev.key === 'F7') {
        ev.preventDefault();
        setUI({ dialog: { type: 'validate' } });
      } else if (ev.key === 'Enter' && s.ui.selNote) {
        setUI({ dialog: { type: 'note', id: s.ui.selNote } });
      } else if (ev.key === 'Enter' && s.ui.selEntities.length === 1) {
        setUI({ dialog: { type: 'entity', id: s.ui.selEntities[0] } });
      } else if (ev.key === '+' || ev.key === '=') zoomAt(1.25);
      else if (ev.key === '-') zoomAt(0.8);
      else if (ev.key.startsWith('Arrow') && s.ui.selEntities.length) {
        ev.preventDefault();
        const step = ev.shiftKey ? 50 : 10;
        nudgeSelection(ev.key === 'ArrowLeft' ? -step : ev.key === 'ArrowRight' ? step : 0, ev.key === 'ArrowUp' ? -step : ev.key === 'ArrowDown' ? step : 0);
      } else if (TOOL_KEYS[key] && !ev.altKey) {
        if ((TOOL_KEYS[key] === 'rel-m2m' || TOOL_KEYS[key] === 'subtype') && activeModel(s).kind === 'physical') return;
        setUI({ tool: TOOL_KEYS[key], relFrom: null });
      }
    };
    const beforeUnload = (ev: BeforeUnloadEvent) => {
      if (getState().ui.dirty) ev.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, []);
}

/** Last line of defence: a rendering bug must never cost the user their model. */
class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash">
        <h1>Something went wrong</h1>
        <p>Your model is still in memory. Save a copy, then reload.</p>
        <pre>{this.state.error.message}</pre>
        <button className="primary" onClick={() => void saveFile('recovered.dmj', serializeDocument(getState().doc), MODEL_FILE)}>Save a copy of the model</button>
        <button onClick={() => this.setState({ error: null })}>Try to continue</button>
      </div>
    );
  }
}

export function App() {
  useShortcuts();
  const toastText = useStore((s) => s.ui.toast);
  const title = useStore((s) => `${s.ui.dirty ? '• ' : ''}${s.ui.fileName || s.doc.name} - Modeler`);
  useEffect(() => {
    document.title = title;
  }, [title]);
  return (
    <ErrorBoundary>
      <div className="app">
        <MenuBar />
        <ToolBar />
        <div className="main">
          <Explorer />
          <div className="workspace">
            <Canvas />
            <SubmodelTabs />
          </div>
        </div>
        <StatusBar />
        <DialogHost />
        {toastText && <div className="toast" role="status">{toastText}</div>}
      </div>
    </ErrorBoundary>
  );
}
