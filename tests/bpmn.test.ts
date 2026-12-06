// BPMN 2.0 process diagrams: editing rules, checks, the CRUD matrix link, file loading, and BPMN XML
// in both directions. Exported files are checked by bpmn-moddle (the parser behind bpmn.io and
// Camunda Modeler) here, and against the OMG XML Schema by scripts/check_exports.py.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { BpmnModdle } from 'bpmn-moddle';
import type { BpmnNode, BpmnNodeKind, ModelDocument, ProcessDiagram } from '../src/core/types';
import { BPMN_LIMITS, BPMN_NODE_KINDS } from '../src/core/types';
import { addEntity, createDocument, mainSubmodel } from '../src/core/model';
import { addProcess, cellOps, deleteProcess, pruneProcesses } from '../src/core/process';
import { parseDocument, serializeDocument } from '../src/core/io';
import { createSampleDocument } from '../src/core/sample';
import { generateReport } from '../src/core/report';
import { generateDocx } from '../src/core/docx';
import { clipPolyline, processSvg } from '../src/ui/BpmnDraw';
import {
  addNode, addPool, alignElements, bpmnIssues, bpmnIssuesDeep, bpmnXml, BPMN_META, connect, copyElements, createProcessDiagram,
  crudFromDiagram, decodeXml, deleteElements, deleteElementsDeep, deleteProcessDiagram, diagramParents, diagramTree,
  distributeElements, flowRoute, importBpmn, laneOfNode, moveElements, parseXml, pasteElements, processActivities,
  processDiagramsInOrder, resizePool, setDefaultFlow, setLanes, subProcessDiagram,
} from '../src/core/bpmn';

