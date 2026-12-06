import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import type { DataModel, Domain, Entity } from '../src/core/types';
import { PLATFORMS } from '../src/core/types';
import { findMatches, importDictionaryCsv, parseCsv, replaceAll } from '../src/core/bulk';
import { compareModels, deployableOps, describeOp, opsToSql } from '../src/core/compare';
import { domainTypeName, generateDDL, ruleCheck, valuesCheck } from '../src/core/ddl';
import { dictionaryCsv } from '../src/core/exporters';
import { parseDocument, serializeDocument } from '../src/core/io';
import { addEntity, copyEntities, createDocument, createModel, deleteEntities, duplicateEntities, mainSubmodel, pasteEntities } from '../src/core/model';
import { applyDomainChecks } from '../src/core/patterns';
import { pgSchemaDdl, type Query } from '../src/core/pgcatalog';
import { deriveModel } from '../src/core/physical';
import { createSampleDocument } from '../src/core/sample';
import { importSql } from '../src/core/sqlimport';
import { uid } from '../src/core/util';
import { validateModel } from '../src/core/validate';

const OUT = new URL('./out/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const t = (m: DataModel, name: string): Entity => {
  const e = m.entities.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!e) throw new Error(`no ${name} in ${m.entities.map((x) => x.name).join(', ')}`);
  return e;
};
const queryOf = (db: PGlite): Query => async (sql, params) => (await db.query(sql, params as unknown[])).rows as Record<string, unknown>[];
const warehouse = () => {
  const doc = createSampleDocument();
  const m = deriveModel(doc, doc.models[0], 'physical', 'postgres', 'Warehouse');
  doc.models.push(m);
  return { doc, m };
};

describe('index column sort order', () => {
  it('DESC columns are written where the platform takes them, read back and compared', () => {
    for (const p of PLATFORMS) {
      const doc = createSampleDocument();
      const m = deriveModel(doc, doc.models[0], 'physical', p, 'X');
      const order = t(m, 'SALES_ORDER');
      const date = order.attributes.find((a) => a.name === 'ORDER_DATE')!;
      const num = order.attributes.find((a) => a.name === 'ORDER_NUM')!;
      order.indexes.push({ id: uid(), name: 'IX_ORDER_RECENT', unique: false, attributeIds: [date.id, num.id], descIds: [date.id] });
      const ddl = generateDDL(m);
      writeFileSync(new URL(`desc_${p}.sql`, OUT), ddl);
      const supported = ['sqlserver', 'postgres', 'mysql', 'oracle', 'db2'].includes(p);
      if (supported) expect(ddl, p).toContain('IX_ORDER_RECENT ON SALES_ORDER (ORDER_DATE DESC, ORDER_NUM)');
      else expect(ddl, p).not.toContain('ORDER_DATE DESC');
      const back = importSql(ddl, p, 'back');
      expect(deployableOps(compareModels(m, back.model), p).map(describeOp), p).toEqual([]);
      if (supported) {
        const ix = t(back.model, 'SALES_ORDER').indexes.find((x) => x.name === 'IX_ORDER_RECENT')!;
        expect(ix.descIds, p).toHaveLength(1);
      }
    }
  });

  it('a changed sort order is a difference and its ALTER script recreates the index', () => {
    const { m } = warehouse();
    const changed = JSON.parse(JSON.stringify(m)) as DataModel;
    const c = t(changed, 'CUSTOMER');
    c.indexes.push({ id: uid(), name: 'IX_CUSTOMER_CREATED', unique: false, attributeIds: [c.attributes[3].id], descIds: [c.attributes[3].id] });
    const base = JSON.parse(JSON.stringify(m)) as DataModel;
    const b = t(base, 'CUSTOMER');
    b.indexes.push({ id: uid(), name: 'IX_CUSTOMER_CREATED', unique: false, attributeIds: [b.attributes[3].id] });
    const ops = compareModels(changed, base);
    expect(ops.map(describeOp).sort()).toEqual(['CUSTOMER: add index IX_CUSTOMER_CREATED (CREATED_DATE DESC)', 'CUSTOMER: drop index IX_CUSTOMER_CREATED (CREATED_DATE)']);
    expect(opsToSql(ops, 'postgres')).toContain('CREATE INDEX IX_CUSTOMER_CREATED ON CUSTOMER (CREATED_DATE DESC)');
  });
});

