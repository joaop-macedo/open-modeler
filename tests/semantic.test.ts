import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { owlTurtle, xmlSchema } from '../src/core/semantic';
import { createSampleDocument } from '../src/core/sample';
import { deriveModel } from '../src/core/physical';
import { convertType } from '../src/core/datatypes';
import { PLATFORMS, type DataModel, type Domain, type Entity } from '../src/core/types';

// Files are checked by scripts/check_exports.py: lxml compiles each schema and validates the
// sample documents against it, rdflib parses each ontology.
const OUT = 'tests/out';

const ncName = (s: string) => {
  let n = s.normalize('NFC').trim().replace(/[^\p{L}\p{N}_.\-]+/gu, '_');
  if (!/^[\p{L}_]/u.test(n)) n = '_' + n;
  return n;
};

/** A document with two rows per entity whose values satisfy every key and reference. */
function sampleXml(model: DataModel, domains: Domain[], duplicateKey = false): string {
  const doms = new Map(domains.map((d) => [d.id, d]));
  const value = (e: Entity, attrId: string, n: number): string => {
    const a = e.attributes.find((x) => x.id === attrId)!;
    const d = a.domainId ? doms.get(a.domainId) : undefined;
    if (d?.values?.length) return d.values[(n - 1) % d.values.length];
    const t = convertType(a, model.platform, undefined);
    const base = t.dataType.toUpperCase();
    if (['INTEGER', 'SMALLINT', 'TINYINT', 'BIGINT'].includes(base)) return String(n);
    if (['DECIMAL', 'NUMERIC', 'MONEY', 'REAL', 'FLOAT', 'DOUBLE'].includes(base)) return String(n);
    if (base === 'BOOLEAN') return n % 2 ? 'true' : 'false';
    if (base === 'DATE') return `2026-01-0${n}`;
    if (base === 'TIME') return `10:00:0${n}`;
    if (['DATETIME', 'TIMESTAMP', 'TIMESTAMPTZ'].includes(base)) return `2026-01-0${n}T10:00:00`;
    if (['BINARY', 'VARBINARY', 'BLOB'].includes(base)) return 'QUJD';
    if (base === 'UNIQUEID') return `00000000-0000-0000-0000-00000000000${n}`;
    return `K${n}`;
  };
  const out = ['<?xml version="1.0" encoding="UTF-8"?>', `<${ncName(model.name)}>`];
  for (const e of model.entities) {
    for (const n of [1, 2]) {
      out.push(`  <${ncName(e.name)}>`);
      for (const a of e.attributes) out.push(`    <${ncName(a.name)}>${value(e, a.id, duplicateKey ? 1 : n)}</${ncName(a.name)}>`);
      out.push(`  </${ncName(e.name)}>`);
    }
  }
  out.push(`</${ncName(model.name)}>`);
  return out.join('\n') + '\n';
}

describe('XML Schema and OWL exports', () => {
  it('writes a schema, a valid and an invalid document, and an ontology per platform', () => {
    mkdirSync(`${OUT}/xsd`, { recursive: true });
    mkdirSync(`${OUT}/owl`, { recursive: true });
    for (const platform of PLATFORMS) {
      const doc = createSampleDocument();
      const m = deriveModel(doc, doc.models[0], 'physical', platform, 'Sales Sample');
      const domains: Domain[] = [{ id: 'd1', name: 'Status', dataType: 'VARCHAR', length: 10, nullable: false, values: ['NEW', 'PAID'] }];
      const order = m.entities.find((e) => /order$/i.test(e.name) && !/line/i.test(e.name));
      const status = order?.attributes.find((a) => !a.isPK && /status/i.test(a.name));
      if (status) status.domainId = 'd1';
      m.entities[0].definition = 'Rows & "quotes" <tags>';
      const xsd = xmlSchema(m, domains);
      expect(xsd).toContain('<xs:keyref');
      writeFileSync(`${OUT}/xsd/${platform}.xsd`, xsd);
      writeFileSync(`${OUT}/xsd/${platform}.xml`, sampleXml(m, domains));
      writeFileSync(`${OUT}/xsd/${platform}.bad.xml`, sampleXml(m, domains, true));
      writeFileSync(`${OUT}/owl/${platform}.ttl`, owlTurtle(m));
      writeFileSync(`${OUT}/owl/${platform}.json`, JSON.stringify({
        classes: m.entities.length,
        datatypeProperties: m.entities.reduce((n, e) => n + e.attributes.length, 0),
        objectProperties: m.relationships.length,
        keys: m.entities.filter((e) => e.attributes.some((a) => a.isPK)).length,
      }));
    }
  });

  it('turns any names into valid XML names and keeps them unique', () => {
    const doc = createSampleDocument();
    const m = doc.models[0];
    m.name = '1 Sales & Co';
    m.entities[0].name = 'Order Line';
    m.entities[1].name = 'Order-Line';
    const xsd = xmlSchema(m);
    expect(xsd).toContain('<xs:element name="_1_Sales_Co">');
    expect(xsd).toMatch(/name="Order_Line"/);
    expect(xsd).toMatch(/name="Order-Line"/);
    const ttl = owlTurtle(m);
    expect(ttl).toContain('<urn:modeler:1%20Sales%20%26%20Co#Order%20Line> a owl:Class');
  });
});

describe('report builder options', () => {
  it('limits the HTML and Word reports to the chosen models and sections', async () => {
    const { generateReport } = await import('../src/core/report');
    const { generateDocx } = await import('../src/core/docx');
    const doc = createSampleDocument();
    const phys = deriveModel(doc, doc.models[0], 'physical', 'postgres', 'Warehouse');
    doc.models.push(phys);
    doc.glossary.push({ id: 't1', name: 'Customer', definition: 'A buyer.' });
    const all = generateReport(doc);
    expect(all).toContain(doc.models[0].name);
    expect(all).toContain('<h2>Business Glossary</h2>');
    expect(all).not.toContain('CREATE TABLE');
    const only = generateReport(doc, {}, { title: 'Warehouse only', modelIds: [phys.id], sections: { ddl: true, glossary: false, columns: false } });
    expect(only).toContain('<h1>Warehouse only</h1>');
    expect(only).not.toContain(`>${doc.models[0].name}</a>`);
    expect(only).toContain('CREATE TABLE CUSTOMER');
    expect(only).not.toContain('Business Glossary');
    expect(only).not.toContain('<th>Key</th>');
    const docx = generateDocx(doc, '2026-12-06', { modelIds: [phys.id], sections: { ddl: true, relationships: false } });
    const all2 = new TextDecoder().decode(docx);
    const xml = all2.slice(all2.indexOf('<w:document'), all2.indexOf('</w:document>'));
    expect(xml).toContain('CREATE TABLE CUSTOMER');
    expect(xml).toContain('Business Glossary');
    expect(xml).not.toContain('>Relationships<');
  });
});
