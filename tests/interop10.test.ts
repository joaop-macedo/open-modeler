import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse as parseYamlLib } from 'yaml';
import { importInterop, importOpenApi, importParquet, detectInterop, isParquetBytes, mongoValidators } from '../src/core/interop';
import { runInNewContext } from 'node:vm';
import { createSampleDocument } from '../src/core/sample';
import { deriveModel } from '../src/core/physical';
import { parseDocument, serializeDocument } from '../src/core/io';
import { PARQUET_CONVERTED, PARQUET_TYPES, parquetLeaves, readParquetMeta, type ParquetElement, type ParquetLogical, type ParquetNode } from '../src/core/parquet';

const FIX = 'tests/fixtures/parquet';
const bytes = (f: string) => new Uint8Array(readFileSync(`${FIX}/${f}`));
const expected = JSON.parse(readFileSync(`${FIX}/expected.json`, 'utf8')) as Record<string, {
  rows: number; createdBy: string;
  columns: { path: string; physical: string; converted: string; logical: Record<string, unknown>; length: number; precision: number; scale: number; maxDef: number; maxRep: number }[];
  elements: { name: string; type: string | null; typeLength: number | null; repetition: string; numChildren: number | null; converted: string | null; scale: number | null; precision: number | null; logical: string | null }[];
}>;

/** DuckDB's text for a logical type, rebuilt from what the reader decoded. */
function duckLogical(lt: ParquetLogical | undefined): string | null {
  if (!lt) return null;
  const unit = (u?: string) => `TimeUnit(MILLIS=${u === 'MILLIS' ? 'MilliSeconds()' : '<null>'}, MICROS=${u === 'MICROS' ? 'MicroSeconds()' : '<null>'}, NANOS=${u === 'NANOS' ? 'NanoSeconds()' : '<null>'})`;
  switch (lt.kind) {
    case 'STRING': return 'StringType()';
    case 'MAP': return 'MapType()';
    case 'LIST': return 'ListType()';
    case 'DATE': return 'DateType()';
    case 'UUID': return 'UUIDType()';
    case 'FLOAT16': return 'Float16Type()';
    case 'JSON': return 'JsonType()';
    case 'DECIMAL': return `DecimalType(scale=${lt.scale}, precision=${lt.precision})`;
    case 'INTEGER': return `IntType(bitWidth=${String.fromCharCode(lt.bitWidth!)}, isSigned=${lt.signed ? 1 : 0})`;
    case 'TIMESTAMP': return `TimestampType(isAdjustedToUTC=${lt.utc ? 1 : 0}, unit=${unit(lt.unit)})`;
    case 'TIME': return `TimeType(isAdjustedToUTC=${lt.utc ? 1 : 0}, unit=${unit(lt.unit)})`;
    default: return lt.kind;
  }
}

const UNIT: Record<string, string> = { milliseconds: 'MILLIS', microseconds: 'MICROS', nanoseconds: 'NANOS' };
const KIND: Record<string, string> = { String: 'STRING', Int: 'INTEGER', Timestamp: 'TIMESTAMP', Time: 'TIME', Decimal: 'DECIMAL', Date: 'DATE', UUID: 'UUID', Float16: 'FLOAT16', JSON: 'JSON', Map: 'MAP', List: 'LIST', Enum: 'ENUM', BSON: 'BSON' };

/** Definition and repetition levels of every leaf, worked out from the tree as the format defines them. */
function levels(root: ParquetNode): Map<string, { def: number; rep: number }> {
  const out = new Map<string, { def: number; rep: number }>();
  const walk = (n: ParquetNode, path: string[], def: number, rep: number) => {
    for (const c of n.children) {
      const d = def + (c.el.repetition === 0 ? 0 : 1);
      const r = rep + (c.el.repetition === 2 ? 1 : 0);
      const p = [...path, c.el.name];
      if (c.children.length) walk(c, p, d, r);
      else out.set(p.join('.'), { def: d, rep: r });
    }
  };
  walk(root, [], 0, 0);
  return out;
}

