import type { DataModel, Id } from './types';
import { LOGICAL_TYPES } from './datatypes';
import { isReserved, NAME_LIMIT } from './ddl';

export type Severity = 'error' | 'warning' | 'info';

export interface Issue {
  severity: Severity;
  message: string;
  entityId?: Id;
  relId?: Id;
}

const NEEDS_LENGTH = /^(VARCHAR2?|NVARCHAR2?|VARBINARY|RAW)$/;

/** Model validation: structural errors, platform limits and modeling hygiene. */
export function validateModel(model: DataModel): Issue[] {
  const issues: Issue[] = [];
  const add = (severity: Severity, message: string, entityId?: Id, relId?: Id) =>
    issues.push({ severity, message, entityId, relId });
  const physical = model.kind === 'physical';
  const platform = model.platform;
  const limit = physical && platform ? NAME_LIMIT[platform] : 0;
  const noun = physical ? 'Table' : 'Entity';
  const col = physical ? 'column' : 'attribute';

  const names = new Map<string, number>();
  for (const e of model.entities) {
    const key = `${(e.schema ?? '').toLowerCase()}.${e.name.toLowerCase()}`;
    names.set(key, (names.get(key) ?? 0) + 1);
  }
  const related = new Set<Id>();
  for (const r of model.relationships) {
    related.add(r.parentId);
    related.add(r.childId);
  }

  for (const e of model.entities) {
    const key = `${(e.schema ?? '').toLowerCase()}.${e.name.toLowerCase()}`;
    if (!e.name.trim()) add('error', `${noun} has no name.`, e.id);
    if ((names.get(key) ?? 0) > 1) add('error', `Duplicate name "${e.name}".`, e.id);
    if (limit && e.name.length > limit) add('error', `"${e.name}" is longer than ${limit} characters (${platform}).`, e.id);
    if (physical && isReserved(e.name)) add('warning', `"${e.name}" is a reserved word and will be quoted.`, e.id);
    if (e.kind === 'view') {
      if (!e.viewSql?.trim()) add('error', `View "${e.name}" has no SQL.`, e.id);
      continue;
    }
    if (!e.attributes.length) add('error', `${noun} "${e.name}" has no ${col}s.`, e.id);
    else if (!e.attributes.some((a) => a.isPK)) add('warning', `${noun} "${e.name}" has no primary key.`, e.id);
    if (!related.has(e.id) && model.entities.length > 1) add('info', `${noun} "${e.name}" has no relationships.`, e.id);
    if (!e.definition?.trim()) add('info', `${noun} "${e.name}" has no definition.`, e.id);
    const seen = new Set<string>();
    for (const a of e.attributes) {
      const n = a.name.toLowerCase();
      if (!a.name.trim()) add('error', `"${e.name}" has an unnamed ${col}.`, e.id);
      if (seen.has(n)) add('error', `"${e.name}" has duplicate ${col} "${a.name}".`, e.id);
      seen.add(n);
      if (!a.dataType.trim()) add('error', `"${e.name}.${a.name}" has no data type.`, e.id);
      if (a.isPK && a.nullable) add('error', `"${e.name}.${a.name}" is a nullable primary key ${col}.`, e.id);
      if (limit && a.name.length > limit) add('error', `"${e.name}.${a.name}" is longer than ${limit} characters (${platform}).`, e.id);
      if (physical && isReserved(a.name)) add('warning', `"${e.name}.${a.name}" is a reserved word and will be quoted.`, e.id);
      if (physical && platform !== 'postgres' && platform !== 'snowflake' && NEEDS_LENGTH.test(a.dataType.toUpperCase()) && a.length === undefined) {
        add('warning', `"${e.name}.${a.name}" (${a.dataType}) has no length.`, e.id);
      }
      if (!physical && !(a.dataType.toUpperCase() in LOGICAL_TYPES)) {
        add('info', `"${e.name}.${a.name}" uses non-standard logical type ${a.dataType}; it is passed through unchanged.`, e.id);
      }
      if (a.identity && !a.isPK) add('warning', `"${e.name}.${a.name}" is an identity ${col} outside the primary key.`, e.id);
      if (a.scale !== undefined && a.length !== undefined && a.length >= 0 && a.scale > a.length) {
        add('error', `"${e.name}.${a.name}" has scale ${a.scale} greater than precision ${a.length}.`, e.id);
      }
    }
    const ixNames = new Set<string>();
    for (const ix of e.indexes) {
      if (ixNames.has(ix.name.toLowerCase())) add('error', `"${e.name}" has duplicate index name "${ix.name}".`, e.id);
      ixNames.add(ix.name.toLowerCase());
      if (!ix.attributeIds.length) add('error', `Index "${ix.name}" on "${e.name}" has no ${col}s.`, e.id);
    }
  }

  const relNames = new Set<string>();
  for (const r of model.relationships) {
    const parent = model.entities.find((e) => e.id === r.parentId);
    const child = model.entities.find((e) => e.id === r.childId);
    if (!parent || !child) {
      add('error', `Relationship "${r.name}" references a missing entity.`, undefined, r.id);
      continue;
    }
    if (r.type === 'many-to-many') {
      if (physical) add('error', `Many-to-many relationship "${r.name}" is not valid in a physical model.`, undefined, r.id);
      continue;
    }
    if (!r.pairs.length) {
      add('warning', `Relationship "${r.name}": parent "${parent.name}" has no primary key, so no foreign key exists.`, undefined, r.id);
    }
    if (physical) {
      if (relNames.has(r.name.toLowerCase())) add('error', `Duplicate foreign key name "${r.name}".`, undefined, r.id);
      relNames.add(r.name.toLowerCase());
      if (limit && r.name.length > limit) add('error', `Foreign key name "${r.name}" is longer than ${limit} characters.`, undefined, r.id);
      if (r.onDelete === 'SET NULL' && !r.optional) {
        add('error', `Relationship "${r.name}" uses ON DELETE SET NULL but its foreign key is NOT NULL.`, undefined, r.id);
      }
    }
  }
  const order: Record<Severity, number> = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => order[a.severity] - order[b.severity]);
}
