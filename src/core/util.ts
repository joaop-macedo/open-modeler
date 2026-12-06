const B36 = Array.from({ length: 256 }, (_, b) => b.toString(36).padStart(2, '0'));
let pool = new Uint8Array(0);
let poolAt = 0;

/** Random 16-character id. Random bytes are drawn from the system generator 4 KB at a time. */
export function uid(): string {
  if (poolAt + 8 > pool.length) {
    pool = new Uint8Array(4096);
    globalThis.crypto.getRandomValues(pool);
    poolAt = 0;
  }
  let s = '';
  for (let k = 0; k < 8; k++) s += B36[pool[poolAt + k]];
  poolAt += 8;
  return s;
}

/** Names in use (case-insensitive), for handing out unique names in a loop in constant time. */
export class NameSet {
  private readonly taken = new Set<string>();
  constructor(names: Iterable<string> = []) {
    for (const n of names) this.taken.add(n.toLowerCase());
  }
  has(name: string): boolean {
    return this.taken.has(name.toLowerCase());
  }
  add(name: string): void {
    this.taken.add(name.toLowerCase());
  }
  /** Same result as uniqueName(base, names, sep); the name returned is then in use. */
  take(base: string, sep = ''): string {
    let name = base;
    for (let i = 2; this.taken.has(name.toLowerCase()); i++) name = `${base}${sep}${i}`;
    this.taken.add(name.toLowerCase());
    return name;
  }
}

/** Returns `base`, or `base2`, `base3`... so the result does not collide (case-insensitive). */
export function uniqueName(base: string, existing: Iterable<string>, sep = ''): string {
  const taken = new Set<string>();
  for (const n of existing) taken.add(n.toLowerCase());
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base}${sep}${i}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const lc = (s: string): string => s.toLowerCase();

/** Deep copy of plain JSON data. Also works on frozen objects and immer drafts. */
export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