describe('Parquet footer reader against pyarrow', () => {
  for (const file of Object.keys(expected)) {
    it(`reads ${file} exactly as pyarrow reports it`, () => {
      const meta = readParquetMeta(bytes(file));
      const want = expected[file];
      expect(meta.numRows).toBe(BigInt(want.rows));
      expect(meta.createdBy).toBe(want.createdBy);
      const leaves = parquetLeaves(meta.root);
      const lv = levels(meta.root);
      expect(leaves.map((l) => l.path)).toEqual(want.columns.map((c) => c.path));
      for (const [i, c] of want.columns.entries()) {
        const el = leaves[i].el;
        expect(PARQUET_TYPES[el.type!], c.path).toBe(c.physical);
        if (c.physical === 'FIXED_LEN_BYTE_ARRAY') expect(el.typeLength, c.path).toBe(c.length);
        if (c.precision >= 0) {
          expect(el.precision, c.path).toBe(c.precision);
          expect(el.scale, c.path).toBe(c.scale);
        }
        expect(lv.get(c.path), c.path).toEqual({ def: c.maxDef, rep: c.maxRep });
        const lt = c.logical;
        if (lt.Type === 'None') {
          expect(el.logical, c.path).toBeUndefined();
          continue;
        }
        expect(el.logical?.kind, c.path).toBe(KIND[lt.Type as string]);
        if (lt.Type === 'Decimal') expect([el.logical?.precision, el.logical?.scale], c.path).toEqual([lt.precision, lt.scale]);
        if (lt.Type === 'Int') expect([el.logical?.bitWidth, el.logical?.signed], c.path).toEqual([lt.bitWidth, lt.isSigned]);
        if (lt.Type === 'Timestamp' || lt.Type === 'Time') {
          expect(el.logical?.utc, c.path).toBe(lt.isAdjustedToUTC);
          expect(el.logical?.unit, c.path).toBe(UNIT[lt.timeUnit as string]);
        }
      }
    });
  }

  for (const file of Object.keys(expected)) {
    it(`decodes every footer element of ${file} as stored (checked against DuckDB)`, () => {
      const flat: ParquetElement[] = [];
      const walk = (n: ParquetNode) => {
        flat.push(n.el);
        n.children.forEach(walk);
      };
      walk(readParquetMeta(bytes(file)).root);
      const REP = ['REQUIRED', 'OPTIONAL', 'REPEATED'];
      expect(flat.map((el) => ({
        name: el.name,
        type: el.type === undefined ? null : PARQUET_TYPES[el.type],
        typeLength: el.typeLength ?? null,
        repetition: REP[el.repetition ?? 0],
        numChildren: el.numChildren ?? null,
        converted: el.convertedType === undefined ? null : PARQUET_CONVERTED[el.convertedType],
        scale: el.scale ?? null,
        precision: el.precision ?? null,
        logical: duckLogical(el.logical),
      }))).toEqual(expected[file].elements);
    });
  }

  it('reads only the footer: the tail of a file is enough', () => {
    const all = bytes('orders.parquet');
    const len = new DataView(all.buffer, all.byteOffset).getUint32(all.length - 8, true);
    const tail = all.subarray(all.length - 8 - len);
    expect(parquetLeaves(readParquetMeta(tail).root).length).toBe(parquetLeaves(readParquetMeta(all).root).length);
  });

  it('rejects damaged files with a plain error, never a crash or a hang', () => {
    const all = bytes('orders.parquet');
    const len = new DataView(all.buffer, all.byteOffset).getUint32(all.length - 8, true);
    const footer = all.subarray(all.length - 8 - len, all.length - 8);
    expect(() => readParquetMeta(new Uint8Array([1, 2, 3]))).toThrow(/too short/);
    expect(() => readParquetMeta(new TextEncoder().encode('{"type":"record"}PAR0'))).toThrow(/PAR1/);
    const enc = new Uint8Array(all);
    enc[enc.length - 1] = 0x45; // PARE
    expect(() => readParquetMeta(enc)).toThrow(/encrypted/);
    // Every cut of the footer fails cleanly.
    for (let cut = 0; cut < footer.length; cut += 7) {
      const part = new Uint8Array(cut + 8);
      part.set(footer.subarray(0, cut));
      new DataView(part.buffer).setUint32(cut, cut, true);
      part.set([0x50, 0x41, 0x52, 0x31], cut + 4);
      expect(() => readParquetMeta(part)).toThrow(Error);
    }
    // Flipped bytes either parse or fail with an Error.
    let seed = 7;
    for (let k = 0; k < 400; k++) {
      const copy = new Uint8Array(all);
      for (let j = 0; j < 3; j++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        copy[all.length - 8 - len + (seed % len)] = seed & 0xff;
      }
      try {
        importParquet(copy, 'x');
      } catch (err) {
        expect(err).toBeInstanceOf(Error);
      }
    }
  });
});

