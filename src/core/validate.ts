import type { DataModel, Entity, Id, NamingStandards, PropertyDef, Relationship } from './types';
import { LOGICAL_TYPES } from './datatypes';
import { DIALECT, effectiveIndex, indexInfo, isReserved, NAME_LIMIT } from './ddl';
import { splitWords } from './naming';
import { uid, uniqueName } from './util';

export type Severity = 'error' | 'warning' | 'info';

export interface Issue {
  severity: Severity;
  message: string;
  entityId?: Id;
  relId?: Id;
  /** Set when the problem can be repaired automatically (see applyFixes). */
  fix?: 'index-fk';
  /** Stable id of the rule that raised it (the message with names and numbers blanked). */
  rule: string;
}

export type RuleOverrides = Record<string, Severity | 'off'>;

/** Rule id of a message: quoted names and numbers are blanked, so one rule has one id. */
export const ruleKey = (message: string): string => message.replace(/"[^"]*"/g, '"…"').replace(/\d+/g, 'N').replace(/: .*$/, '').slice(0, 200);

/** Child columns of a relationship, in parent key order. */
function fkColumns(model: DataModel, r: Relationship, byId?: Map<Id, DataModel['entities'][number]>): Id[] {
  const parent = byId ? byId.get(r.parentId) : model.entities.find((e) => e.id === r.parentId);
  if (!parent) return [];
  const out: Id[] = [];
  for (const pa of parent.attributes) {
    const pair = r.pairs.find((p) => p.parentAttrId === pa.id);
    if (pair) out.push(pair.childAttrId);
  }
  return out;
}

/** True when the primary key or an index of `child` starts with exactly these columns. */
function hasSupportingIndex(child: Entity, cols: Id[]): boolean {
  const starts = (list: Id[]) => cols.length <= list.length && new Set(list.slice(0, cols.length)).size === cols.length && cols.every((c) => list.slice(0, cols.length).includes(c));
  return starts(child.attributes.filter((a) => a.isPK).map((a) => a.id)) || child.indexes.some((ix) => starts(ix.attributeIds));
}

/** Applies every automatic fix among `issues`. Returns how many were applied. Mutates `model`. */
export function applyFixes(model: DataModel, issues: Issue[]): number {
  let n = 0;
  for (const issue of issues) {
    if (issue.fix !== 'index-fk' || !issue.relId) continue;
    const r = model.relationships.find((x) => x.id === issue.relId);
    const child = r && model.entities.find((e) => e.id === r.childId);
    if (!r || !child) continue;
    const cols = fkColumns(model, r);
    if (!cols.length || hasSupportingIndex(child, cols)) continue;
    child.indexes.push({
      id: uid(),
      name: uniqueName(`IX_${r.name.replace(/^FK_/i, '')}`, child.indexes.map((ix) => ix.name), '_'),
      unique: false,
      attributeIds: cols,
    });
    n++;
  }
  return n;
}

const SENSITIVE_TAGS = new Set(['pii', 'sensitive pii', 'phi', 'pci']);
const NEEDS_LENGTH = /^(VARCHAR2?|NVARCHAR2?|VARBINARY|RAW)$/;

/**
 * Model validation: structural errors, platform limits, modeling hygiene and governance.
 * `overrides` changes the severity of a rule or switches it off (see ruleKey).
 */
/** Document-level settings some rules need. */
export interface ValidateContext {
  naming?: NamingStandards;
  propertyDefs?: PropertyDef[];
}

