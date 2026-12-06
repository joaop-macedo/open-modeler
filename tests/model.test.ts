import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import type { Attribute, DataModel, Entity } from '../src/core/types';
import {
  addEntity, addRelationship, applyDomains, convertModelPlatform, createDocument, createModel, deleteEntities,
  deleteRelationship, duplicateEntities, fkAttrIds, replaceEntity, syncForeignKeys, updateRelationship,
} from '../src/core/model';
import { applyNaming } from '../src/core/naming';
import { deriveModel } from '../src/core/physical';
import { createSampleDocument } from '../src/core/sample';
import { convertType, formatType, parseType, toLogicalType, toPlatformType } from '../src/core/datatypes';
import { PLATFORMS } from '../src/core/types';
import { uid } from '../src/core/util';

function table(model: DataModel, name: string, cols: [string, string, boolean?][]): Entity {
  const e = addEntity(model, model.submodels[0].id, { x: 0, y: 0 }, 'table', name);
  e.attributes = cols.map(([n, t, pk]): Attribute => {
    const type = parseType(t);
    return { id: uid(), name: n, dataType: type.dataType, length: type.length, scale: type.scale, nullable: !pk, isPK: !!pk };
  });
  return e;
}
const col = (e: Entity, name: string) => e.attributes.find((a) => a.name === name);
const names = (e: Entity) => e.attributes.map((a) => a.name);

