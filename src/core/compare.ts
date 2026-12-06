import type { Attribute, DataModel, Entity, Id, Platform, Relationship } from './types';
import { convertType, formatType, sameType } from './datatypes';
import {
  addCheckSql, addFkSql, addPkSql, columnDef, DIALECT, createIndexSql, createTable, createViewSql, dropTableSql, dropViewSql, fkInfo,
  effectiveIndex, indexInfo, mentions, pkName, Script, Sql, viewBody, viewOrder, type FkInfo, type IndexInfo, type Named,
} from './ddl';
import { deleteEntities, mainSubmodel, syncForeignKeys } from './model';
import { clone, lc, uid, uniqueName } from './util';

/**
 * A single difference, expressed as the change to make to the TARGET model so that it
 * matches the SOURCE model. Names inside an op are always target-side names.
 */
export type DiffOp =
  | { kind: 'addTable'; entity: Entity }
  | { kind: 'dropTable'; table: Named }
  | { kind: 'renameTable'; table: Named; newName: string }
  | { kind: 'addColumn'; table: Named; column: Attribute }
  | { kind: 'dropColumn'; table: Named; column: string }
  | { kind: 'renameColumn'; table: Named; column: string; newName: string; type?: string }
  | { kind: 'alterColumn'; table: Named; from: Attribute; to: Attribute; changes: ('type' | 'null' | 'default' | 'identity')[] }
  | { kind: 'changePK'; table: Named; pkName: string; from: string[]; to: string[] }
  | { kind: 'addIndex'; table: Named; index: IndexInfo }
  | { kind: 'dropIndex'; table: Named; index: IndexInfo }
  | { kind: 'addFK'; fk: FkInfo }
  | { kind: 'dropFK'; fk: FkInfo }
  | { kind: 'addCheck'; table: Named; name: string; expression: string }
  | { kind: 'dropCheck'; table: Named; name: string; expression: string }
  | { kind: 'addView'; view: Entity }
  | { kind: 'replaceView'; view: Entity }
  | { kind: 'dropView'; table: Named };

const PHASES: DiffOp['kind'][] = [
  'dropFK', 'dropCheck', 'dropIndex', 'dropView', 'dropTable', 'renameTable', 'renameColumn', 'addTable', 'addColumn',
  'alterColumn', 'changePK', 'dropColumn', 'addIndex', 'addCheck', 'addFK', 'addView', 'replaceView',
];

export function sortOps(ops: DiffOp[]): DiffOp[] {
  return [...ops].sort((a, b) => PHASES.indexOf(a.kind) - PHASES.indexOf(b.kind));
}

export function describeOp(op: DiffOp): string {
  switch (op.kind) {
    case 'addTable': return `Create table ${op.entity.name} (${op.entity.attributes.length} columns)`;
    case 'dropTable': return `Drop table ${op.table.name}`;
    case 'renameTable': return `Rename table ${op.table.name} to ${op.newName}`;
    case 'addColumn': return `${op.table.name}: add column ${op.column.name} ${formatType(op.column)}`;
    case 'dropColumn': return `${op.table.name}: drop column ${op.column}`;
    case 'renameColumn': return `${op.table.name}: rename column ${op.column} to ${op.newName}`;
    case 'alterColumn': {
      const parts: string[] = [];
      if (op.changes.includes('type')) parts.push(`type ${formatType(op.from)} -> ${formatType(op.to)}`);
      if (op.changes.includes('null')) parts.push(op.to.nullable ? 'NOT NULL -> NULL' : 'NULL -> NOT NULL');
      if (op.changes.includes('default')) parts.push(`default ${op.from.defaultValue ?? '(none)'} -> ${op.to.defaultValue ?? '(none)'}`);
      if (op.changes.includes('identity')) parts.push(op.to.identity ? 'identity added' : 'identity removed');
      return `${op.table.name}.${op.from.name}: ${parts.join('; ')}`;
    }
    case 'changePK': return `${op.table.name}: primary key (${op.from.join(', ') || 'none'}) -> (${op.to.join(', ') || 'none'})`;
    case 'addIndex': return `${op.table.name}: add ${op.index.unique ? 'unique ' : ''}${op.index.kind ? op.index.kind + ' ' : ''}index ${op.index.name} (${op.index.cols.map((c) => (op.index.desc?.includes(c) ? c + ' DESC' : c)).join(', ')})${op.index.where ? ' where ' + op.index.where : ''}`;
    case 'dropIndex': return `${op.table.name}: drop index ${op.index.name} (${op.index.cols.join(', ')})`;
    case 'addFK': return `${op.fk.child.name}: add foreign key ${op.fk.name} (${op.fk.childCols.join(', ')}) -> ${op.fk.parent.name}`;
    case 'dropFK': return `${op.fk.child.name}: drop foreign key ${op.fk.name} (${op.fk.childCols.join(', ')}) -> ${op.fk.parent.name}`;
    case 'addCheck': return `${op.table.name}: add check ${op.name} (${op.expression})`;
    case 'dropCheck': return `${op.table.name}: drop check ${op.name} (${op.expression})`;
    case 'addView': return `Create view ${op.view.name}`;
    case 'replaceView': return `Replace view ${op.view.name} (SQL changed)`;
    case 'dropView': return `Drop view ${op.table.name}`;
  }
}

interface Linked {
  id: Id;
  name: string;
  sourceId?: Id;
}