describe('Parquet schema import', () => {
  it('turns a file with structures, lists and maps into entities', () => {
    const res = importInterop('parquet', bytes('orders.parquet'), 'Lake', 'orders');
    const m = res.model;
    expect(m.name).toBe('Lake');
    expect(m.kind).toBe('logical');
    expect(m.entities.map((e) => e.name).sort()).toEqual(['orders', 'orders Lines', 'orders Ship To', 'orders Tags']);
    const orders = m.entities.find((e) => e.name === 'orders')!;
    const t = (n: string) => {
      const a = orders.attributes.find((x) => x.name === n)!;
      return [a.dataType, a.length, a.scale, a.nullable].filter((v) => v !== undefined).join(' ');
    };
    expect(t('order_id')).toBe('BIGINT false');
    expect(t('customer_code')).toBe('TEXT false');
    expect(t('status')).toBe('TEXT true');
    expect(t('total')).toBe('DECIMAL 12 2 true');
    expect(t('discount')).toBe('REAL true');
    expect(t('weight_kg')).toBe('DOUBLE true');
    expect(t('paid')).toBe('BOOLEAN true');
    expect(t('placed_at')).toBe('TIMESTAMPTZ false');
    expect(t('local_time')).toBe('DATETIME true');
    expect(t('ship_date')).toBe('DATE true');
    expect(t('pickup_time')).toBe('TIME true');
    expect(t('small')).toBe('SMALLINT true');
    expect(t('tiny')).toBe('TINYINT true');
    expect(t('unsigned')).toBe('BIGINT true');
    expect(t('blob')).toBe('BLOB true');
    expect(t('fixed')).toBe('BINARY 16 true');
    expect(t('attrs')).toBe('JSON true');
    expect(orders.definition).toMatch(/1 rows, written by parquet-cpp-arrow/);
    const tags = m.entities.find((e) => e.name === 'orders Tags')!;
    expect(tags.attributes.find((a) => a.name === 'Value')).toMatchObject({ dataType: 'TEXT', nullable: true });
    const lines = m.entities.find((e) => e.name === 'orders Lines')!;
    expect(lines.attributes.filter((a) => !a.isPK && !m.relationships.some((r) => r.pairs.some((p) => p.childAttrId === a.id))).map((a) => `${a.name}:${a.dataType}:${a.nullable}`))
      .toEqual(['sku:TEXT:false', 'qty:INTEGER:true']);
    const zip = m.entities.find((e) => e.name === 'orders Ship To')!.attributes.find((a) => a.name === 'zip')!;
    expect(zip.nullable).toBe(false);
    expect(res.relationships).toBe(3);
    expect(m.relationships.every((r) => r.parentId === orders.id)).toBe(true);
    expect(res.notes.join(' ')).toMatch(/surrogate key/);
  });

  it('maps legacy and newer annotations', () => {
    const legacy = importParquet(bytes('legacy.parquet'), 'legacy', 'legacy');
    const l = legacy.model.entities[0];
    expect(l.attributes.map((a) => `${a.name}:${a.dataType}:${a.nullable}`)).toEqual(['id:INTEGER:false', 'name:TEXT:true', 'ts:DATETIME:true']);
    expect(legacy.notes.join(' ')).toMatch(/INT96/);
    const modern = importParquet(bytes('modern.parquet'), 'modern', 'modern');
    const e = modern.model.entities.find((x) => x.name === 'modern')!;
    expect(e.attributes.map((a) => [a.name, a.dataType, a.length, a.scale].filter((v) => v !== undefined).join(':'))).toEqual([
      'id:UNIQUEID', 'ratio:REAL', 'payload:JSON', 'ts_ns:TIMESTAMPTZ', 'big:DECIMAL:30:4', 'u64:DECIMAL:20:0',
    ]);
    const matrix = modern.model.entities.find((x) => x.name === 'modern Matrix')!;
    expect(matrix.attributes.find((a) => a.name === 'Value')!.dataType).toBe('JSON');
  });

  it('recognises Parquet bytes and refuses pasted text', () => {
    expect(isParquetBytes(bytes('orders.parquet'))).toBe(true);
    expect(isParquetBytes(new TextEncoder().encode('{}'))).toBe(false);
    expect(() => importInterop('parquet', 'PAR1', 'x')).toThrow(/binary/);
  });
});