describe('domains: reference values, rules, database types', () => {
  const setup = () => {
    const doc = createSampleDocument();
    const qty: Domain = { id: uid(), name: 'Positive Quantity', dataType: 'INTEGER', nullable: false, rule: 'VALUE > 0 AND VALUE < 10000' };
    const status: Domain = { id: uid(), name: 'Order Status Code', dataType: 'VARCHAR', length: 20, nullable: false, values: ['NEW', 'PAID'] };
    doc.domains.push(qty, status);
    const logical = doc.models[0];
    t(logical, 'Order Line').attributes.find((a) => a.name === 'Quantity')!.domainId = qty.id;
    t(logical, 'Sales Order').attributes.find((a) => a.name === 'Order Status')!.domainId = status.id;
    return { doc, logical, qty, status };
  };

  it('rules become column checks with VALUE replaced outside strings and names', () => {
    const d: Domain = { id: 'x', name: 'x', dataType: 'VARCHAR', nullable: true, rule: "VALUE <> 'VALUE' AND LENGTH(VALUE) > 1 AND \"VALUE\" IS NOT NULL AND my_value > 0" };
    expect(ruleCheck(d, 'CODE')).toBe("CODE <> 'VALUE' AND LENGTH(CODE) > 1 AND \"VALUE\" IS NOT NULL AND my_value > 0");
    expect(valuesCheck({ ...d, values: ["it's", 'b'] }, 'C')).toBe("C IN ('it''s', 'b')");
    const { doc, logical } = setup();
    const pg = deriveModel(doc, logical, 'physical', 'postgres', 'PG');
    expect(t(pg, 'ORDER_LINE').checks!.map((c) => c.expression)).toEqual(['QTY > 0 AND QTY < 10000']);
    expect(t(pg, 'ORDER_LINE').checks![0].generated?.kind).toBe('rule');
  });

  it('generated checks follow the domain: changed, then removed when the list or the binding goes', () => {
    const { doc, logical, status } = setup();
    const pg = deriveModel(doc, logical, 'physical', 'postgres', 'PG');
    const so = t(pg, 'SALES_ORDER');
    so.checks!.push({ id: uid(), name: 'CK_MINE', expression: 'ORDER_DATE > DATE \'2000-01-01\'' });
    status.values = ['NEW', 'PAID', 'SHIPPED'];
    expect(applyDomainChecks(pg, doc.domains)).toBe(1);
    expect(so.checks!.find((c) => c.generated)!.expression).toContain("'SHIPPED'");
    status.values = undefined;
    expect(applyDomainChecks(pg, doc.domains)).toBe(1);
    expect(so.checks!.map((c) => c.name)).toEqual(['CK_MINE']); // the user's own check stays
    status.values = ['A'];
    applyDomainChecks(pg, doc.domains);
    so.attributes.find((a) => a.name === 'ORDER_STATUS')!.domainId = undefined;
    applyDomainChecks(pg, doc.domains);
    expect(so.checks!.map((c) => c.name)).toEqual(['CK_MINE']);
    // a 0.4 file had value checks without a marker: they are adopted, not duplicated
    status.values = ['X', 'Y'];
    so.attributes.find((a) => a.name === 'ORDER_STATUS')!.domainId = status.id;
    so.checks!.push({ id: uid(), name: 'CK_OLD', expression: "ORDER_STATUS IN ('X')" });
    applyDomainChecks(pg, doc.domains);
    expect(so.checks!.filter((c) => c.expression.startsWith('ORDER_STATUS IN')).map((c) => [c.name, c.expression])).toEqual([['CK_OLD', "ORDER_STATUS IN ('X', 'Y')"]]);
  });

  it('PostgreSQL domain and SQL Server alias type: DDL, round trip, and a real PostgreSQL run', async () => {
    const { doc, logical, qty, status } = setup();
    qty.dbType = true;
    status.dbType = true;
    expect(domainTypeName(status)).toBe('Order_Status_Code');
    const pg = deriveModel(doc, logical, 'physical', 'postgres', 'PG');
    expect(t(pg, 'SALES_ORDER').checks).toBeUndefined(); // the checks live in the domain
    const ddl = generateDDL(pg, { domains: doc.domains, dropFirst: true });
    writeFileSync(new URL('domains_postgres.sql', OUT), ddl);
    expect(ddl).toContain("CREATE DOMAIN Order_Status_Code AS VARCHAR(20) CHECK (VALUE IN ('NEW', 'PAID'))");
    expect(ddl).toContain('CREATE DOMAIN Positive_Quantity AS INTEGER CHECK (VALUE > 0 AND VALUE < 10000)');
    expect(ddl).toContain("ORDER_STATUS Order_Status_Code DEFAULT 'NEW' NOT NULL");
    expect(ddl.indexOf('CREATE DOMAIN')).toBeLessThan(ddl.indexOf('CREATE TABLE'));
    expect(ddl).toContain('DROP DOMAIN IF EXISTS Positive_Quantity');
    // the script round trip resolves domains to their base types
    const back = importSql(ddl, 'postgres', 'back');
    expect(compareModels(pg, back.model).map(describeOp)).toEqual([]);
    // and in a real engine the domain checks hold, and the catalog reads the base types
    const db = new PGlite();
    await db.exec(ddl.replace(/^DROP .*$/gm, ''));
    await db.exec("INSERT INTO customer (customer_id, customer_name, created_date) VALUES (1, 'a', now())");
    await expect(db.exec("INSERT INTO sales_order (order_num, order_date, order_status, customer_id) VALUES (1, now(), 'LOST', 1)")).rejects.toThrow(/order_status_code/i);
    await db.exec("INSERT INTO sales_order (order_num, order_date, order_status, customer_id) VALUES (1, now(), 'PAID', 1)");
    const live = importSql(await pgSchemaDdl(queryOf(db)), 'postgres', 'db');
    expect(compareModels(pg, live.model).map(describeOp)).toEqual([]);
    await db.close();
    // SQL Server: an alias type; the checks stay on the columns
    const ss = deriveModel(doc, logical, 'physical', 'sqlserver', 'SS');
    const ssDdl = generateDDL(ss, { domains: doc.domains });
    writeFileSync(new URL('domains_sqlserver.sql', OUT), ssDdl);
    expect(ssDdl).toContain('CREATE TYPE Order_Status_Code FROM VARCHAR(20)');
    expect(ssDdl).toContain('ORDER_STATUS Order_Status_Code DEFAULT');
    expect(ssDdl).toContain("CHECK (ORDER_STATUS IN ('NEW', 'PAID'))");
    expect(compareModels(ss, importSql(ssDdl, 'sqlserver', 'b').model).map(describeOp)).toEqual([]);
    // other platforms inline the base type
    const my = deriveModel(doc, logical, 'physical', 'mysql', 'MY');
    expect(generateDDL(my, { domains: doc.domains })).not.toContain('Order_Status_Code');
  }, 120000);
});