/** Pairs objects of two lists: first by generation link (ids), then by case-insensitive name. */
function matchUp<T extends Linked>(src: T[], tgt: T[]): { pairs: [T, T, boolean][]; onlySrc: T[]; onlyTgt: T[] } {
  const byId = new Map(tgt.map((t) => [t.id, t]));
  const bySource = new Map<Id, T>();
  const byName = new Map<string, T>();
  for (const t of tgt) {
    if (t.sourceId && !bySource.has(t.sourceId)) bySource.set(t.sourceId, t);
    if (!byName.has(lc(t.name))) byName.set(lc(t.name), t);
  }
  const used = new Set<T>();
  const pairs: [T, T, boolean][] = [];
  const pending: T[] = [];
  for (const s of src) {
    const linked = byId.get(s.id) ?? bySource.get(s.id) ?? (s.sourceId ? (byId.get(s.sourceId) ?? bySource.get(s.sourceId)) : undefined);
    if (linked && !used.has(linked)) {
      used.add(linked);
      pairs.push([s, linked, true]);
    } else pending.push(s);
  }
  const onlySrc: T[] = [];
  for (const s of pending) {
    const named = byName.get(lc(s.name));
    if (named && !used.has(named)) {
      used.add(named);
      pairs.push([s, named, false]);
    } else onlySrc.push(s);
  }
  return { pairs, onlySrc, onlyTgt: tgt.filter((t) => !used.has(t)) };
}

/**
 * Normal form of an expression for comparison. Database servers hand SQL back rewritten:
 * extra parentheses, explicit casts, LIKE as ~~, other spacing and case. Those are removed so
 * that a model can be compared with a live catalog; operator precedence is not analysed.
 */
const squash = (text: string): string =>
  text
    .replace(/::\s*(character varying|double precision|bit varying|time(stamp)? with(out)? time zone|"?[a-z_][a-z0-9_]*"?)(\(\d+(,\s*\d+)?\))?(\[\])?/gi, '')
    .replace(/!~~/g, ' not like ')
    .replace(/~~/g, ' like ')
    .replace(/[\s()]+/g, '')
    .replace(/;+$/, '')
    .toLowerCase()
    // PostgreSQL stores IN lists as = ANY (ARRAY[...]) and NOT IN as <> ALL (ARRAY[...]).
    .replace(/=anyarray\[([^\]]*)\]/g, 'in$1')
    .replace(/<>allarray\[([^\]]*)\]/g, 'notin$1');
const sameDefault = (a?: string, b?: string): boolean => squash(a ?? '') === squash(b ?? '');
const fkSig = (fk: FkInfo): string =>
  lc(`${fk.child.name}(${fk.childCols.join(',')})>${fk.parent.name}(${fk.parentCols.join(',')})`);
/** Identity of an index for comparison. With a platform, only what that platform can create counts. */
const ixSig = (index: IndexInfo, platform?: Platform): string => {
  const ix = platform ? effectiveIndex(platform, index) : index;
  const cols = ix.cols.map((c) => (ix.desc?.includes(c) ? `${c} desc` : c));
  return lc(`${ix.unique ? 'u' : 'i'}${ix.kind ?? ''}(${cols.join(',')})[${[...(ix.include ?? [])].sort().join(',')}]`) + squash(ix.where ?? '');
};

/**
 * Compares two models and returns the operations that turn `target` into `source`.
 * `rename` maps a source name to a target-style name for objects that only exist in the
 * source (used when the source is logical and the target physical).
 */