const OUT = new URL('./out/bpmn/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const moddle = new BpmnModdle();

async function moddleRead(xml: string): Promise<{ root: any; warnings: string[] }> {
  const { rootElement, warnings } = await moddle.fromXML(xml);
  return { root: rootElement, warnings: warnings.map((w: { message: string }) => w.message) };
}

/** A document with a logical model holding ORDER and LINE. */
function fixture() {
  const doc = createDocument('Test');
  const model = doc.models[0];
  const order = addEntity(model, mainSubmodel(model).id, { x: 0, y: 0 }, 'table', 'ORDER');
  const line = addEntity(model, mainSubmodel(model).id, { x: 200, y: 0 }, 'table', 'LINE');
  const d = createProcessDiagram(doc, 'P');
  return { doc, model, order, line, d };
}

const at = (x: number, y: number) => ({ x, y });

describe('connecting elements follows BPMN', () => {
  it('infers the kind of flow and refuses what BPMN forbids', () => {
    const { d } = fixture();
    const start = addNode(d, 'startEvent', at(100, 100));
    const task = addNode(d, 'task', at(250, 100));
    const gw = addNode(d, 'exclusiveGateway', at(400, 100));
    const end = addNode(d, 'endEvent', at(550, 100));
    const data = addNode(d, 'dataObject', at(250, 250));
    const store = addNode(d, 'dataStore', at(400, 250));
    const note = addNode(d, 'annotation', at(250, 20));
    const throwing = addNode(d, 'intermediateEvent', at(700, 100));
    throwing.throwing = true;
    const catching = addNode(d, 'intermediateEvent', at(700, 250));

    expect(connect(d, start.id, task.id).flow?.kind).toBe('sequence');
    expect(connect(d, task.id, start.id).note).toMatch(/start event has no incoming/);
    expect(connect(d, end.id, task.id).note).toMatch(/end event has no outgoing/);
    expect(connect(d, task.id, task.id).note).toMatch(/two different elements/);
    expect(connect(d, start.id, task.id).note).toMatch(/already connected/);
    const read = connect(d, data.id, task.id).flow!;
    expect([read.kind, read.crud]).toEqual(['data', 'R']);
    const write = connect(d, task.id, store.id).flow!;
    expect([write.kind, write.crud]).toEqual(['data', 'U']);
    expect(connect(d, data.id, store.id).note).toMatch(/not to other data/);
    expect(connect(d, data.id, gw.id).note).toMatch(/not to gateways/);
    expect(connect(d, data.id, catching.id).note).toMatch(/Only throwing events/);
    expect(connect(d, throwing.id, data.id).note).toMatch(/Only catching events/);
    expect(connect(d, data.id, throwing.id).flow?.kind).toBe('data');
    expect(connect(d, catching.id, data.id).flow?.kind).toBe('data');
    expect(connect(d, note.id, gw.id).flow?.kind).toBe('association');
  });

  it('uses message flows between pools and refuses them inside one pool', () => {
    const { d } = fixture();
    const a = addPool(d, at(0, 0), 'Customer');
    const b = addPool(d, at(0, 300), 'Supplier');
    const ta = addNode(d, 'task', at(200, 100));
    const tb = addNode(d, 'task', at(200, 400));
    const ga = addNode(d, 'parallelGateway', at(400, 100));
    const outside = addNode(d, 'task', at(200, 700));
    expect(connect(d, ta.id, tb.id).flow?.kind).toBe('message');
    expect(connect(d, ga.id, tb.id).note).toMatch(/not gateways/);
    expect(connect(d, a.id, b.id).flow?.kind).toBe('message');
    expect(connect(d, a.id, tb.id).flow?.kind).toBe('message');
    expect(connect(d, a.id, ta.id).note).toMatch(/two different pools/);
    expect(connect(d, outside.id, a.id).note).toMatch(/two different pools/);
    expect(connect(d, ga.id, b.id).note).toMatch(/pools, events and activities/);
    // Inside one pool: a sequence flow.
    expect(connect(d, ta.id, ga.id).flow?.kind).toBe('sequence');
  });

  it('routes flows orthogonally and message flows to a pool vertically', () => {
    const { d } = fixture();
    const a = addNode(d, 'task', at(100, 100));
    const b = addNode(d, 'task', at(400, 100));
    const c = addNode(d, 'task', at(400, 300));
    const pool = addPool(d, at(0, 500), 'Partner');
    const f1 = connect(d, a.id, b.id).flow!;
    expect(flowRoute(d, f1)).toEqual([{ x: a.x + a.w, y: 100 }, { x: b.x, y: 100 }]);
    const f2 = connect(d, a.id, c.id).flow!;
    const r2 = flowRoute(d, f2);
    expect(r2).toHaveLength(4);
    expect(r2[1].y).toBe(r2[0].y);
    expect(r2[2].x).toBe(r2[1].x);
    // c is outside every pool and the pool is below: a message flow straight down.
    const f3 = { id: 'm', kind: 'message' as const, sourceId: c.id, targetId: pool.id };
    const r3 = flowRoute(d, f3);
    expect(r3[0].x).toBe(r3[1].x);
    expect(r3[1].y).toBe(pool.y);
  });
});

describe('checks', () => {
  it('finds missing start and end events and dangling elements', () => {
    const { doc, d } = fixture();
    const t = addNode(d, 'task', at(100, 100), '');
    const msgs = bpmnIssues(doc, d).map((i) => `${i.severity}: ${i.message}`);
    expect(msgs).toContain('warning: Process "P" has no start event.');
    expect(msgs).toContain('warning: Process "P" has no end event.');
    expect(msgs.some((m) => m.startsWith('warning: Task has no incoming'))).toBe(true);
    expect(msgs).toContain('info: An activity has no name.');
    t.name = 'Do it';
    const s = addNode(d, 'startEvent', at(0, 100));
    const e = addNode(d, 'endEvent', at(300, 100));
    connect(d, s.id, t.id);
    connect(d, t.id, e.id);
    expect(bpmnIssues(doc, d)).toEqual([]);
    // Flows written by hand (or by a hostile file) that BPMN forbids.
    d.flows.push({ id: 'x1', kind: 'sequence', sourceId: e.id, targetId: s.id });
    const after = bpmnIssues(doc, d).map((i) => i.message);
    expect(after.some((m) => /has an incoming sequence flow/.test(m))).toBe(true);
    expect(after.some((m) => /has an outgoing sequence flow/.test(m))).toBe(true);
  });

  it('checks gateways, defaults, pools and data links', () => {
    const { doc, d } = fixture();
    const p1 = addPool(d, at(0, 0), 'A');
    addPool(d, at(0, 300), 'B');
    const s = addNode(d, 'startEvent', at(80, 100));
    const gw = addNode(d, 'exclusiveGateway', at(200, 100));
    const t1 = addNode(d, 'task', at(350, 60), 'One');
    const t2 = addNode(d, 'task', at(350, 180), 'Two');
    const e = addNode(d, 'endEvent', at(500, 100));
    const other = addNode(d, 'task', at(350, 400), 'Elsewhere');
    addNode(d, 'task', at(350, 800), 'Lost');
    connect(d, s.id, gw.id);
    const f1 = connect(d, gw.id, t1.id).flow!;
    const f2 = connect(d, gw.id, t2.id).flow!;
    connect(d, t1.id, e.id);
    connect(d, t2.id, e.id);
    let msgs = bpmnIssues(doc, d).map((i) => i.message);
    expect(msgs.filter((m) => /has no condition and is not the default/.test(m))).toHaveLength(2);
    expect(msgs).toContain('Task "Lost" lies outside every pool: move it into a pool.');
    f1.condition = 'x > 1';
    setDefaultFlow(d, f2.id, true);
    msgs = bpmnIssues(doc, d).map((i) => i.message);
    expect(msgs.some((m) => /has no condition/.test(m))).toBe(false);
    // Two defaults out of one node.
    f1.isDefault = true;
    expect(bpmnIssues(doc, d).some((i) => i.severity === 'error' && /2 default flows/.test(i.message))).toBe(true);
    delete f1.isDefault;
    // A sequence flow across pools, a message flow inside one.
    d.flows.push({ id: 'cross', kind: 'sequence', sourceId: t1.id, targetId: other.id });
    d.flows.push({ id: 'inside', kind: 'message', sourceId: t1.id, targetId: t2.id });
    msgs = bpmnIssues(doc, d).map((i) => i.message);
    expect(msgs).toContain('A sequence flow crosses from pool "A" to pool "B"; use a message flow.');
    expect(msgs).toContain('A message flow stays inside pool "A"; use a sequence flow.');
    // Parallel gateway conditions are ignored; event-based gateways lead to catching events.
    gw.kind = 'parallelGateway';
    expect(bpmnIssues(doc, d).some((i) => /are ignored/.test(i.message))).toBe(true);
    gw.kind = 'eventBasedGateway';
    expect(bpmnIssues(doc, d).filter((i) => /must lead to catching intermediate events/.test(i.message))).toHaveLength(2);
    // Data not linked to an entity; activity using data without a business process.
    const data = addNode(d, 'dataStore', at(500, 250), 'DB');
    connect(d, t1.id, data.id);
    msgs = bpmnIssues(doc, d).map((i) => i.message);
    expect(msgs).toContain('Data store "DB" is not linked to an entity of a data model.');
    expect(msgs.some((m) => /"One" uses data but is not linked to a business process/.test(m))).toBe(true);
    expect(p1.name).toBe('A');
  });

  it('reports flows BPMN does not allow and leaves them out of the XML', async () => {
    const { doc, d } = fixture();
    const g = addNode(d, 'exclusiveGateway', at(100, 100));
    const data = addNode(d, 'dataObject', at(300, 100));
    d.flows.push({ id: 'bad', kind: 'data', sourceId: g.id, targetId: data.id, crud: 'U' });
    expect(bpmnIssues(doc, d).some((i) => i.elementId === 'bad' && /not allowed here/.test(i.message))).toBe(true);
    const xml = bpmnXml(doc, d);
    expect(xml).not.toContain('bad');
    expect((await moddleRead(xml)).warnings).toEqual([]);
  });
});

describe('editing', () => {
  it('keeps lane heights equal to the pool height', () => {
    const { d } = fixture();
    const pool = addPool(d, at(0, 0), 'Org');
    setLanes(pool, [{ name: 'Sales', h: 100 }, { name: 'Ops', h: 300 }, { name: '', h: 5 }]);
    expect(pool.lanes.map((l) => l.name)).toEqual(['Sales', 'Ops', '']);
    expect(pool.lanes.reduce((s, l) => s + l.h, 0)).toBe(pool.h);
    resizePool(pool, 1200, 600);
    expect(pool.lanes.reduce((s, l) => s + l.h, 0)).toBe(pool.h);
    expect(pool.h).toBe(600);
    const t = addNode(d, 'task', at(300, 30));
    expect(laneOfNode(d, t)?.lane.name).toBe('Sales');
  });

  it('moves a pool with its contents and deletes flows with their ends', () => {
    const { d } = fixture();
    const pool = addPool(d, at(0, 0), 'Org');
    const a = addNode(d, 'task', at(200, 100));
    const b = addNode(d, 'task', at(200, 600));
    const f = connect(d, a.id, b.id).flow!;
    moveElements(d, [pool.id], 100, 50);
    expect([pool.x, pool.y, a.x, b.x]).toEqual([100, 50, 250, 150]); // a moved with the pool, b is outside it
    deleteElements(d, [pool.id]);
    expect(d.nodes).toHaveLength(2);
    deleteElements(d, [a.id]);
    expect(d.flows.find((x) => x.id === f.id)).toBeUndefined();
  });

  it('copies and pastes with new ids, keeping links that exist', () => {
    const { doc, order, d } = fixture();
    const proc = addProcess(doc, 'Take order');
    const t = addNode(d, 'task', at(100, 100), 'Check');
    t.processId = proc.id;
    const data = addNode(d, 'dataStore', at(300, 100), 'DB');
    data.entities = [{ modelId: doc.models[0].id, entityId: order.id }];
    connect(d, t.id, data.id);
    const clip = copyElements(doc, d, [t.id, data.id]);
    const res = pasteElements(doc, d, clip, 20, 20);
    expect(res.ids).toHaveLength(2);
    expect(d.nodes).toHaveLength(4);
    expect(d.flows).toHaveLength(2);
    const copy = d.nodes.find((n) => n.id === res.ids[0])!;
    expect(copy.processId).toBe(proc.id);
    expect(copy.x).toBe(t.x + 20);
    // Into another document: links that do not exist there are dropped.
    const other = createProcessDiagram(createDocument('Other'), 'Q');
    const doc2 = createDocument('Other');
    pasteElements(doc2, other, clip, 0, 0);
    expect(other.nodes.every((n) => !n.processId && !n.entities)).toBe(true);
  });

  it('aligns and distributes nodes', () => {
    const { d } = fixture();
    const a = addNode(d, 'task', at(100, 100));
    const b = addNode(d, 'task', at(300, 160));
    const c = addNode(d, 'task', at(800, 130));
    alignElements(d, [a.id, b.id, c.id], 'top');
    expect(new Set([a.y, b.y, c.y]).size).toBe(1);
    distributeElements(d, [a.id, b.id, c.id], 'h');
    expect(b.x + b.w / 2 - (a.x + a.w / 2)).toBeCloseTo(c.x + c.w / 2 - (b.x + b.w / 2), 5);
  });
});

describe('CRUD matrix', () => {
  it('adds the letters of data associations and never removes any', () => {
    const { doc, order, line, d } = fixture();
    const mid = doc.models[0].id;
    const take = addProcess(doc, 'Take order');
    const check = addNode(d, 'task', at(100, 100), 'Check');
    const unlinked = addNode(d, 'task', at(100, 300), 'Loose');
    check.processId = take.id;
    const db = addNode(d, 'dataStore', at(300, 100), 'DB');
    db.entities = [{ modelId: mid, entityId: order.id }, { modelId: mid, entityId: line.id }];
    connect(d, db.id, check.id); // R
    connect(d, check.id, db.id).flow!.crud = 'CU';
    connect(d, unlinked.id, db.id);
    take.usage.push({ modelId: mid, entityId: order.id, ops: 'D' });
    const res = crudFromDiagram(doc, d);
    expect(res.cells).toBe(2);
    expect(res.unlinked).toEqual(['Loose']);
    expect(cellOps(take, mid, order.id)).toBe('CRUD');
    expect(cellOps(take, mid, line.id)).toBe('CRU');
    expect(crudFromDiagram(doc, d).cells).toBe(0);
  });

  it('counts the contents of sub-processes', () => {
    const { doc, order, d } = fixture();
    const sub = addNode(d, 'subProcess', at(100, 100), 'Fulfil');
    const childId = subProcessDiagram(doc, d.id, sub.id)!;
    const child = doc.processDiagrams!.find((x) => x.id === childId)!;
    const proc = addProcess(doc, 'Ship');
    const t = addNode(child, 'task', at(500, 100), 'Pack');
    t.processId = proc.id;
    const db = addNode(child, 'dataStore', at(700, 100), 'DB');
    db.entities = [{ modelId: doc.models[0].id, entityId: order.id }];
    connect(child, t.id, db.id);
    expect(crudFromDiagram(doc, d, false).cells).toBe(0);
    expect(crudFromDiagram(doc, d).cells).toBe(1);
    expect(cellOps(proc, doc.models[0].id, order.id)).toBe('U');
  });

  it('forgets links to deleted processes and entities', () => {
    const { doc, model, order, d } = fixture();
    const proc = addProcess(doc, 'Take order');
    const t = addNode(d, 'task', at(100, 100));
    t.processId = proc.id;
    const db = addNode(d, 'dataStore', at(300, 100));
    db.entities = [{ modelId: model.id, entityId: order.id }];
    deleteProcess(doc, proc.id);
    expect(t.processId).toBeUndefined();
    model.entities = model.entities.filter((e) => e.id !== order.id);
    pruneProcesses(doc);
    expect(db.entities).toBeUndefined();
  });
});

describe('sub-processes', () => {
  it('creates content on demand, nests it in the XML and reads it back', async () => {
    const { doc, d } = fixture();
    const s = addNode(d, 'startEvent', at(50, 100), 'Go');
    const sub = addNode(d, 'subProcess', at(200, 100), 'Handle');
    const e = addNode(d, 'endEvent', at(350, 100), 'Done');
    connect(d, s.id, sub.id);
    connect(d, sub.id, e.id);
    const childId = subProcessDiagram(doc, d.id, sub.id)!;
    expect(subProcessDiagram(doc, d.id, sub.id)).toBe(childId);
    const child = doc.processDiagrams!.find((x) => x.id === childId)!;
    expect(child.name).toBe('Handle');
    expect(child.nodes.map((n) => n.kind)).toEqual(['startEvent', 'endEvent']);
    const deeper = addNode(child, 'subProcess', at(200, 300), 'Deeper');
    const grandId = subProcessDiagram(doc, child.id, deeper.id)!;
    expect(diagramTree(doc, d.id).map((x) => x.id)).toEqual([d.id, childId, grandId]);
    expect(diagramParents(doc).get(grandId)).toEqual({ diagramId: childId, nodeId: deeper.id });
    expect(processDiagramsInOrder(doc).map((x) => x.id)).toEqual([d.id, childId, grandId]);

    const xml = bpmnXml(doc, d);
    writeFileSync(new URL('subprocess.bpmn', OUT), xml);
    const { root, warnings } = await moddleRead(xml);
    expect(warnings).toEqual([]);
    expect(root.diagrams).toHaveLength(3);
    const proc = root.rootElements.find((r: any) => r.$type === 'bpmn:Process');
    const subEl = proc.flowElements.find((f: any) => f.$type === 'bpmn:SubProcess');
    expect(subEl.flowElements.map((f: any) => f.$type)).toEqual(['bpmn:StartEvent', 'bpmn:EndEvent', 'bpmn:SubProcess', 'bpmn:SequenceFlow']);
    expect(root.diagrams[1].plane.bpmnElement.id).toBe(subEl.id);

    const doc2 = createDocument('Copy');
    const res = importBpmn(doc2, xml, 'x');
    expect(res.diagrams.map((x) => x.name)).toEqual(['P', 'Handle', 'Deeper']);
    const sub2 = res.diagram.nodes.find((n) => n.kind === 'subProcess')!;
    expect(sub2.childId).toBe(res.diagrams[1].id);
    expect(res.diagrams[1].nodes.find((n) => n.kind === 'subProcess')!.childId).toBe(res.diagrams[2].id);
    expect(res.notes).toEqual([]);
  });

  it('copies content with a copied sub-process and deletes it with the sub-process', () => {
    const { doc, d } = fixture();
    const sub = addNode(d, 'subProcess', at(200, 100), 'Handle');
    const childId = subProcessDiagram(doc, d.id, sub.id)!;
    const res = pasteElements(doc, d, copyElements(doc, d, [sub.id]), 0, 200);
    const copy = d.nodes.find((n) => n.id === res.ids[0])!;
    expect(copy.childId).toBeTruthy();
    expect(copy.childId).not.toBe(childId);
    expect(doc.processDiagrams).toHaveLength(3);
    deleteElementsDeep(doc, d, [sub.id]);
    expect(doc.processDiagrams!.map((x) => x.id)).toEqual([d.id, copy.childId]);
    deleteProcessDiagram(doc, d.id);
    expect(doc.processDiagrams).toBeUndefined();
  });

  it('marks issues of contents with their diagram', () => {
    const { doc, d } = fixture();
    const sub = addNode(d, 'subProcess', at(200, 100), 'Handle');
    const childId = subProcessDiagram(doc, d.id, sub.id)!;
    const child = doc.processDiagrams!.find((x) => x.id === childId)!;
    child.flows = [];
    const deep = bpmnIssuesDeep(doc, d).filter((i) => i.diagramId === childId);
    expect(deep.length).toBeGreaterThan(0);
    expect(deep[0].message.startsWith('Handle: ')).toBe(true);
    addPool(child, at(0, 0), 'Not here');
    expect(bpmnIssues(doc, child).some((i) => /pools and message flows are not written/.test(i.message))).toBe(true);
  });
});

describe('the .dmj file', () => {
  it('keeps every part of a diagram', () => {
    const doc = createSampleDocument();
    const back = parseDocument(serializeDocument(doc));
    expect(back.processDiagrams).toEqual(doc.processDiagrams);
  });

  it('repairs or drops what a hostile file puts in', () => {
    const doc = createSampleDocument();
    const raw = JSON.parse(serializeDocument(doc));
    const d = raw.processDiagrams[0];
    const sub = d.nodes.find((n: BpmnNode) => n.kind === 'subProcess');
    const task = d.nodes.find((n: BpmnNode) => n.kind === 'userTask');
    task.eventDef = 'timer'; // only events have triggers
    task.childId = raw.processDiagrams[1].id; // only sub-processes have content
    task.entities = [{ modelId: raw.models[0].id, entityId: raw.models[0].entities[0].id }]; // only data holds entities
    task.processId = 'nope';
    task.x = 'NaN';
    d.nodes.push({ id: d.nodes[0].id, kind: 'task', name: 'dup', x: 0, y: 0, w: 100, h: 80 }); // duplicate id
    d.nodes.push({ id: 'k', kind: 'rocket', name: 'x', x: 0, y: 0, w: 10, h: 10 });
    d.flows.push({ id: 'f1', kind: 'sequence', sourceId: 'missing', targetId: task.id });
    d.flows.push({ id: 'f2', kind: 'sequence', sourceId: task.id, targetId: task.id });
    d.flows.push({ id: 'f3', kind: 'teleport', sourceId: task.id, targetId: sub.id });
    const out = d.flows.find((f: { sourceId: string; kind: string }) => f.kind === 'sequence' && f.sourceId === d.nodes.find((n: BpmnNode) => n.kind === 'exclusiveGateway').id);
    out.isDefault = true; // a second default out of the gateway
    out.condition = 'x';
    d.pools[1].lanes[0].h = 1e9;
    // Content links that loop: the sub-process content's own sub-process points back up.
    raw.processDiagrams[1].nodes.push({ id: 'loop', kind: 'subProcess', name: 'Loop', x: 0, y: 0, w: 120, h: 90, childId: d.id });
    const back = parseDocument(JSON.stringify(raw));
    const bd = back.processDiagrams![0];
    const bt = bd.nodes.find((n) => n.name === 'Check order')!;
    expect(bt.eventDef).toBeUndefined();
    expect(bt.childId).toBeUndefined();
    expect(bt.entities).toBeUndefined();
    expect(bt.processId).toBeUndefined();
    expect(bt.x).toBe(0);
    expect(new Set(bd.nodes.map((n) => n.id)).size).toBe(bd.nodes.length);
    expect(bd.nodes.some((n) => n.name === 'x')).toBe(false);
    expect(bd.flows.some((f) => ['f1', 'f2', 'f3'].includes(f.id))).toBe(false);
    const gw = bd.nodes.find((n) => n.kind === 'exclusiveGateway')!;
    expect(bd.flows.filter((f) => f.sourceId === gw.id && f.isDefault)).toHaveLength(1);
    expect(bd.flows.every((f) => !(f.isDefault && f.condition))).toBe(true);
    expect(bd.pools[1].lanes.reduce((s, l) => s + l.h, 0)).toBe(bd.pools[1].h);
    // One of the two links of the loop is cut; the sample's own link survives.
    const links = back.processDiagrams!.flatMap((x) => x.nodes.filter((n) => n.childId).map((n) => n.name));
    expect(links).toEqual(['Pick and pack']);
  });
});

describe('BPMN 2.0 XML', () => {
  it('writes the sample as BPMN that bpmn-moddle reads without warnings', async () => {
    const doc = createSampleDocument();
    const d = doc.processDiagrams![0];
    expect(bpmnIssues(doc, d).filter((i) => i.severity !== 'info')).toEqual([]);
    const xml = bpmnXml(doc, d);
    writeFileSync(new URL('order_to_cash.bpmn', OUT), xml);
    const { root, warnings } = await moddleRead(xml);
    expect(warnings).toEqual([]);
    const collab = root.rootElements.find((r: any) => r.$type === 'bpmn:Collaboration');
    expect(collab.participants.map((p: any) => p.name)).toEqual(['Customer', 'Sales Company']);
    expect(collab.messageFlows).toHaveLength(3);
    const procs = root.rootElements.filter((r: any) => r.$type === 'bpmn:Process');
    const sales = procs.find((p: any) => p.name === 'Sales Company');
    expect(sales.laneSets[0].lanes.map((l: any) => [l.name, l.flowNodeRef.length])).toEqual([['Sales Desk', 5], ['Warehouse', 3]]);
    const gw = sales.flowElements.find((f: any) => f.$type === 'bpmn:ExclusiveGateway');
    expect(gw.default.name).toBe('Out of stock');
    const yes = sales.flowElements.find((f: any) => f.name === 'In stock');
    expect(yes.conditionExpression.body).toBe('all lines in stock');
    const check = sales.flowElements.find((f: any) => f.name === 'Check order');
    expect(check.$type).toBe('bpmn:UserTask');
    expect(check.dataInputAssociations).toHaveLength(1);
    expect(check.dataInputAssociations[0].sourceRef[0].$type).toBe('bpmn:DataStoreReference');
    // Diagram interchange: every shape and edge points at an element.
    const plane = root.diagrams[0].plane;
    expect(plane.planeElement.every((e: any) => e.bpmnElement)).toBe(true);
    expect(root.diagrams).toHaveLength(2);
  });

  it('round-trips through its own import, links and all', () => {
    const doc = createSampleDocument();
    const d = doc.processDiagrams![0];
    const take = addProcess(doc, 'Take order');
    d.nodes.find((n) => n.name === 'Check order')!.processId = take.id;
    d.nodes.find((n) => n.name === 'Received' || n.name === 'Order received')!.documentation = 'Arrives by mail & <EDI>';
    const xml = bpmnXml(doc, d);
    const res = importBpmn(doc, xml, 'x');
    const a = res.diagram;
    expect(res.notes).toEqual([]);
    expect(a.name).toBe('Order to Cash 2');
    expect(a.documentation).toBe(d.documentation);
    const shape = (x: ProcessDiagram) => x.nodes.map((n) => [n.kind, n.name, n.x, n.y, n.w, n.h, n.eventDef ?? '', !!n.throwing, n.processId ?? '', JSON.stringify(n.entities ?? []), n.documentation ?? '']).sort();
    expect(shape(a)).toEqual(shape(d));
    const flows = (x: ProcessDiagram) => {
      const name = new Map(x.nodes.map((n) => [n.id, n.name]));
      for (const p of x.pools) name.set(p.id, p.name);
      return x.flows.map((f) => [f.kind, name.get(f.sourceId), name.get(f.targetId), f.name ?? '', f.condition ?? '', !!f.isDefault, f.crud ?? '']).sort();
    };
    expect(flows(a)).toEqual(flows(d));
    expect(a.pools.map((p) => [p.name, p.x, p.y, p.w, p.h, p.lanes.map((l) => [l.name, l.h])])).toEqual(d.pools.map((p) => [p.name, p.x, p.y, p.w, p.h, p.lanes.map((l) => [l.name, l.h])]));
    // The sub-process content came along as a second diagram.
    expect(res.diagrams).toHaveLength(2);
    expect(res.diagrams[1].nodes.map((n) => n.name)).toEqual(['Order to pick', 'Pick items', 'Pack parcel', 'Parcel ready']);
  });

  it('restores links by name in another document, and creates missing business processes', () => {
    const src = createSampleDocument();
    const d = src.processDiagrams![0];
    const take = addProcess(src, 'Take order');
    d.nodes.find((n) => n.name === 'Check order')!.processId = take.id;
    const xml = bpmnXml(src, d);
    const doc = createSampleDocument(); // same names, new ids
    const res = importBpmn(doc, xml, 'x');
    const store = res.diagram.nodes.find((n) => n.kind === 'dataStore')!;
    expect(store.entities!.map((r) => doc.models[0].entities.find((e) => e.id === r.entityId)!.name)).toEqual(['Sales Order', 'Order Line']);
    expect(res.notes).toContain('Business process "Take order" was created for activity "Check order".');
    const empty = createDocument('Empty');
    const res2 = importBpmn(empty, xml, 'x');
    expect(res2.notes.filter((n) => /is not in this document; the link was dropped/.test(n))).toHaveLength(2);
  });

  it('reads files written by bpmn.io (bpmn-moddle), including default namespaces', async () => {
    const definitions = moddle.create('bpmn:Definitions', { id: 'Defs', targetNamespace: 'http://bpmn.io/schema/bpmn' });
    const start = moddle.create('bpmn:StartEvent', { id: 'Start', name: 'Begin', eventDefinitions: [moddle.create('bpmn:TimerEventDefinition', { id: 'T' })] });
    const task = moddle.create('bpmn:ServiceTask', { id: 'Task', name: 'Call API' });
    const end = moddle.create('bpmn:EndEvent', { id: 'End' });
    const f1 = moddle.create('bpmn:SequenceFlow', { id: 'F1', sourceRef: start, targetRef: task });
    const f2 = moddle.create('bpmn:SequenceFlow', { id: 'F2', sourceRef: task, targetRef: end });
    const process = moddle.create('bpmn:Process', { id: 'Proc', isExecutable: true, flowElements: [start, task, end, f1, f2] });
    definitions.rootElements = [process];
    const shapes = [[start, 100, 100, 36, 36], [task, 200, 78, 100, 80], [end, 360, 100, 36, 36]].map(([el, x, y, w, h]: any[]) =>
      moddle.create('bpmndi:BPMNShape', { id: `${el.id}_di`, bpmnElement: el, bounds: moddle.create('dc:Bounds', { x, y, width: w, height: h }) }));
    const plane = moddle.create('bpmndi:BPMNPlane', { id: 'Plane', bpmnElement: process, planeElement: shapes });
    definitions.diagrams = [moddle.create('bpmndi:BPMNDiagram', { id: 'Diagram', plane })];
    const { xml } = await moddle.toXML(definitions, { format: true });
    const doc = createDocument('x');
    const res = importBpmn(doc, xml, 'from-bpmn-io');
    expect(res.notes).toEqual([]);
    expect(res.diagram.name).toBe('from-bpmn-io');
    expect(res.diagram.nodes.map((n) => [n.kind, n.name, n.x, n.y, n.eventDef ?? ''])).toEqual([
      ['startEvent', 'Begin', 100, 100, 'timer'], ['serviceTask', 'Call API', 200, 78, ''], ['endEvent', '', 360, 100, ''],
    ]);
    expect(res.diagram.flows.map((f) => f.kind)).toEqual(['sequence', 'sequence']);
    // The same file with BPMN as the default namespace (Signavio, Camunda 7 style).
    const plain = xml.replace(/bpmn:/g, '').replace('xmlns:bpmn=', 'xmlns=');
    const res2 = importBpmn(createDocument('y'), plain, 'plain');
    expect(res2.diagram.nodes.map((n) => n.kind)).toEqual(['startEvent', 'serviceTask', 'endEvent']);
  });

  it('survives a file opened and saved again by bpmn.io', async () => {
    const doc = createSampleDocument();
    const d = doc.processDiagrams![0];
    const take = addProcess(doc, 'Take order');
    d.nodes.find((n) => n.name === 'Check order')!.processId = take.id;
    const ours = bpmnXml(doc, d);
    const { root, warnings } = await moddleRead(ours);
    expect(warnings).toEqual([]);
    const { xml: resaved } = await moddle.toXML(root, { format: true });
    const res = importBpmn(doc, resaved, 'resaved');
    expect(res.notes).toEqual([]);
    expect(res.diagram.nodes).toHaveLength(d.nodes.length);
    expect(res.diagram.flows).toHaveLength(d.flows.length);
    expect(res.diagram.nodes.find((n) => n.name === 'Check order')!.processId).toBe(take.id);
    expect(res.diagram.nodes.find((n) => n.kind === 'dataStore')!.entities).toHaveLength(2);
    expect(res.diagram.flows.find((f) => f.kind === 'data' && f.crud === 'U')).toBeTruthy();
    expect(res.diagrams).toHaveLength(2);
  });

  it('imports a vendor corpus: every file opens or is refused with a message', async () => {
    const dir = new URL('./fixtures/bpmn-corpus/', import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith('.bpmn'));
    expect(files.length).toBeGreaterThan(50);
    let opened = 0;
    for (const f of files) {
      const doc = createDocument('x');
      let res;
      try {
        res = importBpmn(doc, decodeXml(new Uint8Array(readFileSync(new URL(f, dir)))), f);
      } catch (err) {
        expect(err).toBeInstanceOf(Error);
        expect((err as Error).message).toMatch(/Not well-formed XML|Not a BPMN 2.0 file|no process elements/);
        continue;
      }
      opened++;
      // What we read we can write again as valid BPMN (the XML Schema check reads these files too).
      const xml = bpmnXml(doc, res.diagram);
      writeFileSync(new URL(`corpus_${f}`, OUT), xml);
      const again = await moddleRead(xml);
      expect(again.warnings, f).toEqual([]);
      // And the .dmj round trip keeps it.
      const back = parseDocument(serializeDocument(doc));
      expect(back.processDiagrams, f).toEqual(doc.processDiagrams);
    }
    expect(opened).toBeGreaterThan(30);
    const signavio = importBpmn(createDocument('s'), readFileSync(new URL('vendor__signavio-complex-no-extensions.bpmn', dir), 'utf8'));
    expect(signavio.diagram.pools.length).toBe(17);
    expect(signavio.diagrams).toHaveLength(2);
    expect(signavio.diagram.name).not.toMatch(/\n/);
  });

  it('reads sub-process contents and message flows into them', () => {
    const xml = `<?xml version="1.0"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" id="d" targetNamespace="t">
  <collaboration id="c">
    <participant id="pa" name="A" processRef="p" />
    <participant id="pb" name="B" />
    <messageFlow id="m1" sourceRef="pb" targetRef="inner" />
  </collaboration>
  <process id="p">
    <dataObject id="obj" />
    <dataObjectReference id="ref" dataObjectRef="obj" name="Order" />
    <subProcess id="sp" name="Handle">
      <task id="inner" name="Read">
        <dataInputAssociation id="da"><sourceRef>obj</sourceRef><targetRef>x</targetRef></dataInputAssociation>
      </task>
      <task id="inner2" name="Write">
        <dataOutputAssociation id="db"><targetRef>ref</targetRef></dataOutputAssociation>
      </task>
      <sequenceFlow id="s1" sourceRef="inner" targetRef="inner2" />
    </subProcess>
  </process>
  <bpmndi:BPMNDiagram id="dg"><bpmndi:BPMNPlane id="pl" bpmnElement="c">
    <bpmndi:BPMNShape id="pa_di" bpmnElement="pa"><dc:Bounds x="0" y="0" width="600" height="250" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="pb_di" bpmnElement="pb"><dc:Bounds x="0" y="300" width="600" height="100" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="sp_di" bpmnElement="sp" isExpanded="true"><dc:Bounds x="100" y="20" width="400" height="200" /></bpmndi:BPMNShape>
  </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>
</definitions>`;
    const doc = createDocument('x');
    const res = importBpmn(doc, xml, 'f');
    const top = res.diagram;
    const sp = top.nodes.find((n) => n.kind === 'subProcess')!;
    expect(res.diagrams).toHaveLength(2);
    expect(sp.childId).toBe(res.diagrams[1].id);
    expect(res.diagrams[1].nodes.map((n) => n.name)).toEqual(['Read', 'Write']);
    expect(res.diagrams[1].flows.map((f) => f.kind)).toEqual(['sequence']);
    // The message flow into the content ends at the sub-process; so does the data use, merged.
    const m = top.flows.find((f) => f.kind === 'message')!;
    expect(m.targetId).toBe(sp.id);
    const data = top.flows.filter((f) => f.kind === 'data');
    expect(data.map((f) => [f.crud, f.sourceId === sp.id ? 'out' : 'in'])).toEqual([['R', 'in'], ['U', 'out']]);
    expect(res.notes).toContain('3 flow(s) to elements inside sub-processes were drawn to the sub-process itself.');
  });

  it('refuses DOCTYPEs, entities and malformed XML with a message', () => {
    const bad = [
      ['<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]><x>&a;</x>', /DOCTYPE/],
      ['<x>&nope;</x>', /unknown entity/],
      ['<x><y></x>', /does not match/],
      ['<x>', /not closed/],
      ['<a:x/>', /undeclared namespace prefix/],
      ['<x a="1" a="2"/>', /appears twice/],
      ['<x a=1/>', /must be quoted/],
      ['<x/><y/>', /more than one root/],
      ['<x>&#0;</x>', /does not allow/],
      ['text', /text outside the root/],
      ['', /no root element/],
      ['<a>'.repeat(300) + '</a>'.repeat(300), /nested too deeply/],
    ] as const;
    for (const [xml, msg] of bad) expect(() => parseXml(xml), xml.slice(0, 40)).toThrow(msg);
    expect(() => importBpmn(createDocument('x'), '<definitions xmlns="urn:other"/>')).toThrow(/Not a BPMN 2.0 file/);
    expect(() => parseXml('<x>' + 'a'.repeat(64 * 1024 * 1024) + '</x>')).toThrow(/too large/);
  });

  it('decodes the encoding a file declares', () => {
    const latin = new Uint8Array([...new TextEncoder().encode('<?xml version="1.0" encoding="windows-1252"?><x>'), 0xe9, ...new TextEncoder().encode('</x>')]);
    expect(parseXml(decodeXml(latin)).text).toBe('é');
    const bom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('<x>ã</x>')]);
    expect(parseXml(decodeXml(bom)).text).toBe('ã');
    const utf16 = new Uint8Array([0xff, 0xfe, ...Array.from('<x>ü</x>').flatMap((c) => [c.charCodeAt(0), 0])]);
    expect(parseXml(decodeXml(utf16)).text).toBe('ü');
  });

  it('escapes names and turns any internal id into a valid XML id', async () => {
    const { doc, d } = fixture();
    const evil = 'a" onload="x <b>&amp;';
    const t = addNode(d, 'task', at(100, 100), evil);
    t.id = 'id with spaces"<>';
    const t2 = addNode(d, 'task', at(300, 100), 'second');
    t2.id = 'id with spaces"<>!'; // a different id that maps to the same XML id
    connect(d, t.id, t2.id);
    d.name = '</bpmn:definitions>';
    const xml = bpmnXml(doc, d);
    const { root, warnings } = await moddleRead(xml);
    expect(warnings).toEqual([]);
    const proc = root.rootElements[0];
    expect(proc.flowElements.map((f: any) => f.name)).toEqual([evil, 'second', undefined]);
    const ids = [...xml.matchAll(/ id="([^"]*)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((x) => /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(x))).toBe(true);
  });
});