describe('YAML schema documents', () => {
  const yamlDoc = `openapi: 3.0.3
info:
  title: Shop
  version: "1"
paths: {}
components:
  schemas:
    Customer:
      type: object
      required: [id, email]
      properties:
        id: { type: integer, format: int64 }
        email: { type: string, maxLength: 120 }
        tier: { type: string, enum: [GOLD, SILVER] }
    Order:
      type: object
      properties:
        id: { type: integer }
        customer: { $ref: '#/components/schemas/Customer' }
        placedAt: { type: string, format: date-time }
`;
  it('imports OpenAPI written in YAML exactly like the same document in JSON', () => {
    const fromYaml = importOpenApi(yamlDoc);
    const fromJson = importOpenApi(JSON.stringify(parseYamlLib(yamlDoc)));
    const shape = (r: typeof fromYaml) => r.model.entities.map((e) => `${e.name}(${e.attributes.map((a) => `${a.name}:${a.dataType}${a.length ? `(${a.length})` : ''}:${a.nullable}`).join(',')})`).sort();
    expect(shape(fromYaml)).toEqual(shape(fromJson));
    expect(fromYaml.model.name).toBe('Shop');
    expect(fromYaml.relationships).toBe(1);
    expect(detectInterop(yamlDoc, 'api.yaml')).toBe('openapi');
  });

  it('refuses alias bombs and duplicate keys', () => {
    const bomb = ['openapi: 3.0.0', 'a: &a [x, x, x, x, x, x, x, x, x, x]'];
    for (let i = 0; i < 12; i++) bomb.push(`${String.fromCharCode(98 + i)}: &${String.fromCharCode(98 + i)} [*${String.fromCharCode(97 + i)}, *${String.fromCharCode(97 + i)}, *${String.fromCharCode(97 + i)}, *${String.fromCharCode(97 + i)}, *${String.fromCharCode(97 + i)}, *${String.fromCharCode(97 + i)}, *${String.fromCharCode(97 + i)}, *${String.fromCharCode(97 + i)}, *${String.fromCharCode(97 + i)}, *${String.fromCharCode(97 + i)}]`);
    expect(() => importOpenApi(bomb.join('\n'))).toThrow(/YAML/);
    expect(() => importOpenApi('openapi: 3.0.0\nopenapi: 3.1.0\n')).toThrow(/YAML/);
  });
});

