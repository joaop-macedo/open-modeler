// Property-based tests: random models through every engine path, and random or damaged input
// into every parser. fast-check shrinks a failure to a small counterexample.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { Attribute, DataModel, ModelDocument, Platform } from '../src/core/types';
import { PLATFORMS } from '../src/core/types';
import { addEntity, addRelationship, createDocument, createModel } from '../src/core/model';
import { deriveModel } from '../src/core/physical';
import { generateDDL } from '../src/core/ddl';
import { importSql } from '../src/core/sqlimport';
import { compareModels, deployableOps, describeOp, opsToSql } from '../src/core/compare';
import { parseDocument, serializeDocument } from '../src/core/io';
import { dbmlExport, importDbml } from '../src/core/dbml';
import { importInterop, INTEROP_FORMATS, type InteropFormat } from '../src/core/interop';
import { importDictionaryCsv, parseCsv } from '../src/core/bulk';
import { dictionaryCsv } from '../src/core/exporters';
import { readParquetMeta } from '../src/core/parquet';
import { uid } from '../src/core/util';

const SEED = 20261206;
const WORDS = ['Order', 'Line', 'Item', 'Party', 'Region', 'Price', 'Status', 'Batch', 'Store', 'Ledger', 'Note', 'Code'];
const TYPES: fc.Arbitrary<Pick<Attribute, 'dataType' | 'length' | 'scale'>>[] = [
  fc.integer({ min: 1, max: 400 }).map((length) => ({ dataType: 'VARCHAR', length })),
  fc.integer({ min: 1, max: 20 }).map((length) => ({ dataType: 'CHAR', length })),
  fc.constant({ dataType: 'INTEGER' }),
  fc.constant({ dataType: 'BIGINT' }),
  fc.constant({ dataType: 'SMALLINT' }),
  fc.integer({ min: 1, max: 18 }).chain((p) => fc.integer({ min: 0, max: p }).map((s) => ({ dataType: 'DECIMAL', length: p, scale: s }))),
  fc.constant({ dataType: 'BOOLEAN' }),
  fc.constant({ dataType: 'DATE' }),
  fc.constant({ dataType: 'DATETIME' }),
  fc.constant({ dataType: 'TEXT' }),
  fc.constant({ dataType: 'DOUBLE' }),
];

interface Spec {
  entities: { word: string; attrs: { word: string; type: Pick<Attribute, 'dataType' | 'length' | 'scale'>; nullable: boolean; withDefault: boolean }[]; index: boolean }[];
  links: { parent: number; child: number; identifying: boolean; optional: boolean }[];
}

const spec: fc.Arbitrary<Spec> = fc
  .array(
    fc.record({
      word: fc.constantFrom(...WORDS),
      attrs: fc.array(fc.record({ word: fc.constantFrom(...WORDS), type: fc.oneof(...TYPES), nullable: fc.boolean(), withDefault: fc.boolean() }), { minLength: 0, maxLength: 6 }),
      index: fc.boolean(),
    }),
    { minLength: 1, maxLength: 6 },
  )
  .chain((entities) =>
    fc.record({
      entities: fc.constant(entities),
      links: fc.array(
        fc.record({ parent: fc.nat(entities.length - 1), child: fc.nat(entities.length - 1), identifying: fc.boolean(), optional: fc.boolean() }),
        { maxLength: entities.length + 2 },
      ),
    }),
  );

/** A logical model built through the same API the editor uses. */
function build(s: Spec): ModelDocument {
  const doc = createDocument('Random');
  const m = createModel('logical', 'Random');
  doc.models = [m];
  const ids: string[] = [];
  s.entities.forEach((es, i) => {
    const e = addEntity(m, m.submodels[0].id, { x: i * 200, y: 0 }, 'table', `${es.word} ${i}`);
    e.attributes = [{ id: uid(), name: `${es.word} ${i} ID`, dataType: 'INTEGER', nullable: false, isPK: true }];
    es.attrs.forEach((a, j) => {
      const numeric = ['INTEGER', 'BIGINT', 'SMALLINT', 'DECIMAL', 'DOUBLE'].includes(a.type.dataType);
      e.attributes.push({
        id: uid(), name: `${a.word} Value ${j}`, ...a.type, nullable: a.nullable, isPK: false,
        defaultValue: a.withDefault && numeric ? '0' : a.withDefault && ['VARCHAR', 'CHAR', 'TEXT'].includes(a.type.dataType) ? "'x'" : undefined,
      });
    });
    if (es.index && e.attributes.length > 1) e.indexes.push({ id: uid(), name: `IX ${i}`, unique: false, attributeIds: [e.attributes[1].id] });
    ids.push(e.id);
  });
  for (const l of s.links) {
    if (l.parent >= l.child) continue; // parents come first: no key cycles
    addRelationship(m, ids[l.parent], ids[l.child], l.identifying ? 'identifying' : 'non-identifying', l.optional);
  }
  return doc;
}

const physical = (doc: ModelDocument, p: Platform): DataModel => deriveModel(doc, doc.models[0], 'physical', p, `P ${p}`);

