// Apache Parquet footer reader. Only the file metadata at the end of the file is decoded
// (Thrift compact protocol); data pages are never touched. Input is untrusted: every length is
// checked against the bytes left, nesting is limited and unknown fields are skipped.

const TRUNCATED = 'The Parquet footer is damaged or cut short.';

export interface ParquetLogical {
  kind: 'STRING' | 'MAP' | 'LIST' | 'ENUM' | 'DECIMAL' | 'DATE' | 'TIME' | 'TIMESTAMP' | 'INTEGER' | 'UNKNOWN' | 'JSON' | 'BSON' | 'UUID' | 'FLOAT16' | 'OTHER';
  scale?: number;
  precision?: number;
  utc?: boolean;
  unit?: 'MILLIS' | 'MICROS' | 'NANOS';
  bitWidth?: number;
  signed?: boolean;
}

export interface ParquetElement {
  name: string;
  /** Physical type: BOOLEAN=0 INT32=1 INT64=2 INT96=3 FLOAT=4 DOUBLE=5 BYTE_ARRAY=6 FIXED_LEN_BYTE_ARRAY=7. Absent on groups. */
  type?: number;
  typeLength?: number;
  /** REQUIRED=0 OPTIONAL=1 REPEATED=2 */
  repetition?: number;
  numChildren?: number;
  convertedType?: number;
  scale?: number;
  precision?: number;
  logical?: ParquetLogical;
}

export interface ParquetNode {
  el: ParquetElement;
  children: ParquetNode[];
}

export interface ParquetMeta {
  version: number;
  numRows: bigint;
  createdBy?: string;
  root: ParquetNode;
  keyValues: { key: string; value?: string }[];
}

export const PARQUET_TYPES = ['BOOLEAN', 'INT32', 'INT64', 'INT96', 'FLOAT', 'DOUBLE', 'BYTE_ARRAY', 'FIXED_LEN_BYTE_ARRAY'];
export const PARQUET_CONVERTED = [
  'UTF8', 'MAP', 'MAP_KEY_VALUE', 'LIST', 'ENUM', 'DECIMAL', 'DATE', 'TIME_MILLIS', 'TIME_MICROS', 'TIMESTAMP_MILLIS',
  'TIMESTAMP_MICROS', 'UINT_8', 'UINT_16', 'UINT_32', 'UINT_64', 'INT_8', 'INT_16', 'INT_32', 'INT_64', 'JSON', 'BSON', 'INTERVAL',
];

const MAX_NESTING = 64;
const MAX_ELEMENTS = 200000;

// Thrift compact protocol type ids.
const T_STOP = 0, T_TRUE = 1, T_FALSE = 2, T_I8 = 3, T_I16 = 4, T_I32 = 5, T_I64 = 6, T_DOUBLE = 7, T_BINARY = 8, T_LIST = 9, T_SET = 10, T_MAP = 11, T_STRUCT = 12;

class CompactReader {
  pos = 0;
  constructor(private readonly buf: Uint8Array) {}

  get left(): number {
    return this.buf.length - this.pos;
  }

  byte(): number {
    if (this.pos >= this.buf.length) throw new Error(TRUNCATED);
    return this.buf[this.pos++];
  }

  /** Unsigned LEB128 varint up to 2^53. */
  uvarint(): number {
    let result = 0;
    let mul = 1;
    for (let i = 0; i < 8; i++) {
      const b = this.byte();
      result += (b & 0x7f) * mul;
      if (!(b & 0x80)) return result;
      mul *= 128;
    }
    throw new Error('The Parquet footer holds a number that is too large.');
  }

  uvarint64(): bigint {
    let result = 0n;
    let shift = 0n;
    for (let i = 0; i < 10; i++) {
      const b = this.byte();
      result |= BigInt(b & 0x7f) << shift;
      if (!(b & 0x80)) return result;
      shift += 7n;
    }
    throw new Error('The Parquet footer holds a number that is too large.');
  }

