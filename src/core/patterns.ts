// Modeling patterns applied on request: reference values as CHECK constraints, slowly
// changing dimension columns and audit columns.
import type { Attribute, DataModel, Domain, Entity, NamingStandards } from './types';
import { convertType, LOGICAL_TYPES } from './datatypes';
import { Sql } from './ddl';
import { applyNaming } from './naming';
import { uid, uniqueName } from './util';

const NUMERIC = new Set(['INTEGER', 'SMALLINT', 'BIGINT', 'TINYINT', 'DECIMAL', 'NUMERIC', 'FLOAT', 'REAL', 'DOUBLE', 'MONEY']);

/** CHECK expression that limits a column to a domain's reference values, or null when it has none. */
export function domainCheck(domain: Domain, column: string): string | null {
  const values = domain.values ?? [];
  if (!values.length) return null;
  const numeric = NUMERIC.has(domain.dataType.toUpperCase()) && values.every((v) => /^-?\d+(\.\d+)?$/.test(v.trim()));
  const list = values.map((v) => (numeric ? v.trim() : `'${v.replace(/'/g, "''")}'`));
  return `${column} IN (${list.join(', ')})`;
}

/** Adds a CHECK constraint for every column of a physical model bound to a domain with reference values. */
export function applyDomainChecks(model: DataModel, domains: Domain[]): number {
  if (model.kind !== 'physical' || !model.platform) return 0;
  const sql = new Sql(model.platform);
  if (sql.d.checks === 'none') return 0;
  const byId = new Map(domains.map((d) => [d.id, d]));
  const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase();
  let added = 0;
  for (const e of model.entities) {
    if (e.kind !== 'table') continue;
    for (const a of e.attributes) {
      const domain = a.domainId ? byId.get(a.domainId) : undefined;
      const expression = domain && domainCheck(domain, sql.q(a.name));
      if (!expression) continue;
      // One reference-value check per column: an older list is replaced, not duplicated.
      const prefix = squash(`${sql.q(a.name)} IN (`);
      const existing = (e.checks ?? []).find((c) => squash(c.expression).startsWith(prefix));
      if (existing) {
        if (squash(existing.expression) !== squash(expression)) {
          existing.expression = expression;
          added++;
        }
        continue;
      }
      (e.checks ??= []).push({ id: uid(), name: uniqueName(`CK_${e.name}_${a.name}`, e.checks.map((c) => c.name), '_'), expression });
      added++;
    }
  }
  return added;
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
