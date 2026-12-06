// Runs generated SQL in a real PostgreSQL engine (PGlite: PostgreSQL compiled to WebAssembly)
// and reads the result back through the system catalogs.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import pg from 'pg';
import type { DataModel, Entity } from '../src/core/types';
import { applyOps, compareModels, describeOp, opsToSql } from '../src/core/compare';
import { LOGICAL_TYPES, toPlatformType } from '../src/core/datatypes';
import { generateDDL } from '../src/core/ddl';
import { addEntity, addRelationship, createDocument, createModel, mainSubmodel } from '../src/core/model';
import { applyScd } from '../src/core/patterns';
import { pgSchemaDdl, type Query } from '../src/core/pgcatalog';
import { deriveModel } from '../src/core/physical';
import { createSampleDocument } from '../src/core/sample';
import { importSql } from '../src/core/sqlimport';
import { clone, uid } from '../src/core/util';

const OUT = new URL('./out/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const queryOf = (db: PGlite): Query => async (sql, params) => (await db.query(sql, params as unknown[])).rows as Record<string, unknown>[];
const t = (m: DataModel, name: string): Entity => m.entities.find((e) => e.name.toLowerCase() === name.toLowerCase())!;

async function live(db: PGlite, schema = 'public') {
  const res = importSql(await pgSchemaDdl(queryOf(db), schema), 'postgres', 'db');
  return res;
}

function warehouse(): DataModel {
  const doc = createSampleDocument();
  return deriveModel(doc, doc.models[0], 'physical', 'postgres', 'Warehouse');
}

/** A model that uses everything the PostgreSQL generator can write. */
function richModel(): DataModel {
  const m = warehouse();
  const customer = t(m, 'CUSTOMER');
  customer.attributes[0].identity = true;
  customer.attributes.push(
    { id: uid(), name: 'PROFILE', dataType: 'JSONB', nullable: true, isPK: false, definition: "Free-form profile; it's JSON." },
    { id: uid(), name: 'IS_ACTIVE', dataType: 'BOOLEAN', nullable: false, isPK: false, defaultValue: 'TRUE' },
    { id: uid(), name: 'CREDIT_LIMIT', dataType: 'NUMERIC', length: 12, scale: 2, nullable: false, isPK: false, defaultValue: '0' },
  );
  const col = (e: Entity, n: string) => e.attributes.find((a) => a.name === n)!.id;
  customer.checks = [
    { id: uid(), name: 'CK_CUSTOMER_EMAIL', expression: "EMAIL_ADDRESS LIKE '%@%'" },
    { id: uid(), name: 'CK_CUSTOMER_LIMIT', expression: 'CREDIT_LIMIT >= 0 AND CREDIT_LIMIT < 1000000' },
  ];
  customer.indexes.push(
    { id: uid(), name: 'IX_CUSTOMER_EMAIL', unique: true, attributeIds: [col(customer, 'EMAIL_ADDRESS')], where: 'IS_ACTIVE' },
    { id: uid(), name: 'IX_CUSTOMER_PROFILE', unique: false, attributeIds: [col(customer, 'PROFILE')], kind: 'gin' },
    { id: uid(), name: 'IX_CUSTOMER_NAME', unique: false, attributeIds: [col(customer, 'CUSTOMER_NAME')], includeIds: [col(customer, 'CREATED_DATE')] },
    { id: uid(), name: 'IX_CUSTOMER_CREATED', unique: false, attributeIds: [col(customer, 'CREATED_DATE')], kind: 'brin' },
  );
  const order = t(m, 'SALES_ORDER');
  order.indexes.push({ id: uid(), name: 'IX_ORDER_STATUS', unique: false, attributeIds: [col(order, 'ORDER_STATUS')], kind: 'hash', where: "ORDER_STATUS <> 'CLOSED'" });
  order.checks = [{ id: uid(), name: 'CK_ORDER_STATUS', expression: "ORDER_STATUS IN ('NEW', 'PAID', 'CLOSED')" }];
  const main = mainSubmodel(m);
  const view = addEntity(m, main.id, { x: 0, y: 0 }, 'view', 'V_OPEN_ORDER');
  view.viewSql = "SELECT o.ORDER_NUM, c.CUSTOMER_NAME FROM SALES_ORDER o JOIN CUSTOMER c ON c.CUSTOMER_ID = o.CUSTOMER_ID WHERE o.ORDER_STATUS <> 'CLOSED'";
  view.definition = 'Orders that are not closed.';
  m.objects = [
    { id: uid(), kind: 'sequence', name: 'SEQ_INVOICE', sql: 'CREATE SEQUENCE SEQ_INVOICE START WITH 1000' },
    { id: uid(), kind: 'function', name: 'TOUCH_ORDER', sql: "CREATE FUNCTION TOUCH_ORDER() RETURNS trigger AS $$ BEGIN NEW.ORDER_STATUS := upper(NEW.ORDER_STATUS); RETURN NEW; END; $$ LANGUAGE plpgsql" },
    { id: uid(), kind: 'trigger', name: 'TR_ORDER_TOUCH', sql: 'CREATE TRIGGER TR_ORDER_TOUCH BEFORE INSERT ON SALES_ORDER FOR EACH ROW EXECUTE FUNCTION TOUCH_ORDER()' },
  ];
  return m;
}

describe('PostgreSQL: generated DDL runs and reads back identical', () => {
  it('sample warehouse: create, reverse engineer from the catalog, zero differences', async () => {
    const db = new PGlite();
    const m = warehouse();
    const ddl = generateDDL(m);
    await db.exec(ddl);
    const res = await live(db);
    expect(res.warnings).toEqual([]);
    expect(res.tables).toBe(7);
    expect(res.relationships).toBe(7);
    expect(compareModels(m, res.model).map(describeOp)).toEqual([]);
    // and the other way round: the database model generates nothing against the design
    expect(compareModels(res.model, m).map(describeOp)).toEqual([]);
    await db.close();
  }, 120000);

  it('identity, defaults, checks, partial / GIN / BRIN / hash / covering indexes, view, comments, objects', async () => {
    const db = new PGlite();
    const m = richModel();
    const ddl = generateDDL(m);
    writeFileSync(new URL('pg_rich.sql', OUT), ddl);
    expect(ddl).toContain('CREATE UNIQUE INDEX IX_CUSTOMER_EMAIL ON CUSTOMER (EMAIL_ADDRESS) WHERE IS_ACTIVE');
    expect(ddl).toContain('CREATE INDEX IX_CUSTOMER_PROFILE ON CUSTOMER USING gin (PROFILE)');
    expect(ddl).toContain('CREATE INDEX IX_CUSTOMER_NAME ON CUSTOMER (CUSTOMER_NAME) INCLUDE (CREATED_DATE)');
    expect(ddl).toContain("CREATE INDEX IX_ORDER_STATUS ON SALES_ORDER USING hash (ORDER_STATUS) WHERE ORDER_STATUS <> 'CLOSED'");
    await db.exec(ddl);
    // the trigger works: the engine really accepted function and trigger
    await db.exec("INSERT INTO customer (customer_name, created_date) VALUES ('a', now()); INSERT INTO sales_order (order_num, order_date, order_status, customer_id) VALUES (1, now(), 'new', 1)");
    expect((await db.query<{ order_status: string }>('SELECT order_status FROM sales_order')).rows[0].order_status).toBe('NEW');
    // the check constraints are enforced
    await expect(db.exec("INSERT INTO customer (customer_name, created_date, email_address) VALUES ('b', now(), 'no-at-sign')")).rejects.toThrow(/ck_customer_email/i);
    const res = await live(db);
    writeFileSync(new URL('pg_rich_catalog.sql', OUT), await pgSchemaDdl(queryOf(db)));
    expect(res.warnings).toEqual([]);
    expect(res.views).toBe(1);
    const c = t(res.model, 'customer');
    expect(c.attributes[0].identity).toBe(true);
    expect(c.definition).toBe('A person or organization that places orders.');
    expect(c.attributes.find((a) => a.name === 'profile')!.definition).toBe("Free-form profile; it's JSON.");
    expect(c.indexes.find((ix) => ix.name === 'ix_customer_profile')!.kind).toBe('gin');
    expect(c.indexes.find((ix) => ix.name === 'ix_customer_email')!.where).toBe('is_active');
    expect(c.indexes.find((ix) => ix.name === 'ix_customer_name')!.includeIds).toHaveLength(1);
    expect(res.model.objects?.some((o) => o.kind === 'sequence' && o.name === 'seq_invoice')).toBe(true);
    expect(compareModels(m, res.model).map(describeOp)).toEqual([]);
    await db.close();
  }, 120000);

  it('every logical type survives create -> catalog -> compare', async () => {
    const db = new PGlite();
    const m = createModel('physical', 'Types', 'postgres');
    const e = addEntity(m, m.submodels[0].id, { x: 0, y: 0 }, 'table', 'ALL_TYPES');
    e.attributes = Object.keys(LOGICAL_TYPES).map((name, i) => {
      const arity = LOGICAL_TYPES[name];
      const pt = toPlatformType({ dataType: name, length: arity === 0 ? undefined : arity === 1 ? 20 : 12, scale: arity === 2 ? 3 : undefined }, 'postgres');
      return { id: uid(), name: `C_${name}`, dataType: pt.dataType, length: pt.length, scale: pt.scale, nullable: i !== 0, isPK: i === 0 };
    });
    await db.exec(generateDDL(m));
    const res = await live(db);
    expect(res.warnings).toEqual([]);
    expect(t(res.model, 'all_types').attributes).toHaveLength(Object.keys(LOGICAL_TYPES).length);
    expect(compareModels(m, res.model).map(describeOp)).toEqual([]);
    await db.close();
  }, 120000);

  it('reserved words, mixed case and spaces in names are quoted and survive', async () => {
    const db = new PGlite();
    const m = createModel('physical', 'Odd', 'postgres');
    const e = addEntity(m, m.submodels[0].id, { x: 0, y: 0 }, 'table', 'Order');
    e.attributes = [
      { id: uid(), name: 'Id', dataType: 'INTEGER', nullable: false, isPK: true },
      { id: uid(), name: 'select', dataType: 'VARCHAR', length: 10, nullable: true, isPK: false, defaultValue: "'it''s'" },
      { id: uid(), name: 'Total Amount', dataType: 'NUMERIC', length: 10, scale: 2, nullable: true, isPK: false },
    ];
    const child = addEntity(m, m.submodels[0].id, { x: 0, y: 0 }, 'table', 'Order Line');
    child.attributes = [{ id: uid(), name: 'Line No', dataType: 'INTEGER', nullable: false, isPK: true }];
    addRelationship(m, e.id, child.id, 'identifying');
    await db.exec(generateDDL(m));
    const res = await live(db);
    expect(res.model.entities.map((x) => x.name).sort()).toEqual(['Order', 'Order Line']);
    expect(compareModels(m, res.model).map(describeOp)).toEqual([]);
    await db.close();
  }, 120000);
});

describe('PostgreSQL: ALTER scripts bring a live database in line with the model', () => {
  it('add / alter / drop columns, checks, indexes, keys, tables and views, then zero differences', async () => {
    const db = new PGlite();
    const before = richModel();
    await db.exec(generateDDL(before));
    await db.exec("INSERT INTO customer (customer_name, created_date, email_address) VALUES ('Ann', now(), 'ann@example.com')");

    const after = clone(before);
    const customer = t(after, 'CUSTOMER');
    const col = (e: Entity, n: string) => e.attributes.find((a) => a.name === n)!;
    col(customer, 'CUSTOMER_NAME').length = 200; // widen
    col(customer, 'EMAIL_ADDRESS').nullable = false; // tighten (existing row has a value)
    col(customer, 'CREDIT_LIMIT').defaultValue = '100'; // change default
    customer.attributes.push({ id: uid(), name: 'PHONE', dataType: 'VARCHAR', length: 30, nullable: true, isPK: false, definition: 'Main phone.' });
    customer.attributes = customer.attributes.filter((a) => a.name !== 'PROFILE'); // drop column (and its GIN index)
    customer.indexes = customer.indexes.filter((ix) => ix.name !== 'IX_CUSTOMER_PROFILE');
    customer.checks = customer.checks!.filter((c) => c.name !== 'CK_CUSTOMER_LIMIT');
    customer.checks.push({ id: uid(), name: 'CK_CUSTOMER_NAME', expression: "CUSTOMER_NAME <> ''" });
    customer.indexes.find((ix) => ix.name === 'IX_CUSTOMER_EMAIL')!.where = undefined; // partial -> full
    const supplier = t(after, 'SUPPLIER');
    applyScd(after, supplier, 2, createDocument().naming); // nullable columns only would be safe; table is empty
    const region = addEntity(after, mainSubmodel(after).id, { x: 0, y: 0 }, 'table', 'REGION');
    region.attributes = [
      { id: uid(), name: 'REGION_CODE', dataType: 'CHAR', length: 2, nullable: false, isPK: true },
      { id: uid(), name: 'REGION_NAME', dataType: 'VARCHAR', length: 60, nullable: false, isPK: false },
    ];
    addRelationship(after, region.id, customer.id, 'non-identifying', true);
    t(after, 'V_OPEN_ORDER').viewSql = 'SELECT ORDER_NUM, ORDER_DATE FROM SALES_ORDER';
    after.entities = after.entities.filter((e) => e.name !== 'SUPPLIER_PRODUCT'); // drop table
    after.relationships = after.relationships.filter((r) => after.entities.some((e) => e.id === r.childId) && after.entities.some((e) => e.id === r.parentId));

    const ops = compareModels(after, (await live(db)).model);
    const kinds = new Set(ops.map((o) => o.kind));
    for (const k of ['addTable', 'dropTable', 'addColumn', 'dropColumn', 'alterColumn', 'addIndex', 'dropIndex', 'addCheck', 'dropCheck', 'addFK', 'dropFK', 'dropView', 'addView']) {
      expect(kinds, `expected a ${k} step`).toContain(k);
    }
    const script = opsToSql(ops, 'postgres');
    writeFileSync(new URL('pg_alter_live.sql', OUT), script);
    await db.exec(script);
    expect((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM customer')).rows[0].n).toBe(1); // data kept
    const left = compareModels(after, (await live(db)).model);
    expect(left.map(describeOp)).toEqual([]);

    // merge direction: applying the same steps to a model of the old database gives the new design
    const merged = importSql(await pgSchemaDdl(queryOf(db)), 'postgres', 'm').model;
    applyOps(merged, compareModels(after, merged));
    expect(compareModels(after, merged)).toEqual([]);
    await db.close();
  }, 180000);

  it('a failing script changes nothing (transaction), and a second schema is read on its own', async () => {
    const db = new PGlite();
    await db.exec('CREATE SCHEMA sales; CREATE TABLE sales.a (id integer PRIMARY KEY); CREATE TABLE public.b (id integer PRIMARY KEY)');
    await expect(db.exec('BEGIN; CREATE TABLE sales.c (id integer); CREATE TABLE sales.a (id integer); COMMIT')).rejects.toThrow();
    await db.exec('ROLLBACK');
    const sales = await live(db, 'sales');
    expect(sales.model.entities.map((e) => `${e.schema}.${e.name}`)).toEqual(['sales.a']);
    expect((await live(db)).model.entities.map((e) => e.name)).toEqual(['b']);
    await db.close();
  }, 120000);
});

describe('PostgreSQL wire protocol: the pg driver against a socket server', () => {
  let db: PGlite;
  let server: PGLiteSocketServer;
  const port = 54331;
  beforeAll(async () => {
    db = await PGlite.create();
    server = new PGLiteSocketServer({ db, port, host: '127.0.0.1' });
    await server.start();
  }, 120000);
  afterAll(async () => {
    await server.stop();
    await db.close();
  });

  it('reads the catalog over a real connection with bound parameters', async () => {
    const m = warehouse();
    const client = new pg.Client({ connectionString: `postgres://postgres@127.0.0.1:${port}/postgres`, ssl: false });
    await client.connect();
    try {
      await client.query(generateDDL(m));
      const query: Query = async (sql, params) => (await client.query(sql, params as unknown[])).rows;
      const res = importSql(await pgSchemaDdl(query), 'postgres', 'db');
      expect(res.tables).toBe(7);
      expect(compareModels(m, res.model).map(describeOp)).toEqual([]);
      // a schema name is data, never SQL text
      expect(await pgSchemaDdl(query, "x'; DROP TABLE customer; --")).toContain('-- Schema');
      expect((await client.query('SELECT count(*)::int AS n FROM pg_class WHERE relname = $1', ['customer'])).rows[0].n).toBe(1);
    } finally {
      await client.end();
    }
  }, 120000);
});