export function validateModel(model: DataModel, overrides: RuleOverrides = {}, ctx: ValidateContext = {}): Issue[] {
  const issues: Issue[] = [];
  // Lookups by id: large models must not pay entities x relationships.
  const byId = new Map(model.entities.map((e) => [e.id, e]));
  const parentRels = new Map<Id, Relationship[]>();
  for (const r of model.relationships) {
    if (r.parentId === r.childId) continue;
    const list = parentRels.get(r.childId);
    if (list) list.push(r);
    else parentRels.set(r.childId, [r]);
  }
  const add = (severity: Severity, message: string, entityId?: Id, relId?: Id) =>
    issues.push({ severity, message, entityId, relId, rule: '' });
  const naming = ctx.naming;
  const defs = ctx.propertyDefs ?? [];
  const checkProps = (owner: string, props: Record<string, string> | undefined, applies: 'entity' | 'attribute', entityId: Id) => {
    for (const def of defs) {
      if (def.appliesTo !== 'both' && def.appliesTo !== applies) continue;
      const v = props?.[def.name];
      if (v === undefined || v.trim() === '') {
        if (def.required) add('warning', `${owner} has no value for required property "${def.name}".`, entityId);
        continue;
      }
      const t = v.trim();
      if (def.type === 'number' && !/^-?\d+(\.\d+)?$/.test(t)) add('warning', `${owner}: property "${def.name}" must be a number, not "${v}".`, entityId);
      if (def.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(t) || Number.isNaN(Date.parse(t)))) add('warning', `${owner}: property "${def.name}" must be a date (YYYY-MM-DD), not "${v}".`, entityId);
      if (def.type === 'boolean' && t !== 'true' && t !== 'false') add('warning', `${owner}: property "${def.name}" must be true or false, not "${v}".`, entityId);
      if (def.type === 'list' && def.options?.length && !def.options.includes(t)) add('warning', `${owner}: "${v}" is not an allowed value of property "${def.name}".`, entityId);
    }
  };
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
    if (physical && !/^[A-Za-z_][A-Za-z0-9_$#]*$/.test(e.name)) add('warning', `"${e.name}" is not a plain identifier and must be quoted everywhere.`, e.id);
    const classified = (e.tags?.length ?? 0) > 0 || e.attributes.some((a) => a.tags?.length);
    if (classified && !e.owner?.trim()) add('warning', `${noun} "${e.name}" holds classified data but has no data owner.`, e.id);
    // Dimensional and Data Vault structure rules.
    const parentRoles = (parentRels.get(e.id) ?? []).map((r) => byId.get(r.parentId)?.role);
    if (e.role === 'fact' && !parentRoles.includes('dimension')) add('warning', `Fact "${e.name}" references no dimension.`, e.id);
    if (e.role === 'hub' && parentRoles.length) add('warning', `Hub "${e.name}" must not depend on other tables.`, e.id);
    if (e.role === 'link' && parentRoles.filter((r) => r === 'hub').length < 2) add('warning', `Link "${e.name}" should reference at least two hubs.`, e.id);
    if (e.role === 'satellite' && !parentRoles.some((r) => r === 'hub' || r === 'link')) add('warning', `Satellite "${e.name}" must hang off a hub or a link.`, e.id);
    for (const c of e.checks ?? []) {
      if (!c.expression.trim()) add('error', `Check constraint "${c.name}" on "${e.name}" has no expression.`, e.id);
      if (platform && DIALECT[platform].checks === 'none') add('warning', `Check constraint "${c.name}" on "${e.name}" is not supported on ${platform} and is left out of the DDL.`, e.id);
    }
    if (!e.definition?.trim()) add('info', `${noun} "${e.name}" has no definition.`, e.id);
    if (defs.length) {
      checkProps(`${noun} "${e.name}"`, e.props, 'entity', e.id);
      for (const a of e.attributes) checkProps(`"${e.name}.${a.name}"`, a.props, 'attribute', e.id);
    }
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
      if (a.identity && platform && DIALECT[platform].identity === null) add('warning', `"${e.name}.${a.name}" is an identity column, which ${platform} does not have.`, e.id);
      if (a.identity && platform === 'databricks' && a.dataType.toUpperCase() !== 'BIGINT') add('error', `"${e.name}.${a.name}": Delta identity columns must be BIGINT.`, e.id);
      if (a.identity && platform === 'fabric' && a.dataType.toUpperCase() !== 'BIGINT') add('error', `"${e.name}.${a.name}": Fabric Warehouse identity columns must be BIGINT.`, e.id);
      if (a.defaultValue && platform && DIALECT[platform].defaults === false) add('warning', `"${e.name}.${a.name}" has a default, which ${platform} does not support; it is left out of the DDL.`, e.id);
      if (a.scale !== undefined && a.length !== undefined && a.length >= 0 && a.scale > a.length) {
        add('error', `"${e.name}.${a.name}" has scale ${a.scale} greater than precision ${a.length}.`, e.id);
      }
    }
    const ixNames = new Set<string>();
    for (const ix of e.indexes) {
      if (ixNames.has(ix.name.toLowerCase())) add('error', `"${e.name}" has duplicate index name "${ix.name}".`, e.id);
      ixNames.add(ix.name.toLowerCase());
      if (!ix.attributeIds.length) add('error', `Index "${ix.name}" on "${e.name}" has no ${col}s.`, e.id);
      if (physical && platform && DIALECT[platform].indexes !== 'none') {
        const asked = indexInfo(e, ix);
        const real = effectiveIndex(platform, asked);
        if (asked.kind && !real.kind) add('warning', `Index "${ix.name}" on "${e.name}": ${asked.kind} indexes are not available on ${platform}; a regular index is created.`, e.id);
        if (asked.unique && !real.unique) add('warning', `Index "${ix.name}" on "${e.name}": a ${asked.kind} index cannot be unique; UNIQUE is left out.`, e.id);
        if (asked.where && !real.where) add('warning', `Index "${ix.name}" on "${e.name}": the filter is not supported here and is left out; the index covers every row.`, e.id);
        if (asked.include && !real.include) add('info', `Index "${ix.name}" on "${e.name}": included columns are not supported here and are left out.`, e.id);
      }
    }
    // Repeating groups: Phone 1, Phone 2, Phone 3... belong in a child entity (first normal form).
    const stems = new Map<string, string[]>();
    for (const a of e.attributes) {
      const m = /^(.*?[^\d\s_])[\s_]?(\d+)$/.exec(a.name.trim());
      if (m) stems.set(m[1].toLowerCase(), [...(stems.get(m[1].toLowerCase()) ?? []), a.name]);
    }
    for (const group of stems.values()) {
      if (group.length >= 2) add('warning', `"${e.name}" has a repeating group: ${group.join(', ')} (first normal form).`, e.id);
    }
    for (const a of e.attributes) {
      if (!physical && naming?.classWords?.length) {
        const words = splitWords(a.name);
        const last = (words[words.length - 1] ?? '').toLowerCase();
        if (!naming.classWords.some((w) => w.toLowerCase() === last)) add('info', `"${e.name}.${a.name}" does not end with a class word.`, e.id);
      }
      const sensitive = (a.tags ?? []).find((t) => SENSITIVE_TAGS.has(t.toLowerCase()));
      if (sensitive && !a.masking?.trim()) add('info', `"${e.name}.${a.name}" is classified ${sensitive} but has no masking rule.`, e.id);
    }
  }

  const relNames = new Set<string>();
  for (const r of model.relationships) {
    const parent = byId.get(r.parentId);
    const child = byId.get(r.childId);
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
  if (physical) {
    // Foreign keys without a supporting index: slow joins and slow parent deletes.
    if (platform && DIALECT[platform].fk === 'none' && model.relationships.length) {
      add('info', `${platform} has no foreign key constraints: the ${model.relationships.length} relationships document the design but are not generated.`);
    }
    if (platform && DIALECT[platform].indexes !== 'none') {
      for (const r of model.relationships) {
        const child = byId.get(r.childId);
        const cols = fkColumns(model, r, byId);
        if (child && cols.length && !hasSupportingIndex(child, cols)) {
          issues.push({ severity: 'info', message: `Foreign key "${r.name}" on "${child.name}" has no supporting index.`, entityId: child.id, relId: r.id, fix: 'index-fk', rule: '' });
        }
      }
    }
    // Circular foreign key dependencies (self references excluded): tables cannot be loaded in order.
    const out = new Map<Id, Id[]>();
    for (const r of model.relationships) {
      if (r.parentId !== r.childId && r.pairs.length) out.set(r.parentId, [...(out.get(r.parentId) ?? []), r.childId]);
    }
    const state = new Map<Id, number>();
    const reported = new Set<string>();
    for (const start of model.entities) {
      if (state.get(start.id)) continue;
      const stack: { id: Id; next: number }[] = [{ id: start.id, next: 0 }];
      state.set(start.id, 1);
      while (stack.length) {
        const top = stack[stack.length - 1];
        const kids = out.get(top.id) ?? [];
        if (top.next >= kids.length) {
          state.set(top.id, 2);
          stack.pop();
          continue;
        }
        const kid = kids[top.next++];
        if (state.get(kid) === 1) {
          const cycle = stack.slice(stack.findIndex((s) => s.id === kid)).map((s) => s.id);
          const key = [...cycle].sort().join('|');
          if (!reported.has(key)) {
            reported.add(key);
            const names = cycle.map((id) => byId.get(id)?.name ?? '?');
            add('warning', `Circular foreign key dependency: ${[...names, names[0]].join(' -> ')}.`, kid);
          }
        } else if (!state.get(kid)) {
          state.set(kid, 1);
          stack.push({ id: kid, next: 0 });
        }
      }
    }
  }
  // Security roles and business data objects.
  const roleNames = new Set<string>();
  for (const r of model.roles ?? []) {
    if (roleNames.has(r.name.toLowerCase())) add('error', `Duplicate role name "${r.name}".`);
    roleNames.add(r.name.toLowerCase());
    if (!r.privileges.length) add('info', `Role "${r.name}" has no privileges.`);
  }
  for (const g of model.groups ?? []) {
    if (!g.entityIds.length) add('info', `Business data object "${g.name}" has no members.`);
  }
  // Subtype clusters.
  for (const c of model.clusters ?? []) {
    const sup = byId.get(c.supertypeId);
    const members = model.relationships.filter((r) => r.clusterId === c.id);
    if (sup && members.length === 1) add('info', `Subtype cluster under "${sup.name}" has a single subtype.`, sup.id);
    if (sup && c.exclusive && !c.discriminatorAttrId) add('info', `Exclusive subtype cluster under "${sup.name}" has no discriminator attribute.`, sup.id);
  }
  const order: Record<Severity, number> = { error: 0, warning: 1, info: 2 };
  const out: Issue[] = [];
  for (const issue of issues) {
    issue.rule = ruleKey(issue.message);
    const override = overrides[issue.rule];
    if (override === 'off') continue;
    if (override) issue.severity = override;
    out.push(issue);
  }
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}