  /** Zigzag i16/i32. */
  int(): number {
    const n = this.uvarint();
    if (n > 0xffffffff) throw new Error('The Parquet footer holds a number that is too large.');
    return n % 2 === 0 ? n / 2 : -(n + 1) / 2;
  }

  long(): bigint {
    const n = this.uvarint64();
    return (n >> 1n) ^ -(n & 1n);
  }

  binary(): Uint8Array {
    const len = this.uvarint();
    if (len > this.left) throw new Error(TRUNCATED);
    const out = this.buf.subarray(this.pos, this.pos + len);
    this.pos += len;
    return out;
  }

  string(max = 4096): string {
    const bytes = this.binary();
    return new TextDecoder('utf-8').decode(bytes.length > max * 4 ? bytes.subarray(0, max * 4) : bytes).slice(0, max);
  }

  /** List or set header. Every element takes at least one byte, so the size is bounded by the bytes left. */
  listHeader(): { size: number; type: number } {
    const b = this.byte();
    let size = b >> 4;
    const type = b & 0x0f;
    if (size === 15) size = this.uvarint();
    if (size > this.left) throw new Error(TRUNCATED);
    return { size, type };
  }

  /** Field header inside a struct; null at the end of the struct. */
  field(last: number): { id: number; type: number } | null {
    const b = this.byte();
    if (b === T_STOP) return null;
    const type = b & 0x0f;
    const delta = b >> 4;
    const id = delta ? last + delta : this.int();
    return { id, type };
  }

  bool(type: number): boolean {
    if (type === T_TRUE) return true;
    if (type === T_FALSE) return false;
    throw new Error('The Parquet footer is not valid: a flag has the wrong type.');
  }

  skip(type: number, depth: number, inContainer = false): void {
    if (depth > MAX_NESTING) throw new Error('The Parquet footer is nested too deeply.');
    switch (type) {
      case T_TRUE:
      case T_FALSE:
        if (inContainer) this.byte();
        return;
      case T_I8:
        this.byte();
        return;
      case T_I16:
      case T_I32:
      case T_I64:
        this.uvarint64();
        return;
      case T_DOUBLE:
        if (this.left < 8) throw new Error(TRUNCATED);
        this.pos += 8;
        return;
      case T_BINARY:
        this.binary();
        return;
      case T_LIST:
      case T_SET: {
        const { size, type: el } = this.listHeader();
        for (let i = 0; i < size; i++) this.skip(el, depth + 1, true);
        return;
      }
      case T_MAP: {
        const size = this.uvarint();
        if (size === 0) return;
        if (size * 2 > this.left) throw new Error(TRUNCATED);
        const kv = this.byte();
        for (let i = 0; i < size; i++) {
          this.skip(kv >> 4, depth + 1, true);
          this.skip(kv & 0x0f, depth + 1, true);
        }
        return;
      }
      case T_STRUCT: {
        let last = 0;
        for (let f = this.field(last); f; f = this.field(last)) {
          this.skip(f.type, depth + 1);
          last = f.id;
        }
        return;
      }
      default:
        throw new Error('The Parquet footer is not valid: unknown value type.');
    }
  }

  /** Reads a struct, handing every field to `on`; fields `on` does not consume must be skipped by it returning false. */
  struct(depth: number, on: (id: number, type: number) => boolean): void {
    if (depth > MAX_NESTING) throw new Error('The Parquet footer is nested too deeply.');
    let last = 0;
    for (let f = this.field(last); f; f = this.field(last)) {
      if (!on(f.id, f.type)) this.skip(f.type, depth + 1);
      last = f.id;
    }
  }
}

const TIME_UNITS = { 1: 'MILLIS', 2: 'MICROS', 3: 'NANOS' } as const;
const LOGICAL_KINDS: Record<number, ParquetLogical['kind']> = {
  1: 'STRING', 2: 'MAP', 3: 'LIST', 4: 'ENUM', 5: 'DECIMAL', 6: 'DATE', 7: 'TIME', 8: 'TIMESTAMP',
  10: 'INTEGER', 11: 'UNKNOWN', 12: 'JSON', 13: 'BSON', 14: 'UUID', 15: 'FLOAT16',
};