describe('property definitions', () => {
  it('validation reports missing required values and values of the wrong type', () => {
    const doc = createSampleDocument();
    doc.propertyDefs = [
      { id: 'p1', name: 'Source system', type: 'list', options: ['CRM', 'ERP'], appliesTo: 'entity', required: true },
      { id: 'p2', name: 'Load order', type: 'number', appliesTo: 'entity' },
      { id: 'p3', name: 'Reviewed on', type: 'date', appliesTo: 'attribute' },
      { id: 'p4', name: 'Certified', type: 'boolean', appliesTo: 'both' },
    ];
    const m = doc.models[0];
    const c = t(m, 'Customer');
    c.props = { 'Source system': 'CRM', 'Load order': 'first', Certified: 'yes' };
    t(m, 'Product').props = { 'Source system': 'Excel' };
    c.attributes[1].props = { 'Reviewed on': '2026-13-45', 'Load order': '1' };
    const msgs = validateModel(m, {}, { propertyDefs: doc.propertyDefs }).map((i) => i.message);
    expect(msgs).toContain('Entity "Customer": property "Load order" must be a number, not "first".');
    expect(msgs).toContain('Entity "Customer": property "Certified" must be true or false, not "yes".');
    expect(msgs).toContain('Entity "Product": "Excel" is not an allowed value of property "Source system".');
    expect(msgs).toContain('Entity "Order Line" has no value for required property "Source system".');
    expect(msgs).toContain('"Customer.Customer Name": property "Reviewed on" must be a date (YYYY-MM-DD), not "2026-13-45".');
    // "Load order" applies to entities only: no message for the attribute
    expect(msgs.some((x) => x.includes('Customer.Customer Name": property "Load order"'))).toBe(false);
    // survives a save; hostile definitions are dropped
    const raw = JSON.parse(serializeDocument(doc));
    raw.propertyDefs.push({ name: '__proto__', type: 'text' }, { name: 'source SYSTEM', type: 'text' }, { name: 'x', type: 'evil', appliesTo: 'nowhere' });
    const back = parseDocument(JSON.stringify(raw));
    expect(back.propertyDefs!.map((p) => `${p.name}:${p.type}:${p.appliesTo}`)).toEqual([
      'Source system:list:entity', 'Load order:number:entity', 'Reviewed on:date:attribute', 'Certified:boolean:both', 'x:text:both',
    ]);
  });
});

