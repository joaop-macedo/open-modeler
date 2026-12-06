import { describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { DataModel, Entity } from '../src/core/types';
import { PLATFORMS } from '../src/core/types';
import { compareModels, describeOp, opsToSql } from '../src/core/compare';
import { DIALECT, effectiveIndex, generateDDL, mentions, viewOrder } from '../src/core/ddl';
import { generateDocx } from '../src/core/docx';
import { dictionaryCsv, stmCsv } from '../src/core/exporters';
import { lineageGraph } from '../src/core/governance';
import {
  avroSchema, detectInterop, importAvro, importDbtManifest, importInterop, importJsonSchema, importOpenApi, importProtobuf, mongoValidators,
} from '../src/core/interop';
import { parseDocument, serializeDocument } from '../src/core/io';
import { forceLayout, intersects, layoutEntities } from '../src/core/layout';
import { addEntity, addRelationship, createDocument, createModel, fkAttrIds, mainSubmodel } from '../src/core/model';
import { addAuditColumns, applyDomainChecks, applyScd, domainCheck } from '../src/core/patterns';
import { deriveModel } from '../src/core/physical';
import { addProcess, cellOps, crudCsv, crudGaps, deleteProcess, pruneProcesses, setCell, toggleCell } from '../src/core/process';
import { generateReport } from '../src/core/report';
import { createSampleDocument } from '../src/core/sample';
import { detectPlatform, importSql } from '../src/core/sqlimport';
import { uid } from '../src/core/util';
import { validateModel } from '../src/core/validate';
import { crc32, zip } from '../src/core/zip';

const OUT = new URL('./out/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const t = (m: DataModel, name: string): Entity => {
  const e = m.entities.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!e) throw new Error(`no ${name} in ${m.entities.map((x) => x.name).join(', ')}`);
  return e;
};
const cols = (e: Entity) => e.attributes.map((a) => `${a.name}${a.isPK ? '*' : ''}${a.nullable ? '?' : ''}:${a.dataType}${a.length !== undefined ? `(${a.length}${a.scale !== undefined ? ',' + a.scale : ''})` : ''}`);

function indexed(platform: (typeof PLATFORMS)[number]): DataModel {
  const m = createModel('physical', 'Ix', platform);
  const e = addEntity(m, m.submodels[0].id, { x: 0, y: 0 }, 'table', 'EVENT');
  const type = platform === 'oracle' ? 'NUMBER' : platform === 'bigquery' ? 'INT64' : 'INT';
  e.attributes = ['EVENT_ID', 'KIND', 'PAYLOAD', 'AT'].map((name, i) => ({ id: `a${i}`, name, dataType: type, length: platform === 'oracle' ? 10 : undefined, nullable: i > 0, isPK: i === 0 }));
  e.indexes = [
    { id: 'i1', name: 'IX_KIND', unique: false, attributeIds: ['a1'], kind: 'clustered' },
    { id: 'i2', name: 'IX_PAYLOAD', unique: true, attributeIds: ['a2'], kind: 'gin' },
    { id: 'i3', name: 'IX_AT', unique: true, attributeIds: ['a3'], where: 'KIND = 1', includeIds: ['a1'] },
    { id: 'i4', name: 'IX_BITMAP', unique: false, attributeIds: ['a1', 'a3'], kind: 'bitmap' },
    { id: 'i5', name: 'IX_FT', unique: false, attributeIds: ['a2'], kind: 'fulltext' },
    { id: 'i6', name: 'IX_CS', unique: false, attributeIds: ['a2', 'a3'], kind: 'columnstore' },
  ];
  return m;
}

describe('index kinds, partial and covering indexes', () => {
  it('each platform writes what it supports and nothing else', () => {
    const ddl = (p: (typeof PLATFORMS)[number]) => {
      const text = generateDDL(indexed(p));
      writeFileSync(new URL(`indexes_${p}.sql`, OUT), text);
      return text;
    };
    const ss = ddl('sqlserver');
    expect(ss).toContain('CONSTRAINT PK_EVENT PRIMARY KEY NONCLUSTERED (EVENT_ID)');
    expect(ss).toContain('CREATE CLUSTERED INDEX IX_KIND ON EVENT (KIND)');
    expect(ss).toContain('CREATE UNIQUE INDEX IX_AT ON EVENT (AT) INCLUDE (KIND) WHERE KIND = 1');
    expect(ss).toContain('CREATE NONCLUSTERED COLUMNSTORE INDEX IX_CS ON EVENT (PAYLOAD, AT)');
    expect(ss).toContain('CREATE UNIQUE INDEX IX_PAYLOAD ON EVENT (PAYLOAD)'); // gin is not a SQL Server kind
    const pgsql = ddl('postgres');
    expect(pgsql).toContain('CREATE INDEX IX_PAYLOAD ON EVENT USING gin (PAYLOAD)'); // GIN cannot be unique
    expect(pgsql).toContain('CREATE UNIQUE INDEX IX_AT ON EVENT (AT) INCLUDE (KIND) WHERE KIND = 1');
    expect(pgsql).toContain('CREATE INDEX IX_KIND ON EVENT (KIND)');
    expect(pgsql).toContain('CONSTRAINT PK_EVENT PRIMARY KEY (EVENT_ID)');
    const my = ddl('mysql');
    expect(my).toContain('CREATE FULLTEXT INDEX IX_FT ON EVENT (PAYLOAD)');
    expect(my).toContain('CREATE UNIQUE INDEX IX_AT ON EVENT (AT);');
    const ora = ddl('oracle');
    expect(ora).toContain('CREATE BITMAP INDEX IX_BITMAP ON EVENT (KIND, AT)');
    expect(ora).not.toContain('WHERE KIND');
    for (const p of PLATFORMS) {
      const text = ddl(p);
      if (DIALECT[p].indexes === 'none') expect(text, p).not.toMatch(/CREATE .*INDEX/);
    }
  });

  it('validation says what is dropped; round trip keeps kind, filter and included columns', () => {
    const issues = validateModel(indexed('mysql')).map((i) => i.message);
    expect(issues).toContain('Index "IX_KIND" on "EVENT": clustered indexes are not available on mysql; a regular index is created.');
    expect(issues).toContain('Index "IX_AT" on "EVENT": the filter is not supported here and is left out; the index covers every row.');
    expect(validateModel(indexed('postgres')).map((i) => i.message)).toContain('Index "IX_PAYLOAD" on "EVENT": a gin index cannot be unique; UNIQUE is left out.');
    for (const p of ['sqlserver', 'postgres', 'mysql', 'oracle'] as const) {
      const m = indexed(p);
      const back = importSql(generateDDL(m), p, 'back');
      expect(back.warnings, p).toEqual([]);
      expect(compareModels(m, back.model).map(describeOp), p).toEqual([]);
      const ev = t(back.model, 'EVENT');
      for (const ix of m.entities[0].indexes) {
        const real = effectiveIndex(p, { name: ix.name, unique: ix.unique, cols: ['x'], kind: ix.kind, where: ix.where, include: ix.includeIds ? ['KIND'] : undefined });
        const got = ev.indexes.find((x) => x.name === ix.name)!;
        expect(got.kind, `${p} ${ix.name} kind`).toBe(real.kind);
        expect(got.where, `${p} ${ix.name} where`).toBe(real.where);
        expect(got.includeIds?.length ?? 0, `${p} ${ix.name} include`).toBe(real.include?.length ?? 0);
      }
    }
  });

  it('a changed filter or kind is a difference; an unsupported option is not', () => {
    const a = indexed('postgres');
    const b = indexed('postgres');
    b.entities[0].indexes[2].where = 'KIND = 2';
    b.entities[0].indexes[1].kind = 'gist';
    const ops = compareModels(a, b);
    expect(ops.map(describeOp).sort()).toEqual([
      'EVENT: add gin index IX_PAYLOAD (PAYLOAD)',
      'EVENT: add unique index IX_AT (AT) where KIND = 1',
      'EVENT: drop index IX_AT (AT)',
      'EVENT: drop index IX_PAYLOAD (PAYLOAD)',
    ]);
    expect(opsToSql(ops, 'postgres')).toContain('CREATE UNIQUE INDEX IX_AT ON EVENT (AT) INCLUDE (KIND) WHERE KIND = 1');
    const c = indexed('mysql');
    const d = indexed('mysql');
    d.entities[0].indexes[2].where = 'KIND = 2'; // MySQL has no filtered indexes: no difference to report
    expect(compareModels(c, d)).toEqual([]);
  });
});