describe('random models through every platform', () => {
  for (const p of PLATFORMS) {
    it(`${p}: DDL reverse engineers to the same model`, () => {
      fc.assert(
        fc.property(spec, (s) => {
          const doc = build(s);
          const phys = physical(doc, p);
          const back = importSql(generateDDL(phys), p, 'Back').model;
          const ops = deployableOps(compareModels(phys, back), p);
          expect(ops.map(describeOp)).toEqual([]);
          // and an ALTER script can always be written, in both directions
          opsToSql(compareModels(back, phys), p);
        }),
        { numRuns: 100, seed: SEED },
      );
    });
  }

  it('the .dmj file format: save -> load -> save gives the same bytes', () => {
    fc.assert(
      fc.property(spec, fc.constantFrom(...PLATFORMS), (s, p) => {
        const doc = build(s);
        doc.models.push(physical(doc, p));
        const text = serializeDocument(doc);
        const once = serializeDocument(parseDocument(text));
        // Same content (key order may differ the first time), and stable from then on.
        expect(JSON.parse(once)).toEqual(JSON.parse(text));
        expect(serializeDocument(parseDocument(once))).toBe(once);
      }),
      { numRuns: 60, seed: SEED },
    );
  });

  it('DBML: export -> import gives the same physical model', () => {
    fc.assert(
      fc.property(spec, fc.constantFrom<Platform>('postgres', 'mysql', 'sqlserver', 'oracle', 'snowflake'), (s, p) => {
        const phys = physical(build(s), p);
        const back = importDbml(dbmlExport(phys)).model;
        expect(compareModels(phys, back).map(describeOp)).toEqual([]);
      }),
      { numRuns: 60, seed: SEED },
    );
  });

  it('data dictionary CSV: export -> import changes nothing', () => {
    fc.assert(
      fc.property(spec, (s) => {
        const doc = build(s);
        const before = serializeDocument(doc);
        const res = importDictionaryCsv(doc, dictionaryCsv(doc));
        expect(res.errors).toEqual([]);
        expect(res.unmatched).toEqual([]);
        expect(serializeDocument(doc)).toBe(before);
      }),
      { numRuns: 40, seed: SEED },
    );
  });
});

/** Runs a parser on hostile input: it may return or throw an Error, nothing else, and fast. */
function survives(run: () => unknown): void {
  const t0 = performance.now();
  try {
    run();
  } catch (err) {
    expect(err).toBeInstanceOf(Error);
  }
  expect(performance.now() - t0).toBeLessThan(2000);
}

const mutate = (base: string) =>
  fc.array(fc.tuple(fc.nat(Math.max(0, base.length - 1)), fc.string({ maxLength: 3 })), { minLength: 1, maxLength: 6 }).map((edits) => {
    let out = base;
    for (const [at, s] of edits) out = out.slice(0, at) + s + out.slice(at + 1);
    return out;
  });

describe('parsers on hostile input', () => {
  const doc = build({ entities: [{ word: 'Order', attrs: [{ word: 'Price', type: { dataType: 'DECIMAL', length: 10, scale: 2 }, nullable: true, withDefault: true }], index: true }, { word: 'Line', attrs: [], index: false }], links: [{ parent: 0, child: 1, identifying: true, optional: false }] });
  const phys = physical(doc, 'postgres');
  const ddl = generateDDL(phys);
  const dmj = serializeDocument(doc);
  const dbml = dbmlExport(phys);
  const csv = dictionaryCsv(doc);

  it('SQL importer: random text and damaged DDL, every platform', () => {
    fc.assert(fc.property(fc.oneof(fc.string({ maxLength: 400 }), mutate(ddl)), fc.constantFrom(...PLATFORMS), (text, p) => survives(() => importSql(text, p, 'x'))), { numRuns: 300, seed: SEED });
  });

  it('model file parser: damaged .dmj files', () => {
    fc.assert(fc.property(fc.oneof(mutate(dmj), fc.json({ maxDepth: 4 })), (text) => survives(() => parseDocument(text))), { numRuns: 300, seed: SEED });
  });

  it('schema importers: random JSON, YAML-like and damaged text for every format', () => {
    const textual = INTEROP_FORMATS.filter((f) => !f.binary).map((f) => f.id);
    fc.assert(
      fc.property(fc.oneof(fc.json({ maxDepth: 5 }), fc.string({ maxLength: 300 }), mutate(dbml), mutate('openapi: 3.0.0\ncomponents:\n  schemas:\n    A:\n      type: object\n      properties:\n        id: {type: integer}\n')), fc.constantFrom<InteropFormat>(...textual), (text, f) =>
        survives(() => importInterop(f, text, 'x'))),
      { numRuns: 400, seed: SEED },
    );
  });

  it('CSV reader and data dictionary import', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string({ maxLength: 400 }), mutate(csv)), (text) => {
        survives(() => parseCsv(text));
        survives(() => importDictionaryCsv(parseDocument(dmj), text));
      }),
      { numRuns: 300, seed: SEED },
    );
  });

  it('Parquet footer reader: random bytes behind a valid trailer', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 600 }), (body) => {
        const file = new Uint8Array(body.length + 8);
        file.set(body);
        new DataView(file.buffer).setUint32(body.length, body.length, true);
        file.set([0x50, 0x41, 0x52, 0x31], body.length + 4);
        survives(() => readParquetMeta(file));
      }),
      { numRuns: 1000, seed: SEED },
    );
  });
});
