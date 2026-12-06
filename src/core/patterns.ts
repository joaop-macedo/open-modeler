// Modeling patterns applied on request: reference values as CHECK constraints, slowly
// changing dimension columns and audit columns.
import type { Attribute, DataModel, Domain, Entity, NamingStandards } from './types';
import { convertType, LOGICAL_TYPES } from './datatypes';
import { DOMAIN_TYPE_SUPPORT, ruleCheck, Sql, valuesCheck } from './ddl';
import { applyNaming } from './naming';
import { uid, uniqueName } from './util';

/** CHECK expression that limits a column to a domain's reference values, or null when it has none. */
export const domainCheck = valuesCheck;

/**
 * Keeps the CHECK constraints generated from domains in step with them, for every column of a
 * physical model bound to a domain: value lists become CHECK ... IN (...), rules become CHECKs on
 * the column. Checks of a domain declared as a PostgreSQL domain live in the domain instead.
 * Checks that no longer match a domain are updated, and those whose domain binding, list or rule
 * is gone are removed. Returns the number of checks added, changed or removed.
 */
export function applyDomainChecks(model: DataModel, domains: Domain[]): number {
  if (model.kind !== 'physical' || !model.platform) return 0;
  const sql = new Sql(model.platform);
  const byId = new Map(domains.map((d) => [d.id, d]));
  const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase();
  const inDomain = (d: Domain) => d.dbType && DOMAIN_TYPE_SUPPORT[model.platform!] === 'domain';
  let changed = 0;
  for (const e of model.entities) {
    if (e.kind !== 'table') continue;
    const before = e.checks ?? [];
    let checks = [...before];
    // 0.4 files: value-list checks were written without a marker. Adopt them.
    for (const a of e.attributes) {
      const d = a.domainId ? byId.get(a.domainId) : undefined;
      if (!d) continue;
      const prefix = squash(`${sql.q(a.name)} IN (`);
      checks = checks.map((c) => (!c.generated && squash(c.expression).startsWith(prefix) ? { ...c, generated: { domainId: d.id, attrId: a.id, kind: 'values' as const } } : c));
    }
    const wanted: { attrId: string; domainId: string; kind: 'values' | 'rule'; expression: string }[] = [];
    if (sql.d.checks !== 'none') {
      for (const a of e.attributes) {
        const d = a.domainId ? byId.get(a.domainId) : undefined;
        if (!d || inDomain(d)) continue;
        const v = valuesCheck(d, sql.q(a.name));
        if (v) wanted.push({ attrId: a.id, domainId: d.id, kind: 'values', expression: v });
        const r = ruleCheck(d, sql.q(a.name));
        if (r) wanted.push({ attrId: a.id, domainId: d.id, kind: 'rule', expression: r });
      }
    }
    const next = checks.filter((c) => {
      if (!c.generated) return true;
      const g = c.generated;
      return wanted.some((w) => w.attrId === g.attrId && w.kind === g.kind && w.domainId === g.domainId);
    });
    changed += checks.length - next.length;
    for (const w of wanted) {
      const existing = next.find((c) => c.generated?.attrId === w.attrId && c.generated.kind === w.kind && c.generated.domainId === w.domainId);
      if (existing) {
        if (squash(existing.expression) !== squash(w.expression)) {
          existing.expression = w.expression;
          changed++;
        }
        continue;
      }
      const col = e.attributes.find((a) => a.id === w.attrId)!;
      next.push({
        id: uid(),
        name: uniqueName(`CK_${e.name}_${col.name}${w.kind === 'rule' ? '_RULE' : ''}`, next.map((c) => c.name), '_'),
        expression: w.expression,
        generated: { domainId: w.domainId, attrId: w.attrId, kind: w.kind },
      });
      changed++;
    }
    const same = next.length === before.length && next.every((c, i) => c === before[i]);
    if (!same || changed) e.checks = next.length ? next : undefined;
  }
  return changed;
}

interface PatternColumn {
  name: string;
  type: keyof typeof LOGICAL_TYPES;
  length?: number;
  nullable: boolean;
  definition: string;
}

function addColumns(model: DataModel, entity: Entity, naming: NamingStandards, columns: PatternColumn[]): string[] {
  const added: string[] = [];
  for (const c of columns) {
    const name = model.kind === 'physical' ? applyNaming(c.name, naming) : c.name;
    if (entity.attributes.some((a) => a.name.toLowerCase() === name.toLowerCase())) continue;
    const t = convertType({ dataType: c.type, length: c.length }, undefined, model.platform);
    const attr: Attribute = { id: uid(), name, dataType: t.dataType, length: t.length, scale: t.scale, nullable: c.nullable, isPK: false, definition: c.definition };
    entity.attributes.push(attr);
    added.push(name);
  }
  return added;
}

/**
 * Slowly changing dimension columns.
 * Type 1 overwrites: one "last updated" column. Type 2 keeps history: validity range and a current-row flag.
 * Returns the names of the columns added; existing columns with the same names are kept.
 */
export function applyScd(model: DataModel, entity: Entity, type: 1 | 2, naming: NamingStandards): string[] {
  entity.scd = type;
  if (type === 1) {
    return addColumns(model, entity, naming, [
      { name: 'Updated At', type: 'DATETIME', nullable: false, definition: 'When this row was last overwritten (SCD type 1).' },
    ]);
  }
  return addColumns(model, entity, naming, [
    { name: 'Valid From', type: 'DATETIME', nullable: false, definition: 'Start of the period in which this version of the row is valid (SCD type 2).' },
    { name: 'Valid To', type: 'DATETIME', nullable: true, definition: 'End of the validity period; empty for the current version (SCD type 2).' },
    { name: 'Is Current', type: 'BOOLEAN', nullable: false, definition: 'True for the current version of the row (SCD type 2).' },
  ]);
}

/** Who created and last changed a row, and when. */
export function addAuditColumns(model: DataModel, entity: Entity, naming: NamingStandards): string[] {
  return addColumns(model, entity, naming, [
    { name: 'Created At', type: 'DATETIME', nullable: false, definition: 'When the row was created.' },
    { name: 'Created By', type: 'VARCHAR', length: 100, nullable: false, definition: 'Who created the row.' },
    { name: 'Updated At', type: 'DATETIME', nullable: true, definition: 'When the row was last changed.' },
    { name: 'Updated By', type: 'VARCHAR', length: 100, nullable: true, definition: 'Who last changed the row.' },
  ]);
}
