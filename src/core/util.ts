export function uid(): string {
  const bytes = new Uint8Array(10);
  globalThis.crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += b.toString(36).padStart(2, '0');
  return s.slice(0, 16);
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