describe('importer: stored programs with their own terminators', () => {
  it('Oracle: a line with "/" ends a PL/SQL block', () => {
    const sql = `CREATE TABLE emp (id NUMBER(10) PRIMARY KEY, name VARCHAR2(50));
CREATE SEQUENCE emp_seq;
CREATE OR REPLACE TRIGGER emp_bi BEFORE INSERT ON emp FOR EACH ROW
BEGIN
  IF :NEW.id IS NULL THEN
    SELECT emp_seq.NEXTVAL INTO :NEW.id FROM dual;
  END IF;
END;
/
CREATE OR REPLACE PACKAGE BODY emp_api AS
  PROCEDURE touch IS BEGIN NULL; END;
END emp_api;
/
CREATE TABLE dept (id NUMBER(10) PRIMARY KEY);
`;
    const r = importSql(sql, 'oracle');
    expect(r.warnings).toEqual([]);
    expect(r.tables).toBe(2);
    const objects = r.model.objects!;
    expect(objects.map((o) => `${o.kind}:${o.name}`).sort()).toEqual(['other:emp_api', 'sequence:emp_seq', 'trigger:emp_bi']);
    expect(objects.find((o) => o.name === 'emp_bi')!.sql).toMatch(/END IF;\nEND$/);
    // forward engineering writes the object back unchanged
    expect(generateDDL(r.model)).toContain('SELECT emp_seq.NEXTVAL INTO :NEW.id FROM dual;');
  });

  it('MySQL: DELIMITER blocks', () => {
    const sql = "CREATE TABLE t (id INT NOT NULL AUTO_INCREMENT, total DECIMAL(10,2), PRIMARY KEY (id)) ENGINE=InnoDB;\n" +
      "DELIMITER $$\n" +
      "CREATE DEFINER=`root`@`localhost` PROCEDURE add_total(IN p INT)\nBEGIN\n  UPDATE t SET total = total + 1 WHERE id = p;\n  SELECT 'a;b';\nEND$$\n" +
      "CREATE TRIGGER t_bi BEFORE INSERT ON t FOR EACH ROW BEGIN SET NEW.total = 0; END$$\n" +
      "DELIMITER ;\n" +
      "CREATE TABLE u (id INT PRIMARY KEY);\n";
    const r = importSql(sql, 'mysql');
    expect(r.warnings).toEqual([]);
    expect(r.tables).toBe(2);
    expect(r.model.objects!.map((o) => `${o.kind}:${o.name}`).sort()).toEqual(['procedure:add_total', 'trigger:t_bi']);
    expect(r.model.objects!.find((o) => o.kind === 'procedure')!.sql).toContain("SELECT 'a;b';\nEND");
    expect(t(r.model, 't').attributes[0].identity).toBe(true);
  });
});

describe('domains with reference values, SCD and audit patterns', () => {
  it('reference values become CHECK ... IN (...) where checks exist', () => {
    const doc = createSampleDocument();
    const status = { id: uid(), name: 'Order Status', dataType: 'VARCHAR', length: 20, nullable: false, values: ['NEW', 'PAID', "WON'T SHIP"] };
    const rating = { id: uid(), name: 'Rating', dataType: 'INTEGER', nullable: true, values: ['1', '2', '3'] };
    doc.domains.push(status, rating);
    const order = t(doc.models[0], 'Sales Order');
    order.attributes.find((a) => a.name === 'Order Status')!.domainId = status.id;
    order.attributes.push({ id: uid(), name: 'Rating', dataType: 'INTEGER', nullable: true, isPK: false, domainId: rating.id });
    expect(domainCheck(rating, 'R')).toBe('R IN (1, 2, 3)');
    const pgm = deriveModel(doc, doc.models[0], 'physical', 'postgres', 'PG');
    expect(t(pgm, 'SALES_ORDER').checks!.map((c) => `${c.name}: ${c.expression}`)).toEqual([
      "CK_SALES_ORDER_ORDER_STATUS: ORDER_STATUS IN ('NEW', 'PAID', 'WON''T SHIP')",
      'CK_SALES_ORDER_RATING: RATING IN (1, 2, 3)',
    ]);
    expect(generateDDL(pgm)).toContain("CONSTRAINT CK_SALES_ORDER_ORDER_STATUS CHECK (ORDER_STATUS IN ('NEW', 'PAID', 'WON''T SHIP'))");
    // changing the list updates the existing check instead of adding a second one
    status.values = ['NEW', 'DONE'];
    expect(applyDomainChecks(pgm, doc.domains)).toBe(1);
    expect(t(pgm, 'SALES_ORDER').checks).toHaveLength(2);
    expect(applyDomainChecks(pgm, doc.domains)).toBe(0);
    // Snowflake has no check constraints: nothing is added, nothing to warn about
    const snow = deriveModel(doc, doc.models[0], 'physical', 'snowflake', 'SF');
    expect(t(snow, 'SALES_ORDER').checks).toBeUndefined();
  });

  it('SCD type 2, type 1 and audit columns follow the model kind and naming standards', () => {
    const doc = createSampleDocument();
    const logical = doc.models[0];
    expect(applyScd(logical, t(logical, 'Customer'), 2, doc.naming)).toEqual(['Valid From', 'Valid To', 'Is Current']);
    expect(applyScd(logical, t(logical, 'Customer'), 2, doc.naming)).toEqual([]); // idempotent
    expect(t(logical, 'Customer').scd).toBe(2);
    const phys = deriveModel(doc, logical, 'physical', 'sqlserver', 'SS');
    expect(t(phys, 'CUSTOMER').scd).toBe(2);
    expect(cols(t(phys, 'CUSTOMER')).slice(-3)).toEqual(['VALID_FROM:DATETIME2', 'VALID_TO?:DATETIME2', 'IS_CURRENT:BIT']);
    expect(applyScd(phys, t(phys, 'SUPPLIER'), 1, doc.naming)).toEqual(['UPDATED_AT']);
    expect(addAuditColumns(phys, t(phys, 'SUPPLIER'), doc.naming)).toEqual(['CREATED_AT', 'CREATED_BY', 'UPDATED_BY']);
    expect(cols(t(phys, 'SUPPLIER')).slice(-4)).toEqual(['UPDATED_AT:DATETIME2', 'CREATED_AT:DATETIME2', 'CREATED_BY:VARCHAR(100)', 'UPDATED_BY?:VARCHAR(100)']);
    expect(validateModel(phys).filter((i) => i.severity === 'error')).toEqual([]);
  });
});

