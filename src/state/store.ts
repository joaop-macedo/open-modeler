import { useSyncExternalStore } from 'react';
import { produce } from 'immer';
import type { DataModel, Id, ModelDocument, Point, Submodel } from '../core/types';
import { parseDocument, serializeDocument } from '../core/io';
import { DEFAULT_DISPLAY, type DisplayOptions } from '../core/layout';
import { createDocument, mainSubmodel } from '../core/model';

export type Tool = 'select' | 'pan' | 'entity' | 'view' | 'rel-identifying' | 'rel-mandatory' | 'rel-optional' | 'rel-m2m' | 'subtype' | 'note';

export type Dialog =
  | { type: 'bpmn'; diagramId: Id; id: Id }
  | { type: 'processDiagram'; id: Id }
  | { type: 'entity'; id: Id }
  | { type: 'relationship'; id: Id }
  | { type: 'ddl' }
  | { type: 'import' }
  | { type: 'derive' }
  | { type: 'compare' }
  | { type: 'validate' }
  | { type: 'domains' }
  | { type: 'naming' }
  | { type: 'submodel'; id?: Id }
  | { type: 'model'; id: Id }
  | { type: 'newModel' }
  | { type: 'find' }
  | { type: 'help' }
  | { type: 'glossary' }
  | { type: 'tags' }
  | { type: 'mappings' }
  | { type: 'impact'; id: Id }
  | { type: 'cluster'; id: Id }
  | { type: 'objects' }
  | { type: 'note'; id: Id }
  | { type: 'lineage'; id?: Id }
  | { type: 'crud' }
  | { type: 'schemaImport' }
  | { type: 'propertyDefs' }
  | { type: 'bulk'; tab?: 'attrs' | 'find' | 'csv' }
  | { type: 'report'; format: 'html' | 'docx' }
  | { type: 'roles' }
  | { type: 'group'; id: Id };

export interface Prefs extends DisplayOptions {
  grid: boolean;
  snap: boolean;
  overview: boolean;
}

export interface UIState {
  modelId: Id;
  submodelId: Id;
  selEntities: Id[];
  selRels: Id[];
  /** Selected diagram note, if any. */
  selNote: Id | null;
  tool: Tool;
  relFrom: Id | null;
  view: { x: number; y: number; zoom: number };
  prefs: Prefs;
  dialog: Dialog | null;
  fileName: string;
  dirty: boolean;
  toast: string | null;
  /** Process diagram shown in the workspace instead of the data model diagram. */
  processId: Id | null;
  /** Selected elements (nodes, flows, pools) of that process diagram. */
  bpmnSel: Id[];
}

export interface AppState {
  doc: ModelDocument;
  ui: UIState;
  past: ModelDocument[];
  future: ModelDocument[];
}

const HISTORY_LIMIT = 200;
const AUTOSAVE_KEY = 'modeler.autosave.v1';
const PREFS_KEY = 'modeler.prefs.v1';
const DEFAULT_PREFS: Prefs = { ...DEFAULT_DISPLAY, grid: true, snap: true, overview: true };

function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null');
    if (raw && typeof raw === 'object') {
      return {
        level: ['all', 'keys', 'pk', 'none'].includes(raw.level) ? raw.level : 'all',
        showTypes: raw.showTypes !== false,
        showNulls: raw.showNulls === true,
        grid: raw.grid !== false,
        snap: raw.snap !== false,
        overview: raw.overview !== false,
      };
    }
  } catch {
    /* storage unavailable or corrupt: fall back to defaults */
  }
  return { ...DEFAULT_PREFS };
}

function freshUI(doc: ModelDocument, fileName: string, prefs: Prefs): UIState {
  const model = doc.models[0];
  return {
    modelId: model.id,
    submodelId: mainSubmodel(model).id,
    selEntities: [],
    selRels: [],
    selNote: null,
    tool: 'select',
    relFrom: null,
    view: { x: 0, y: 0, zoom: 1 },
    prefs,
    dialog: null,
    fileName,
    dirty: false,
    toast: null,
    processId: null,
    bpmnSel: [],
  };
}

function initialState(): AppState {
  const prefs = loadPrefs();
  try {
    const saved = localStorage.getItem(AUTOSAVE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const doc = parseDocument(JSON.stringify(parsed.doc));
      const ui = freshUI(doc, typeof parsed.fileName === 'string' ? parsed.fileName.slice(0, 255) : '', prefs);
      ui.dirty = parsed.dirty === true;
      return { doc, ui, past: [], future: [] };
    }
  } catch {
    /* no usable autosave */
  }
  const doc = createDocument();
  return { doc, ui: freshUI(doc, '', prefs), past: [], future: [] };
}