describe('foreign key propagation', () => {
  it('migrates the parent key into the child (non-identifying, mandatory)', () => {
    const m = createModel('logical', 'm');
    const customer = table(m, 'Customer', [['Customer ID', 'INTEGER', true], ['Name', 'VARCHAR(50)']]);
    const order = table(m, 'Order', [['Order ID', 'INTEGER', true]]);
    const { relationship } = addRelationship(m, customer.id, order.id, 'non-identifying', false);
    expect(relationship!.pairs).toHaveLength(1);
    const fk = col(order, 'Customer ID')!;
    expect(fk).toMatchObject({ dataType: 'INTEGER', isPK: false, nullable: false });
    expect(fkAttrIds(m).has(fk.id)).toBe(true);
  });

  it('optional relationships give nullable foreign keys, identifying ones extend the child key', () => {
    const m = createModel('logical', 'm');
    const a = table(m, 'A', [['A ID', 'INTEGER', true]]);
    const b = table(m, 'B', [['B No', 'SMALLINT', true], ['Text', 'VARCHAR(10)']]);
    const c = table(m, 'C', [['C ID', 'INTEGER', true]]);
    addRelationship(m, a.id, b.id, 'identifying');
    addRelationship(m, a.id, c.id, 'non-identifying', true);
    expect(col(b, 'A ID')).toMatchObject({ isPK: true, nullable: false });
    expect(names(b)).toEqual(['B No', 'A ID', 'Text']); // key attributes stay grouped
    expect(col(c, 'A ID')).toMatchObject({ isPK: false, nullable: true });
  });

  it('cascades through identifying chains and follows key changes', () => {
    const m = createModel('logical', 'm');
    const a = table(m, 'A', [['A ID', 'INTEGER', true]]);
    const b = table(m, 'B', [['B No', 'INTEGER', true]]);
    const c = table(m, 'C', [['C No', 'INTEGER', true]]);
    addRelationship(m, a.id, b.id, 'identifying');
    addRelationship(m, b.id, c.id, 'identifying');
    expect(names(c).sort()).toEqual(['A ID', 'B No', 'C No']);
    // rename + retype the root key: both levels follow
    col(a, 'A ID')!.name = 'Account ID';
    col(a, 'Account ID')!.dataType = 'BIGINT';
    syncForeignKeys(m);
    expect(col(b, 'Account ID')!.dataType).toBe('BIGINT');
    expect(col(c, 'Account ID')!.dataType).toBe('BIGINT');
    // remove the key from A: migrated attributes disappear everywhere
    col(a, 'Account ID')!.isPK = false;
    syncForeignKeys(m);
    expect(names(b)).toEqual(['B No']);
    expect(names(c).sort()).toEqual(['B No', 'C No']);
  });

  it('unifies diamond paths into a single attribute', () => {
    const m = createModel('logical', 'm');
    const a = table(m, 'A', [['A ID', 'INTEGER', true]]);
    const b = table(m, 'B', [['B ID', 'INTEGER', true]]);
    const c = table(m, 'C', [['C ID', 'INTEGER', true]]);
    const d = table(m, 'D', [['D ID', 'INTEGER', true]]);
    addRelationship(m, a.id, b.id, 'identifying');
    addRelationship(m, a.id, c.id, 'identifying');
    addRelationship(m, b.id, d.id, 'identifying');
    addRelationship(m, c.id, d.id, 'identifying');
    expect(names(d).filter((n) => n === 'A ID')).toHaveLength(1);
    expect(names(d).sort()).toEqual(['A ID', 'B ID', 'C ID', 'D ID']);
  });

  it('does not unify with the child own key and role-names a second relationship', () => {
    const m = createModel('physical', 'm', 'postgres');
    const person = table(m, 'person', [['id', 'INTEGER', true]]);
    const task = table(m, 'task', [['id', 'INTEGER', true]]);
    const r1 = addRelationship(m, person.id, task.id, 'non-identifying', false).relationship!;
    const r2 = addRelationship(m, person.id, task.id, 'non-identifying', true).relationship!;
    expect(names(task)).toEqual(['id', 'person_id', 'person_id_2']);
    expect(r1.pairs[0].childAttrId).not.toBe(r2.pairs[0].childAttrId);
    expect(col(task, 'person_id')!.nullable).toBe(false);
    expect(col(task, 'person_id_2')!.nullable).toBe(true);
  });

  it('keeps a role name when the parent attribute is renamed', () => {
    const m = createModel('logical', 'm');
    const a = table(m, 'A', [['ID', 'INTEGER', true]]);
    const b = table(m, 'B', [['B ID', 'INTEGER', true]]);
    addRelationship(m, a.id, b.id, 'non-identifying');
    const edited: Entity = { ...b, attributes: b.attributes.map((x) => (x.name === 'ID' ? { ...x, name: 'Owner ID' } : x)) };
    replaceEntity(m, edited);
    col(a, 'ID')!.name = 'Key';
    syncForeignKeys(m);
    expect(names(m.entities[1])).toEqual(['B ID', 'Owner ID']);
  });

  it('handles recursive relationships and blocks identifying cycles', () => {
    const m = createModel('logical', 'm');
    const e = table(m, 'Employee', [['Employee ID', 'INTEGER', true]]);
    const res = addRelationship(m, e.id, e.id, 'identifying');
    expect(res.relationship!.type).toBe('non-identifying');
    expect(res.note).toBeTruthy();
    expect(names(e)).toEqual(['Employee ID', 'Parent_Employee ID']);
    expect(col(e, 'Parent_Employee ID')!.nullable).toBe(true);

    const a = table(m, 'A', [['A ID', 'INTEGER', true]]);
    const b = table(m, 'B', [['B ID', 'INTEGER', true]]);
    addRelationship(m, a.id, b.id, 'identifying');
    const back = addRelationship(m, b.id, a.id, 'identifying');
    expect(back.relationship!.type).toBe('non-identifying');
    expect(a.attributes.length).toBe(2);
    expect(b.attributes.length).toBe(2);
  });

  it('removes migrated attributes when the relationship or parent is deleted', () => {
    const m = createModel('logical', 'm');
    const a = table(m, 'A', [['A ID', 'INTEGER', true]]);
    const b = table(m, 'B', [['B ID', 'INTEGER', true]]);
    const r = addRelationship(m, a.id, b.id, 'non-identifying').relationship!;
    deleteRelationship(m, r.id);
    expect(names(b)).toEqual(['B ID']);
    addRelationship(m, a.id, b.id, 'identifying');
    deleteEntities(m, [a.id]);
    expect(m.relationships).toHaveLength(0);
    expect(names(m.entities[0])).toEqual(['B ID']);
  });

  it('switching identifying -> non-identifying takes the foreign key out of the child key', () => {
    const m = createModel('logical', 'm');
    const a = table(m, 'A', [['A ID', 'INTEGER', true]]);
    const b = table(m, 'B', [['B ID', 'INTEGER', true]]);
    const r = addRelationship(m, a.id, b.id, 'identifying').relationship!;
    updateRelationship(m, r.id, { type: 'non-identifying', optional: true });
    expect(col(b, 'A ID')).toMatchObject({ isPK: false, nullable: true });
    updateRelationship(m, r.id, { type: 'many-to-many' });
    expect(names(b)).toEqual(['B ID']);
  });

  it('is idempotent and works inside immer', () => {
    const doc = createSampleDocument();
    const before = JSON.stringify(doc);
    const next = produce(doc, (d) => {
      syncForeignKeys(d.models[0]);
    });
    expect(next).toBe(doc); // nothing changed, same reference
    expect(JSON.stringify(next)).toBe(before);
    const edited = produce(doc, (d) => {
      const m = d.models[0];
      const customer = m.entities.find((e) => e.name === 'Customer')!;
      replaceEntity(m, { ...customer, attributes: customer.attributes.map((a) => (a.isPK ? { ...a, dataType: 'BIGINT' } : a)) });
      duplicateEntities(m, m.submodels[0].id, [customer.id]);
    });
    const order = edited.models[0].entities.find((e) => e.name === 'Sales Order')!;
    expect(col(order, 'Customer ID')!.dataType).toBe('BIGINT');
    expect(edited.models[0].entities.some((e) => e.name === 'Customer_copy')).toBe(true);
  });
});

