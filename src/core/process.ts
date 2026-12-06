// Business processes and the CRUD matrix: which process creates, reads, updates or deletes
// which entity. The gaps it shows (data nobody creates, data nobody reads) are classic
// analysis findings.
import type { BusinessProcess, DataModel, Id, ModelDocument } from './types';
import { csvCell } from './exporters';
import { uid, uniqueName } from './util';

export const CRUD_LETTERS = ['C', 'R', 'U', 'D'] as const;
export const normalizeOps = (ops: string): string => CRUD_LETTERS.filter((l) => ops.toUpperCase().includes(l)).join('');

export function addProcess(doc: ModelDocument, name = 'Process'): BusinessProcess {
  const process: BusinessProcess = { id: uid(), name: uniqueName(name, (doc.processes ?? []).map((p) => p.name), ' '), usage: [] };
  (doc.processes ??= []).push(process);
  return process;
}

export function deleteProcess(doc: ModelDocument, id: Id): void {
  doc.processes = (doc.processes ?? []).filter((p) => p.id !== id);
  if (!doc.processes.length) delete doc.processes;
  for (const d of doc.processDiagrams ?? []) for (const n of d.nodes) if (n.processId === id) delete n.processId;
}

export const cellOps = (process: BusinessProcess, modelId: Id, entityId: Id): string =>
  process.usage.find((u) => u.modelId === modelId && u.entityId === entityId)?.ops ?? '';

/** Sets the letters of one cell. An empty string clears it. */
export function setCell(process: BusinessProcess, modelId: Id, entityId: Id, ops: string): void {
  const clean = normalizeOps(ops);
  const i = process.usage.findIndex((u) => u.modelId === modelId && u.entityId === entityId);
  if (!clean) {
    if (i >= 0) process.usage.splice(i, 1);
  } else if (i >= 0) process.usage[i].ops = clean;
  else process.usage.push({ modelId, entityId, ops: clean });
}

/** Flips one letter of a cell. */
export function toggleCell(process: BusinessProcess, modelId: Id, entityId: Id, letter: string): void {
  const now = cellOps(process, modelId, entityId);
  setCell(process, modelId, entityId, now.includes(letter) ? now.replace(letter, '') : now + letter);
}

export interface CrudGap {
  entityId?: Id;
  processId?: Id;
  message: string;
}

/** Findings of the matrix for one model. Empty when the document has no processes. */
export function crudGaps(doc: ModelDocument, model: DataModel): CrudGap[] {
  const processes = doc.processes ?? [];
  if (!processes.length) return [];
  const gaps: CrudGap[] = [];
  for (const e of model.entities) {
    if (e.kind !== 'table') continue;
    const all = processes.map((p) => cellOps(p, model.id, e.id)).join('');
    if (!all) gaps.push({ entityId: e.id, message: `${e.name} is not used by any process.` });
    else {
      if (!all.includes('C')) gaps.push({ entityId: e.id, message: `${e.name} is never created by any process.` });
      if (!all.includes('R')) gaps.push({ entityId: e.id, message: `${e.name} is never read by any process.` });
    }
  }
  for (const p of processes) {
    if (!p.usage.some((u) => u.modelId === model.id && model.entities.some((e) => e.id === u.entityId))) {
      gaps.push({ processId: p.id, message: `Process ${p.name} uses no entity of this model.` });
    }
  }
  return gaps;
}

/** The matrix as CSV: one row per process, one column per entity. */
export function crudCsv(doc: ModelDocument, model: DataModel): string {
  const entities = model.entities.filter((e) => e.kind === 'table');
  const rows = [['Process', 'Description', ...entities.map((e) => e.name)]];
  for (const p of doc.processes ?? []) rows.push([p.name, p.description ?? '', ...entities.map((e) => cellOps(p, model.id, e.id))]);
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Removes usage rows that point at entities that no longer exist. */
export function pruneProcesses(doc: ModelDocument): void {
  for (const p of doc.processes ?? []) {
    p.usage = p.usage.filter((u) => doc.models.find((m) => m.id === u.modelId)?.entities.some((e) => e.id === u.entityId));
  }
  // Data objects and stores of process diagrams that pointed at deleted entities.
  const keys = new Set(doc.models.flatMap((m) => m.entities.map((e) => `${m.id}|${e.id}`)));
  for (const d of doc.processDiagrams ?? []) {
    for (const n of d.nodes) {
      if (!n.entities) continue;
      n.entities = n.entities.filter((r) => keys.has(`${r.modelId}|${r.entityId}`));
      if (!n.entities.length) delete n.entities;
    }
  }
}