export function compareModels(source: DataModel, target: DataModel, rename: (name: string) => string = (n) => n): DiffOp[] {
  const sp = source.kind === 'physical' ? source.platform : undefined;
  const tp = target.kind === 'physical' ? target.platform : undefined;
  const bothPhysical = !!sp && !!tp;
  const ops: DiffOp[] = [];
  const eName = new Map<Id, string>(); // source entity id -> name on the target side
  const aName = new Map<Id, string>(); // source attribute id -> name on the target side

  // Equal when either side converts into the other, or both mean the same logical type
  // (catalogs report synonyms: character varying / varchar, numeric / decimal, int4 / integer).
  const logicalKey = (a: Attribute, p: Platform | undefined) => {
    const l = convertType(a, p, undefined);
    return `${l.dataType.toUpperCase().replace(/^NUMERIC$/, 'DECIMAL')}|${l.length ?? ''}|${l.length === undefined ? '' : (l.scale ?? 0)}`;
  };
  const typeEqual = (s: Attribute, t: Attribute): boolean =>
    sameType(convertType(s, sp, tp), t) || sameType(convertType(t, tp, sp), s) || logicalKey(s, sp) === logicalKey(t, tp);
  const project = (s: Attribute, name: string): Attribute => {
    const type = convertType(s, sp, tp);
    return { ...s, name, dataType: type.dataType, length: type.length, scale: type.scale, identity: tp ? s.identity : undefined };
  };

  const srcTables = source.entities.filter((e) => e.kind === 'table');
  const tgtTables = target.entities.filter((e) => e.kind === 'table');
  const tables = matchUp(srcTables, tgtTables);

  for (const s of tables.onlySrc) {
    const name = rename(s.name);
    eName.set(s.id, name);
    const attributes = s.attributes.map((a) => {
      const n = rename(a.name);
      aName.set(a.id, n);
      return project(a, n);
    });
    ops.push({ kind: 'addTable', entity: { ...s, name, attributes, indexes: s.indexes.map((ix) => ({ ...ix })) } });
    for (const ix of s.indexes) {
      const info = indexInfo({ ...s, attributes }, ix);
      if (info.cols.length) ops.push({ kind: 'addIndex', table: { schema: s.schema, name }, index: info });
    }
  }
  for (const t of tables.onlyTgt) ops.push({ kind: 'dropTable', table: { schema: t.schema, name: t.name } });

  for (const [s, t, linked] of tables.pairs) {
    const tableRef: Named = { schema: t.schema, name: t.name };
    let nowName = t.name;
    if (linked && bothPhysical && lc(s.name) !== lc(t.name)) {
      ops.push({ kind: 'renameTable', table: tableRef, newName: s.name });
      nowName = s.name;
    }
    eName.set(s.id, nowName);
    const after: Named = { schema: t.schema, name: nowName };
    const cols = matchUp(s.attributes, t.attributes);
    const tgtColNow = new Map<Id, string>(); // target attribute id -> name after renames
    for (const a of t.attributes) tgtColNow.set(a.id, a.name);

    for (const sa of cols.onlySrc) {
      const n = uniqueName(rename(sa.name), t.attributes.map((a) => a.name), '_');
      aName.set(sa.id, n);
      ops.push({ kind: 'addColumn', table: after, column: project(sa, n) });
    }
    for (const ta of cols.onlyTgt) ops.push({ kind: 'dropColumn', table: after, column: ta.name });
    for (const [sa, ta, colLinked] of cols.pairs) {
      let colName = ta.name;
      if (colLinked && bothPhysical && lc(sa.name) !== lc(ta.name)) {
        ops.push({ kind: 'renameColumn', table: after, column: ta.name, newName: sa.name, type: formatType(sa) });
        colName = sa.name;
        tgtColNow.set(ta.id, colName);
      }
      aName.set(sa.id, colName);
      const changes: ('type' | 'null' | 'default' | 'identity')[] = [];
      if (!typeEqual(sa, ta)) changes.push('type');
      if (sa.nullable !== ta.nullable) changes.push('null');
      if (!sameDefault(sa.defaultValue, ta.defaultValue)) changes.push('default');
      if (bothPhysical && !!sa.identity !== !!ta.identity) changes.push('identity');
      if (changes.length) {
        const to = project(sa, colName);
        if (!changes.includes('type')) {
          to.dataType = ta.dataType;
          to.length = ta.length;
          to.scale = ta.scale;
        }
        ops.push({ kind: 'alterColumn', table: after, from: { ...ta, name: colName }, to, changes });
      }
    }
    const srcPk = s.attributes.filter((a) => a.isPK).map((a) => aName.get(a.id)!);
    const tgtPk = t.attributes.filter((a) => a.isPK).map((a) => tgtColNow.get(a.id)!);
    if (srcPk.map(lc).join(',') !== tgtPk.map(lc).join(',')) {
      const defaultPk = tp === 'postgres' && !t.pkName ? `${t.name}_pkey` : pkName(t);
      ops.push({ kind: 'changePK', table: after, pkName: defaultPk, from: tgtPk, to: srcPk });
    }
    // Column names in target terms (after renames), for key, included and descending columns alike.
    const names = (ids: Id[] | undefined, map: Map<Id, string>) => (ids ?? []).map((id) => map.get(id)).filter((n): n is string => !!n);
    const listed = (xs: string[]) => (xs.length ? xs : undefined);
    const srcIx = s.indexes.map((ix) => ({
      ...indexInfo(s, ix),
      cols: names(ix.attributeIds, aName), include: listed(names(ix.includeIds, aName)), desc: listed(names(ix.descIds, aName)),
    }));
    const tgtIx = t.indexes.map((ix) => ({
      ...indexInfo(t, ix),
      cols: names(ix.attributeIds, tgtColNow), include: listed(names(ix.includeIds, tgtColNow)), desc: listed(names(ix.descIds, tgtColNow)),
    }));
    const tgtSigs = new Set(tgtIx.map((ix) => ixSig(ix, tp)));
    const srcSigs = new Set(srcIx.map((ix) => ixSig(ix, tp)));
    // The step describes what the database will really get: options the platform lacks are dropped.
    for (const ix of srcIx) if (ix.cols.length && !tgtSigs.has(ixSig(ix, tp))) ops.push({ kind: 'addIndex', table: after, index: tp ? effectiveIndex(tp, ix) : ix });
    for (const ix of tgtIx) if (ix.cols.length && !srcSigs.has(ixSig(ix, tp))) ops.push({ kind: 'dropIndex', table: after, index: ix });
    // Check constraints, matched by expression (names are often system-generated).
    const srcChecks = new Set((s.checks ?? []).map((c) => squash(c.expression)));
    const tgtChecks = new Set((t.checks ?? []).map((c) => squash(c.expression)));
    for (const c of s.checks ?? []) if (!tgtChecks.has(squash(c.expression))) ops.push({ kind: 'addCheck', table: after, name: c.name, expression: c.expression });
    for (const c of t.checks ?? []) if (!srcChecks.has(squash(c.expression))) ops.push({ kind: 'dropCheck', table: after, name: c.name, expression: c.expression });
  }

  // Views, matched by name and compared by their SQL text.
  const views = matchUp(source.entities.filter((e) => e.kind === 'view'), target.entities.filter((e) => e.kind === 'view'));
  for (const v of views.onlySrc) ops.push({ kind: 'addView', view: v });
  for (const v of views.onlyTgt) ops.push({ kind: 'dropView', table: { schema: v.schema, name: v.name } });
  const replaced = new Set<Entity>();
  for (const [sv, tv] of views.pairs) {
    if (squash(viewBody(sv)) !== squash(viewBody(tv))) {
      ops.push({ kind: 'replaceView', view: { ...sv, name: tv.name, schema: tv.schema } });
      replaced.add(tv);
    }
  }
  if (tp === 'postgres' || tp === 'redshift') {
    // These engines refuse to change or drop a column, or drop a table or view, that a view
    // selects from. Such views are dropped first and created again at the end.
    const touched = new Set<string>();
    for (const op of ops) {
      if ((op.kind === 'alterColumn' && op.changes.includes('type')) || op.kind === 'dropColumn' || op.kind === 'dropTable') touched.add(op.table.name);
      if (op.kind === 'renameTable') touched.add(op.table.name);
    }
    for (const op of ops) if (op.kind === 'renameTable' && touched.has(op.newName)) touched.add(op.table.name);
    const recreate = new Set<Entity>();
    for (const [, tv] of views.pairs) if ([...touched].some((n) => mentions(viewBody(tv), n))) recreate.add(tv);
    for (let grew = true; grew; ) {
      grew = false;
      const changing = [...recreate, ...replaced, ...views.onlyTgt];
      for (const [, tv] of views.pairs) {
        if (recreate.has(tv)) continue;
        // it selects from a view that is going away, or a view being recreated selects from it
        const dependsOnChanging = changing.some((v) => v !== tv && mentions(viewBody(tv), v.name));
        const replacedUnderDependents = replaced.has(tv) && [...recreate].some((v) => mentions(viewBody(v), tv.name));
        if (dependsOnChanging || replacedUnderDependents) {
          recreate.add(tv);
          grew = true;
        }
      }
    }
    for (const [sv, tv] of views.pairs) {
      if (!recreate.has(tv)) continue;
      const i = ops.findIndex((op) => op.kind === 'replaceView' && op.view.id === sv.id);
      if (i >= 0) ops.splice(i, 1);
      ops.push({ kind: 'dropView', table: { schema: tv.schema, name: tv.name } });
      ops.push({ kind: 'addView', view: { ...sv, name: tv.name, schema: tv.schema } });
    }
  }
  // Views that select from other views: drop dependents first, create them last.
  const tgtViewOrder = viewOrder(target.entities.filter((e) => e.kind === 'view')).map((v) => lc(v.name));
  const srcViewOrder = viewOrder(source.entities.filter((e) => e.kind === 'view')).map((v) => v.id);
  const dropViews = ops.filter((op) => op.kind === 'dropView').sort((a, b) => tgtViewOrder.indexOf(lc(b.table.name)) - tgtViewOrder.indexOf(lc(a.table.name)));
  const addViews = ops.filter((op) => op.kind === 'addView').sort((a, b) => srcViewOrder.indexOf(a.view.id) - srcViewOrder.indexOf(b.view.id));
  const others = ops.filter((op) => op.kind !== 'dropView' && op.kind !== 'addView');
  ops.length = 0;
  ops.push(...others, ...dropViews, ...addViews);

  // Foreign keys, compared by signature in target-side names.
  const sourceById = new Map(source.entities.map((e) => [e.id, e]));
  const projectFk = (r: Relationship): FkInfo | null => {
    const fk = fkInfo(source, r, sourceById);
    if (!fk) return null;
    const parent = sourceById.get(r.parentId)!;
    const child = sourceById.get(r.childId)!;
    const parentCols: string[] = [];
    const childCols: string[] = [];
    for (const pa of parent.attributes) {
      const pair = r.pairs.find((p) => p.parentAttrId === pa.id);
      if (!pair) continue;
      const pn = aName.get(pa.id);
      const cn = aName.get(pair.childAttrId);
      if (!pn || !cn) return null;
      parentCols.push(pn);
      childCols.push(cn);
    }
    return {
      ...fk,
      name: rename(r.name),
      parent: { schema: parent.schema, name: eName.get(parent.id) ?? parent.name },
      child: { schema: child.schema, name: eName.get(child.id) ?? child.name },
      parentCols,
      childCols,
    };
  };
  const renamedTables = new Map<string, string>();
  const renamedCols = new Map<string, string>();
  for (const op of ops) {
    if (op.kind === 'renameTable') renamedTables.set(lc(op.table.name), op.newName);
    if (op.kind === 'renameColumn') renamedCols.set(lc(`${op.table.name}.${op.newName}`), op.column);
  }
  const srcFks = source.relationships.map(projectFk).filter((f): f is FkInfo => !!f);
  const targetById = new Map(target.entities.map((e) => [e.id, e]));
  const tgtFks = target.relationships.map((r) => fkInfo(target, r, targetById)).filter((f): f is FkInfo => !!f);
  // Signature of a target FK as it will look after table renames (column renames keep old names
  // in the drop statement, so they are compared through the rename map).
  const tgtSigAfter = (fk: FkInfo): string => {
    const child = renamedTables.get(lc(fk.child.name)) ?? fk.child.name;
    const parent = renamedTables.get(lc(fk.parent.name)) ?? fk.parent.name;
    const fwd = (table: string, col: string) => {
      for (const [key, oldName] of renamedCols) {
        if (lc(oldName) === lc(col) && key.startsWith(lc(table) + '.')) return key.slice(lc(table).length + 1);
      }
      return col;
    };
    return lc(`${child}(${fk.childCols.map((c) => fwd(child, c)).join(',')})>${parent}(${fk.parentCols.map((c) => fwd(parent, c)).join(',')})`);
  };
  const srcSigs = new Set(srcFks.map(fkSig));
  const tgtSigs = new Set(tgtFks.map(tgtSigAfter));
  for (const fk of srcFks) if (!tgtSigs.has(fkSig(fk))) ops.push({ kind: 'addFK', fk });
  for (const fk of tgtFks) if (!srcSigs.has(tgtSigAfter(fk))) ops.push({ kind: 'dropFK', fk });

  return sortOps(ops);
}