describe('data types', () => {
  it('parses and formats', () => {
    expect(parseType('varchar(50)')).toEqual({ dataType: 'VARCHAR', length: 50 });
    expect(parseType('DECIMAL(10, 2)')).toEqual({ dataType: 'DECIMAL', length: 10, scale: 2 });
    expect(parseType('nvarchar(max)')).toEqual({ dataType: 'NVARCHAR', length: -1 });
    expect(parseType('double precision')).toEqual({ dataType: 'DOUBLE PRECISION' });
    expect(parseType('timestamp(6) with time zone')).toEqual({ dataType: 'TIMESTAMP WITH TIME ZONE', length: 6 });
    expect(formatType({ dataType: 'NVARCHAR', length: -1 })).toBe('NVARCHAR(MAX)');
    expect(formatType({ dataType: 'TIMESTAMP WITH TIME ZONE', length: 6 })).toBe('TIMESTAMP(6) WITH TIME ZONE');
    expect(formatType({ dataType: 'DECIMAL', length: 10, scale: 2 })).toBe('DECIMAL(10,2)');
  });

  it('maps logical types to each platform and back', () => {
    expect(formatType(toPlatformType({ dataType: 'VARCHAR', length: 40 }, 'oracle'))).toBe('VARCHAR2(40)');
    expect(formatType(toPlatformType({ dataType: 'TEXT' }, 'sqlserver'))).toBe('VARCHAR(MAX)');
    expect(formatType(toPlatformType({ dataType: 'BOOLEAN' }, 'mysql'))).toBe('TINYINT(1)');
    expect(formatType(toPlatformType({ dataType: 'DECIMAL', length: 12, scale: 2 }, 'snowflake'))).toBe('NUMBER(12,2)');
    expect(formatType(toPlatformType({ dataType: 'VARCHAR' }, 'sqlserver'))).toBe('VARCHAR(255)');
    expect(formatType(toPlatformType({ dataType: 'VARCHAR' }, 'postgres'))).toBe('VARCHAR');
    expect(toLogicalType({ dataType: 'TINYINT', length: 1 }, 'mysql')).toEqual({ dataType: 'BOOLEAN' });
    expect(toLogicalType({ dataType: 'NUMBER', length: 10 }, 'oracle')).toEqual({ dataType: 'INTEGER' });
    expect(toLogicalType({ dataType: 'NVARCHAR', length: -1 }, 'sqlserver')).toEqual({ dataType: 'NTEXT' });
    expect(formatType(convertType({ dataType: 'DATETIME2' }, 'sqlserver', 'postgres'))).toBe('TIMESTAMP');
    expect(formatType(convertType({ dataType: 'MYTYPE', length: 3 }, 'sqlserver', 'oracle'))).toBe('MYTYPE(3)');
  });

  it('every common logical type survives logical -> platform -> logical -> platform', () => {
    const logical = ['CHAR(3)', 'VARCHAR(40)', 'INTEGER', 'SMALLINT', 'BIGINT', 'DECIMAL(10,2)', 'DATE', 'BOOLEAN', 'TEXT'];
    for (const p of PLATFORMS) {
      for (const t of logical) {
        const first = toPlatformType(parseType(t), p);
        const again = toPlatformType(toLogicalType(first, p), p);
        expect(formatType(again), `${p} ${t}`).toBe(formatType(first));
      }
    }
  });
});