describe('roles and privileges', () => {
  const withRoles = (p: (typeof PLATFORMS)[number]) => {
    const doc = createSampleDocument();
    const m = deriveModel(doc, doc.models[0], 'physical', p, 'R');
    m.roles = [
      { id: 'r1', name: 'app_reader', privileges: m.entities.map((e) => ({ entityId: e.id, ops: 'S' })) },
      { id: 'r2', name: 'order_clerk', description: 'Takes orders', privileges: [{ entityId: t(m, 'SALES_ORDER').id, ops: 'SIUD' }, { entityId: t(m, 'ORDER_LINE').id, ops: 'SI' }] },
    ];
    return m;
  };
  it('every platform writes roles in its own syntax', () => {
    const expected: Record<string, string> = {
      postgres: 'GRANT SELECT, INSERT, UPDATE, DELETE ON SALES_ORDER TO order_clerk',
      sqlserver: 'GRANT SELECT, INSERT, UPDATE, DELETE ON SALES_ORDER TO order_clerk',
      mysql: 'GRANT SELECT, INSERT ON ORDER_LINE TO order_clerk',
      oracle: 'GRANT SELECT ON CUSTOMER TO app_reader',
      snowflake: 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE SALES_ORDER TO ROLE order_clerk',
      redshift: 'GRANT SELECT ON CUSTOMER TO ROLE app_reader',
      db2: 'GRANT SELECT, INSERT ON TABLE ORDER_LINE TO ROLE order_clerk',
      databricks: 'GRANT SELECT, MODIFY ON TABLE SALES_ORDER TO order_clerk',
      teradata: 'GRANT SELECT ON PRODUCT TO app_reader',
      hana: 'GRANT SELECT ON PRODUCT TO app_reader',
      synapse: 'GRANT SELECT ON PRODUCT TO app_reader',
      fabric: 'GRANT SELECT ON PRODUCT TO app_reader',
      hive: 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE SALES_ORDER TO ROLE order_clerk',
    };
    for (const p of PLATFORMS) {
      const ddl = generateDDL(withRoles(p));
      writeFileSync(new URL(`roles_${p}.sql`, OUT), ddl);
      if (p === 'bigquery') {
        expect(ddl).toContain('BigQuery grants access through IAM roles');
        expect(ddl).not.toContain('GRANT SELECT');
        continue;
      }
      expect(ddl, p).toContain(expected[p]);
      if (p === 'databricks') expect(ddl).not.toContain('CREATE ROLE');
      else expect(ddl, p).toMatch(/CREATE ROLE (IF NOT EXISTS )?order_clerk/);
      expect(ddl.indexOf('GRANT'), p).toBeGreaterThan(ddl.lastIndexOf('CREATE TABLE'));
    }
  });
  it('the PostgreSQL script runs: roles exist and hold exactly their privileges', async () => {
    const m = withRoles('postgres');
    const db = new PGlite();
    await db.exec(generateDDL(m));
    const rows = (await db.query<{ grantee: string; table_name: string; privilege_type: string }>(
      "select grantee, table_name, privilege_type from information_schema.role_table_grants where grantee in ('app_reader', 'order_clerk') order by 1, 2, 3",
    )).rows;
    expect(rows.filter((r) => r.grantee === 'app_reader').map((r) => r.privilege_type)).toEqual(Array(7).fill('SELECT'));
    expect(rows.filter((r) => r.grantee === 'order_clerk').map((r) => `${r.table_name}:${r.privilege_type}`)).toEqual([
      'order_line:INSERT', 'order_line:SELECT', 'sales_order:DELETE', 'sales_order:INSERT', 'sales_order:SELECT', 'sales_order:UPDATE',
    ]);
    await db.close();
  }, 120000);
  it('roles survive a save, deleted tables leave them, validation flags empty and duplicate roles', () => {
    const m = withRoles('postgres');
    const doc = createDocument('R');
    doc.models = [m];
    m.roles!.push({ id: 'r3', name: 'APP_READER', privileges: [] });
    const msgs = validateModel(m).map((i) => i.message);
    expect(msgs).toContain('Duplicate role name "APP_READER".');
    expect(msgs).toContain('Role "APP_READER" has no privileges.');
    const back = parseDocument(serializeDocument(doc));
    expect(back.models[0].roles).toEqual(m.roles);
    deleteEntities(m, [t(m, 'SALES_ORDER').id]);
    expect(m.roles![1].privileges.map((p) => p.ops)).toEqual(['SI']);
    // privileges on missing objects and junk letters are dropped when a file is read
    const raw = JSON.parse(serializeDocument(doc));
    raw.models[0].roles[0].privileges.push({ entityId: 'ghost', ops: 'S' }, { entityId: raw.models[0].entities[0].id, ops: 'XS' });
    expect(parseDocument(JSON.stringify(raw)).models[0].roles![0].privileges.length).toBe(m.roles![0].privileges.length);
  });
});