function alterColumnSql(sql: Sql, op: Extract<DiffOp, { kind: 'alterColumn' }>, script: Script): void {
  const p = sql.platform;
  const t = sql.qn(op.table);
  const c = sql.q(op.to.name);
  const type = formatType(op.to);
  const has = (x: 'type' | 'null' | 'default' | 'identity') => op.changes.includes(x);
  const nullSql = op.to.nullable ? 'NULL' : 'NOT NULL';
  const where = `${op.table.name}.${op.to.name}`;
  if (has('identity')) script.comment(`${where}: identity change must be applied manually (column rebuild).`);
  switch (p) {
    case 'fabric':
      script.comment(`${where}: Fabric Warehouse supports ALTER COLUMN only in preview; rebuild the table (CTAS) to change ${op.changes.join(', ')}.`);
      break;
    case 'teradata':
      if (has('type')) script.add(`ALTER TABLE ${t} ADD ${c} ${type}`);
      if (has('null')) script.add(`ALTER TABLE ${t} ADD ${c} ${nullSql}`);
      if (has('default')) script.add(`ALTER TABLE ${t} ADD ${c} DEFAULT ${op.to.defaultValue ?? 'NULL'}`);
      break;
    case 'db2':
      if (has('type')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} SET DATA TYPE ${type}`);
      if (has('null')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.nullable ? 'DROP' : 'SET'} NOT NULL`);
      if (has('default')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.defaultValue ? `SET DEFAULT ${op.to.defaultValue}` : 'DROP DEFAULT'}`);
      break;
    case 'hana':
      script.add(`ALTER TABLE ${t} ALTER (${c} ${type}${op.to.defaultValue ? ` DEFAULT ${op.to.defaultValue}` : ''} ${nullSql})`);
      break;
    case 'sqlserver':
    case 'synapse':
      if (has('type') || has('null')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${type} ${nullSql}`);
      if (has('default')) {
        if (op.from.defaultValue) script.comment(`${where}: drop the existing default constraint first (its name is system-generated).`);
        if (op.to.defaultValue) script.add(`ALTER TABLE ${t} ADD DEFAULT ${op.to.defaultValue} FOR ${c}`);
      }
      break;
    case 'postgres':
      if (has('type')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} TYPE ${type}`);
      if (has('null')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.nullable ? 'DROP' : 'SET'} NOT NULL`);
      if (has('default')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.defaultValue ? `SET DEFAULT ${op.to.defaultValue}` : 'DROP DEFAULT'}`);
      break;
    case 'mysql':
      script.add(`ALTER TABLE ${t} MODIFY COLUMN ${columnDef(sql, op.to)}`);
      break;
    case 'oracle': {
      const parts = [c];
      if (has('type')) parts.push(type);
      if (has('default')) parts.push(`DEFAULT ${op.to.defaultValue ?? 'NULL'}`);
      if (has('null')) parts.push(nullSql);
      if (parts.length > 1) script.add(`ALTER TABLE ${t} MODIFY (${parts.join(' ')})`);
      break;
    }
    case 'snowflake':
    case 'bigquery':
      if (has('type')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} SET DATA TYPE ${type}`);
      if (has('null')) {
        if (p === 'bigquery' && !op.to.nullable) script.comment(`${where}: BigQuery cannot make an existing column NOT NULL; recreate the table.`);
        else script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.nullable ? 'DROP' : 'SET'} NOT NULL`);
      }
      if (has('default')) {
        if (!op.to.defaultValue) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} DROP DEFAULT`);
        else if (p === 'bigquery') script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} SET DEFAULT ${op.to.defaultValue}`);
        else script.comment(`${where}: Snowflake cannot change a column default in place (wanted: ${op.to.defaultValue}).`);
      }
      break;
    case 'redshift':
      if (has('type')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} TYPE ${type}`);
      if (has('null') || has('default')) script.comment(`${where}: Redshift cannot change nullability or default in place; add a new column, copy, drop, rename.`);
      break;
    case 'hive':
      if (has('type')) script.add(`ALTER TABLE ${t} CHANGE COLUMN ${c} ${c} ${type}`);
      if (has('null')) script.comment(`${where}: Hive changes nullability with ALTER TABLE ... CHANGE COLUMN ... CONSTRAINT <name> NOT NULL ENABLE (Hive 3); review before running.`);
      break;
    case 'databricks':
      if (has('type')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} TYPE ${type}`);
      if (has('null')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.nullable ? 'DROP' : 'SET'} NOT NULL`);
      if (has('default')) script.add(`ALTER TABLE ${t} ALTER COLUMN ${c} ${op.to.defaultValue ? `SET DEFAULT ${op.to.defaultValue}` : 'DROP DEFAULT'}`);
      break;
  }
}