describe('reports', () => {
  it('lists each diagram and its activities in HTML and Word', () => {
    const doc = createSampleDocument();
    const rows = processActivities(doc, doc.processDiagrams![0]);
    expect(rows.map((r) => r.name)).toEqual(['Check order', 'Reject order', 'Pick and pack', 'Ship order']);
    expect(rows[0]).toMatchObject({ type: 'User task', lane: 'Sales Company / Sales Desk', data: 'Sales Order (R), Order Line (R)' });
    const html = generateReport(doc, { [`process:${doc.processDiagrams![0].id}`]: '<svg id="p"></svg>' });
    expect(html).toContain('<h2 id="processes">Process Diagrams</h2>');
    expect(html).toContain('<svg id="p"></svg>');
    expect(html.indexOf('<h3>Order to Cash</h3>')).toBeLessThan(html.indexOf('<h3>Pick and pack</h3>'));
    const off = generateReport(doc, {}, { sections: { processes: false } });
    expect(off).not.toContain('Process Diagrams');
    const docx = generateDocx(doc, '2026-12-06');
    expect(docx.length).toBeGreaterThan(1000);
    writeFileSync(new URL('../process_report.docx', OUT), docx);
  });
});

describe('random diagrams (property tests)', () => {
  const kinds = BPMN_NODE_KINDS;
  const diagramArb = fc.record({
    nodes: fc.array(fc.record({ kind: fc.constantFrom(...kinds), x: fc.integer({ min: -2000, max: 2000 }), y: fc.integer({ min: -2000, max: 2000 }), name: fc.string({ maxLength: 12 }) }), { minLength: 1, maxLength: 25 }),
    pools: fc.array(fc.record({ x: fc.integer({ min: -2000, max: 2000 }), y: fc.integer({ min: -2000, max: 2000 }), lanes: fc.integer({ min: 0, max: 3 }) }), { maxLength: 3 }),
    links: fc.array(fc.tuple(fc.nat(40), fc.nat(40)), { maxLength: 40 }),
  });

  type Spec = { nodes: { kind: string; x: number; y: number; name: string }[]; pools: { x: number; y: number; lanes: number }[]; links: [number, number][] };
  const build = (spec: Spec): { doc: ModelDocument; d: ProcessDiagram } => {
    const { doc, d } = fixture();
    for (const p of spec.pools) {
      const pool = addPool(d, at(p.x, p.y), 'Pool');
      setLanes(pool, Array.from({ length: p.lanes }, (_, i) => ({ name: `L${i}`, h: 80 })));
    }
    for (const n of spec.nodes) addNode(d, n.kind as BpmnNodeKind, at(n.x, n.y), n.name);
    const ends = [...d.nodes.map((n) => n.id), ...d.pools.map((p) => p.id)];
    for (const [a, b] of spec.links) connect(d, ends[a % ends.length], ends[b % ends.length]);
    return { doc, d };
  };

  it('every diagram connect() can build exports as BPMN bpmn-moddle accepts, and reads back the same', async () => {
    await fc.assert(
      fc.asyncProperty(diagramArb, async (spec) => {
        const { doc, d } = build(spec);
        const xml = bpmnXml(doc, d);
        const { warnings } = await moddleRead(xml);
        expect(warnings).toEqual([]);
        const res = importBpmn(createDocument('r'), xml, 'r');
        const count = (x: ProcessDiagram) => [x.nodes.length, x.pools.length, x.flows.filter((f) => f.kind !== 'message' || x.pools.length).length];
        expect(count(res.diagram)).toEqual(count(d));
        expect(res.diagram.nodes.map((n) => [n.kind, n.x, n.y]).sort()).toEqual(d.nodes.map((n) => [n.kind, n.x, n.y]).sort());
      }),
      { numRuns: 120 },
    );
  });

  it('the XML reader never fails with anything but a message', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 300 }), (s) => {
        try {
          importBpmn(createDocument('f'), s);
        } catch (err) {
          expect(err).toBeInstanceOf(Error);
          expect((err as Error).constructor).toBe(Error);
        }
      }),
      { numRuns: 400 },
    );
    // Mutations of a real file: delete or duplicate a slice.
    const real = bpmnXml(createSampleDocument(), createSampleDocument().processDiagrams![0]);
    fc.assert(
      fc.property(fc.nat(real.length), fc.nat(200), fc.boolean(), (start, len, dup) => {
        const cut = dup ? real.slice(0, start) + real.slice(start, start + len) + real.slice(start) : real.slice(0, start) + real.slice(start + len);
        try {
          const doc = createDocument('m');
          const res = importBpmn(doc, cut);
          parseDocument(serializeDocument(doc));
          expect(res.diagram.nodes.length).toBeLessThanOrEqual(BPMN_LIMITS.nodes);
        } catch (err) {
          expect((err as Error).constructor).toBe(Error);
        }
      }),
      { numRuns: 300 },
    );
  });

  it('copy, paste and delete never leave a flow without its ends', () => {
    fc.assert(
      fc.property(diagramArb, fc.array(fc.nat(60), { maxLength: 10 }), (spec, picks) => {
        const { doc, d } = build(spec);
        const ids = [...d.nodes.map((n) => n.id), ...d.pools.map((p) => p.id)];
        const sel = picks.map((i) => ids[i % ids.length]);
        pasteElements(doc, d, copyElements(doc, d, sel), 30, 30);
        deleteElementsDeep(doc, d, sel.slice(0, 3));
        const alive = new Set([...d.nodes.map((n) => n.id), ...d.pools.map((p) => p.id)]);
        expect(d.flows.every((f) => alive.has(f.sourceId) && alive.has(f.targetId))).toBe(true);
        expect(new Set(d.nodes.map((n) => n.id)).size).toBe(d.nodes.length);
        const back = parseDocument(serializeDocument(doc));
        expect(back.processDiagrams![0].flows).toHaveLength(d.flows.length);
      }),
      { numRuns: 150 },
    );
  });
});

