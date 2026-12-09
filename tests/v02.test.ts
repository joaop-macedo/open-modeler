import { describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { DataModel, Entity } from '../src/core/types';
import { PLATFORMS } from '../src/core/types';
import { compareModels, describeOp } from '../src/core/compare';
import { DIALECT, generateDDL } from '../src/core/ddl';
import { csvCell, dbtSchemaYaml, dictionaryCsv, jsonSchema, stmCsv } from '../src/core/exporters';
import { lineageEdges, termUsage, traceLineage, whereUsed } from '../src/core/governance';
import { inferRelationships } from '../src/core/infer';
import { parseDocument, serializeDocument } from '../src/core/io';
import { createBaseline, createModel } from '../src/core/model';
import { deriveModel } from '../src/core/physical';
import { generateReport } from '../src/core/report';
import { createSampleDocument } from '../src/core/sample';
import { importSql } from '../src/core/sqlimport';
import { applyFixes, validateModel } from '../src/core/validate';

const OUT = new URL('./out/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const t = (m: DataModel, name: string): Entity => m.entities.find((e) => e.name.toLowerCase() === name.toLowerCase())!;
const c = (e: Entity, name: string) => e.attributes.find((a) => a.name.toLowerCase() === name.toLowerCase())!;

function governed() {
  const doc = createSampleDocument();
  const logical = doc.models[0];
  const customer = t(logical, 'Customer');
  customer.owner = 'Sales Operations';
  customer.steward = 'R. Almeida';
  customer.role = 'dimension';
  customer.tags = ['Confidential'];
  c(customer, 'Email Address').tags = ['PII'];
  customer.checks = [{ id: 'ck1', name: 'CK Customer Email', expression: "EMAIL_ADDRESS LIKE '%@%'" }];
  doc.glossary.push({ id: 'term1', name: 'Customer', definition: 'A party that buys from us.', synonyms: 'Client, Buyer' });
  customer.termId = 'term1';
  c(customer, 'Customer Name').termId = 'term1';
  t(logical, 'Sales Order').role = 'fact';
  return { doc, logical };
}

describe('conceptual models and metadata carried into physical models', () => {
  it('derives conceptual -> logical -> physical and keeps governance metadata', () => {
    const { doc, logical } = governed();
    logical.kind = 'conceptual';
    const lg = deriveModel(doc, logical, 'logical', undefined, 'L');
    expect(lg.kind).toBe('logical');
    expect(lg.relationships.some((r) => r.type === 'many-to-many')).toBe(true);
    const phys = deriveModel(doc, lg, 'physical', 'postgres', 'P');
    const customer = t(phys, 'CUSTOMER');
    expect(customer).toMatchObject({ role: 'dimension', owner: 'Sales Operations', tags: ['Confidential'], termId: 'term1' });
    expect(c(customer, 'EMAIL_ADDRESS').tags).toEqual(['PII']);
    expect(customer.checks).toHaveLength(1);
  });
});

describe('check constraints and deployment hooks', () => {
  for (const platform of PLATFORMS) {
    it(`${platform}: emitted, reverse engineered, hooks placed first and last`, () => {
      const { doc, logical } = governed();
      const phys = deriveModel(doc, logical, 'physical', platform, 'P');
      t(phys, 'CUSTOMER').checks![0].name = 'CK_CUSTOMER_EMAIL';
      t(phys, 'ORDER_LINE').checks = [{ id: 'x', name: 'CK_LINE_QTY', expression: 'QTY > 0 AND (LINE_AMT >= 0)' }];
      phys.preSql = '-- before\nSELECT 1;';
      phys.postSql = 'SELECT 2;';
      const ddl = generateDDL(phys);
      writeFileSync(new URL(`checks_${platform}.sql`, OUT), ddl);
      expect(ddl.indexOf('SELECT 1;')).toBeLessThan(ddl.indexOf('CREATE TABLE'));
      expect(ddl.trimEnd().endsWith('SELECT 2;')).toBe(true);
      if (DIALECT[platform].checks === 'none') {
        expect(ddl).not.toContain('CHECK (');
        expect(ddl).toContain('check constraint(s) on ORDER_LINE skipped');
        expect(validateModel(phys).some((i) => i.message.includes(`not supported on ${platform}`))).toBe(true);
        return;
      }
      expect(ddl).toContain("CONSTRAINT CK_CUSTOMER_EMAIL CHECK (EMAIL_ADDRESS LIKE '%@%')");
      expect(ddl).toContain('CONSTRAINT CK_LINE_QTY CHECK (QTY > 0 AND (LINE_AMT >= 0))');
      // Delta Lake adds checks after the table exists
      if (platform === 'databricks') expect(ddl).toContain('ALTER TABLE ORDER_LINE ADD CONSTRAINT CK_LINE_QTY CHECK');
      const back = importSql(ddl, platform);
      expect(back.warnings).toEqual([]);
      expect(t(back.model, 'ORDER_LINE').checks).toEqual([expect.objectContaining({ name: 'CK_LINE_QTY', expression: 'QTY > 0 AND (LINE_AMT >= 0)' })]);
      expect(t(back.model, 'CUSTOMER').checks![0].expression).toBe("EMAIL_ADDRESS LIKE '%@%'");
      const d = DIALECT[platform];
      const lost = (op: ReturnType<typeof compareModels>[number]) =>
        (op.kind === 'addFK' && d.fk === 'none') || (op.kind === 'addIndex' && d.indexes === 'none' && (!op.index.unique || d.uniqueConstraint === null));
      expect(compareModels(phys, back.model).filter((op) => !lost(op)).map(describeOp)).toEqual([]);
    });
  }

  it('reads column-level and ALTER TABLE checks', () => {
    const r = importSql(
      `CREATE TABLE p (id int PRIMARY KEY, price numeric(8,2) CONSTRAINT ck_price CHECK (price >= 0), qty int CHECK (qty > 0));
       ALTER TABLE p ADD CONSTRAINT ck_both CHECK ((price * qty) < 1000000);`, 'postgres');
    expect(r.model.entities[0].checks!.map((k) => `${k.name}: ${k.expression}`)).toEqual([
      'ck_price: price >= 0', 'CK_p: qty > 0', 'ck_both: (price * qty) < 1000000',
    ]);
    expect(r.model.entities[0].attributes).toHaveLength(3);
  });
});

describe('relationship inference', () => {
  const lake = `
    CREATE TABLE customers (id BIGINT NOT NULL PRIMARY KEY, name VARCHAR(100));
    CREATE TABLE product (product_id INT NOT NULL PRIMARY KEY, sku VARCHAR(20));
    CREATE TABLE orders (order_id BIGINT NOT NULL PRIMARY KEY, customer_id BIGINT NOT NULL, product_id INT NULL, id BIGINT, note_id VARCHAR(10));
    CREATE TABLE order_notes (order_id BIGINT NOT NULL, line INT NOT NULL, PRIMARY KEY (order_id, line));`;

  it('links columns named after another table key, leaves the rest alone', () => {
    const plain = importSql(lake, 'postgres');
    expect(plain.relationships).toBe(0);
    const r = importSql(lake, 'postgres', 'Lake', { inferRelationships: true });
    const rels = r.model.relationships.map((x) => {
      const child = r.model.entities.find((e) => e.id === x.childId)!;
      const parent = r.model.entities.find((e) => e.id === x.parentId)!;
      const col = child.attributes.find((a) => a.id === x.pairs[0].childAttrId)!;
      return `${child.name}.${col.name} -> ${parent.name} ${x.type}${x.optional ? ' optional' : ''}`;
    });
    expect(rels.sort()).toEqual([
      'order_notes.order_id -> orders identifying',
      'orders.customer_id -> customers non-identifying',
      'orders.product_id -> product non-identifying optional',
    ]);
    expect(r.warnings.join(' ')).toMatch(/3 relationship\(s\) were inferred/);
    // nothing was added or renamed, and nullability was not changed
    expect(t(r.model, 'orders').attributes.map((a) => `${a.name}:${a.nullable}`)).toEqual(['order_id:false', 'customer_id:false', 'product_id:true', 'id:true', 'note_id:true']);
    // a second run finds nothing new
    expect(inferRelationships(r.model)).toHaveLength(0);
  });

  it('never runs when the script already declares foreign keys', () => {
    const r = importSql(lake + 'ALTER TABLE orders ADD FOREIGN KEY (product_id) REFERENCES product (product_id);', 'postgres', 'x', { inferRelationships: true });
    expect(r.relationships).toBe(1);
  });
});

describe('validation rules and automatic fixes', () => {
  it('flags unindexed foreign keys and fixes them', () => {
    const { doc, logical } = governed();
    const phys = deriveModel(doc, logical, 'physical', 'sqlserver', 'P');
    const before = validateModel(phys).filter((i) => i.fix === 'index-fk');
    // ORDER_LINE.ORDER_NUM is the second key column, so the key does not cover it; the associative
    // table's first key column is covered by its primary key.
    expect(before.map((i) => i.message).sort()).toEqual([
      'Foreign key "CATEGORY_CATEGORY" on "CATEGORY" has no supporting index.',
      'Foreign key "CATEGORY_PRODUCT" on "PRODUCT" has no supporting index.',
      'Foreign key "CUSTOMER_SALES_ORDER" on "SALES_ORDER" has no supporting index.',
      'Foreign key "FK_SUPPLIER_PRODUCT_PRODUCT" on "SUPPLIER_PRODUCT" has no supporting index.',
      'Foreign key "PRODUCT_ORDER_LINE" on "ORDER_LINE" has no supporting index.',
      'Foreign key "SALES_ORDER_ORDER_LINE" on "ORDER_LINE" has no supporting index.',
    ]);
    expect(applyFixes(phys, before)).toBe(6);
    expect(validateModel(phys).filter((i) => i.fix)).toEqual([]);
    expect(applyFixes(phys, before)).toBe(0);
    expect(generateDDL(phys)).toContain('CREATE INDEX IX_CUSTOMER_SALES_ORDER ON SALES_ORDER (CUSTOMER_ID)');
  });

  it('finds circular dependencies, role rule breaks and unowned classified data', () => {
    const r = importSql(
      `CREATE TABLE a (id int primary key, b_id int not null); CREATE TABLE b (id int primary key, a_id int not null);
       ALTER TABLE a ADD CONSTRAINT fa FOREIGN KEY (b_id) REFERENCES b (id); ALTER TABLE b ADD CONSTRAINT fb FOREIGN KEY (a_id) REFERENCES a (id);`, 'postgres');
    const m = r.model;
    t(m, 'a').role = 'hub';
    t(m, 'b').role = 'satellite';
    t(m, 'b').tags = ['PII'];
    const msgs = validateModel(m).map((i) => i.message);
    expect(msgs.filter((x) => x.startsWith('Circular'))).toHaveLength(1);
    expect(msgs).toContain('Hub "a" must not depend on other tables.');
    expect(msgs).toContain('Table "b" holds classified data but has no data owner.');
    expect(msgs).not.toContain('Satellite "b" must hang off a hub or a link.');
    const fact = createModel('logical', 'f');
    fact.entities.push({ id: 'e', kind: 'table', name: 'Sales', attributes: [], indexes: [], role: 'fact' });
    expect(validateModel(fact).map((i) => i.message)).toContain('Fact "Sales" references no dimension.');
  });
});

describe('lineage, impact analysis and baselines', () => {
  it('follows generation links and mappings in both directions', () => {
    const { doc, logical } = governed();
    const staging = importSql('CREATE TABLE stg_customer (cust_no INT NOT NULL PRIMARY KEY, mail VARCHAR(255));', 'postgres', 'Staging').model;
    const phys = deriveModel(doc, logical, 'physical', 'snowflake', 'Warehouse');
    doc.models.push(staging, phys);
    doc.mappings.push({
      id: 'm1', sourceModelId: staging.id, sourceEntityId: staging.entities[0].id, sourceAttrId: c(staging.entities[0], 'mail').id,
      targetModelId: phys.id, targetEntityId: t(phys, 'CUSTOMER').id, targetAttrId: c(t(phys, 'CUSTOMER'), 'EMAIL_ADDRESS').id,
      expression: 'LOWER(TRIM(mail))', notes: 'dedupe first',
    });
    expect(lineageEdges(doc).filter((e) => e.via === 'generated')).toHaveLength(6);
    const up = traceLineage(doc, { modelId: phys.id, entityId: t(phys, 'CUSTOMER').id }, 'upstream').map((s) => `${s.via}: ${s.label}${s.detail ? ' | ' + s.detail : ''}`);
    expect(up.sort()).toEqual(['generated: Logical / Customer', 'mapping: Staging / stg_customer | mail -> EMAIL_ADDRESS: LOWER(TRIM(mail))']);
    const down = traceLineage(doc, { modelId: staging.id, entityId: staging.entities[0].id }, 'downstream');
    expect(down.map((s) => s.label)).toEqual(['Warehouse / CUSTOMER']);
    expect(traceLineage(doc, { modelId: logical.id, entityId: t(logical, 'Customer').id }, 'downstream').map((s) => s.label)).toEqual(['Warehouse / CUSTOMER']);
    const used = whereUsed(doc, { modelId: logical.id, entityId: t(logical, 'Customer').id }).map((u) => u.label);
    expect(used).toContain('Child Sales Order references it through Customer_Sales Order');
    expect(used).toContain('Bound to glossary term Customer');
    expect(termUsage(doc, 'term1').sort()).toEqual(['Logical / Customer', 'Logical / Customer.Customer Name', 'Warehouse / CUSTOMER', 'Warehouse / CUSTOMER.CUSTOMER_NAME']);

    const stm = stmCsv(doc);
    expect(stm).toContain('Warehouse,CUSTOMER,EMAIL_ADDRESS,VARCHAR(255),Staging,stg_customer,mail,VARCHAR(255),LOWER(TRIM(mail)),dedupe first');

    // dangling mappings disappear on load, valid ones survive
    doc.mappings.push({ ...doc.mappings[0], id: 'm2', sourceEntityId: 'gone' });
    const loaded = parseDocument(serializeDocument(doc));
    expect(loaded.mappings.map((m) => m.id)).toEqual(['m1']);
    expect(generateReport(loaded)).toContain('Source-to-Target Mappings');
  });

  it('a baseline is a frozen copy that Compare can diff against, renames included', () => {
    const { doc, logical } = governed();
    const phys = deriveModel(doc, logical, 'physical', 'postgres', 'P');
    const base = createBaseline(phys, 'P [baseline 1]', '2026-12-06T05:00:00Z');
    expect(base.baselineOf).toBe(phys.id);
    expect(compareModels(phys, base)).toEqual([]);
    t(phys, 'SUPPLIER').name = 'VENDOR';
    c(t(phys, 'PRODUCT'), 'UNIT_PRICE').length = 12;
    expect(compareModels(phys, base).map(describeOp)).toEqual(['Rename table SUPPLIER to VENDOR', 'PRODUCT.UNIT_PRICE: type DECIMAL(10,2) -> DECIMAL(12,2)']);
    expect(t(base, 'SUPPLIER')).toBeTruthy();
    // baselines are not lineage sources
    doc.models.push(phys, base);
    expect(lineageEdges(doc).every((e) => e.to.modelId !== base.id && e.from.modelId !== base.id)).toBe(true);
  });
});

describe('exports', () => {
  it('CSV cells are quoted and cannot inject spreadsheet formulas', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b "c"')).toBe('"a,b ""c"""');
    expect(csvCell('=HYPERLINK("http://evil","x")')).toBe('"\'=HYPERLINK(""http://evil"",""x"")"');
    expect(csvCell('-1+1')).toBe("'-1+1");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell(undefined)).toBe('');
  });

  it('data dictionary CSV, JSON Schema and dbt schema.yml', () => {
    const { doc, logical } = governed();
    const phys = deriveModel(doc, logical, 'physical', 'postgres', 'P');
    doc.models.push(phys);
    const csv = dictionaryCsv(doc);
    // one row per entity with its own values, then one per attribute with the attribute's
    expect(csv).toContain('Logical,Logical,,Customer,,Dimension,,,,,,,Confidential,Customer,Sales Operations,R. Almeida,A person or organization that places orders.,,,');
    expect(csv).toContain('Logical,Logical,,Customer,Email Address,,VARCHAR(255),Y,,,,,PII,,,,,,,');
    expect(csv.split('\r\n').length).toBeGreaterThan(40);

    const schema = JSON.parse(jsonSchema(phys));
    expect(schema.$defs.CUSTOMER.required).toEqual(['CUSTOMER_ID', 'CUSTOMER_NAME', 'CREATED_DATE']);
    expect(schema.$defs.CUSTOMER.properties.EMAIL_ADDRESS).toEqual({ type: ['string', 'null'], maxLength: 255, 'x-classification': ['PII'] });
    expect(schema.$defs.PRODUCT.properties.UNIT_PRICE).toEqual({ type: 'number' });
    expect(schema.$defs.SALES_ORDER.properties.ORDER_DATE).toEqual({ type: 'string', format: 'date' });

    const yml = dbtSchemaYaml(phys);
    writeFileSync(new URL('schema.yml', OUT), yml);
    expect(yml).toContain('  - name: "SALES_ORDER"');
    expect(yml).toContain("              to: ref('CUSTOMER')\n              field: \"CUSTOMER_ID\"");
    expect(yml).toMatch(/- name: "CUSTOMER_ID"\n\s+data_type: "integer"\n\s+tests:\n\s+- not_null\n\s+- unique/);
    expect(yml).toContain('classification: ["PII"]');
  });
});

