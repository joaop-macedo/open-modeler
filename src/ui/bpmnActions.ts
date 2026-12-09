// Commands on process diagrams, shared by the editor canvas, the menus and the keyboard shortcuts.
import type { Id, ModelDocument, ProcessDiagram } from '../core/types';
import { BPMN_LIMITS } from '../core/types';
import {
  addNode, alignElements, bpmnXml, connect, copyElements, createProcessDiagram, decodeXml, deleteElementsDeep, diagramParents,
  distributeElements, importBpmn, moveElements, pasteElements, subProcessDiagram, type BpmnAlign, type BpmnClip,
} from '../core/bpmn';
import { getState, setUI, toast, updateDoc, type UIState } from '../state/store';
import { BPMN_FILE, openBytesFile, saveFile } from './files';

export const diagramOf = (doc: ModelDocument, id: Id | null): ProcessDiagram | undefined => (doc.processDiagrams ?? []).find((d) => d.id === id);

// Which sub-process holds each content diagram: worked out once per version of the diagram list.
const parentCache = new WeakMap<ProcessDiagram[], Map<Id, { diagramId: Id; nodeId: Id }>>();
const NO_PARENTS = new Map<Id, { diagramId: Id; nodeId: Id }>();
export function parentsOf(doc: ModelDocument): Map<Id, { diagramId: Id; nodeId: Id }> {
  const list = doc.processDiagrams;
  if (!list) return NO_PARENTS;
  let m = parentCache.get(list);
  if (!m) {
    m = diagramParents(doc);
    parentCache.set(list, m);
  }
  return m;
}

/** The process diagram shown in the workspace, if any. */
export const currentDiagram = (): ProcessDiagram | undefined => diagramOf(getState().doc, getState().ui.processId);

/** Applies an undoable change to one process diagram. */
export function editDiagram(id: Id, recipe: (d: ProcessDiagram, doc: ModelDocument) => void, uiPatch?: Partial<UIState>): void {
  updateDoc((doc) => {
    const d = doc.processDiagrams?.find((x) => x.id === id);
    if (d) recipe(d, doc);
  }, uiPatch);
}

/** Selected ids that still exist in the diagram. */
export function liveSelection(d: ProcessDiagram, sel: Id[]): Id[] {
  if (!sel.length) return sel;
  const ids = new Set<Id>();
  for (const n of d.nodes) ids.add(n.id);
  for (const f of d.flows) ids.add(f.id);
  for (const p of d.pools) ids.add(p.id);
  return sel.filter((x) => ids.has(x));
}

const withSelection = (): { d: ProcessDiagram; sel: Id[] } | null => {
  const d = currentDiagram();
  return d ? { d, sel: liveSelection(d, getState().ui.bpmnSel) } : null;
};

/** The editor canvas registers its view controls here so menus can reach them. */
export const processCanvas: { current: { zoomBy(f: number): void; fit(): void; actualSize(): void; zoomToSelection(): void } | null } = { current: null };

export function openProcessDiagram(id: Id): void {
  setUI({ processId: id, bpmnSel: [], dialog: null });
}

export function closeProcessDiagram(): void {
  setUI({ processId: null, bpmnSel: [] });
}

export function newProcessDiagram(): void {
  if ((getState().doc.processDiagrams ?? []).length >= BPMN_LIMITS.diagrams) {
    toast(`A document holds at most ${BPMN_LIMITS.diagrams} process diagrams.`);
    return;
  }
  let created = '';
  updateDoc((doc) => {
    const d = createProcessDiagram(doc, 'Process');
    const start = addNode(d, 'startEvent', { x: 120, y: 160 }, 'Start');
    const task = addNode(d, 'task', { x: 260, y: 160 }, 'Task');
    const end = addNode(d, 'endEvent', { x: 420, y: 160 }, 'End');
    connect(d, start.id, task.id);
    connect(d, task.id, end.id);
    created = d.id;
  });
  if (created) setUI({ processId: created, bpmnSel: [], dialog: { type: 'processDiagram', id: created } });
}

export function bpmnSelectAll(): void {
  const d = currentDiagram();
  if (d) setUI({ bpmnSel: [...d.nodes.map((n) => n.id), ...d.pools.map((p) => p.id)] });
}

export function bpmnDelete(): void {
  const cur = withSelection();
  if (!cur || !cur.sel.length) return;
  const ids = cur.sel;
  const withContent = cur.d.nodes.filter((n) => ids.includes(n.id) && n.childId).length;
  editDiagram(cur.d.id, (x, doc) => deleteElementsDeep(doc, x, ids), { bpmnSel: [] });
  if (withContent) toast(`Deleted ${withContent} sub-process(es) with their content diagrams. Ctrl+Z undoes.`);
}

