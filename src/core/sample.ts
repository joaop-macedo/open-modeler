import type { Attribute, Entity, ModelDocument } from './types';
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
  return doc;
}