describe('drawing', () => {
  it('draws the sample as a well-formed SVG with every name in it', () => {
    const doc = createSampleDocument();
    const d = doc.processDiagrams![0];
    const { svg, width, height } = processSvg(d);
    const root = parseXml(svg);
    expect(root.local).toBe('svg');
    expect(width).toBeGreaterThan(900);
    expect(height).toBeGreaterThan(500);
    for (const n of d.nodes) if (n.kind !== 'annotation') for (const word of n.name.split(' ')) expect(svg).toContain(word);
    expect(svg.match(/data-bid=/g)).toHaveLength(d.nodes.length);
    expect(svg.match(/data-fid=/g)).toHaveLength(d.flows.length);
    // Names are escaped like any other text.
    d.nodes[0].name = '<script>alert(1)</script>';
    expect(processSvg(d).svg).not.toContain('<script>');
  });

  it('cuts polylines to a rectangle', () => {
    const box = { x: 0, y: 0, w: 100, h: 100 };
    expect(clipPolyline([{ x: -50, y: 50 }, { x: 150, y: 50 }], box)).toEqual([[{ x: 0, y: 50 }, { x: 100, y: 50 }]]);
    expect(clipPolyline([{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 90, y: 90 }], box)).toEqual([[{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 90, y: 90 }]]);
    // Out, back in, out again: two pieces.
    const pieces = clipPolyline([{ x: 50, y: 50 }, { x: 50, y: 200 }, { x: 80, y: 200 }, { x: 80, y: 50 }], box);
    expect(pieces).toEqual([[{ x: 50, y: 50 }, { x: 50, y: 100 }], [{ x: 80, y: 100 }, { x: 80, y: 50 }]]);
    expect(clipPolyline([{ x: 200, y: 200 }, { x: 300, y: 300 }], box)).toEqual([]);
  });
});

describe('scale', () => {
  it('exports and imports 2000 elements quickly', () => {
    const { doc, d } = fixture();
    let prev = addNode(d, 'startEvent', at(0, 0));
    for (let i = 1; i < 2000; i++) {
      const n = addNode(d, i % 7 === 0 ? 'exclusiveGateway' : 'task', at((i % 50) * 160, Math.floor(i / 50) * 140), `Step ${i}`);
      connect(d, prev.id, n.id);
      prev = n;
    }
    const t0 = performance.now();
    const xml = bpmnXml(doc, d);
    const t1 = performance.now();
    const res = importBpmn(createDocument('big'), xml);
    const t2 = performance.now();
    expect(res.diagram.nodes).toHaveLength(2000);
    expect(res.diagram.flows).toHaveLength(1999);
    expect(t1 - t0).toBeLessThan(1500);
    expect(t2 - t1).toBeLessThan(1500);
    expect(BPMN_META.task.w).toBe(110);
  });
});