describe('business data objects', () => {
  it('groups keep their members through saves and deletes', () => {
    const doc = createSampleDocument();
    const m = doc.models[0];
    m.groups = [{ id: 'g1', name: 'Ordering', entityIds: [t(m, 'Sales Order').id, t(m, 'Order Line').id], color: '#2563eb', description: 'Orders and lines' }];
    const back = parseDocument(serializeDocument(doc));
    expect(back.models[0].groups).toEqual(m.groups);
    deleteEntities(m, [t(m, 'Order Line').id]);
    expect(m.groups[0].entityIds).toHaveLength(1);
    m.groups.push({ id: 'g2', name: 'Empty', entityIds: [] });
    expect(validateModel(m).map((i) => i.message)).toContain('Business data object "Empty" has no members.');
    const raw = JSON.parse(serializeDocument(doc));
    raw.models[0].groups[0].color = 'red;background:url(x)';
    raw.models[0].groups[0].entityIds.push('ghost');
    const safe = parseDocument(JSON.stringify(raw)).models[0].groups![0];
    expect(safe.color).toBeUndefined();
    expect(safe.entityIds).toEqual([t(m, 'Sales Order').id]);
  });
});

describe('copy and paste between models', () => {
  it('logical to physical: new ids and names, converted types, relationships among the copies', () => {
    const doc = createSampleDocument();
    const logical = doc.models[0];
    const ids = [t(logical, 'Sales Order').id, t(logical, 'Order Line').id, t(logical, 'Product').id];
    const data = copyEntities(logical, mainSubmodel(logical), ids)!;
    expect(data.relationships).toHaveLength(2); // order -> line, product -> line; category and customer stay behind
    const pg = createModel('physical', 'PG', 'postgres');
    const res = pasteEntities(pg, pg.submodels[0].id, data, { x: 100, y: 200 });
    expect(res.ids).toHaveLength(3);
    expect(pg.entities.map((e) => e.name)).toEqual(['Sales Order', 'Product', 'Order Line']);
    expect(t(pg, 'Product').attributes.find((a) => a.name === 'Unit Price')!.dataType).toBe('DECIMAL');
    expect(t(pg, 'Product').attributes.find((a) => a.name === 'Product Description')!.dataType).toBe('TEXT');
    expect(t(pg, 'Sales Order').attributes.find((a) => a.name === 'Order Status')!.dataType).toBe('VARCHAR');
    expect(t(pg, 'Sales Order').attributes.find((a) => a.name === 'Order Date')!.dataType).toBe('DATE');
    expect(pg.relationships).toHaveLength(2);
    expect(new Set(pg.entities.map((e) => e.id)).size).toBe(3);
    expect(pg.entities.every((e) => !ids.includes(e.id))).toBe(true);
    const pos = Object.values(mainSubmodel(pg).positions);
    expect(Math.min(...pos.map((p) => p.x))).toBe(100);
    expect(Math.min(...pos.map((p) => p.y))).toBe(200);
    expect(validateModel(pg).filter((i) => i.severity === 'error')).toEqual([]);
    expect(importSql(generateDDL(pg), 'postgres').relationships).toBe(2);
    // pasting again into the same model gives fresh names
    pasteEntities(pg, pg.submodels[0].id, data, { x: 0, y: 0 });
    expect(pg.entities.map((e) => e.name).slice(3)).toEqual(['Sales Order_2', 'Product_2', 'Order Line_2']);
    // many-to-many relationships cannot go into a physical model
    const m2m = copyEntities(logical, mainSubmodel(logical), [t(logical, 'Supplier').id, t(logical, 'Product').id])!;
    expect(pasteEntities(createModel('physical', 'x', 'oracle'), 'none', m2m, { x: 0, y: 0 }).notes[0]).toMatch(/Many-to-many/);
  });
  it('duplicate keeps index options and generated checks attached to the copies', () => {
    const { doc, m } = warehouse();
    const status = { id: uid(), name: 'S', dataType: 'VARCHAR', length: 5, nullable: true, values: ['A', 'B'] };
    doc.domains.push(status);
    const so = t(m, 'SALES_ORDER');
    so.attributes.find((a) => a.name === 'ORDER_STATUS')!.domainId = status.id;
    applyDomainChecks(m, doc.domains);
    so.indexes.push({ id: uid(), name: 'IX_D', unique: false, attributeIds: [so.attributes[1].id], descIds: [so.attributes[1].id] });
    const [copyId] = duplicateEntities(m, m.submodels[0].id, [so.id]);
    const copy = m.entities.find((e) => e.id === copyId)!;
    const ix = copy.indexes.find((x) => x.name === 'IX_D')!;
    expect(ix.descIds).toEqual([copy.attributes[1].id]);
    const ck = copy.checks!.find((c) => c.generated)!;
    expect(ck.generated!.attrId).toBe(copy.attributes.find((a) => a.name === 'ORDER_STATUS')!.id);
    expect(applyDomainChecks(m, doc.domains)).toBe(0);
  });
});