describe('MongoDB containment', () => {
  const run = (script: string) => {
    const calls: { name: string; schema: Record<string, unknown> }[] = [];
    const indexes: string[] = [];
    const db = {
      createCollection: (name: string, o: { validator: { $jsonSchema: Record<string, unknown> } }) => calls.push({ name, schema: o.validator.$jsonSchema }),
      getCollection: (name: string) => ({ createIndex: () => indexes.push(name) }),
    };
    runInNewContext(script, { db });
    return { calls, indexes };
  };
  const BSON = new Set(['double', 'string', 'object', 'array', 'binData', 'bool', 'date', 'null', 'int', 'long', 'decimal']);
  const types = (s: Record<string, unknown>): string[] => {
    const own = ([] as string[]).concat((s.bsonType as string | string[]) ?? []);
    const props = s.properties ? Object.values(s.properties as Record<string, Record<string, unknown>>).flatMap(types) : [];
    const items = s.items ? types(s.items as Record<string, unknown>) : [];
    return [...own, ...props, ...items];
  };

  it('puts embedded children inside their parent documents', () => {
    const doc = createSampleDocument();
    const m = deriveModel(doc, doc.models[0], 'physical', 'postgres', 'P');
    const order = m.entities.find((e) => e.name === 'SALES_ORDER')!;
    const line = m.entities.find((e) => e.name === 'ORDER_LINE')!;
    const r = m.relationships.find((x) => x.parentId === order.id && x.childId === line.id)!;
    r.embedded = true;
    const { calls } = run(mongoValidators(m));
    expect(calls.map((c) => c.name)).not.toContain('ORDER_LINE');
    expect(calls.length).toBe(m.entities.filter((e) => e.kind === 'table').length - 1);
    const so = calls.find((c) => c.name === 'SALES_ORDER')!.schema as { properties: Record<string, { bsonType: string; items: { properties: Record<string, unknown> } }> };
    expect(so.properties.ORDER_LINE.bsonType).toBe('array');
    const inner = Object.keys(so.properties.ORDER_LINE.items.properties);
    const fkNames = r.pairs.map((p) => line.attributes.find((a) => a.id === p.childAttrId)!.name);
    expect(inner.some((n) => fkNames.includes(n))).toBe(false);
    expect(inner.length).toBe(line.attributes.length - fkNames.length);
    expect(calls.flatMap((c) => types(c.schema)).every((t) => BSON.has(t))).toBe(true);
    // A single child is a subdocument; a required one is listed as required.
    r.cardinality = 'exactly-one';
    const again = run(mongoValidators(m)).calls.find((c) => c.name === 'SALES_ORDER')!.schema as { required: string[]; properties: Record<string, { bsonType: unknown }> };
    expect(again.properties.ORDER_LINE.bsonType).toBe('object');
    expect(again.required).toContain('ORDER_LINE');
  });

  it('never loses a table to a cycle of embeddings, and survives save and load', () => {
    const doc = createSampleDocument();
    const m = deriveModel(doc, doc.models[0], 'physical', 'postgres', 'P');
    const order = m.entities.find((e) => e.name === 'SALES_ORDER')!;
    const line = m.entities.find((e) => e.name === 'ORDER_LINE')!;
    const r = m.relationships.find((x) => x.parentId === order.id && x.childId === line.id)!;
    r.embedded = true;
    m.relationships.push({ ...r, id: 'back', name: 'FK_BACK', parentId: line.id, childId: order.id, pairs: [], embedded: true });
    const names = run(mongoValidators(m)).calls.map((c) => c.name);
    expect(names.includes('SALES_ORDER') || names.includes('ORDER_LINE')).toBe(true);
    m.relationships.pop();
    doc.models.push(m);
    const back = parseDocument(serializeDocument(doc)).models.find((x) => x.id === m.id)!;
    expect(back.relationships.find((x) => x.id === r.id)!.embedded).toBe(true);
  });
});