function readTimeUnit(r: CompactReader, depth: number): ParquetLogical['unit'] {
  let unit: ParquetLogical['unit'];
  r.struct(depth, (id, type) => {
    if (type !== T_STRUCT) return false;
    unit = TIME_UNITS[id as 1 | 2 | 3];
    r.skip(T_STRUCT, depth + 1);
    return true;
  });
  return unit;
}

function readLogical(r: CompactReader, depth: number): ParquetLogical {
  let out: ParquetLogical = { kind: 'OTHER' };
  r.struct(depth, (id, type) => {
    if (type !== T_STRUCT) return false;
    const kind = LOGICAL_KINDS[id] ?? 'OTHER';
    const lt: ParquetLogical = { kind };
    r.struct(depth + 1, (fid, ftype) => {
      if (kind === 'DECIMAL' && (ftype === T_I32) && (fid === 1 || fid === 2)) {
        const v = r.int();
        if (fid === 1) lt.scale = v;
        else lt.precision = v;
        return true;
      }
      if ((kind === 'TIME' || kind === 'TIMESTAMP') && fid === 1 && (ftype === T_TRUE || ftype === T_FALSE)) {
        lt.utc = r.bool(ftype);
        return true;
      }
      if ((kind === 'TIME' || kind === 'TIMESTAMP') && fid === 2 && ftype === T_STRUCT) {
        lt.unit = readTimeUnit(r, depth + 2);
        return true;
      }
      if (kind === 'INTEGER' && fid === 1 && ftype === T_I8) {
        const b = r.byte();
        lt.bitWidth = b > 127 ? b - 256 : b;
        return true;
      }
      if (kind === 'INTEGER' && fid === 2 && (ftype === T_TRUE || ftype === T_FALSE)) {
        lt.signed = r.bool(ftype);
        return true;
      }
      return false;
    });
    out = lt;
    return true;
  });
  return out;
}

function readElement(r: CompactReader, depth: number): ParquetElement {
  const el: ParquetElement = { name: '' };
  r.struct(depth, (id, type) => {
    const isInt = type === T_I32;
    switch (id) {
      case 1: if (!isInt) return false; el.type = r.int(); return true;
      case 2: if (!isInt) return false; el.typeLength = r.int(); return true;
      case 3: if (!isInt) return false; el.repetition = r.int(); return true;
      case 4: if (type !== T_BINARY) return false; el.name = r.string(1024); return true;
      case 5: if (!isInt) return false; el.numChildren = r.int(); return true;
      case 6: if (!isInt) return false; el.convertedType = r.int(); return true;
      case 7: if (!isInt) return false; el.scale = r.int(); return true;
      case 8: if (!isInt) return false; el.precision = r.int(); return true;
      case 10: if (type !== T_STRUCT) return false; el.logical = readLogical(r, depth + 1); return true;
      default: return false;
    }
  });
  return el;
}

/** Decodes FileMetaData. Row groups and column statistics are skipped without being kept. */
export function decodeFileMetaData(bytes: Uint8Array): ParquetMeta {
  const r = new CompactReader(bytes);
  let version = 0;
  let numRows = 0n;
  let createdBy: string | undefined;
  const elements: ParquetElement[] = [];
  const keyValues: { key: string; value?: string }[] = [];
  let sawSchema = false;
  r.struct(0, (id, type) => {
    if (id === 1 && type === T_I32) {
      version = r.int();
      return true;
    }
    if (id === 2 && type === T_LIST) {
      sawSchema = true;
      const { size, type: el } = r.listHeader();
      if (el !== T_STRUCT) throw new Error('The Parquet footer is not valid: the schema is not a list of elements.');
      if (size > MAX_ELEMENTS) throw new Error(`The Parquet schema has ${size} elements; the limit is ${MAX_ELEMENTS}.`);
      for (let i = 0; i < size; i++) elements.push(readElement(r, 1));
      return true;
    }
    if (id === 3 && type === T_I64) {
      numRows = r.long();
      return true;
    }
    if (id === 5 && type === T_LIST) {
      const { size, type: el } = r.listHeader();
      for (let i = 0; i < size; i++) {
        if (el !== T_STRUCT) {
          r.skip(el, 1, true);
          continue;
        }
        const kv: { key: string; value?: string } = { key: '' };
        r.struct(1, (fid, ftype) => {
          if (ftype !== T_BINARY || (fid !== 1 && fid !== 2)) return false;
          if (fid === 1) kv.key = r.string(1024);
          else kv.value = r.string(1 << 20);
          return true;
        });
        if (keyValues.length < 1000) keyValues.push(kv);
      }
      return true;
    }
    if (id === 6 && type === T_BINARY) {
      createdBy = r.string(512);
      return true;
    }
    return false;
  });
  if (!sawSchema || !elements.length) throw new Error('The Parquet footer has no schema.');
  return { version, numRows, createdBy, root: buildTree(elements), keyValues };
}

