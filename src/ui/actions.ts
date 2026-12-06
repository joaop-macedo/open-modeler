import type { Id } from '../core/types';
import { FILE_EXTENSION, parseDocument, serializeDocument } from '../core/io';
import { layoutEntities } from '../core/layout';
import {
  createDocument, deleteEntities, deleteRelationship, duplicateEntities, fkAttrIds, mainSubmodel, submodelEntities,
} from '../core/model';
import { generateReport } from '../core/report';
import { createSampleDocument } from '../core/sample';
import {
  activeModel, activeSubmodel, getState, loadDocument, markSaved, requestFit, setUI, toast, updateDoc, updateModel,
} from '../state/store';
import { diagramSvg } from './Diagram';
import { forgetModelHandle, HTML_FILE, MODEL_FILE, openTextFile, PNG_FILE, saveFile, SVG_FILE, svgToPng } from './files';

const baseName = (): string => (getState().ui.fileName || getState().doc.name || 'model').replace(/\.(dmj|json)$/i, '');
const safeName = (s: string): string => s.replace(/[^\w .-]+/g, '_').trim() || 'model';

function confirmDiscard(): boolean {
  return !getState().ui.dirty || window.confirm('Discard unsaved changes?');
}

export function newDocument(): void {
  if (!confirmDiscard()) return;
  forgetModelHandle();
  loadDocument(createDocument(), '');
}

export function openSample(): void {
  if (!confirmDiscard()) return;
  forgetModelHandle();
  loadDocument(createSampleDocument(), '', true);
  requestFit();
}

export async function openDocument(): Promise<void> {
  if (!confirmDiscard()) return;
  try {
    const file = await openTextFile(MODEL_FILE, true);
    if (!file) return;
    loadDocument(parseDocument(file.text), file.name);
    requestFit();
  } catch (err) {
    forgetModelHandle();
    toast(`Could not open file: ${(err as Error).message}`);
  }
}

export async function saveDocument(saveAs = false): Promise<void> {
  const s = getState();
  try {
    const name = await saveFile(safeName(baseName()) + FILE_EXTENSION, serializeDocument(s.doc), MODEL_FILE, {
      reuseModelHandle: !saveAs,
      rememberHandle: true,
    });
    if (name) {
      markSaved(name);
      toast(`Saved ${name}`);
    }
  } catch (err) {
    toast(`Save failed: ${(err as Error).message}`);
  }
}

export async function exportSvg(): Promise<void> {
  const s = getState();
  const { svg } = diagramSvg(activeModel(s), activeSubmodel(s), s.ui.prefs);
  await saveFile(`${safeName(activeModel(s).name)}.svg`, svg, SVG_FILE);
}

export async function exportPng(): Promise<void> {
  const s = getState();
  try {
    const { svg, width, height } = diagramSvg(activeModel(s), activeSubmodel(s), s.ui.prefs);
    const blob = await svgToPng(svg, width, height);
    await saveFile(`${safeName(activeModel(s).name)}.png`, blob, PNG_FILE);
  } catch (err) {
    toast(`PNG export failed: ${(err as Error).message}`);
  }
}

export async function exportReport(): Promise<void> {
  const s = getState();
  const diagrams: Record<string, string> = {};
  for (const m of s.doc.models) {
    if (m.entities.length && m.entities.length <= 400) diagrams[m.id] = diagramSvg(m, mainSubmodel(m), s.ui.prefs).svg;
  }
  await saveFile(`${safeName(s.doc.name)} - data dictionary.html`, generateReport(s.doc, diagrams), HTML_FILE);
}

/** Delete key. In a submodel it removes entities from that submodel only unless `fromModel`. */
export function deleteSelection(fromModel = false): void {
  const s = getState();
  const { selEntities, selRels } = s.ui;
  if (!selEntities.length && !selRels.length) return;
  const sub = activeSubmodel(s);
  updateModel((m) => {
    for (const id of selRels) deleteRelationship(m, id);
    if (!selEntities.length) return;
    if (sub.isMain || fromModel) {
      deleteEntities(m, selEntities);
    } else {
      const target = m.submodels.find((x) => x.id === sub.id);
      if (!target) return;
      const kill = new Set(selEntities);
      target.entityIds = target.entityIds.filter((id) => !kill.has(id));
      for (const id of selEntities) delete target.positions[id];
    }
  }, { selEntities: [], selRels: [] });
  if (!sub.isMain && !fromModel && selEntities.length) toast('Removed from this submodel only. Shift+Delete deletes from the model.');
}

export function selectAll(): void {
  const s = getState();
  setUI({ selEntities: submodelEntities(activeModel(s), activeSubmodel(s)).map((e) => e.id), selRels: [] });
}

export function duplicateSelection(): void {
  const s = getState();
  if (!s.ui.selEntities.length) return;
  let created: Id[] = [];
  updateModel((m) => {
    created = duplicateEntities(m, s.ui.submodelId, s.ui.selEntities);
  });
  setUI({ selEntities: created, selRels: [] });
}

export function nudgeSelection(dx: number, dy: number): void {
  const s = getState();
  if (!s.ui.selEntities.length) return;
  updateModel((m) => {
    const sub = m.submodels.find((x) => x.id === s.ui.submodelId);
    if (!sub) return;
    for (const id of s.ui.selEntities) {
      const p = sub.positions[id];
      if (p) sub.positions[id] = { x: p.x + dx, y: p.y + dy };
    }
  });
}

export function autoLayoutDiagram(): void {
  const s = getState();
  updateModel((m) => {
    const sub = m.submodels.find((x) => x.id === s.ui.submodelId) ?? mainSubmodel(m);
    const entities = submodelEntities(m, sub);
    const ids = new Set(entities.map((e) => e.id));
    const rels = m.relationships.filter((r) => ids.has(r.parentId) && ids.has(r.childId));
    const pos = layoutEntities(entities, rels, fkAttrIds(m), s.ui.prefs);
    for (const e of entities) sub.positions[e.id] = pos[e.id];
  });
  requestFit();
}

export function alignSelection(mode: 'left' | 'top'): void {
  const s = getState();
  const ids = s.ui.selEntities;
  if (ids.length < 2) return;
  updateModel((m) => {
    const sub = m.submodels.find((x) => x.id === s.ui.submodelId);
    if (!sub) return;
    const pts = ids.map((id) => sub.positions[id]).filter(Boolean);
    const v = Math.min(...pts.map((p) => (mode === 'left' ? p.x : p.y)));
    for (const id of ids) {
      const p = sub.positions[id];
      if (p) sub.positions[id] = mode === 'left' ? { x: v, y: p.y } : { x: p.x, y: v };
    }
  });
}

export function deleteModel(modelId: Id): void {
  const s = getState();
  if (s.doc.models.length <= 1) {
    toast('A document needs at least one model.');
    return;
  }
  const model = s.doc.models.find((m) => m.id === modelId);
  if (!model || !window.confirm(`Delete model "${model.name}"? This can be undone with Ctrl+Z.`)) return;
  updateDoc((d) => {
    d.models = d.models.filter((m) => m.id !== modelId);
  });
  requestFit();
}

export function deleteSubmodel(submodelId: Id): void {
  updateModel((m) => {
    m.submodels = m.submodels.filter((x) => x.isMain || x.id !== submodelId);
  });
  requestFit();
}
