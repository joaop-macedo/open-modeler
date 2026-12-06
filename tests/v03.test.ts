import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { DataModel, Entity } from '../src/core/types';
import { PLATFORMS } from '../src/core/types';
import { applyOps, compareModels, describeOp, opsToSql } from '../src/core/compare';
import { formatType } from '../src/core/datatypes';
import { DIALECT, generateDDL } from '../src/core/ddl';
import { parseDocument, serializeDocument } from '../src/core/io';
import { circularLayout, gridLayout, intersects } from '../src/core/layout';
import { addEntity, addRelationship, createDocument, deleteEntities, updateRelationship } from '../src/core/model';
import { applyNaming, logicalName } from '../src/core/naming';
import { deriveModel } from '../src/core/physical';
import { createSampleDocument } from '../src/core/sample';
import { detectPlatform, importSql } from '../src/core/sqlimport';
import { addSubtype, clusterMembers, deleteCluster } from '../src/core/subtypes';
import { ruleKey, validateModel } from '../src/core/validate';

const OUT = new URL('./out/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const t = (m: DataModel, name: string): Entity => {
  const e = m.entities.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!e) throw new Error(`no ${name} in ${m.entities.map((x) => x.name).join(', ')}`);
  return e;
};
const names = (e: Entity) => e.attributes.map((a) => `${a.name}${a.isPK ? '*' : ''}${a.nullable ? '?' : ''}`);

/** Party supertype with Person and Organization subtypes, an owner of Party and a child of Person. */
function partyModel() {
  const doc = createDocument('Party');
  const m = doc.models[0];
  const mk = (name: string, cols: [string, string, boolean?][]) => {
    const e = addEntity(m, m.submodels[0].id, { x: 0, y: 0 }, 'table', name);
    e.attributes = cols.map(([n, type, pk], i) => ({ id: `${name}-${i}`, name: n, dataType: type, length: type === 'VARCHAR' ? 50 : undefined, nullable: !pk, isPK: !!pk }));
    return e;
  };
  const country = mk('Country', [['Country Code', 'CHAR', true]]);
  const party = mk('Party', [['Party ID', 'INTEGER', true], ['Party Name', 'VARCHAR'], ['Party Kind', 'VARCHAR']]);
  const person = mk('Person', [['Birth Date', 'DATE']]);
  const org = mk('Organization', [['Tax Number', 'VARCHAR']]);
  const passport = mk('Passport', [['Passport No', 'VARCHAR', true]]);
  const address = mk('Address', [['Address ID', 'INTEGER', true]]);
  addRelationship(m, country.id, party.id, 'non-identifying', false);
  const { cluster } = addSubtype(m, party.id, person.id);
  addSubtype(m, party.id, org.id);
  addRelationship(m, person.id, passport.id, 'non-identifying', false);
  addRelationship(m, party.id, address.id, 'non-identifying', false);
  return { doc, m, cluster: cluster!, party, person, org };
}

