import type { NamingStandards } from './types';

export function splitWords(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s_\-.]+/)
    .filter(Boolean);
}

/** Turns a logical name ("Order Line Number") into a physical name ("ORDER_LINE_NUM"). */
export function applyNaming(name: string, ns: NamingStandards): string {
  const abbr = new Map(ns.abbreviations.map((a) => [a.word.toLowerCase(), a.abbr]));
  const words = splitWords(name.normalize('NFD').replace(/[̀-ͯ]/g, '')).map(
    (w) => abbr.get(w.toLowerCase()) ?? w,
  );
  const sep = /^[A-Za-z0-9_]*$/.test(ns.separator) ? ns.separator : '_';
  let out = words.join(sep).replace(/[^A-Za-z0-9_$#]/g, '');
  if (ns.case === 'upper') out = out.toUpperCase();
  else if (ns.case === 'lower') out = out.toLowerCase();
  if (ns.maxLength > 0 && out.length > ns.maxLength) out = out.slice(0, ns.maxLength);
  return out || name;
}

/** Turns a physical name back into a business name: CUST_ORDER_NUM -> "Customer Order Number". */
export function logicalName(name: string, ns: NamingStandards): string {
  const full = new Map(ns.abbreviations.map((a) => [a.abbr.toLowerCase(), a.word]));
  let base = name;
  if (ns.tablePrefix && base.toLowerCase().startsWith(ns.tablePrefix.toLowerCase())) base = base.slice(ns.tablePrefix.length);
  const words = splitWords(base).map((w) => full.get(w.toLowerCase()) ?? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  return words.join(' ') || name;
}