describe('file compatibility', () => {
  it('a version 0.1 file opens unchanged and gains default governance sections', () => {
    const { doc } = governed();
    const old = JSON.parse(serializeDocument(createSampleDocument()));
    delete old.glossary;
    delete old.tags;
    delete old.mappings;
    const loaded = parseDocument(JSON.stringify(old));
    expect(loaded.glossary).toEqual([]);
    expect(loaded.mappings).toEqual([]);
    expect(loaded.tags.map((x) => x.name)).toContain('PII');
    expect(loaded.models[0].entities.map((e) => e.name)).toEqual(old.models[0].entities.map((e: Entity) => e.name));
    // and the full v0.2 document round-trips exactly
    expect(parseDocument(serializeDocument(doc))).toEqual(JSON.parse(JSON.stringify(doc)));
    // hostile governance content is neutralised
    const bad = JSON.parse(serializeDocument(doc));
    bad.tags = [{ name: 'X', color: 'red;background:url(//evil)' }, { name: 'x', color: '#000000' }, 5];
    bad.models[0].entities[0].role = 'admin';
    bad.models[0].entities[0].termId = 'nope';
    bad.models[0].entities[0].tags = ['ok', 7, ''];
    const fixed = parseDocument(JSON.stringify(bad));
    expect(fixed.tags).toEqual([{ name: 'X', color: '#64748b' }]);
    expect(fixed.models[0].entities[0]).toMatchObject({ role: undefined, termId: undefined, tags: ['ok'] });
  });
});

describe('fixtures for the command line test', () => {
  it('writes a governed sample document', () => {
    const { doc, logical } = governed();
    const phys = deriveModel(doc, logical, 'physical', 'postgres', 'Warehouse');
    t(phys, 'CUSTOMER').checks![0].name = 'CK_CUSTOMER_EMAIL';
    doc.models.push(phys);
    writeFileSync(new URL('sample.dmj', OUT), serializeDocument(doc));
    writeFileSync(new URL('warehouse.sql', OUT), generateDDL(phys));
    const drifted = generateDDL(phys).replace('PHONE', 'PHONE').replace('    EMAIL_ADDRESS VARCHAR(255) NULL,\n', '');
    writeFileSync(new URL('warehouse_drifted.sql', OUT), drifted);
    expect(readFileSync(new URL('sample.dmj', OUT), 'utf8')).toContain('"modeler-dm"');
    expect(drifted).not.toContain('EMAIL_ADDRESS VARCHAR(255)');
  });
});
