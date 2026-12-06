// Minimal ZIP writer (stored entries, no compression). Enough for Office Open XML packages.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array | string;
}

export function zip(entries: ZipEntry[]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const files = entries.map((e) => {
    const name = enc.encode(e.name);
    const data = typeof e.data === 'string' ? enc.encode(e.data) : e.data;
    return { name, data, crc: crc32(data), offset: 0 };
  });
  let size = 22;
  for (const f of files) size += 30 + f.name.length + f.data.length + 46 + f.name.length;
  const out = new Uint8Array(new ArrayBuffer(size));
  const view = new DataView(out.buffer);
  let p = 0;
  const u16 = (v: number) => {
    view.setUint16(p, v, true);
    p += 2;
  };
  const u32 = (v: number) => {
    view.setUint32(p, v >>> 0, true);
    p += 4;
  };
  const bytes = (b: Uint8Array) => {
    out.set(b, p);
    p += b.length;
  };
  // Fixed timestamp (1980-01-01): the same input always produces the same file.
  const TIME = 0;
  const DATE = 0x21;
  for (const f of files) {
    f.offset = p;
    u32(0x04034b50); u16(20); u16(0x0800); u16(0); u16(TIME); u16(DATE);
    u32(f.crc); u32(f.data.length); u32(f.data.length); u16(f.name.length); u16(0);
    bytes(f.name);
    bytes(f.data);
  }
  const start = p;
  for (const f of files) {
    u32(0x02014b50); u16(20); u16(20); u16(0x0800); u16(0); u16(TIME); u16(DATE);
    u32(f.crc); u32(f.data.length); u32(f.data.length); u16(f.name.length); u16(0); u16(0); u16(0); u16(0); u32(0); u32(f.offset);
    bytes(f.name);
  }
  const length = p - start;
  u32(0x06054b50); u16(0); u16(0); u16(files.length); u16(files.length); u32(length); u32(start); u16(0);
  return out;
}