/** Renders diff operations as an ALTER script for the target platform. */
export function opsToSql(ops: DiffOp[], platform: Platform, quoteAll = false): string {
  const sql = new Sql(platform, quoteAll);
  const script = new Script(platform);
  const p = platform;
  const d = sql.d;
  const tsql = p === 'sqlserver' || p === 'synapse' || p === 'fabric';
  const dotted = (n: Named) => `${n.schema ? n.schema + '.' : ''}${n.name}`;
  script.comment(`Alter script (${platform}), ${ops.length} change(s). Review before running.`);
  for (const op of sortOps(ops)) {
    switch (op.kind) {
      case 'dropFK':
        if (d.fk === 'none') script.comment(`Foreign key ${op.fk.name}: ${platform} has no foreign key constraints.`);
        else script.add(`ALTER TABLE ${sql.qn(op.fk.child)} DROP ${p === 'mysql' ? 'FOREIGN KEY' : 'CONSTRAINT'} ${sql.q(op.fk.name)}`);
        break;
      case 'dropCheck':
        if (d.checks === 'none') script.comment(`Check ${op.name} on ${op.table.name}: ${platform} has no check constraints.`);
        else script.add(`ALTER TABLE ${sql.qn(op.table)} DROP ${p === 'mysql' ? 'CHECK' : 'CONSTRAINT'} ${sql.q(op.name)}`);
        break;
      case 'dropIndex':
        if (d.indexes === 'full' || (d.indexes === 'non-unique' && !op.index.unique)) {
          if (tsql || p === 'mysql' || p === 'teradata') script.add(`DROP INDEX ${sql.q(op.index.name)} ON ${sql.qn(op.table)}`);
          else script.add(`DROP INDEX ${op.table.schema ? sql.q(op.table.schema) + '.' : ''}${sql.q(op.index.name)}`);
        } else if (op.index.unique && d.uniqueConstraint !== null) {
          script.add(`ALTER TABLE ${sql.qn(op.table)} DROP CONSTRAINT ${sql.q(op.index.name)}`);
        } else {
          script.comment(`Index ${op.index.name} on ${op.table.name}: not supported on ${platform}, nothing to drop.`);
        }
        break;
      case 'dropView':
        script.add(dropViewSql(sql, op.table));
        break;
      case 'dropTable':
        script.add(dropTableSql(sql, op.table));
        break;
      case 'renameTable':
        if (p === 'sqlserver' || p === 'fabric') script.add(`EXEC sp_rename ${sql.str(dotted(op.table))}, ${sql.str(op.newName)}`);
        else if (p === 'teradata' || p === 'db2' || p === 'hana') script.add(`RENAME TABLE ${sql.qn(op.table)} TO ${sql.q(op.newName)}`);
        else if (p === 'synapse') script.add(`RENAME OBJECT ${sql.qn(op.table)} TO ${sql.q(op.newName)}`);
        else if (p === 'mysql') script.add(`RENAME TABLE ${sql.qn(op.table)} TO ${sql.qn({ schema: op.table.schema, name: op.newName })}`);
        else script.add(`ALTER TABLE ${sql.qn(op.table)} RENAME TO ${sql.q(op.newName)}`);
        break;
      case 'renameColumn':
        if (tsql) script.add(`EXEC sp_rename ${sql.str(`${dotted(op.table)}.${op.column}`)}, ${sql.str(op.newName)}, N'COLUMN'`);
        else if (p === 'teradata') script.add(`ALTER TABLE ${sql.qn(op.table)} RENAME ${sql.q(op.column)} TO ${sql.q(op.newName)}`);
        else if (p === 'hana') script.add(`RENAME COLUMN ${sql.qn(op.table)}.${sql.q(op.column)} TO ${sql.q(op.newName)}`);
        else if (p === 'hive') {
          if (op.type) script.add(`ALTER TABLE ${sql.qn(op.table)} CHANGE COLUMN ${sql.q(op.column)} ${sql.q(op.newName)} ${op.type}`);
          else script.comment(`${op.table.name}.${op.column}: rename with ALTER TABLE ... CHANGE COLUMN ${op.column} ${op.newName} <type>.`);
        } else script.add(`ALTER TABLE ${sql.qn(op.table)} RENAME COLUMN ${sql.q(op.column)} TO ${sql.q(op.newName)}`);
        break;
      case 'addTable':
        if (!op.entity.attributes.length) {
          script.comment(`Table ${op.entity.name} has no columns and was skipped.`);
          break;
        }
        script.add(createTable(sql, op.entity));
        if (d.pkByAlter && op.entity.attributes.some((a) => a.isPK)) script.add(addPkSql(sql, op.entity));
        if (d.checks === 'alter') for (const c of op.entity.checks ?? []) script.add(addCheckSql(sql, op.entity, c.name, c.expression)!);
        break;
      case 'addColumn': {
        const def = columnDef(sql, op.column);
        if (!op.column.nullable && !op.column.defaultValue && !op.column.identity) {
          script.comment(`${op.table.name}.${op.column.name} is NOT NULL without a default: the next statement fails if the table has rows.`);
        }
        if (tsql || p === 'teradata') script.add(`ALTER TABLE ${sql.qn(op.table)} ADD ${def}`);
        else if (p === 'oracle' || p === 'hana') script.add(`ALTER TABLE ${sql.qn(op.table)} ADD (${def})`);
        else if (p === 'hive') script.add(`ALTER TABLE ${sql.qn(op.table)} ADD COLUMNS (${def})`);
        else script.add(`ALTER TABLE ${sql.qn(op.table)} ADD COLUMN ${def}`);
        break;
      }
      case 'alterColumn':
        alterColumnSql(sql, op, script);
        break;
      case 'changePK':
        if (op.from.length) {
          if (['mysql', 'oracle', 'snowflake', 'bigquery', 'databricks', 'db2', 'hana'].includes(p)) script.add(`ALTER TABLE ${sql.qn(op.table)} DROP PRIMARY KEY`);
          else if (p === 'hive') script.comment(`${op.table.name}: Hive names a primary key declared in CREATE TABLE itself; find it with DESCRIBE FORMATTED and drop it with ALTER TABLE ... DROP CONSTRAINT <name>.`);
          else script.add(`ALTER TABLE ${sql.qn(op.table)} DROP CONSTRAINT ${sql.q(op.pkName)}`);
        }
        if (op.to.length && p === 'hive') script.add(`ALTER TABLE ${sql.qn(op.table)} ADD CONSTRAINT ${sql.q(`PK_${op.table.name}`)} PRIMARY KEY (${sql.cols(op.to)}) DISABLE NOVALIDATE`);
        else if (op.to.length) script.add(`ALTER TABLE ${sql.qn(op.table)} ADD ${d.pk(sql.q(`PK_${op.table.name}`), sql.cols(op.to))}`);
        break;
      case 'dropColumn':
        if (p === 'hive') script.comment(`${op.table.name}.${op.column}: Hive has no DROP COLUMN; rewrite the column list with ALTER TABLE ${op.table.name} REPLACE COLUMNS (...).`);
        else if (p === 'teradata') script.add(`ALTER TABLE ${sql.qn(op.table)} DROP ${sql.q(op.column)}`);
        else if (p === 'hana') script.add(`ALTER TABLE ${sql.qn(op.table)} DROP (${sql.q(op.column)})`);
        else script.add(`ALTER TABLE ${sql.qn(op.table)} DROP COLUMN ${sql.q(op.column)}`);
        break;
      case 'addIndex': {
        const stmt = createIndexSql(sql, op.table, op.index);
        if (stmt) script.add(stmt);
        else script.comment(`Index ${op.index.name} on ${op.table.name} skipped: not supported on ${platform}.`);
        break;
      }
      case 'addCheck': {
        const stmt = addCheckSql(sql, op.table, op.name, op.expression);
        if (stmt) script.add(stmt);
        else script.comment(`Check ${op.name} on ${op.table.name} skipped: not supported on ${platform}.`);
        break;
      }
      case 'addFK': {
        const stmt = addFkSql(sql, op.fk);
        if (stmt) script.add(stmt);
        else script.comment(`Foreign key ${op.fk.name} skipped: ${platform} has no foreign key constraints.`);
        break;
      }
      case 'addView':
        script.add(createViewSql(sql, op.view));
        break;
      case 'replaceView':
        script.add(dropViewSql(sql, op.view));
        script.add(createViewSql(sql, op.view));
        break;
    }
  }
  return script.toString();
}