describe('validation: normal forms, class words, masking', () => {
  it('finds repeating groups, missing class words and unmasked personal data', () => {
    const doc = createDocument('V');
    const m = doc.models[0];
    const e = addEntity(m, m.submodels[0].id, { x: 0, y: 0 }, 'table', 'Contact');
    const a = (name: string, extra: object = {}) => ({ id: uid(), name, dataType: 'VARCHAR', length: 30, nullable: true, isPK: false, ...extra });
    e.attributes = [a('Contact ID', { isPK: true, nullable: false }), a('Phone 1'), a('Phone 2'), a('Phone_3'), a('Email', { tags: ['PII'] }), a('Tax Number', { tags: ['PII'], masking: 'hash' }), a('Line1 Address')];
    doc.naming.classWords = ['ID', 'Number', 'Name'];
    const msgs = validateModel(m, {}, { naming: doc.naming }).map((i) => `${i.severity}: ${i.message}`);
    expect(msgs).toContain('warning: "Contact" has a repeating group: Phone 1, Phone 2, Phone_3 (first normal form).');
    expect(msgs).toContain('info: "Contact.Email" does not end with a class word.');
    expect(msgs).not.toContain('info: "Contact.Tax Number" does not end with a class word.');
    expect(msgs).toContain('info: "Contact.Email" is classified PII but has no masking rule.');
    expect(msgs.some((x) => x.includes('Tax Number" is classified'))).toBe(false);
    expect(msgs.some((x) => x.includes('Line1 Address') && x.includes('repeating'))).toBe(false);
    // class words are a logical-model rule: the physical model is not checked against them
    const phys = deriveModel(doc, m, 'physical', 'postgres', 'P');
    expect(validateModel(phys, {}, { naming: doc.naming }).some((i) => i.message.includes('class word'))).toBe(false);
    // rules can be switched off like any other
    const off = validateModel(m, { '"…" has a repeating group': 'off' }, { naming: doc.naming });
    expect(off.some((i) => i.message.includes('repeating group'))).toBe(false);
  });
});

