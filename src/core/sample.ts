import type { Attribute, BpmnNodeKind, Entity, ModelDocument } from './types';
import { addNode, addPool, BPMN_META, connect, createProcessDiagram, setDefaultFlow, setLanes } from './bpmn';
import { layoutEntities } from './layout';
import { addRelationship, createDocument, fkAttrIds, mainSubmodel } from './model';
import { uid } from './util';

/** A small order-management logical model used as the built-in sample. */
export function createSampleDocument(): ModelDocument {
  const doc = createDocument('Sales Sample');
  const model = doc.models[0];
  const attr = (name: string, dataType: string, opts: Partial<Attribute> = {}): Attribute => ({
    id: uid(), name, dataType, nullable: true, isPK: false, ...opts,
  });
  const entity = (name: string, definition: string, attributes: Attribute[]): Entity => {
    const e: Entity = { id: uid(), kind: 'table', name, definition, attributes, indexes: [] };
    model.entities.push(e);
    return e;
  };
  const pk = { isPK: true, nullable: false };
  const customer = entity('Customer', 'A person or organization that places orders.', [
    attr('Customer ID', 'INTEGER', pk),
    attr('Customer Name', 'VARCHAR', { length: 100, nullable: false }),
    attr('Email Address', 'VARCHAR', { length: 255 }),
    attr('Created Date', 'DATETIME', { nullable: false }),
  ]);
  const order = entity('Sales Order', 'A request by a customer to buy products.', [
    attr('Order Number', 'INTEGER', pk),
    attr('Order Date', 'DATE', { nullable: false }),
    attr('Order Status', 'VARCHAR', { length: 20, nullable: false, defaultValue: "'NEW'" }),
  ]);
  const category = entity('Category', 'A grouping of products. Categories can be nested.', [
    attr('Category ID', 'INTEGER', pk),
    attr('Category Name', 'VARCHAR', { length: 80, nullable: false }),
  ]);
  const product = entity('Product', 'An item offered for sale.', [
    attr('Product ID', 'INTEGER', pk),
    attr('Product Name', 'VARCHAR', { length: 120, nullable: false }),
    attr('Unit Price', 'DECIMAL', { length: 10, scale: 2, nullable: false }),
    attr('Product Description', 'TEXT'),
  ]);
  const line = entity('Order Line', 'One product on one order.', [
    attr('Line Number', 'SMALLINT', pk),
    attr('Quantity', 'INTEGER', { nullable: false, defaultValue: '1' }),
    attr('Line Amount', 'DECIMAL', { length: 12, scale: 2, nullable: false }),
  ]);
  const supplier = entity('Supplier', 'A company that supplies products.', [
    attr('Supplier ID', 'INTEGER', pk),
    attr('Supplier Name', 'VARCHAR', { length: 100, nullable: false }),
  ]);
  product.indexes.push({ id: uid(), name: 'AK Product Name', unique: true, attributeIds: [product.attributes[1].id] });

  const places = addRelationship(model, customer.id, order.id, 'non-identifying', false).relationship!;
  places.verbPhrase = 'places';
  addRelationship(model, order.id, line.id, 'identifying').relationship!.verbPhrase = 'contains';
  addRelationship(model, product.id, line.id, 'non-identifying', false).relationship!.verbPhrase = 'is ordered on';
  addRelationship(model, category.id, product.id, 'non-identifying', true).relationship!.verbPhrase = 'classifies';
  addRelationship(model, category.id, category.id, 'non-identifying', true).relationship!.verbPhrase = 'is parent of';
  addRelationship(model, supplier.id, product.id, 'many-to-many').relationship!.verbPhrase = 'supplies';

  mainSubmodel(model).positions = layoutEntities(model.entities, model.relationships, fkAttrIds(model));
  addSampleProcess(doc, [order, line]);
  return doc;
}

/** "Order to Cash": a BPMN process with two pools, lanes, a gateway, a sub-process with its own diagram, and a data store holding two of the tables. */
function addSampleProcess(doc: ModelDocument, stored: Entity[]): void {
  const d = createProcessDiagram(doc, 'Order to Cash');
  d.documentation = 'How a customer order is checked, then shipped or rejected.';
  const node = (kind: BpmnNodeKind, cx: number, cy: number, name: string) => {
    const n = addNode(d, kind, { x: cx, y: cy }, name);
    // Exact centres, so flows between shapes on one row are straight lines.
    n.x = cx - BPMN_META[kind].w / 2;
    n.y = cy - BPMN_META[kind].h / 2;
    return n;
  };
  const customer = addPool(d, { x: 40, y: 40 }, 'Customer');
  customer.w = 1000;
  customer.h = 100;
  const company = addPool(d, { x: 40, y: 180 }, 'Sales Company');
  company.w = 1000;
  company.h = 380;
  setLanes(company, [{ name: 'Sales Desk', h: 200 }, { name: 'Warehouse', h: 180 }]);
  const received = node('startEvent', 130, 300, 'Order received');
  received.eventDef = 'message';
  const check = node('userTask', 260, 300, 'Check order');
  const stock = node('exclusiveGateway', 400, 300, 'In stock?');
  const reject = node('sendTask', 560, 300, 'Reject order');
  const rejected = node('endEvent', 720, 300, 'Order rejected');
  const pick = node('subProcess', 560, 470, 'Pick and pack');
  const ship = node('task', 720, 470, 'Ship order');
  const shipped = node('endEvent', 880, 470, 'Order shipped');
  shipped.eventDef = 'message';
  const store = node('dataStore', 400, 630, 'Order database');
  store.entities = stored.map((e) => ({ modelId: doc.models[0].id, entityId: e.id }));
  const note = node('annotation', 385, 216, 'Stock is checked against the warehouse system');
  note.w = 170;
  note.h = 40;
  note.x = 300;
  note.y = 196;
  const flow = (a: { id: string }, b: { id: string }) => connect(d, a.id, b.id).flow!;
  flow(customer, received).name = 'Order';
  flow(received, check);
  flow(check, stock);
  const yes = flow(stock, pick);
  yes.name = 'In stock';
  yes.condition = 'all lines in stock';
  const no = flow(stock, reject);
  no.name = 'Out of stock';
  setDefaultFlow(d, no.id, true);
  flow(reject, rejected);
  flow(reject, customer).name = 'Rejection';
  flow(pick, ship);
  flow(ship, shipped);
  flow(shipped, customer).name = 'Shipping notice';
  flow(store, check);
  flow(pick, store).crud = 'U';
  flow(note, stock);

  // The sub-process has its own diagram: double-click it, or click its + marker.
  const content = createProcessDiagram(doc, 'Pick and pack');
  pick.childId = content.id;
  const inner = (kind: BpmnNodeKind, cx: number, name: string) => {
    const n = addNode(content, kind, { x: cx, y: 160 }, name);
    n.x = cx - BPMN_META[kind].w / 2;
    n.y = 160 - BPMN_META[kind].h / 2;
    return n;
  };
  const begin = inner('startEvent', 100, 'Order to pick');
  const items = inner('userTask', 230, 'Pick items');
  const parcel = inner('manualTask', 390, 'Pack parcel');
  const done = inner('endEvent', 520, 'Parcel ready');
  connect(content, begin.id, items.id);
  connect(content, items.id, parcel.id);
  connect(content, parcel.id, done.id);
}