let state: AppState = initialState();
const listeners = new Set<() => void>();

export const getState = (): AppState => state;

function setState(next: AppState): void {
  state = next;
  for (const l of listeners) l();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Subscribe a component to a slice of state. The selector must return a stable reference. */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

export const activeModel = (s: AppState = state): DataModel =>
  s.doc.models.find((m) => m.id === s.ui.modelId) ?? s.doc.models[0];

export const activeSubmodel = (s: AppState = state): Submodel => {
  const model = activeModel(s);
  return model.submodels.find((x) => x.id === s.ui.submodelId) ?? mainSubmodel(model);
};

/** Makes the UI state consistent with the document (after undo, delete, load...). */
function reconcile(doc: ModelDocument, ui: UIState): UIState {
  const model = doc.models.find((m) => m.id === ui.modelId) ?? doc.models[0];
  const sub = model.submodels.find((s) => s.id === ui.submodelId) ?? mainSubmodel(model);
  const entityIds = new Set(model.entities.map((e) => e.id));
  const relIds = new Set(model.relationships.map((r) => r.id));
  const selEntities = ui.selEntities.every((id) => entityIds.has(id)) ? ui.selEntities : ui.selEntities.filter((id) => entityIds.has(id));
  const selRels = ui.selRels.every((id) => relIds.has(id)) ? ui.selRels : ui.selRels.filter((id) => relIds.has(id));
  const relFrom = ui.relFrom && entityIds.has(ui.relFrom) ? ui.relFrom : null;
  const selNote = ui.selNote && sub.notes?.some((n) => n.id === ui.selNote) ? ui.selNote : null;
  let dialog = ui.dialog;
  if (dialog?.type === 'note' && !sub.notes?.some((n) => n.id === (dialog as { id: Id }).id)) dialog = null;
  if (dialog?.type === 'lineage' && dialog.id && !entityIds.has(dialog.id)) dialog = { type: 'lineage' };
  if (dialog?.type === 'group' && !model.groups?.some((g) => g.id === (dialog as { id: Id }).id)) dialog = null;
  if ((dialog?.type === 'entity' || dialog?.type === 'impact') && !entityIds.has(dialog.id)) dialog = null;
  if (dialog?.type === 'relationship' && !relIds.has(dialog.id)) dialog = null;
  const diagrams = doc.processDiagrams ?? [];
  const processId = ui.processId && diagrams.some((d) => d.id === ui.processId) ? ui.processId : null;
  if (dialog?.type === 'processDiagram' && !diagrams.some((d) => d.id === (dialog as { id: Id }).id)) dialog = null;
  if (dialog?.type === 'bpmn') {
    const dd = diagrams.find((d) => d.id === (dialog as { diagramId: Id }).diagramId);
    const eid = (dialog as { id: Id }).id;
    if (!dd || !(dd.nodes.some((n) => n.id === eid) || dd.flows.some((f) => f.id === eid) || dd.pools.some((p) => p.id === eid))) dialog = null;
  }
  if (dialog?.type === 'cluster' && !model.clusters?.some((c) => c.id === (dialog as { id: Id }).id)) dialog = null;
  if (
    model.id === ui.modelId && sub.id === ui.submodelId && selEntities === ui.selEntities &&
    selRels === ui.selRels && relFrom === ui.relFrom && dialog === ui.dialog && selNote === ui.selNote && processId === ui.processId
  ) {
    return ui;
  }
  return { ...ui, modelId: model.id, submodelId: sub.id, selEntities, selRels, selNote, relFrom, dialog, processId };
}

/** Applies an undoable change to the document. */
export function updateDoc(recipe: (doc: ModelDocument) => void, uiPatch?: Partial<UIState>): void {
  const next = produce(state.doc, (draft) => {
    recipe(draft);
  });
  if (next === state.doc) {
    if (uiPatch) setUI(uiPatch);
    return;
  }
  setState({
    doc: next,
    past: [...state.past.slice(-(HISTORY_LIMIT - 1)), state.doc],
    future: [],
    ui: reconcile(next, { ...state.ui, ...uiPatch, dirty: true }),
  });
}

/** Applies an undoable change to the active model. */
export function updateModel(recipe: (model: DataModel, doc: ModelDocument) => void, uiPatch?: Partial<UIState>): void {
  const modelId = state.ui.modelId;
  updateDoc((doc) => {
    const model = doc.models.find((m) => m.id === modelId);
    if (model) recipe(model, doc);
  }, uiPatch);
}

const NO_RECONCILE = new Set(['view', 'toast', 'prefs', 'tool', 'fileName', 'dirty', 'bpmnSel']);

export function setUI(patch: Partial<UIState>): void {
  const ui = { ...state.ui, ...patch };
  // Pan/zoom runs on every pointer move: skip the consistency pass when nothing it checks changed.
  const cheap = Object.keys(patch).every((k) => NO_RECONCILE.has(k));
  setState({ ...state, ui: cheap ? ui : reconcile(state.doc, ui) });
}

export function setPrefs(patch: Partial<Prefs>): void {
  const prefs = { ...state.ui.prefs, ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
  setUI({ prefs });
}

export function undo(): void {
  const prev = state.past[state.past.length - 1];
  if (!prev) return;
  setState({
    doc: prev,
    past: state.past.slice(0, -1),
    future: [state.doc, ...state.future],
    ui: reconcile(prev, { ...state.ui, dirty: true }),
  });
}

export function redo(): void {
  const next = state.future[0];
  if (!next) return;
  setState({
    doc: next,
    past: [...state.past, state.doc],
    future: state.future.slice(1),
    ui: reconcile(next, { ...state.ui, dirty: true }),
  });
}

export function loadDocument(doc: ModelDocument, fileName: string, dirty = false): void {
  const ui = freshUI(doc, fileName, state.ui.prefs);
  ui.dirty = dirty;
  setState({ doc, ui, past: [], future: [] });
}

export function markSaved(fileName: string): void {
  setState({ ...state, ui: { ...state.ui, fileName, dirty: false } });
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(message: string): void {
  setUI({ toast: message });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => setUI({ toast: null }), 4500);
}

export function selectModel(modelId: Id, submodelId?: Id): void {
  const model = state.doc.models.find((m) => m.id === modelId);
  if (!model) return;
  setUI({
    modelId,
    submodelId: submodelId ?? mainSubmodel(model).id,
    selEntities: [],
    selRels: [],
    selNote: null,
    relFrom: null,
    tool: 'select',
    processId: null,
    bpmnSel: [],
  });
  requestFit();
}

// --- Viewport helpers ------------------------------------------------------------------------

/** Canvas size in px; maintained by the Canvas component. */
export const viewport = { w: 1200, h: 800 };
const fitListeners = new Set<() => void>();

/** Asks the canvas to zoom-to-fit after the next render. */
export function requestFit(): void {
  setTimeout(() => fitListeners.forEach((l) => l()), 0);
}
export function onFitRequest(listener: () => void): () => void {
  fitListeners.add(listener);
  return () => fitListeners.delete(listener);
}

export function centerOn(p: Point): void {
  const zoom = state.ui.view.zoom;
  setUI({ view: { zoom, x: viewport.w / 2 - p.x * zoom, y: viewport.h / 2 - p.y * zoom } });
}

export function zoomAt(factor: number, sx = viewport.w / 2, sy = viewport.h / 2): void {
  const v = state.ui.view;
  const zoom = Math.min(4, Math.max(0.08, v.zoom * factor));
  const wx = (sx - v.x) / v.zoom;
  const wy = (sy - v.y) / v.zoom;
  setUI({ view: { zoom, x: sx - wx * zoom, y: sy - wy * zoom } });
}

// --- Autosave ----------------------------------------------------------------------------------

let saveTimer: ReturnType<typeof setTimeout> | undefined;
let lastSaved: ModelDocument | null = null;
let lastDirty = false;

/** Starts crash-recovery autosave to localStorage (best effort; large models may not fit). */
export function startAutosave(): void {
  subscribe(() => {
    if (state.doc === lastSaved && state.ui.dirty === lastDirty) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      lastSaved = state.doc;
      lastDirty = state.ui.dirty;
      try {
        const text = JSON.stringify({ fileName: state.ui.fileName, dirty: state.ui.dirty, doc: JSON.parse(serializeDocument(state.doc)) });
        if (text.length < 4_000_000) localStorage.setItem(AUTOSAVE_KEY, text);
        else localStorage.removeItem(AUTOSAVE_KEY);
      } catch {
        /* quota exceeded or storage disabled: autosave is skipped */
      }
    }, 700);
  });
}