/** Opens the diagram holding the content of a sub-process, creating it when needed. */
export function openSubProcess(diagramId: Id, nodeId: Id): void {
  let child: Id | undefined;
  updateDoc((doc) => {
    child = subProcessDiagram(doc, diagramId, nodeId);
  });
  if (child) setUI({ processId: child, bpmnSel: [], dialog: null });
  else toast(`The sub-process content cannot be created: the document is at its limit of ${BPMN_LIMITS.diagrams} diagrams or ${BPMN_LIMITS.depth} levels.`);
}

export function bpmnNudge(dx: number, dy: number): void {
  const cur = withSelection();
  if (!cur || !cur.sel.length) return;
  const ids = cur.sel;
  editDiagram(cur.d.id, (x) => moveElements(x, ids, dx, dy));
}

export function bpmnAlign(mode: BpmnAlign): void {
  const cur = withSelection();
  if (!cur) return;
  const ids = cur.sel;
  editDiagram(cur.d.id, (x) => alignElements(x, ids, mode));
}

export function bpmnDistribute(axis: 'h' | 'v'): void {
  const cur = withSelection();
  if (!cur) return;
  const ids = cur.sel;
  editDiagram(cur.d.id, (x) => distributeElements(x, ids, axis));
}

// In-memory clipboard for process elements (the system clipboard holds data model entities).
let clipboard: BpmnClip | null = null;
let pastes = 0;

export const hasBpmnClipboard = (): boolean => !!clipboard && clipboard.nodes.length + clipboard.pools.length > 0;

export function bpmnCopy(): boolean {
  const cur = withSelection();
  if (!cur || !cur.sel.length) return false;
  const clip = copyElements(getState().doc, cur.d, cur.sel);
  if (!clip.nodes.length && !clip.pools.length) return false;
  clipboard = clip;
  pastes = 0;
  return true;
}

export function bpmnCut(): void {
  if (bpmnCopy()) bpmnDelete();
}

function pasteClip(clip: BpmnClip, offset: number): void {
  const d = currentDiagram();
  if (!d) return;
  let res: { ids: Id[]; note?: string } = { ids: [] };
  editDiagram(d.id, (x, doc) => {
    res = pasteElements(doc, x, clip, offset, offset);
  });
  if (res.note) toast(res.note);
  if (res.ids.length) setUI({ bpmnSel: res.ids });
}

export function bpmnPaste(): void {
  if (!clipboard) {
    toast('Nothing to paste: copy process elements first.');
    return;
  }
  pastes++;
  pasteClip(clipboard, 20 * pastes);
}

export function bpmnDuplicate(): void {
  const cur = withSelection();
  if (!cur || !cur.sel.length) return;
  pasteClip(copyElements(getState().doc, cur.d, cur.sel), 20);
}

const safeName = (s: string): string => s.replace(/[^\w .-]+/g, '_').trim() || 'process';

/** Saves one diagram as a BPMN 2.0 XML file (with diagram interchange). */
export async function exportBpmn(id?: Id): Promise<void> {
  const s = getState();
  const d = diagramOf(s.doc, id ?? s.ui.processId);
  if (!d) {
    toast('Open a process diagram first.');
    return;
  }
  try {
    const name = await saveFile(`${safeName(d.name)}.bpmn`, bpmnXml(s.doc, d), BPMN_FILE);
    if (name) toast(`Saved ${name}`);
  } catch (err) {
    toast(`BPMN export failed: ${(err as Error).message}`);
  }
}

/** Reads a BPMN 2.0 file written by Open Modeler or another BPMN tool into a new process diagram. */
export async function importBpmnFile(): Promise<void> {
  let file: { name: string; text: string } | null = null;
  try {
    const picked = await openBytesFile(BPMN_FILE);
    if (picked) file = { name: picked.name, text: decodeXml(picked.bytes) };
  } catch (err) {
    toast(`Could not open file: ${(err as Error).message}`);
    return;
  }
  if (!file) return;
  const stem = file.name.replace(/\.[^.]+$/, '') || 'Imported process';
  let created: Id | null = null;
  let notes: string[] = [];
  let diagrams = 0;
  try {
    updateDoc((doc) => {
      const res = importBpmn(doc, file!.text, stem);
      created = res.diagram.id;
      notes = res.notes;
      diagrams = res.diagrams.length;
    });
  } catch (err) {
    toast(`Could not import ${file.name}: ${(err as Error).message}`);
    return;
  }
  if (!created) return;
  setUI({ processId: created, bpmnSel: [], dialog: null });
  const extra = diagrams > 1 ? ` ${diagrams - 1} sub-process content diagram(s).` : '';
  toast(`Imported ${file.name}.${extra}${notes.length ? ` ${notes.slice(0, 2).join(' ')}${notes.length > 2 ? ` (+${notes.length - 2} more notes)` : ''}` : ''}`);
}