function buildTree(elements: ParquetElement[]): ParquetNode {
  let i = 0;
  const take = (depth: number): ParquetNode => {
    if (depth > MAX_NESTING) throw new Error('The Parquet schema is nested too deeply.');
    if (i >= elements.length) throw new Error('The Parquet schema is not valid: a group has fewer children than it declares.');
    const el = elements[i++];
    const node: ParquetNode = { el, children: [] };
    const n = el.numChildren ?? 0;
    if (n < 0 || n > elements.length - i) throw new Error('The Parquet schema is not valid: a group declares more children than the file holds.');
    for (let c = 0; c < n; c++) node.children.push(take(depth + 1));
    return node;
  };
  const root = take(0);
  if (i !== elements.length) throw new Error('The Parquet schema is not valid: elements are left over after the root group.');
  return root;
}

const MAGIC = [0x50, 0x41, 0x52, 0x31]; // PAR1
const MAGIC_ENCRYPTED = [0x50, 0x41, 0x52, 0x45]; // PARE

const endsWith = (bytes: Uint8Array, magic: number[]): boolean =>
  bytes.length >= 4 && magic.every((b, k) => bytes[bytes.length - 4 + k] === b);

/** Footer length from the last 8 bytes of a Parquet file (4-byte length, then "PAR1"). */
export function parquetFooterLength(tail: Uint8Array): number {
  if (tail.length < 8) throw new Error('This is not a Parquet file: it is too short.');
  if (endsWith(tail, MAGIC_ENCRYPTED)) throw new Error('This Parquet file has an encrypted footer; its schema cannot be read without the key.');
  if (!endsWith(tail, MAGIC)) throw new Error('This is not a Parquet file: the "PAR1" marker is missing at its end.');
  const at = tail.length - 8;
  const len = tail[at] | (tail[at + 1] << 8) | (tail[at + 2] << 16) | (tail[at + 3] << 24);
  if (len <= 0) throw new Error('This is not a Parquet file: the footer length is not valid.');
  return len >>> 0;
}

/**
 * Reads the schema of a Parquet file. `bytes` is the whole file, or at least its last
 * footer length + 8 bytes.
 */
export function readParquetMeta(bytes: Uint8Array): ParquetMeta {
  const len = parquetFooterLength(bytes);
  if (len + 8 > bytes.length) throw new Error('The Parquet footer is cut short: the file is incomplete.');
  return decodeFileMetaData(bytes.subarray(bytes.length - 8 - len, bytes.length - 8));
}

/** Leaf columns with their full path, for diagnostics and tests. */
export function parquetLeaves(root: ParquetNode): { path: string; el: ParquetElement }[] {
  const out: { path: string; el: ParquetElement }[] = [];
  const walk = (n: ParquetNode, prefix: string[]) => {
    for (const c of n.children) {
      const path = [...prefix, c.el.name];
      if (c.children.length || c.el.numChildren) walk(c, path);
      else out.push({ path: path.join('.'), el: c.el });
    }
  };
  walk(root, []);
  return out;
}