describe('find and replace', () => {
  it('previews, skips what would break names, renames foreign keys consistently', () => {
    const { doc, m } = warehouse();
    const opts = { find: 'order', replace: 'purchase', matchCase: false, wholeWord: false, names: true, definitions: true, notes: false, modelIds: [m.id] };
    const matches = findMatches(doc, opts);
    expect(matches.some((x) => x.path === 'SALES_ORDER' && x.after === 'SALES_purchase')).toBe(true);
    expect(matches.some((x) => x.field === 'definition' && x.after.includes('purchases'))).toBe(true);
    const res = replaceAll(doc, opts);
    expect(res.changed).toBeGreaterThan(5);
    expect(t(m, 'SALES_purchase').attributes[0].name).toBe('purchase_NUM');
    // the child column follows its parent
    expect(t(m, 'purchase_LINE').attributes.find((a) => a.name === 'purchase_NUM')).toBeTruthy();
    expect(validateModel(m).filter((i) => i.severity === 'error')).toEqual([]);
    // whole word, unicode letters
    const d2 = createDocument('u');
    const e = addEntity(d2.models[0], d2.models[0].submodels[0].id, { x: 0, y: 0 }, 'table', 'Situação');
    e.definition = 'Situação e situação_antiga';
    const r2 = replaceAll(d2, { ...opts, find: 'situação', replace: 'estado', wholeWord: true, modelIds: [d2.models[0].id] });
    expect(e.name).toBe('estado');
    expect(e.definition).toBe('estado e situação_antiga');
    expect(r2.changed).toBe(2);
    // a replacement that would duplicate or empty a name is skipped
    const d3 = createDocument('d');
    const sub = d3.models[0].submodels[0].id;
    addEntity(d3.models[0], sub, { x: 0, y: 0 }, 'table', 'A1');
    addEntity(d3.models[0], sub, { x: 0, y: 0 }, 'table', 'B1');
    const r3 = replaceAll(d3, { ...opts, find: 'B', replace: 'A', modelIds: [d3.models[0].id] });
    expect(r3).toEqual({ changed: 0, skipped: 1 });
    expect(findMatches(d3, { ...opts, find: 'A1', replace: '', modelIds: [d3.models[0].id] })[0].blocked).toMatch(/empty/);
  });
});