describe('naming standards and physical generation', () => {
  it('applies case, separator, abbreviations and strips accents', () => {
    const ns = createDocument().naming;
    expect(applyNaming('Order Line Number', ns)).toBe('ORDER_LINE_NUM');
    expect(applyNaming('customerName', ns)).toBe('CUSTOMER_NAME');
    expect(applyNaming('Descrição do Item', { ...ns, case: 'lower', abbreviations: [] })).toBe('descricao_do_item');
    expect(applyNaming('Very Long Attribute Name', { ...ns, maxLength: 9 })).toBe('VERY_LONG');
  });

  it('generates a physical model: names, types, links and resolved many-to-many', () => {
    const doc = createSampleDocument();
    const logical = doc.models[0];
    const phys = deriveModel(doc, logical, 'physical', 'sqlserver', 'Physical');
    const t = (n: string) => phys.entities.find((e) => e.name === n)!;
    expect(t('SALES_ORDER')).toBeTruthy();
    expect(col(t('CUSTOMER'), 'CUSTOMER_NAME')).toMatchObject({ dataType: 'VARCHAR', length: 100, nullable: false });
    expect(col(t('PRODUCT'), 'PRODUCT_DESC')!.length).toBe(-1); // TEXT -> VARCHAR(MAX), "Description" abbreviated
    expect(col(t('ORDER_LINE'), 'ORDER_NUM')).toMatchObject({ isPK: true });
    expect(t('CUSTOMER').sourceId).toBe(logical.entities.find((e) => e.name === 'Customer')!.id);
    // many-to-many Supplier/Product became an associative table with a two-part key
    const assoc = t('SUPPLIER_PRODUCT');
    expect(names(assoc).sort()).toEqual(['PRODUCT_ID', 'SUPPLIER_ID']);
    expect(assoc.attributes.every((a) => a.isPK)).toBe(true);
    expect(phys.relationships.some((r) => r.type === 'many-to-many')).toBe(false);
    expect(phys.relationships).toHaveLength(logical.relationships.length + 1);
    // every entity has a diagram position
    for (const e of phys.entities) expect(phys.submodels[0].positions[e.id]).toBeTruthy();
    // recursive relationship survived
    expect(col(t('CATEGORY'), 'PARENT_CATEGORY_ID')!.nullable).toBe(true);
  });

  it('converts a physical model to another platform and back to logical', () => {
    const doc = createSampleDocument();
    const phys = deriveModel(doc, doc.models[0], 'physical', 'sqlserver', 'P');
    convertModelPlatform(phys, 'oracle');
    const customer = phys.entities.find((e) => e.name === 'CUSTOMER')!;
    expect(formatType(col(customer, 'CUSTOMER_NAME')!)).toBe('VARCHAR2(100)');
    expect(formatType(col(customer, 'CUSTOMER_ID')!)).toBe('NUMBER(10)');
    // physical names are translated back into business names through the abbreviation list
    const logical = deriveModel(doc, phys, 'logical', undefined, 'L2');
    const backCustomer = logical.entities.find((e) => e.name === 'Customer')!;
    expect(formatType(col(backCustomer, 'Customer Identifier')!)).toBe('INTEGER');
    expect(logical.entities.map((e) => e.name)).toContain('Order Line');
    expect(col(logical.entities.find((e) => e.name === 'Order Line')!, 'Order Number')).toBeTruthy();
  });

  it('pushes domain changes to bound attributes', () => {
    const doc = createDocument();
    const m = doc.models[0];
    const e = table(m, 'Thing', [['Thing ID', 'INTEGER', true], ['Label', 'VARCHAR(10)']]);
    const domain = doc.domains.find((d) => d.name === 'Name')!;
    col(e, 'Label')!.domainId = domain.id;
    domain.length = 200;
    applyDomains(doc);
    expect(col(e, 'Label')).toMatchObject({ dataType: 'VARCHAR', length: 200, nullable: false });
  });
});

describe('generated diagrams', () => {
  it('a generated physical model has no overlapping boxes', async () => {
    const { measureEntity, intersects, DEFAULT_DISPLAY } = await import('../src/core/layout');
    const doc = createSampleDocument();
    for (const platform of PLATFORMS) {
      const phys = deriveModel(doc, doc.models[0], 'physical', platform, 'P');
      const fk = fkAttrIds(phys);
      const rects = phys.entities.map((e) => {
        const l = measureEntity(e, fk, DEFAULT_DISPLAY);
        const p = phys.submodels[0].positions[e.id];
        return { x: p.x, y: p.y, w: l.w, h: l.h };
      });
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(intersects(rects[i], rects[j]), platform).toBe(false);
    }
  });
});