describe('schema interchange: imports', () => {
  it('JSON Schema: nested objects, arrays, $ref, allOf, enums, nullability, keys', () => {
    const schema = {
      $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Order',
      type: 'object', required: ['id', 'customer', 'lines'],
      properties: {
        id: { type: 'integer', format: 'int64', description: 'Order number' },
        placedAt: { type: 'string', format: 'date-time' },
        status: { enum: ['NEW', 'SHIPPED'] },
        note: { type: ['string', 'null'], maxLength: 500 },
        customer: { $ref: '#/$defs/Customer' },
        shipTo: { type: 'object', properties: { street: { type: 'string' }, zip: { type: 'string', maxLength: 10 } }, required: ['zip'] },
        lines: { type: 'array', items: { $ref: '#/$defs/Line' } },
        tags: { type: 'array', items: { type: 'string', maxLength: 30 } },
        extra: { anyOf: [{ type: 'string' }, { type: 'number' }] },
        elsewhere: { $ref: 'https://example.com/other.json' },
      },
      $defs: {
        Party: { type: 'object', properties: { partyId: { type: 'string', format: 'uuid' }, name: { type: 'string', maxLength: 80 } }, required: ['partyId', 'name'] },
        Customer: { allOf: [{ $ref: '#/$defs/Party' }, { type: 'object', properties: { vip: { type: 'boolean' } } }] },
        Line: { type: 'object', properties: { sku: { type: 'string', maxLength: 20 }, qty: { type: 'integer' }, price: { type: 'number' } }, required: ['sku', 'qty'] },
        __proto__: { type: 'object', properties: { polluted: { type: 'string' } } },
      },
    };
    const r = importJsonSchema(JSON.stringify(schema));
    const m = r.model;
    expect(m.kind).toBe('logical');
    expect(m.entities.map((e) => e.name).sort()).toEqual(['Customer', 'Line', 'Order', 'Order Ship To', 'Order Tags', 'Party']);
    const order = t(m, 'Order');
    expect(cols(order)).toEqual([
      'id*:BIGINT', 'placedAt?:DATETIME', 'status?:VARCHAR(7)', 'note?:VARCHAR(500)', 'extra?:JSON', 'elsewhere?:JSON', 'Customer ID:INTEGER',
    ]);
    expect(order.attributes[0].definition).toBe('Order number');
    expect(order.attributes[2].definition).toBe('Allowed values: NEW, SHIPPED.');
    expect(cols(t(m, 'Customer'))).toEqual(['Customer ID*:INTEGER', 'partyId:UNIQUEID', 'name:VARCHAR(80)', 'vip?:BOOLEAN']);
    expect(cols(t(m, 'Line'))).toEqual(['sku:VARCHAR(20)', 'qty:INTEGER', 'price?:DOUBLE', 'id:BIGINT']);
    expect(cols(t(m, 'Order Ship To'))).toEqual(['street?:TEXT', 'zip:VARCHAR(10)', 'id:BIGINT']);
    expect(cols(t(m, 'Order Tags'))).toEqual(['Value:VARCHAR(30)', 'id:BIGINT']);
    expect(r.relationships).toBe(4);
    expect(r.notes.join('\n')).toMatch(/elsewhere|example\.com/);
    expect(r.notes.join('\n')).toMatch(/Customer has no key in the source/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(validateModel(m).filter((i) => i.severity === 'error')).toEqual([]);
    // positions exist for every entity and the model can go on to a physical platform
    expect(Object.keys(mainSubmodel(m).positions)).toHaveLength(m.entities.length);
    const doc = createDocument('x');
    doc.models = [m];
    const phys = deriveModel(doc, m, 'physical', 'postgres', 'P');
    expect(importSql(generateDDL(phys), 'postgres').tables).toBe(6);
  });

  it('OpenAPI 3 and Swagger 2 documents', () => {
    const api = {
      openapi: '3.0.3', info: { title: 'Pet Store' }, paths: {},
      components: { schemas: {
        Pet: { type: 'object', required: ['id', 'name'], properties: { id: { type: 'integer' }, name: { type: 'string' }, bornOn: { type: 'string', format: 'date', nullable: true }, owner: { $ref: '#/components/schemas/Owner' }, photos: { type: 'array', items: { type: 'string', format: 'binary' } } } },
        Owner: { type: 'object', required: ['ownerId'], properties: { ownerId: { type: 'string', format: 'uuid' }, email: { type: 'string', maxLength: 120 } } },
        Error: { type: 'string' },
      } },
    };
    const r = importOpenApi(JSON.stringify(api));
    expect(r.model.name).toBe('Pet Store');
    expect(r.model.entities.map((e) => e.name).sort()).toEqual(['Owner', 'Pet', 'Pet Photos']);
    expect(cols(t(r.model, 'Pet'))).toEqual(['id*:INTEGER', 'name:TEXT', 'bornOn?:DATE', 'ownerId?:UNIQUEID']);
    expect(cols(t(r.model, 'Owner'))).toEqual(['ownerId*:UNIQUEID', 'email?:VARCHAR(120)']);
    const swagger = { swagger: '2.0', info: { title: 'Old' }, definitions: { Thing: { type: 'object', properties: { id: { type: 'integer' } } } } };
    expect(importOpenApi(JSON.stringify(swagger)).model.entities.map((e) => e.name)).toEqual(['Thing']);
    expect(() => importOpenApi('{"a":1}')).toThrow(/Not an OpenAPI document/);
    expect(() => importOpenApi('openapi: 3.0.0')).toThrow(/No object definitions/);
  });

  it('Avro: unions, logical types, nested records, arrays, enums', () => {
    const schema = {
      type: 'record', name: 'Order', namespace: 'com.shop', doc: 'A customer order',
      fields: [
        { name: 'id', type: 'long' },
        { name: 'placed', type: { type: 'long', logicalType: 'timestamp-millis' } },
        { name: 'total', type: { type: 'bytes', logicalType: 'decimal', precision: 12, scale: 2 }, doc: 'Order total' },
        { name: 'coupon', type: ['null', 'string'], default: null },
        { name: 'status', type: { type: 'enum', name: 'Status', symbols: ['NEW', 'SHIPPED'] } },
        { name: 'buyer', type: { type: 'record', name: 'Buyer', fields: [{ name: 'buyerId', type: { type: 'string', logicalType: 'uuid' } }, { name: 'born', type: ['null', { type: 'int', logicalType: 'date' }] }] } },
        { name: 'lines', type: { type: 'array', items: { type: 'record', name: 'Line', fields: [{ name: 'sku', type: 'string' }, { name: 'qty', type: 'int' }] } } },
        { name: 'labels', type: { type: 'array', items: 'string' } },
        { name: 'attrs', type: { type: 'map', values: 'string' } },
        { name: 'either', type: ['string', 'int'] },
      ],
    };
    const r = importAvro(JSON.stringify(schema));
    expect(r.model.name).toBe('com.shop');
    expect(r.model.entities.map((e) => e.name).sort()).toEqual(['Buyer', 'Line', 'Order', 'Order Labels']);
    expect(cols(t(r.model, 'Order'))).toEqual(['id*:BIGINT', 'placed:TIMESTAMPTZ', 'total:DECIMAL(12,2)', 'coupon?:TEXT', 'status:VARCHAR(7)', 'attrs:JSON', 'either:JSON']);
    expect(t(r.model, 'Order').definition).toBe('A customer order');
    expect(cols(t(r.model, 'Buyer'))).toEqual(['buyerId*:UNIQUEID', 'born?:DATE', 'id:BIGINT']);
    expect(cols(t(r.model, 'Line'))).toEqual(['sku:TEXT', 'qty:INTEGER', 'id:BIGINT']);
    expect(r.notes.join(' ')).toMatch(/either: union of 2 types/);
    expect(() => importAvro('{"type":"string"}')).toThrow(/No Avro record/);
  });

  it('Protocol Buffers: nested messages, enums, repeated, optional, oneof, maps, comments', () => {
    const proto = `syntax = "proto3";
package shop.v1; // trailing comment
import "google/protobuf/timestamp.proto";
option java_package = "com.shop";
/* block
   comment with message Fake { } */
enum Status { STATUS_UNKNOWN = 0; STATUS_NEW = 1; }
message Customer {
  string id = 1;
  string name = 2 [deprecated = true];
  optional string email = 3;
}
message Order {
  int64 order_id = 1;
  Customer customer = 2;
  repeated Line lines = 3;
  Status status = 4;
  google.protobuf.Timestamp placed_at = 5;
  repeated string tags = 6;
  map<string, string> attrs = 7;
  oneof payment { string card_token = 8; double cash = 9; }
  reserved 10, 11;
  message Line {
    string sku = 1;
    sint32 qty = 2;
    .shop.v1.Order.Line.Tax tax = 3;
    message Tax { double rate = 1; }
  }
  Unknown thing = 12;
}`;
    const r = importProtobuf(proto);
    expect(r.model.name).toBe('shop.v1');
    expect(r.model.entities.map((e) => e.name).sort()).toEqual(['Customer', 'Order', 'Order Line', 'Order Line Tax', 'Order Tags']);
    expect(cols(t(r.model, 'Customer'))).toEqual(['id*:TEXT', 'name:TEXT', 'email?:TEXT']);
    expect(cols(t(r.model, 'Order'))).toEqual([
      'order_id*:BIGINT', 'status:VARCHAR(14)', 'placed_at:TIMESTAMPTZ', 'attrs?:JSON', 'card_token?:TEXT', 'cash?:DOUBLE', 'thing?:JSON', 'id?:TEXT',
    ]);
    expect(t(r.model, 'Order').attributes[1].definition).toBe('Enum Status: STATUS_UNKNOWN, STATUS_NEW.');
    expect(cols(t(r.model, 'Order Line'))).toEqual(['sku:TEXT', 'qty:INTEGER', 'order_id:BIGINT', 'Order Line Tax ID?:INTEGER']);
    expect(cols(t(r.model, 'Order Line Tax'))).toEqual(['Order Line Tax ID*:INTEGER', 'rate:DOUBLE']);
    expect(r.model.entities.some((e) => e.name === 'Fake')).toBe(false);
    expect(r.notes.join(' ')).toMatch(/Order\.thing: type Unknown is not defined/);
    expect(() => importProtobuf('syntax = "proto3";')).toThrow(/No message definitions/);
  });

  it('dbt manifest: models, sources, tests as keys and foreign keys, dependencies as lineage', () => {
    const manifest = {
      metadata: { adapter_type: 'snowflake', project_name: 'jaffle' },
      nodes: {
        'model.j.customers': { resource_type: 'model', name: 'customers', schema: 'analytics', description: 'One row per customer', depends_on: { nodes: ['source.j.raw.customers'] },
          columns: { customer_id: { name: 'customer_id', data_type: 'number(38,0)', description: 'Key' }, first_name: { name: 'first_name', data_type: 'varchar(50)' }, notes: { name: 'notes' } } },
        'model.j.orders': { resource_type: 'model', name: 'orders', alias: 'fct_orders', schema: 'analytics', depends_on: { nodes: ['model.j.customers', 'seed.j.codes'] },
          columns: { order_id: { name: 'order_id', data_type: 'number(38,0)' }, customer_id: { name: 'customer_id', data_type: 'number(38,0)' }, code: { name: 'code', data_type: 'varchar(5)' } } },
        'seed.j.codes': { resource_type: 'seed', name: 'codes', columns: { code: { name: 'code', data_type: 'varchar(5)' } } },
        'test.j.unique_customers': { resource_type: 'test', test_metadata: { name: 'unique', kwargs: { column_name: 'customer_id' } }, attached_node: 'model.j.customers', depends_on: { nodes: ['model.j.customers'] } },
        'test.j.nn_customers': { resource_type: 'test', test_metadata: { name: 'not_null', kwargs: { column_name: 'customer_id' } }, attached_node: 'model.j.customers', depends_on: { nodes: ['model.j.customers'] } },
        'test.j.unique_first': { resource_type: 'test', test_metadata: { name: 'unique', kwargs: { column_name: 'first_name' } }, attached_node: 'model.j.customers' },
        'test.j.rel': { resource_type: 'test', test_metadata: { name: 'relationships', kwargs: { column_name: 'customer_id', to: "ref('customers')", field: 'customer_id' } }, attached_node: 'model.j.orders', depends_on: { nodes: ['model.j.customers', 'model.j.orders'] } },
        'test.j.rel2': { resource_type: 'test', test_metadata: { name: 'relationships', kwargs: { column_name: 'code', to: "ref('codes')", field: 'code' } }, depends_on: { nodes: ['seed.j.codes', 'model.j.orders'] } },
        'test.j.rel3': { resource_type: 'test', test_metadata: { name: 'relationships', kwargs: { column_name: 'code', to: "ref('missing')", field: 'x' } }, attached_node: 'model.j.orders' },
      },
      sources: { 'source.j.raw.customers': { resource_type: 'source', source_name: 'raw', name: 'customers', identifier: 'RAW_CUSTOMERS', schema: 'raw', columns: {} } },
    };
    const r = importDbtManifest(JSON.stringify(manifest));
    const m = r.model;
    expect(m.kind).toBe('physical');
    expect(m.platform).toBe('snowflake');
    expect(m.name).toBe('jaffle');
    expect(m.entities.map((e) => `${e.schema ?? ''}.${e.name}`).sort()).toEqual(['.codes', 'analytics.customers', 'analytics.fct_orders', 'raw.RAW_CUSTOMERS']);
    expect(cols(t(m, 'customers'))).toEqual(['customer_id*:NUMBER(38,0)', 'first_name?:VARCHAR(50)', 'notes?:VARCHAR']);
    expect(t(m, 'customers').indexes.map((ix) => `${ix.name}:${ix.unique}`)).toEqual(['UQ_customers_first_name:true']);
    expect(cols(t(m, 'codes'))).toEqual(['code*:VARCHAR(5)']);
    expect(m.relationships.map((x) => `${t(m, 'fct_orders').id === x.childId}:${m.entities.find((e) => e.id === x.parentId)!.name}`).sort()).toEqual(['true:codes', 'true:customers']);
    expect(r.mappings.map((mp) => `${m.entities.find((e) => e.id === mp.sourceEntityId)!.name}>${m.entities.find((e) => e.id === mp.targetEntityId)!.name}`).sort())
      .toEqual(['RAW_CUSTOMERS>customers', 'codes>fct_orders', 'customers>fct_orders']);
    expect(r.notes.join('\n')).toMatch(/1 column\(s\) have no data_type/);
    expect(r.notes.join('\n')).toMatch(/codes\.code is referenced by a relationship and was made the primary key/);
    expect(r.notes.join('\n')).toMatch(/target ref\('missing'\) is not in the manifest/);
    expect(generateDDL(m)).toContain('ALTER TABLE analytics.fct_orders ADD CONSTRAINT FK_fct_orders_customers FOREIGN KEY (customer_id) REFERENCES analytics.customers (customer_id)');
    const unknown = importDbtManifest(JSON.stringify({ metadata: { adapter_type: 'duckdb' }, nodes: { a: { resource_type: 'model', name: 'a', columns: {} } } }));
    expect(unknown.model.platform).toBe('postgres');
    expect(unknown.notes[0]).toMatch(/duckdb/);
  });

  it('format detection and hostile input', () => {
    expect(detectInterop('syntax = "proto3"; message A {}')).toBe('protobuf');
    expect(detectInterop('{"openapi":"3.1.0"}')).toBe('openapi');
    expect(detectInterop('{"type":"record","fields":[]}')).toBe('avro');
    expect(detectInterop('{"metadata":{},"nodes":{}}')).toBe('dbt');
    expect(detectInterop('{"$schema":"x","properties":{}}')).toBe('jsonschema');
    expect(detectInterop('CREATE TABLE t (id int)')).toBeNull();
    expect(() => importInterop('jsonschema', 'not json')).toThrow(/Not valid JSON/);
    expect(() => importInterop('jsonschema', '[]')).toThrow(/must be a JSON object/);
    expect(() => importInterop('jsonschema', '{"type":"string"}')).toThrow(/No object definitions/);
    // a schema that refers to itself for ever, and one nested 200 levels deep, both finish
    const loop = { $defs: { A: { $ref: '#/$defs/B' }, B: { $ref: '#/$defs/A' }, Node: { type: 'object', properties: { id: { type: 'integer' }, next: { $ref: '#/$defs/Node' }, bad: { $ref: '#/$defs/A' } } } } };
    const looped = importJsonSchema(JSON.stringify(loop));
    expect(looped.model.entities.map((e) => e.name)).toEqual(['Node']);
    expect(looped.model.relationships).toHaveLength(1); // recursive
    let deep: Record<string, unknown> = { type: 'object', properties: { id: { type: 'integer' } } };
    for (let i = 0; i < 200; i++) deep = { type: 'object', properties: { id: { type: 'integer' }, child: deep } };
    const d = importJsonSchema(JSON.stringify({ ...deep, title: 'Deep' }));
    expect(d.model.entities.length).toBeLessThan(40);
    expect(d.model.entities.length).toBeGreaterThan(10);
  });
});

describe('schema interchange: exports', () => {
  const physical = () => {
    const doc = createSampleDocument();
    const m = deriveModel(doc, doc.models[0], 'physical', 'postgres', 'Warehouse');
    t(m, 'CUSTOMER').attributes.push({ id: uid(), name: '1st seen', dataType: 'TIMESTAMPTZ', nullable: true, isPK: false });
    return m;
  };
  it('Avro schemas', () => {
    const text = avroSchema(physical());
    writeFileSync(new URL('warehouse.avsc', OUT), text);
    const records = JSON.parse(text) as { name: string; namespace: string; fields: { name: string; type: unknown; default?: unknown }[] }[];
    expect(records.map((r) => r.name)).toContain('ORDER_LINE');
    expect(records[0].namespace).toBe('warehouse');
    const customer = records.find((r) => r.name === 'CUSTOMER')!;
    expect(customer.fields.find((f) => f.name === 'CUSTOMER_ID')!.type).toBe('int');
    expect(customer.fields.find((f) => f.name === 'EMAIL_ADDRESS')).toEqual({ name: 'EMAIL_ADDRESS', type: ['null', 'string'], default: null });
    expect(customer.fields.find((f) => f.name === 'CREATED_DATE')!.type).toEqual({ type: 'long', logicalType: 'local-timestamp-micros' });
    expect(customer.fields.find((f) => f.name === '_1st_seen')!.type).toEqual(['null', { type: 'long', logicalType: 'timestamp-micros' }]);
    const line = records.find((r) => r.name === 'ORDER_LINE')!;
    expect(line.fields.find((f) => f.name === 'LINE_AMT')!.type).toEqual({ type: 'bytes', logicalType: 'decimal', precision: 12, scale: 2 });
    // and back in: the Avro we write is Avro we read
    const back = importAvro(text);
    expect(back.model.entities).toHaveLength(7);
    expect(cols(t(back.model, 'ORDER_LINE')).slice(0, 4)).toEqual(['LINE_NUM:INTEGER', 'ORDER_NUM:INTEGER', 'QTY:INTEGER', 'LINE_AMT:DECIMAL(12,2)']);
  });
  it('MongoDB validators', () => {
    const text = mongoValidators(physical());
    writeFileSync(new URL('warehouse.mongodb.js', OUT), text);
    expect(text).toContain('db.createCollection("CUSTOMER", {');
    expect(text).toContain('"bsonType": "object"');
    expect(text).toContain('db.getCollection("PRODUCT").createIndex({"PRODUCT_NAME":1}, {"unique":true,"name":"AK_PRODUCT_NAME"});');
    expect(text).toContain('db.getCollection("ORDER_LINE").createIndex({"LINE_NUM":1,"ORDER_NUM":1}, {"unique":true,"name":"PK_ORDER_LINE"});');
  });
});

describe('Word export', () => {
  it('crc32 and zip container are correct', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const z = zip([{ name: 'a.txt', data: 'hello' }, { name: 'dir/b.txt', data: new Uint8Array([1, 2, 3]) }]);
    expect([...z.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const view = new DataView(z.buffer);
    const eocd = z.length - 22;
    expect(view.getUint32(eocd, true)).toBe(0x06054b50);
    expect(view.getUint16(eocd + 10, true)).toBe(2);
    expect(view.getUint32(view.getUint32(eocd + 16, true), true)).toBe(0x02014b50);
  });
  it('writes a .docx with every model, escaped text and no forbidden characters', () => {
    const doc = createSampleDocument();
    const logical = doc.models[0];
    t(logical, 'Customer').definition = 'Buys <things> & "stuff"\u0001\nsecond line';
    t(logical, 'Customer').props = { 'Source system': 'CRM' };
    t(logical, 'Customer').retention = '7 years';
    t(logical, 'Customer').attributes[2].masking = 'partial';
    doc.models.push(deriveModel(doc, logical, 'physical', 'postgres', 'Warehouse'));
    doc.glossary.push({ id: uid(), name: 'Customer', definition: 'Someone who buys.' });
    const bytes = generateDocx(doc, '2026-12-06');
    writeFileSync(new URL('dictionary.docx', OUT), bytes);
    const all = new TextDecoder().decode(bytes);
    const text = all.slice(all.indexOf('<w:document'), all.indexOf('</w:document>'));
    expect(text).toContain('Buys &lt;things&gt; &amp; &quot;stuff&quot;');
    expect(text).not.toContain('\u0001');
    expect(text).toContain('Retention: 7 years');
    expect(text).toContain('Source system: CRM');
    expect(text).toContain('mask: partial');
    expect(text).toContain('Business Glossary');
    // deterministic: same input, same bytes
    expect(Buffer.from(generateDocx(doc, '2026-12-06')).equals(Buffer.from(bytes))).toBe(true);
  });
});

describe('CRUD matrix', () => {
  it('cells, gaps, CSV and clean-up', () => {
    const doc = createSampleDocument();
    const m = doc.models[0];
    expect(crudGaps(doc, m)).toEqual([]);
    const take = addProcess(doc, 'Take order');
    const bill = addProcess(doc, 'Bill customer');
    expect(addProcess(doc, 'Take order').name).toBe('Take order 2');
    deleteProcess(doc, doc.processes![2].id);
    setCell(take, m.id, t(m, 'Sales Order').id, 'rc');
    setCell(take, m.id, t(m, 'Order Line').id, 'C');
    setCell(take, m.id, t(m, 'Customer').id, 'R');
    toggleCell(bill, m.id, t(m, 'Sales Order').id, 'R');
    toggleCell(bill, m.id, t(m, 'Sales Order').id, 'U');
    toggleCell(bill, m.id, t(m, 'Customer').id, 'R');
    toggleCell(bill, m.id, t(m, 'Customer').id, 'R'); // off again
    expect(cellOps(take, m.id, t(m, 'Sales Order').id)).toBe('CR');
    expect(cellOps(bill, m.id, t(m, 'Sales Order').id)).toBe('RU');
    expect(bill.usage).toHaveLength(1);
    const gaps = crudGaps(doc, m).map((g) => g.message);
    expect(gaps).toContain('Customer is never created by any process.');
    expect(gaps).toContain('Order Line is never read by any process.');
    expect(gaps).toContain('Product is not used by any process.');
    expect(gaps.some((g) => g.startsWith('Sales Order'))).toBe(false);
    const csv = crudCsv(doc, m);
    writeFileSync(new URL('crud.csv', OUT), csv);
    const lines = csv.replace('﻿', '').trim().split('\r\n');
    expect(lines[0]).toBe('Process,Description,Customer,Sales Order,Category,Product,Order Line,Supplier');
    expect(lines[1]).toBe('Take order,,R,CR,,,C,');
    // survives the file format, and usage of deleted entities disappears
    const back = parseDocument(serializeDocument(doc));
    expect(back.processes).toEqual(doc.processes);
    m.entities = m.entities.filter((e) => e.name !== 'Order Line');
    pruneProcesses(doc);
    expect(take.usage).toHaveLength(2);
    const evil = JSON.parse(serializeDocument(doc));
    evil.processes.push({ id: 'p', name: 'x', usage: [{ modelId: m.id, entityId: 'nope', ops: 'C' }, { modelId: m.id, entityId: t(m, 'Customer').id, ops: 'ZZcd<b>' }] });
    expect(parseDocument(JSON.stringify(evil)).processes![2].usage).toEqual([{ modelId: m.id, entityId: t(m, 'Customer').id, ops: 'CD' }]);
  });
});

describe('lineage graph', () => {
  it('layers sources to targets, folds column mappings, focuses, survives cycles', () => {
    const doc = createSampleDocument();
    const logical = doc.models[0];
    const stage = deriveModel(doc, logical, 'physical', 'postgres', 'Stage');
    const mart = deriveModel(doc, stage, 'physical', 'snowflake', 'Mart');
    doc.models.push(stage, mart);
    const all = lineageGraph(doc);
    expect(all.cols).toBe(3);
    // the associative table exists from the first physical model on: it starts a chain of its own
    expect(all.nodes.filter((n) => n.col === 0).map((n) => n.modelName === 'Logical' || n.label === 'SUPPLIER_PRODUCT').every(Boolean)).toBe(true);
    expect(all.nodes.find((n) => n.modelName === 'Stage' && n.label === 'CUSTOMER')!.col).toBe(1);
    expect(all.nodes.filter((n) => n.col === 2).every((n) => n.modelName === 'Mart')).toBe(true);
    // rows are unique inside a column
    for (let c = 0; c < all.cols; c++) {
      const rows = all.nodes.filter((n) => n.col === c).map((n) => n.row);
      expect(new Set(rows).size).toBe(rows.length);
    }
    const sc = t(stage, 'CUSTOMER');
    const mo = t(mart, 'SALES_ORDER');
    for (const a of sc.attributes.slice(0, 2)) doc.mappings.push({ id: uid(), sourceModelId: stage.id, sourceEntityId: sc.id, sourceAttrId: a.id, targetModelId: mart.id, targetEntityId: mo.id, expression: 'UPPER(x)' });
    const focus = lineageGraph(doc, { modelId: mart.id, entityId: mo.id });
    expect(focus.nodes.map((n) => `${n.modelName}/${n.label}`).sort()).toEqual(['Logical/Customer', 'Logical/Sales Order', 'Mart/SALES_ORDER', 'Stage/CUSTOMER', 'Stage/SALES_ORDER']);
    const mapped = focus.edges.find((e) => e.via === 'mapping')!;
    expect(mapped.count).toBe(2);
    expect(mapped.details[0]).toContain('UPPER(x)');
    // a mapping loop must not hang the layering
    doc.mappings.push({ id: uid(), sourceModelId: mart.id, sourceEntityId: mo.id, targetModelId: stage.id, targetEntityId: sc.id });
    const cyc = lineageGraph(doc);
    expect(cyc.nodes.length).toBe(all.nodes.length);
    expect(cyc.cols).toBeLessThanOrEqual(cyc.nodes.length + 1);
    expect(lineageGraph(createDocument('empty'))).toEqual({ nodes: [], edges: [], cols: 0, rows: 0 });
  });
});

describe('force-directed layout', () => {
  it('no overlaps, deterministic, related boxes closer than unrelated ones', () => {
    const doc = createSampleDocument();
    const m = doc.models[0];
    const fk = fkAttrIds(m);
    const a = layoutEntities(m.entities, m.relationships, fk, undefined, 'force');
    const b = layoutEntities(m.entities, m.relationships, fk, undefined, 'force');
    expect(a).toEqual(b);
    const nodes = m.entities.map((e) => ({ id: e.id, w: 200, h: 120 }));
    const pos = forceLayout(nodes, m.relationships.map((r) => [r.parentId, r.childId]));
    const rects = nodes.map((n) => ({ ...pos[n.id], w: n.w, h: n.h }));
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(intersects(rects[i], rects[j]), `${i}/${j}`).toBe(false);
    expect(Math.min(...rects.map((r) => r.x))).toBe(40);
    expect(Math.min(...rects.map((r) => r.y))).toBe(40);
    // 60 boxes, a chain plus loose ones: still no overlaps and finite coordinates
    const many = Array.from({ length: 60 }, (_, i) => ({ id: `n${i}`, w: 160 + (i % 5) * 20, h: 80 + (i % 7) * 15 }));
    const edges = Array.from({ length: 40 }, (_, i) => [`n${i}`, `n${i + 1}`] as [string, string]);
    const p2 = forceLayout(many, edges);
    const r2 = many.map((n) => ({ ...p2[n.id], w: n.w, h: n.h }));
    for (let i = 0; i < r2.length; i++) {
      expect(Number.isFinite(r2[i].x) && Number.isFinite(r2[i].y)).toBe(true);
      for (let j = i + 1; j < r2.length; j++) expect(intersects(r2[i], r2[j]), `${i}/${j}`).toBe(false);
    }
    const dist = (i: number, j: number) => Math.hypot(r2[i].x - r2[j].x, r2[i].y - r2[j].y);
    const linked = edges.map(([x, y]) => dist(Number(x.slice(1)), Number(y.slice(1))));
    const avgLinked = linked.reduce((s, v) => s + v, 0) / linked.length;
    let total = 0;
    let count = 0;
    for (let i = 0; i < 60; i++) for (let j = i + 1; j < 60; j++) { total += dist(i, j); count++; }
    expect(avgLinked).toBeLessThan(total / count / 2);
    expect(forceLayout([], [])).toEqual({});
  });
});

describe('file format 0.4', () => {
  it('new fields survive a save, hostile values do not', () => {
    const doc = createSampleDocument();
    const m = doc.models[0];
    const c = t(m, 'Customer');
    c.props = { 'Source system': 'CRM' };
    c.scd = 2;
    c.retention = '7 years';
    c.attributes[1].masking = 'partial';
    c.attributes[1].props = { Sensitivity: 'high' };
    c.indexes.push({ id: uid(), name: 'IX', unique: false, attributeIds: [c.attributes[1].id], kind: 'hash', where: 'x > 1', includeIds: [c.attributes[2].id] });
    doc.domains[0].values = ['A', 'B'];
    doc.naming.classWords = ['ID', 'Name'];
    const main = mainSubmodel(m);
    main.notes = [{ id: uid(), text: 'Remember: <b>draft</b>', x: 10, y: 20, w: 200, h: 90, color: '#fef08a' }];
    main.bends = { [m.relationships[0].id]: 35 };
    doc.mappings.push({ id: uid(), sourceModelId: m.id, sourceEntityId: c.id, targetModelId: m.id, targetEntityId: t(m, 'Sales Order').id, join: 'a.id = b.id', filter: 'a.active', assertion: 'count > 0' });
    const back = parseDocument(serializeDocument(doc));
    expect(back).toEqual(doc);

    const raw = JSON.parse(serializeDocument(doc));
    const e = raw.models[0].entities[0];
    e.props = { __proto__: 'x', constructor: 'y', ok: 'fine', n: 5, '': 'empty' };
    e.scd = 9;
    e.indexes[0].kind = 'quantum';
    e.indexes[0].includeIds = ['missing', e.attributes[1].id];
    raw.models[0].submodels[0].notes = [{ text: 'ok', x: 'NaN', y: 1e99, w: -5, h: 1e9, color: 'red' }, { nope: 1 }];
    raw.models[0].submodels[0].bends = { ghost: 10, [m.relationships[0].id]: 1e12, __proto__: 3 };
    raw.domains[0].values = ['A', 'A', 7, ''];
    raw.naming.classWords = ['ID', 'DROP TABLE', 'ID'];
    const safe = parseDocument(JSON.stringify(raw));
    const se = safe.models[0].entities[0];
    expect(se.props).toEqual({ ok: 'fine' });
    expect(se.scd).toBeUndefined();
    expect(se.indexes[0].kind).toBeUndefined();
    expect(se.indexes[0].includeIds).toBeUndefined(); // the only valid id is already a key column
    expect(safe.models[0].submodels[0].notes).toEqual([{ id: expect.any(String), text: 'ok', x: 40, y: 1e7, w: 40, h: 4000, color: undefined }]);
    expect(safe.models[0].submodels[0].bends).toEqual({ [m.relationships[0].id]: 5000 });
    expect(safe.domains[0].values).toEqual(['A']);
    expect(safe.naming.classWords).toEqual(['ID']);
  });

  it('files written by 0.1, 0.2 and 0.3 still open', () => {
    for (const name of ['v01-sample.dmj', 'v02-sample.dmj', 'v03-sample.dmj']) {
      const doc = parseDocument(readFileSync(new URL(`../e2e/fixtures/${name}`, import.meta.url), 'utf8'));
      expect(doc.models.length, name).toBeGreaterThan(0);
      expect(doc.processes, name).toBeUndefined();
      for (const m of doc.models) expect(validateModel(m).filter((i) => i.severity === 'error'), `${name} ${m.name}`).toEqual([]);
    }
  });
});

describe('reports and dictionary', () => {
  it('HTML report prints well and carries the new fields; CSVs have the new columns', () => {
    const doc = createSampleDocument();
    const c = t(doc.models[0], 'Customer');
    c.retention = '7 years';
    c.props = { 'Source <system>': 'CRM' };
    c.attributes[2].masking = 'hash';
    doc.mappings.push({ id: uid(), sourceModelId: doc.models[0].id, sourceEntityId: c.id, targetModelId: doc.models[0].id, targetEntityId: t(doc.models[0], 'Sales Order').id, join: 'a = b', filter: 'x', assertion: 'y' });
    const html = generateReport(doc);
    writeFileSync(new URL('report.html', OUT), html);
    expect(html).toContain('@media print');
    expect(html).toContain('<thead><tr><th>Name</th>');
    expect(html).toContain('Retention: 7 years');
    expect(html).toContain('Source &lt;system&gt;: CRM');
    expect(html).toContain('mask: hash');
    expect(html).toContain('Join: <code>a = b</code>');
    const dict = dictionaryCsv(doc).split('\r\n');
    expect(dict[0].endsWith('Definition,Masking,Retention,Properties')).toBe(true);
    expect(dict.find((l) => l.includes('Email Address'))!.endsWith('hash,,')).toBe(true);
    expect(dict.find((l) => l.includes(',Customer,,'))!.endsWith('7 years,Source <system>=CRM')).toBe(true);
    expect(stmCsv(doc).split('\r\n')[1].endsWith('a = b,x,y')).toBe(true);
  });
});

describe('views that depend on views, and new platforms', () => {
  it('DDL creates views in dependency order', () => {
    const m = createModel('physical', 'V', 'postgres');
    const sub = m.submodels[0].id;
    const tbl = addEntity(m, sub, { x: 0, y: 0 }, 'table', 'T');
    tbl.attributes = [{ id: uid(), name: 'ID', dataType: 'INTEGER', nullable: false, isPK: true }];
    const top = addEntity(m, sub, { x: 0, y: 0 }, 'view', 'V_TOP');
    top.viewSql = 'SELECT ID FROM V_MID';
    const mid = addEntity(m, sub, { x: 0, y: 0 }, 'view', 'V_MID');
    mid.viewSql = 'SELECT ID FROM V_BASE WHERE ID > 0';
    const base = addEntity(m, sub, { x: 0, y: 0 }, 'view', 'V_BASE');
    base.viewSql = 'SELECT ID FROM T';
    expect(viewOrder([top, mid, base]).map((v) => v.name)).toEqual(['V_BASE', 'V_MID', 'V_TOP']);
    const ddl = generateDDL(m);
    expect(ddl.indexOf('CREATE VIEW V_BASE')).toBeLessThan(ddl.indexOf('CREATE VIEW V_MID'));
    expect(ddl.indexOf('CREATE VIEW V_MID')).toBeLessThan(ddl.indexOf('CREATE VIEW V_TOP'));
    expect(mentions('select * from my_t', 'T')).toBe(false);
    expect(mentions('select * from "T"', 'T')).toBe(true);
    // widening T.ID on PostgreSQL: all three views go, in reverse order, and come back in order
    const wide = JSON.parse(JSON.stringify(m)) as DataModel;
    wide.entities[0].attributes[0].dataType = 'BIGINT';
    const script = opsToSql(compareModels(wide, m), 'postgres');
    const at = (s: string) => script.indexOf(s);
    expect(at('DROP VIEW IF EXISTS V_TOP')).toBeGreaterThan(0);
    expect(at('DROP VIEW IF EXISTS V_TOP')).toBeLessThan(at('DROP VIEW IF EXISTS V_MID'));
    expect(at('DROP VIEW IF EXISTS V_MID')).toBeLessThan(at('DROP VIEW IF EXISTS V_BASE'));
    expect(at('DROP VIEW IF EXISTS V_BASE')).toBeLessThan(at('ALTER TABLE T ALTER COLUMN ID TYPE BIGINT'));
    expect(at('ALTER TABLE T ALTER COLUMN ID TYPE BIGINT')).toBeLessThan(at('CREATE VIEW V_BASE'));
    expect(at('CREATE VIEW V_BASE')).toBeLessThan(at('CREATE VIEW V_MID'));
    expect(at('CREATE VIEW V_MID')).toBeLessThan(at('CREATE VIEW V_TOP'));
    // SQL Server alters the column in place: views stay
    const ss = JSON.parse(JSON.stringify(m)) as DataModel;
    ss.platform = 'sqlserver';
    const ssWide = JSON.parse(JSON.stringify(ss)) as DataModel;
    ssWide.entities[0].attributes[0].dataType = 'BIGINT';
    expect(opsToSql(compareModels(ssWide, ss), 'sqlserver')).not.toContain('DROP VIEW');
  });

  it('Fabric, Teradata, Db2 and HANA specifics', () => {
    const doc = createSampleDocument();
    const fab = generateDDL(deriveModel(doc, doc.models[0], 'physical', 'fabric', 'F'));
    expect(fab).toContain('ALTER TABLE CUSTOMER ADD CONSTRAINT PK_CUSTOMER PRIMARY KEY NONCLUSTERED (CUSTOMER_ID) NOT ENFORCED');
    expect(fab).toMatch(/FOREIGN KEY \(CUSTOMER_ID\) REFERENCES CUSTOMER \(CUSTOMER_ID\) NOT ENFORCED/);
    expect(fab).not.toMatch(/DEFAULT/);
    expect(fab).toContain('ALTER TABLE PRODUCT ADD CONSTRAINT AK_PRODUCT_NAME UNIQUE NONCLUSTERED (PRODUCT_NAME) NOT ENFORCED');
    const td = generateDDL(deriveModel(doc, doc.models[0], 'physical', 'teradata', 'T'));
    expect(td).toContain('CREATE UNIQUE INDEX AK_PRODUCT_NAME (PRODUCT_NAME) ON PRODUCT');
    expect(td).not.toMatch(/ON DELETE/);
    const db2 = deriveModel(doc, doc.models[0], 'physical', 'db2', 'D');
    expect(generateDDL(db2)).toContain('CUSTOMER_NAME VARCHAR(100) NOT NULL');
    const hana = deriveModel(doc, doc.models[0], 'physical', 'hana', 'H');
    const wider = JSON.parse(JSON.stringify(hana)) as DataModel;
    t(wider, 'CUSTOMER').attributes[1].length = 150;
    expect(opsToSql(compareModels(wider, hana), 'hana')).toContain('ALTER TABLE CUSTOMER ALTER (CUSTOMER_NAME NVARCHAR(150) NOT NULL)');
    expect(detectPlatform('CREATE MULTISET TABLE t (id BYTEINT) NO FALLBACK;')).toBe('teradata');
    expect(detectPlatform('CREATE COLUMN TABLE t (id INTEGER);')).toBe('hana');
    const flagged = deriveModel(doc, doc.models[0], 'physical', 'fabric', 'F2');
    t(flagged, 'CUSTOMER').attributes[0].identity = true;
    expect(validateModel(flagged).map((i) => i.message)).toContain('"CUSTOMER.CUSTOMER_ID": Fabric Warehouse identity columns must be BIGINT.');
  });
});