describe('data dictionary CSV round trip', () => {
  it('export, edit as a spreadsheet would, import: values land on the right objects', () => {
    const { doc, m } = warehouse();
    doc.glossary.push({ id: 'term1', name: 'Customer' });
    const csv = dictionaryCsv(doc);
    const rows = parseCsv(csv);
    const header = rows[0];
    const col = (name: string) => header.indexOf(name);
    const find = (model: string, entity: string, attr: string) => rows.find((r) => r[0] === model && r[3] === entity && r[4] === attr)!;
    const cust = find('Warehouse', 'CUSTOMER', '');
    cust[col('Definition')] = 'Anyone who has bought something';
    cust[col('Owner')] = 'Sales';
    cust[col('Classification')] = 'Confidential; PII';
    cust[col('Retention')] = '10 years';
    cust[col('Properties')] = 'Source=CRM; Load=nightly';
    const email = find('Warehouse', 'CUSTOMER', 'EMAIL_ADDRESS');
    email[col('Definition')] = 'Main e-mail, "verified"';
    email[col('Masking')] = 'partial';
    email[col('Data type')] = 'VARCHAR(320)';
    email[col('Nullable')] = 'N';
    email[col('Business term')] = 'Customer';
    const fk = find('Warehouse', 'SALES_ORDER', 'CUSTOMER_ID');
    fk[col('Data type')] = 'BIGINT'; // foreign keys follow their parent: ignored
    const bad = find('Warehouse', 'PRODUCT', 'PRODUCT_NAME');
    bad[col('Domain')] = 'No Such Domain';
    rows.push(['Warehouse', '', '', 'GHOST', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
    const edited = rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\r\n');
    const res = importDictionaryCsv(doc, edited);
    expect(res.errors).toEqual(['Line 30: domain "No Such Domain" does not exist.'.replace('30', String(rows.indexOf(bad) + 1))]);
    expect(res.unmatched).toEqual([`Line ${rows.length}: Warehouse / GHOST not found.`]);
    const c = t(m, 'CUSTOMER');
    expect([c.definition, c.owner, c.tags, c.retention, c.props]).toEqual(['Anyone who has bought something', 'Sales', ['Confidential', 'PII'], '10 years', { Source: 'CRM', Load: 'nightly' }]);
    const ea = c.attributes.find((a) => a.name === 'EMAIL_ADDRESS')!;
    expect([ea.definition, ea.masking, ea.dataType, ea.length, ea.nullable, ea.termId]).toEqual(['Main e-mail, "verified"', 'partial', 'VARCHAR', 320, false, 'term1']);
    expect(t(m, 'SALES_ORDER').attributes.find((a) => a.name === 'CUSTOMER_ID')!.dataType).toBe('INTEGER');
    // exporting again and importing that changes nothing
    const again = importDictionaryCsv(doc, dictionaryCsv(doc));
    expect(again.updated).toBe(0);
    expect(again.errors).toEqual([]);
    // a formula guard written by the export is undone on import
    const guarded = parseCsv(dictionaryCsv(doc));
    expect(guarded.length).toBeGreaterThan(10);
    const old = 'Model,Model type,Platform,Entity,Role,Attribute,Data type,Nullable,Primary key,Foreign key,Default,Domain,Classification,Business term,Owner,Steward,Entity definition,Attribute definition\r\n';
    expect(importDictionaryCsv(doc, old).errors[0]).toMatch(/older version/);
    expect(importDictionaryCsv(doc, 'a,b\r\n1,2').errors[0]).toMatch(/Not a data dictionary CSV/);
  });
  it('the CSV reader handles quotes, line breaks inside cells and a BOM', () => {
    expect(parseCsv('﻿a,"b ""q"", c","line\r\nbreak"\r\n1,,3\n')).toEqual([['a', 'b "q", c', 'line\r\nbreak'], ['1', '', '3']]);
  });
});