/** Applies diff operations to the target model itself (merge). Mutates `target`. */
export function applyOps(target: DataModel, ops: DiffOp[]): void {
  const table = (ref: Named): Entity | undefined =>
    target.entities.find((e) => e.kind === 'table' && lc(e.name) === lc(ref.name) && (!ref.schema || !e.schema || lc(ref.schema) === lc(e.schema))) ??
    target.entities.find((e) => e.kind === 'table' && lc(e.name) === lc(ref.name));
  const attr = (e: Entity, name: string) => e.attributes.find((a) => lc(a.name) === lc(name));
  const main = mainSubmodel(target);
  let slot = 0;
  let baseY = 40;
  for (const p of Object.values(main.positions)) baseY = Math.max(baseY, p.y + 260);

  for (const op of sortOps(ops)) {
    switch (op.kind) {
      case 'dropFK': {
        const r = target.relationships.find((x) => {
          const fk = fkInfo(target, x);
          return !!fk && fkSig(fk) === fkSig(op.fk);
        });
        if (r) {
          for (const p of r.pairs) p.migrated = false; // columns are dropped by their own operation
          target.relationships = target.relationships.filter((x) => x.id !== r.id);
        }
        break;
      }
      case 'dropIndex': {
        const e = table(op.table);
        if (e) e.indexes = e.indexes.filter((ix) => ixSig(indexInfo(e, ix)) !== ixSig(op.index));
        break;
      }
      case 'dropTable': {
        const e = table(op.table);
        if (e) deleteEntities(target, [e.id]);
        break;
      }
      case 'renameTable': {
        const e = table(op.table);
        if (e) e.name = op.newName;
        break;
      }
      case 'renameColumn': {
        const e = table(op.table) ?? table({ name: op.table.name });
        const a = e && attr(e, op.column);
        if (e && a) {
          a.name = op.newName;
          for (const r of target.relationships) {
            if (r.childId !== e.id) continue;
            for (const p of r.pairs) if (p.childAttrId === a.id) p.roleNamed = true;
          }
        }
        break;
      }
      case 'addTable': {
        const src = clone(op.entity);
        const idMap = new Map<Id, Id>();
        const e: Entity = {
          ...src,
          id: uid(),
          sourceId: src.sourceId ?? src.id,
          name: uniqueName(src.name, target.entities.map((x) => x.name), '_'),
          attributes: src.attributes.map((a) => {
            const na = { ...a, id: uid(), sourceId: a.sourceId ?? a.id };
            idMap.set(a.id, na.id);
            return na;
          }),
          indexes: [],
        };
        target.entities.push(e);
        main.positions[e.id] = { x: 40 + (slot % 5) * 280, y: baseY + Math.floor(slot / 5) * 260 };
        slot++;
        break;
      }
      case 'addColumn': {
        const e = table(op.table);
        if (e && !attr(e, op.column.name)) {
          e.attributes.push({ ...clone(op.column), id: uid(), sourceId: op.column.sourceId ?? op.column.id });
        }
        break;
      }
      case 'alterColumn': {
        const e = table(op.table);
        const a = e && attr(e, op.to.name);
        if (a) {
          a.dataType = op.to.dataType;
          a.length = op.to.length;
          a.scale = op.to.scale;
          a.nullable = op.to.nullable;
          a.defaultValue = op.to.defaultValue;
          if (op.changes.includes('identity')) a.identity = op.to.identity;
        }
        break;
      }
      case 'changePK': {
        const e = table(op.table);
        if (e) {
          const want = new Set(op.to.map(lc));
          for (const a of e.attributes) {
            a.isPK = want.has(lc(a.name));
            if (a.isPK) a.nullable = false;
          }
        }
        break;
      }
      case 'dropColumn': {
        const e = table(op.table);
        const a = e && attr(e, op.column);
        if (e && a) {
          const inUse = target.relationships.some((r) => r.childId === e.id && r.pairs.some((p) => p.childAttrId === a.id));
          if (!inUse) {
            e.attributes = e.attributes.filter((x) => x.id !== a.id);
            for (const ix of e.indexes) {
              ix.attributeIds = ix.attributeIds.filter((x) => x !== a.id);
              if (ix.includeIds) ix.includeIds = ix.includeIds.filter((x) => x !== a.id);
            }
            e.indexes = e.indexes.filter((ix) => ix.attributeIds.length > 0);
          }
        }
        break;
      }
      case 'addIndex': {
        const e = table(op.table);
        if (e) {
          const ids = op.index.cols.map((c) => attr(e, c)?.id);
          if (ids.length && ids.every(Boolean)) {
            e.indexes.push({
              id: uid(),
              name: uniqueName(op.index.name, e.indexes.map((x) => x.name), '_'),
              unique: op.index.unique,
              attributeIds: ids as Id[],
              kind: op.index.kind,
              where: op.index.where,
              includeIds: op.index.include?.map((c) => attr(e, c)?.id).filter((x): x is Id => !!x),
              descIds: op.index.desc?.map((c) => attr(e, c)?.id).filter((x): x is Id => !!x),
            });
          }
        }
        break;
      }
      case 'addCheck': {
        const e = table(op.table);
        if (e) e.checks = [...(e.checks ?? []), { id: uid(), name: uniqueName(op.name, (e.checks ?? []).map((c) => c.name), '_'), expression: op.expression }];
        break;
      }
      case 'dropCheck': {
        const e = table(op.table);
        if (e?.checks) {
          e.checks = e.checks.filter((c) => squash(c.expression) !== squash(op.expression));
          if (!e.checks.length) e.checks = undefined;
        }
        break;
      }
      case 'dropView': {
        const v = target.entities.find((e) => e.kind === 'view' && lc(e.name) === lc(op.table.name));
        if (v) deleteEntities(target, [v.id]);
        break;
      }
      case 'addView': {
        const v: Entity = { ...clone(op.view), id: uid(), name: uniqueName(op.view.name, target.entities.map((x) => x.name), '_') };
        target.entities.push(v);
        main.positions[v.id] = { x: 40 + (slot % 5) * 280, y: baseY + Math.floor(slot / 5) * 260 };
        slot++;
        break;
      }
      case 'replaceView': {
        const v = target.entities.find((e) => e.kind === 'view' && lc(e.name) === lc(op.view.name));
        if (v) v.viewSql = op.view.viewSql;
        break;
      }
      case 'addFK': {
        const parent = table(op.fk.parent);
        const child = table(op.fk.child);
        if (!parent || !child) break;
        const pk = parent.attributes.filter((a) => a.isPK).map((a) => lc(a.name)).sort().join(',');
        if (!pk || pk !== op.fk.parentCols.map(lc).sort().join(',')) break;
        const pairs: Relationship['pairs'] = [];
        for (let i = 0; i < op.fk.parentCols.length; i++) {
          const pa = attr(parent, op.fk.parentCols[i]);
          const ca = attr(child, op.fk.childCols[i]);
          if (pa && ca) pairs.push({ parentAttrId: pa.id, childAttrId: ca.id, migrated: true, roleNamed: ca.name !== pa.name });
        }
        if (pairs.length !== op.fk.parentCols.length) break;
        const childAttrs = pairs.map((p) => child.attributes.find((a) => a.id === p.childAttrId)!);
        const identifying = parent.id !== child.id && childAttrs.every((a) => a.isPK);
        target.relationships.push({
          id: uid(),
          name: uniqueName(op.fk.name, target.relationships.map((r) => r.name), '_'),
          parentId: parent.id,
          childId: child.id,
          type: identifying ? 'identifying' : 'non-identifying',
          optional: !identifying && childAttrs.some((a) => a.nullable),
          cardinality: 'zero-or-more',
          onDelete: op.fk.onDelete,
          onUpdate: op.fk.onUpdate,
          pairs,
        });
        break;
      }
    }
  }
  syncForeignKeys(target);
}

/**
 * The differences a database of `platform` can actually hold. A platform without indexes, check
 * constraints, foreign keys, identity columns or defaults never shows them, so a model compared
 * with such a database would otherwise always "drift". Use it for model-to-database comparisons.
 */
export function deployableOps(ops: DiffOp[], platform: Platform): DiffOp[] {
  const d = DIALECT[platform];
  const out: DiffOp[] = [];
  for (const op of ops) {
    if ((op.kind === 'addIndex' || op.kind === 'dropIndex') && d.indexes === 'none' && (!op.index.unique || d.uniqueConstraint === null)) continue;
    if ((op.kind === 'addFK' || op.kind === 'dropFK') && d.fk === 'none') continue;
    if ((op.kind === 'addCheck' || op.kind === 'dropCheck') && d.checks === 'none') continue;
    if (op.kind === 'alterColumn') {
      const changes = op.changes.filter((ch) => !((ch === 'identity' && d.identity === null) || (ch === 'default' && d.defaults === false)));
      if (!changes.length) continue;
      out.push(changes.length === op.changes.length ? op : { ...op, changes });
      continue;
    }
    out.push(op);
  }
  return out;
}
