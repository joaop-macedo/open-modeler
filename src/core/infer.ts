import type { Attribute, DataModel, Entity, Relationship } from './types';
import { sameType } from './datatypes';
import { syncForeignKeys, wouldCycle } from './model';
import { uid, uniqueName } from './util';

const singular = (s: string): string => (s.length > 3 && /s$/i.test(s) ? s.slice(0, -1) : s);
const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Proposes relationships for a model whose foreign keys were never declared (data lakes,
 * legacy schemas). A column is taken as a reference to table P when P has a single-column
 * primary key of the same data type and the column is named after it:
 * the key's own (non-generic) name, or <table>_<key> / <table>id in singular or plural form.
 * Ambiguous columns (more than one candidate parent) are left alone.
 * Returns the relationships it added.
 */
export function inferRelationships(model: DataModel): Relationship[] {
  const tables = model.entities.filter((e) => e.kind === 'table');
  const parents: { table: Entity; pk: Attribute }[] = [];
  for (const t of tables) {
    const pk = t.attributes.filter((a) => a.isPK);
    if (pk.length === 1) parents.push({ table: t, pk: pk[0] });
  }
  const linked = new Set<string>();
  for (const r of model.relationships) for (const p of r.pairs) linked.add(p.childAttrId);

  const added: Relationship[] = [];
  for (const child of tables) {
    for (const col of child.attributes) {
      if (linked.has(col.id)) continue;
      const cn = norm(col.name);
      const candidates = parents.filter(({ table, pk }) => {
        if (table.id === child.id || !sameType(col, pk)) return false;
        const pkName = norm(pk.name);
        const tn = norm(table.name);
        const generic = pkName === 'id' || pkName === 'key' || pkName === 'code';
        if (!generic && cn === pkName) return true;
        return [tn, norm(singular(table.name))].some((base) => cn === base + pkName || cn === base + 'id' || cn === base + 'key');
      });
      if (candidates.length !== 1) continue;
      const { table: parent, pk } = candidates[0];
      const identifying = col.isPK && !wouldCycle(model, parent.id, child.id);
      const rel: Relationship = {
        id: uid(),
        name: uniqueName(model.kind === 'physical' ? `FK_${child.name}_${parent.name}` : `${parent.name}_${child.name}`, model.relationships.map((r) => r.name), '_'),
        parentId: parent.id,
        childId: child.id,
        type: identifying ? 'identifying' : 'non-identifying',
        optional: !identifying && col.nullable,
        cardinality: 'zero-or-more',
        onDelete: 'NO ACTION',
        onUpdate: 'NO ACTION',
        // The column already existed: deleting the relationship must not delete it.
        pairs: [{ parentAttrId: pk.id, childAttrId: col.id, migrated: false, roleNamed: col.name !== pk.name }],
        definition: 'Inferred from column names.',
      };
      model.relationships.push(rel);
      linked.add(col.id);
      added.push(rel);
    }
  }
  if (added.length) syncForeignKeys(model);
  return added;
}