describe('supertype / subtype clusters', () => {
  it('subtypes inherit the supertype key through one cluster', () => {
    const { m, cluster, party, person } = partyModel();
    expect(m.clusters).toHaveLength(1);
    expect(clusterMembers(m, cluster.id)).toHaveLength(2);
    expect(names(person)).toEqual(['Party ID*', 'Birth Date?']);
    expect(names(t(m, 'Passport'))).toEqual(['Passport No*', 'Party ID']);
    // refusals
    expect(addSubtype(m, party.id, person.id).note).toMatch(/already a subtype/);
    expect(addSubtype(m, person.id, party.id).note).toMatch(/own ancestor/);
    expect(addSubtype(m, party.id, party.id).cluster).toBeNull();
    // changing the link to non-identifying takes it out of the cluster; the last member removes the cluster
    const [r1, r2] = clusterMembers(m, cluster.id);
    updateRelationship(m, r1.id, { type: 'non-identifying' });
    expect(clusterMembers(m, cluster.id)).toHaveLength(1);
    deleteEntities(m, [r2.childId]);
    expect(m.clusters).toBeUndefined();
  });

  it('dissolving a cluster keeps plain identifying relationships', () => {
    const { m, cluster } = partyModel();
    deleteCluster(m, cluster.id);
    expect(m.clusters).toBeUndefined();
    expect(m.relationships.filter((r) => r.type === 'identifying')).toHaveLength(2);
    expect(names(t(m, 'Person'))).toEqual(['Party ID*', 'Birth Date?']);
  });

  it('one table per entity: subtypes reference the supertype one-to-one', () => {
    const { doc, m } = partyModel();
    const p = deriveModel(doc, m, 'physical', 'postgres', 'P');
    expect(p.clusters).toBeUndefined();
    expect(p.entities.map((e) => e.name).sort()).toEqual(['ADDRESS', 'COUNTRY', 'ORGANIZATION', 'PARTY', 'PASSPORT', 'PERSON']);
    const ddl = generateDDL(p);
    expect(ddl).toContain('FOREIGN KEY (PARTY_ID) REFERENCES PARTY (PARTY_ID) ON DELETE CASCADE');
    expect(names(t(p, 'PERSON'))).toEqual(['PARTY_ID*', 'BIRTH_DATE?']);
  });

  it('roll-up: one table, nullable subtype columns, discriminator, relationships re-pointed', () => {
    const { doc, m, cluster, party } = partyModel();
    m.clusters![0].complete = true;
    const notes: string[] = [];
    const auto = deriveModel(doc, m, 'physical', 'postgres', 'P', { subtypes: 'rollup', notes });
    expect(auto.entities.map((e) => e.name).sort()).toEqual(['ADDRESS', 'COUNTRY', 'PARTY', 'PASSPORT']);
    expect(names(t(auto, 'PARTY'))).toEqual(['PARTY_ID*', 'PARTY_NAME?', 'PARTY_KIND?', 'COUNTRY_CODE', 'PARTY_TYPE', 'BIRTH_DATE?', 'TAX_NUM?']);
    // Passport still references the person, which now lives in PARTY
    const fk = generateDDL(auto);
    expect(fk).toMatch(/ALTER TABLE PASSPORT ADD CONSTRAINT \w+ FOREIGN KEY \(PARTY_ID\) REFERENCES PARTY \(PARTY_ID\)/);
    expect(auto.relationships).toHaveLength(3);
    expect(notes).toEqual([]);
    // an existing discriminator attribute is used instead of a new one
    m.clusters![0].discriminatorAttrId = party.attributes[2].id;
    const own = deriveModel(doc, m, 'physical', 'postgres', 'P2', { subtypes: 'rollup' });
    expect(names(t(own, 'PARTY'))).not.toContain('PARTY_TYPE');
    // the logical model itself is untouched
    expect(m.entities).toHaveLength(6);
    expect(clusterMembers(m, cluster.id)).toHaveLength(2);
    // generated columns stay linked to the logical attributes they came from
    expect(t(own, 'PARTY').attributes.find((a) => a.name === 'BIRTH_DATE')!.sourceId).toBe('Person-0');
    expect(compareModels(m, own, (n) => applyNaming(n, doc.naming)).some((op) => op.kind === 'addTable' && op.entity.name === 'PARTY')).toBe(false);
  });

  it('roll-down: one table per subtype, supertype columns and foreign keys copied, incomplete clusters kept', () => {
    const { doc, m } = partyModel();
    const kept: string[] = [];
    const incomplete = deriveModel(doc, m, 'physical', 'postgres', 'P', { subtypes: 'rolldown', notes: kept });
    expect(incomplete.entities.map((e) => e.name)).toContain('PARTY');
    expect(kept.join(' ')).toMatch(/incomplete/);

    m.clusters![0].complete = true;
    const notes: string[] = [];
    const p = deriveModel(doc, m, 'physical', 'postgres', 'P', { subtypes: 'rolldown', notes });
    expect(p.entities.map((e) => e.name).sort()).toEqual(['ADDRESS', 'COUNTRY', 'ORGANIZATION', 'PASSPORT', 'PERSON']);
    expect(names(t(p, 'PERSON'))).toEqual(['PARTY_ID*', 'PARTY_NAME?', 'PARTY_KIND?', 'COUNTRY_CODE', 'BIRTH_DATE?']);
    expect(names(t(p, 'ORGANIZATION'))).toEqual(['PARTY_ID*', 'PARTY_NAME?', 'PARTY_KIND?', 'COUNTRY_CODE', 'TAX_NUM?']);
    const ddl = generateDDL(p);
    expect(ddl).toMatch(/ALTER TABLE PERSON ADD CONSTRAINT \w+ FOREIGN KEY \(COUNTRY_CODE\) REFERENCES COUNTRY/);
    expect(ddl).toMatch(/ALTER TABLE ORGANIZATION ADD CONSTRAINT \w+ FOREIGN KEY \(COUNTRY_CODE\) REFERENCES COUNTRY/);
    expect(ddl).toMatch(/ALTER TABLE PASSPORT ADD CONSTRAINT \w+ FOREIGN KEY \(PARTY_ID\) REFERENCES PERSON/);
    // Address referenced Party, which is gone: column kept, no foreign key, and the user is told
    expect(names(t(p, 'ADDRESS'))).toEqual(['ADDRESS_ID*', 'PARTY_ID']);
    expect(ddl).not.toMatch(/ALTER TABLE ADDRESS ADD CONSTRAINT/);
    expect(notes.join(' ')).toMatch(/Party_Address pointed at Party/);
    expect(validateModel(p).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('clusters survive conceptual -> logical and the file format', () => {
    const { doc, m } = partyModel();
    m.kind = 'conceptual';
    const logical = deriveModel(doc, m, 'logical', undefined, 'L');
    expect(logical.clusters).toHaveLength(1);
    expect(clusterMembers(logical, logical.clusters![0].id).map((r) => t(logical, 'Person').id === r.childId || t(logical, 'Organization').id === r.childId)).toEqual([true, true]);
    doc.models.push(logical);
    const loaded = parseDocument(serializeDocument(doc));
    expect(loaded).toEqual(JSON.parse(JSON.stringify(doc)));
    expect(validateModel(m).map((i) => i.message)).toContain('Exclusive subtype cluster under "Party" has no discriminator attribute.');
  });
});

describe('new platforms', () => {
  const build = (platform: (typeof PLATFORMS)[number]) => {
    const doc = createSampleDocument();
    const p = deriveModel(doc, doc.models[0], 'physical', platform, 'P');
    return { doc, p, ddl: generateDDL(p) };
  };

  it('BigQuery: informational keys, descriptions as options, no identity or indexes', () => {
    const { p, ddl } = build('bigquery');
    expect(ddl).toContain('CUSTOMER_ID INT64 NOT NULL');
    expect(ddl).toContain('EMAIL_ADDRESS STRING(255),');
    expect(ddl).toContain("ORDER_STATUS STRING(20) DEFAULT 'NEW' NOT NULL");
    expect(ddl).toContain('PRIMARY KEY (LINE_NUM, ORDER_NUM) NOT ENFORCED');
    expect(ddl).toMatch(/FOREIGN KEY \(CUSTOMER_ID\) REFERENCES CUSTOMER \(CUSTOMER_ID\) NOT ENFORCED;/);
    expect(ddl).toContain("OPTIONS(description='A person or organization that places orders.')");
    expect(ddl).toContain('Index AK_PRODUCT_NAME on PRODUCT skipped');
    t(p, 'CUSTOMER').storage = 'PARTITION BY DATE(CREATED_DATE)\nCLUSTER BY CUSTOMER_NAME';
    expect(generateDDL(p)).toMatch(/\)\nPARTITION BY DATE\(CREATED_DATE\)\nCLUSTER BY CUSTOMER_NAME\nOPTIONS\(/);
    // dataset-qualified names written inside one pair of backticks
    const back = importSql('CREATE TABLE `proj.sales.orders` (`id` INT64 NOT NULL, note STRING OPTIONS(description="free text"), PRIMARY KEY (id) NOT ENFORCED);', 'bigquery');
    expect(back.model.entities[0]).toMatchObject({ name: 'orders', schema: 'sales' });
    expect(back.model.entities[0].attributes[1]).toMatchObject({ dataType: 'STRING', definition: 'free text', nullable: true });
    expect(detectPlatform(ddl)).toBe('bigquery');
  });

  it('Databricks: key constraints inline, checks by ALTER, defaults need the table feature, identity must be BIGINT', () => {
    const { p, ddl } = build('databricks');
    expect(ddl).toContain('CUSTOMER_NAME VARCHAR(100) NOT NULL');
    expect(ddl).toContain('PRODUCT_DESC STRING,');
    expect(ddl).toContain('CONSTRAINT PK_ORDER_LINE PRIMARY KEY (LINE_NUM, ORDER_NUM)');
    expect(ddl).toContain("TBLPROPERTIES ('delta.feature.allowColumnDefaults' = 'supported')");
    expect(ddl).toContain("COMMENT 'One product on one order.'");
    const id = t(p, 'CUSTOMER').attributes[0];
    id.identity = true;
    expect(validateModel(p).map((i) => i.message)).toContain('"CUSTOMER.CUSTOMER_ID": Delta identity columns must be BIGINT.');
    id.dataType = 'BIGINT';
    expect(generateDDL(p)).toContain('CUSTOMER_ID BIGINT GENERATED BY DEFAULT AS IDENTITY NOT NULL');
    expect(detectPlatform(ddl)).toBe('databricks');
  });

  it('Redshift and Synapse: what each cannot express is left out and reported', () => {
    const red = build('redshift');
    expect(red.ddl).toContain('PRODUCT_DESC VARCHAR(65535) NULL');
    expect(red.ddl).toContain('ALTER TABLE PRODUCT ADD CONSTRAINT AK_PRODUCT_NAME UNIQUE (PRODUCT_NAME)');
    expect(red.ddl).not.toContain('ON DELETE');
    const syn = build('synapse');
    expect(syn.ddl).toContain('CONSTRAINT PK_CUSTOMER PRIMARY KEY NONCLUSTERED (CUSTOMER_ID) NOT ENFORCED');
    expect(syn.ddl).toContain('ALTER TABLE PRODUCT ADD CONSTRAINT AK_PRODUCT_NAME UNIQUE (PRODUCT_NAME) NOT ENFORCED');
    expect(syn.ddl).toContain('7 foreign key(s) skipped: synapse has no foreign key constraints.');
    expect(syn.ddl).not.toContain('FOREIGN KEY (');
    expect(validateModel(syn.p).map((i) => i.message).join('\n')).toMatch(/synapse has no foreign key constraints: the 7 relationships document the design/);
    expect(generateDDL(syn.p, { dropFirst: true })).toContain("IF OBJECT_ID(N'CUSTOMER', N'U') IS NOT NULL DROP TABLE CUSTOMER;\nGO");
    expect(formatType(t(syn.p, 'PRODUCT').attributes.find((a) => a.name === 'PRODUCT_DESC')!)).toBe('VARCHAR(8000)');
  });

  it('every platform declares a complete dialect', () => {
    for (const p of PLATFORMS) {
      expect(DIALECT[p].nameLimit, p).toBeGreaterThan(0);
      expect(typeof DIALECT[p].pk('n', 'c'), p).toBe('string');
    }
  });
});

describe('schema objects', () => {
  it('are emitted in dependency order and survive the file format', () => {
    const doc = createSampleDocument();
    const p = deriveModel(doc, doc.models[0], 'physical', 'postgres', 'P');
    p.entities.push({ id: 'v', kind: 'view', name: 'V_CUST', attributes: [], indexes: [], viewSql: 'SELECT CUSTOMER_ID FROM CUSTOMER' });
    p.objects = [
      { id: 'g', kind: 'grant', name: 'read', sql: 'GRANT SELECT ON CUSTOMER TO reporting;' },
      { id: 'f', kind: 'function', name: 'touch', sql: "CREATE FUNCTION touch() RETURNS trigger AS $$ BEGIN NEW.x := 1; RETURN NEW; END; $$ LANGUAGE plpgsql" },
      { id: 's', kind: 'sequence', name: 'order_seq', sql: 'CREATE SEQUENCE order_seq START WITH 1000' },
      { id: 'm', kind: 'materialized view', name: 'mv_sales', sql: 'CREATE MATERIALIZED VIEW mv_sales AS SELECT COUNT(*) AS n FROM SALES_ORDER' },
    ];
    const ddl = generateDDL(p);
    writeFileSync(new URL('objects_postgres.sql', OUT), ddl);
    const at = (s: string) => ddl.indexOf(s);
    expect(at('CREATE SEQUENCE order_seq')).toBeLessThan(at('CREATE TABLE CUSTOMER'));
    expect(at('CREATE VIEW V_CUST')).toBeLessThan(at('CREATE MATERIALIZED VIEW mv_sales'));
    expect(at('CREATE FUNCTION touch')).toBeLessThan(at('GRANT SELECT'));
    expect(ddl).toContain('GRANT SELECT ON CUSTOMER TO reporting;');
    // reverse engineering keeps them
    const back = importSql(ddl, 'postgres');
    expect(back.model.objects!.map((o) => `${o.kind}:${o.name}`).sort()).toEqual(['function:touch', 'materialized view:mv_sales', 'sequence:order_seq']);
    expect(back.model.objects!.find((o) => o.kind === 'function')!.sql).toContain('RETURN NEW; END; $$ LANGUAGE plpgsql');
    doc.models.push(p);
    expect(parseDocument(serializeDocument(doc)).models[1].objects).toHaveLength(4);
  });

  it('T-SQL procedures are captured per GO batch; ambiguous bodies are reported, not truncated', () => {
    const tsql = `CREATE TABLE dbo.t (id INT NOT NULL PRIMARY KEY);
GO
CREATE OR ALTER PROCEDURE dbo.usp_touch @id INT AS
BEGIN
  SET NOCOUNT ON;
  UPDATE dbo.t SET id = id WHERE id = @id;
END;
GO
CREATE SEQUENCE dbo.seq_a START WITH 1;
GO`;
    const r = importSql(tsql, 'sqlserver');
    expect(r.tables).toBe(1);
    const proc = r.model.objects!.find((o) => o.kind === 'procedure')!;
    expect(proc.name).toBe('usp_touch');
    expect(proc.sql).toContain('UPDATE dbo.t SET id = id WHERE id = @id;\nEND');
    expect(r.model.objects!.map((o) => o.kind).sort()).toEqual(['procedure', 'sequence']);
    // Without a terminator line the end of the body is unknown: reported, not guessed.
    const ora = importSql('CREATE TABLE t (id NUMBER(10) PRIMARY KEY);\nCREATE PROCEDURE p AS BEGIN NULL; END;\n', 'oracle');
    expect(ora.model.objects).toBeUndefined();
    expect(ora.warnings.join(' ')).toMatch(/procedure p was not imported/);
    expect(ora.tables).toBe(1);
  });
});

describe('compare: views and check constraints', () => {
  it('reports and scripts view and check differences, and merge applies them', () => {
    for (const platform of PLATFORMS) {
      const doc = createSampleDocument();
      const src = deriveModel(doc, doc.models[0], 'physical', platform, 'P');
      const tgt = structuredClone(src);
      tgt.id = 'other';
      src.entities.push({ id: 'v1', kind: 'view', name: 'V_NEW', attributes: [], indexes: [], viewSql: 'SELECT 1 AS one' });
      src.entities.push({ id: 'v2', kind: 'view', name: 'V_BOTH', attributes: [], indexes: [], viewSql: 'SELECT 2 AS two' });
      tgt.entities.push({ id: 'v3', kind: 'view', name: 'V_BOTH', attributes: [], indexes: [], viewSql: 'select  1 as old' });
      tgt.entities.push({ id: 'v4', kind: 'view', name: 'V_OLD', attributes: [], indexes: [], viewSql: 'SELECT 0 AS zero' });
      t(src, 'PRODUCT').checks = [{ id: 'c1', name: 'CK_PRICE', expression: 'UNIT_PRICE >= 0' }];
      t(tgt, 'PRODUCT').checks = [{ id: 'c2', name: 'CK_OLD', expression: 'UNIT_PRICE > 0' }];
      const ops = compareModels(src, tgt);
      expect(ops.map(describeOp).sort()).toEqual([
        'Create view V_NEW', 'Drop view V_OLD', 'PRODUCT: add check CK_PRICE (UNIT_PRICE >= 0)', 'PRODUCT: drop check CK_OLD (UNIT_PRICE > 0)', 'Replace view V_BOTH (SQL changed)',
      ]);
      const sql = opsToSql(ops, platform);
      writeFileSync(new URL(`viewalter_${platform}.sql`, OUT), sql);
      expect(sql).toContain('CREATE VIEW V_NEW AS\nSELECT 1 AS one');
      expect(sql).toContain('CREATE VIEW V_BOTH AS\nSELECT 2 AS two');
      if (DIALECT[platform].checks === 'none') expect(sql).toContain(`Check CK_PRICE on PRODUCT skipped: not supported on ${platform}.`);
      else expect(sql).toContain('ALTER TABLE PRODUCT ADD CONSTRAINT CK_PRICE CHECK (UNIT_PRICE >= 0)');
      applyOps(tgt, ops);
      expect(compareModels(src, tgt)).toEqual([]);
    }
  });
});

describe('naming standards, rule settings and layouts', () => {
  it('constraint name templates, table prefix and the way back to business names', () => {
    const doc = createSampleDocument();
    doc.naming = { ...doc.naming, tablePrefix: 'T_', pkTemplate: 'PK_{table}', fkTemplate: 'FK_{child}_TO_{parent}', ixTemplate: 'IX_{table}_{columns}' };
    const p = deriveModel(doc, doc.models[0], 'physical', 'sqlserver', 'P');
    const ddl = generateDDL(p);
    expect(ddl).toContain('CREATE TABLE T_SALES_ORDER (');
    expect(ddl).toContain('CONSTRAINT PK_T_SALES_ORDER PRIMARY KEY (ORDER_NUM)');
    expect(ddl).toContain('ALTER TABLE T_SALES_ORDER ADD CONSTRAINT FK_T_SALES_ORDER_TO_T_CUSTOMER FOREIGN KEY (CUSTOMER_ID)');
    expect(ddl).toContain('CREATE UNIQUE INDEX IX_T_PRODUCT_PRODUCT_NAME ON T_PRODUCT (PRODUCT_NAME)');
    expect(logicalName('T_ORDER_LINE', doc.naming)).toBe('Order Line');
    expect(logicalName('CUST_ORDER_NUM', { ...doc.naming, abbreviations: [...doc.naming.abbreviations, { word: 'Customer', abbr: 'CUST' }] })).toBe('Customer Order Number');
    const loaded = parseDocument(serializeDocument(doc));
    expect(loaded.naming).toEqual(doc.naming);
    expect(parseDocument(JSON.stringify({ ...JSON.parse(serializeDocument(doc)), naming: { ...doc.naming, fkTemplate: 'x; DROP TABLE y' } })).naming.fkTemplate).toBeUndefined();
  });

  it('a rule can be switched off or given another severity per document', () => {
    const doc = createSampleDocument();
    const p = deriveModel(doc, doc.models[0], 'physical', 'postgres', 'P');
    const all = validateModel(p);
    const fkRule = all.find((i) => i.fix === 'index-fk')!.rule;
    expect(fkRule).toBe(ruleKey('Foreign key "A" on "B" has no supporting index.'));
    expect(validateModel(p, { [fkRule]: 'off' }).some((i) => i.fix === 'index-fk')).toBe(false);
    expect(validateModel(p, { [fkRule]: 'error' }).filter((i) => i.severity === 'error')).toHaveLength(6);
    doc.rules = { [fkRule]: 'off' };
    expect(parseDocument(serializeDocument(doc)).rules).toEqual(doc.rules);
    expect(parseDocument(JSON.stringify({ ...JSON.parse(serializeDocument(doc)), rules: { __proto__x: 'off', a: 'loud' } })).rules).toEqual({ __proto__x: 'off' });
  });

  it('circular and grid layouts place every entity without overlap', () => {
    const nodes = Array.from({ length: 40 }, (_, i) => ({ id: `n${i}`, w: 140 + (i % 5) * 20, h: 60 + (i % 7) * 15 }));
    const edges = nodes.slice(1).map((n, i) => [`n${Math.floor(i / 2)}`, n.id] as [string, string]);
    for (const pos of [circularLayout(nodes, edges), gridLayout(nodes)]) {
      const rects = nodes.map((n) => ({ ...pos[n.id], w: n.w, h: n.h }));
      expect(rects.every((r) => Number.isFinite(r.x) && Number.isFinite(r.y))).toBe(true);
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(intersects(rects[i], rects[j])).toBe(false);
    }
  });
});
