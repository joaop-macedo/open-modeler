import { describe, expect, it } from 'vitest';
import { Parser } from '@dbml/core';
import { dbmlExport, importDbml } from '../src/core/dbml';
import { detectInterop, importInterop } from '../src/core/interop';
import { createSampleDocument } from '../src/core/sample';
import { deriveModel } from '../src/core/physical';
import { compareModels } from '../src/core/compare';
import { mainSubmodel } from '../src/core/model';
import { PLATFORMS, type DataModel, type Entity } from '../src/core/types';

const official = (src: string) => new Parser().parse(src, 'dbmlv2');

function physical(platform: (typeof PLATFORMS)[number]) {
  const doc = createSampleDocument();
  const m = deriveModel(doc, doc.models[0], 'physical', platform, 'P');
  const customer = m.entities.find((e) => /customer/i.test(e.name))!;
  customer.definition = "Buyers. It's \"quoted\"\nand on two lines \\ with a backslash.";
  customer.color = '#3498db';
  customer.checks = [{ id: 'ck', name: 'CK_EMAIL', expression: "EMAIL_ADDRESS LIKE '%@%'" }];
  customer.attributes[1].defaultValue = "'n/a'";
  customer.attributes[1].definition = 'Shown on invoices';
  m.groups = [{ id: 'g1', name: 'Sales core', entityIds: m.entities.slice(0, 2).map((e) => e.id), color: '#ff0000', description: 'Order taking' }];
  mainSubmodel(m).notes = [{ id: 'n1', text: 'Reviewed with finance', x: 0, y: 0, w: 100, h: 60 }];
  return m;
}

describe('DBML export', () => {
  for (const platform of PLATFORMS) {
    it(`${platform}: dbdiagram's own parser reads every table, column, key and reference`, () => {
      const m = physical(platform);
      const db = official(dbmlExport(m));
      const tables = db.schemas.flatMap((s) => s.tables);
      const own = m.entities.filter((e) => e.kind === 'table');
      expect(tables.map((t) => t.name).sort()).toEqual(own.map((e) => e.name).sort());
      for (const e of own) {
        const t = tables.find((x) => x.name === e.name)!;
        expect(t.fields.map((f) => f.name)).toEqual(e.attributes.map((a) => a.name));
        const pk = new Set(e.attributes.filter((a) => a.isPK).map((a) => a.name));
        const pkFields = new Set([...t.fields.filter((f) => f.pk).map((f) => f.name), ...t.indexes.filter((i) => i.pk).flatMap((i) => i.columns.map((c) => c.value))]);
        expect(pkFields).toEqual(pk);
        if (e.definition) expect(t.note).toBe(e.definition);
      }
      const refs = db.schemas.flatMap((s) => s.refs);
      expect(refs.length).toBe(m.relationships.filter((r) => r.type !== 'many-to-many' && r.pairs.length).length);
      const customer = tables.find((t) => /customer/i.test(t.name))!;
      expect(customer.checks.map((c) => c.expression)).toEqual(["EMAIL_ADDRESS LIKE '%@%'"]);
      expect(customer.fields[1].dbdefault).toEqual({ type: 'string', value: 'n/a' });
      expect(customer.fields[1].note).toBe('Shown on invoices');
      const groups = db.schemas.flatMap((s) => s.tableGroups);
      expect(groups.map((g) => [g.name, g.color, g.note])).toEqual([['Sales core', '#ff0000', 'Order taking']]);
      expect(db.notes.map((n) => n.content)).toEqual(['Reviewed with finance']);
    });
  }

  it('round trip: export then import gives the same model', () => {
    for (const platform of ['postgres', 'sqlserver', 'mysql', 'oracle'] as const) {
      const m = physical(platform);
      const back = importDbml(dbmlExport(m)).model;
      expect(back.platform).toBe(platform);
      const ops = compareModels(m, back);
      expect(ops.map((o) => o.kind), platform).toEqual([]);
      expect(back.groups?.map((g) => g.name)).toEqual(['Sales core']);
      expect(mainSubmodel(back).notes?.map((n) => n.text)).toEqual(['Reviewed with finance']);
      const c1 = m.entities.find((e) => /customer/i.test(e.name))!;
      const c2 = back.entities.find((e) => e.name === c1.name)!;
      expect(c2.definition).toBe(c1.definition);
      expect(c2.color).toBe('#3498db');
      for (const r of m.relationships.filter((x) => x.pairs.length)) {
        const r2 = back.relationships.find((x) => x.name === r.name)!;
        expect([r2.onDelete, r2.onUpdate, r2.cardinality === 'zero-or-one']).toEqual([r.onDelete, r.onUpdate, r.cardinality === 'zero-or-one' || r.cardinality === 'exactly-one']);
      }
    }
  });
});

const SAMPLE = `
// Shop schema written by hand, the way dbdiagram users do.
Project shop {
  database_type: 'PostgreSQL'
  Note: 'Shop database'
}

Table sales.users as U [headercolor: #39C, note: 'People who buy'] {
  id integer [pk, increment]
  email "character varying"(120) [unique, not null, note: 'Login \\'name\\'']
  status job_status [default: 'created']
  score decimal(10,2) [default: -1.5]
  active boolean [default: true]
  created_at timestamp [default: \`now()\`]
  Note: '''
    Multi
      line
  '''
}

Table profiles {
  user_id integer [pk]
  bio text
}

Table posts {
  id int [pk]
  author_id integer [ref: > U.id, not null]
  editor_id integer
  title varchar(200)

  Indexes {
    (author_id, title) [unique, name: 'ux_author_title']
    title [type: hash]
    \`lower(title)\`
  }
}

Table post_tags {
  post_id int
  tag varchar(30)
  Indexes {
    (post_id, tag) [pk]
  }
}

Ref: profiles.user_id - U.id
Ref fk_editor: posts.editor_id > sales.users.id [delete: set null, update: cascade]
Ref {
  post_tags.post_id > posts.id [delete: cascade]
}

Enum job_status {
  created [note: 'Waiting']
  running
  "on hold"
}

TableGroup content {
  posts
  post_tags
  Note: 'Writing'
}

Note todo {
  'Add comments table'
}

/* trailing block comment */
`;

describe('DBML import', () => {
  it('reads what dbdiagram reads: tables, columns, references and their direction', () => {
    const ours = importInterop('dbml', SAMPLE, 'Shop').model;
    const db = official(SAMPLE);
    const tables = db.schemas.flatMap((s) => s.tables.map((t) => ({ schema: s.name, t })));
    expect(ours.entities.map((e) => `${e.schema ?? 'public'}.${e.name}`).sort()).toEqual(tables.map((x) => `${x.schema}.${x.t.name}`).sort());
    for (const { t } of tables) {
      const e = ours.entities.find((x) => x.name === t.name)!;
      expect(e.attributes.map((a) => a.name)).toEqual(t.fields.map((f) => f.name));
    }
    // Their child end is the "*" endpoint, or the second one of a one-to-one reference.
    const theirs = db.schemas.flatMap((s) => s.refs).map((r) => {
      const many = r.endpoints.findIndex((e) => e.relation === '*');
      const child = r.endpoints[many >= 0 ? many : 1];
      const parent = r.endpoints[many >= 0 ? 1 - many : 0];
      return `${child.tableName}(${child.fieldNames.join(',')})->${parent.tableName}(${parent.fieldNames.join(',')})`;
    }).sort();
    const ents = new Map(ours.entities.map((e) => [e.id, e]));
    const mine = ours.relationships.map((r) => {
      const c = ents.get(r.childId)!;
      const p = ents.get(r.parentId)!;
      const n = (e: Entity, id: string) => e.attributes.find((a) => a.id === id)!.name;
      return `${c.name}(${r.pairs.map((x) => n(c, x.childAttrId)).join(',')})->${p.name}(${r.pairs.map((x) => n(p, x.parentAttrId)).join(',')})`;
    }).sort();
    expect(mine).toEqual(theirs);
  });

  it('keeps types, keys, defaults, notes, enums, indexes, groups and sticky notes', () => {
    const res = importDbml(SAMPLE, 'Shop');
    const m: DataModel = res.model;
    expect(m.name).toBe('shop');
    expect(m.platform).toBe('postgres');
    const users = m.entities.find((e) => e.name === 'users')!;
    expect(users.schema).toBe('sales');
    expect(users.color).toBe('#3399cc');
    expect(users.definition).toBe('Multi\n  line');
    const a = (n: string) => users.attributes.find((x) => x.name === n)!;
    expect(a('id')).toMatchObject({ dataType: 'INTEGER', isPK: true, identity: true, nullable: false });
    expect(a('email')).toMatchObject({ dataType: 'CHARACTER VARYING', length: 120, nullable: false, definition: "Login 'name'" });
    expect(a('status')).toMatchObject({ dataType: 'VARCHAR', length: 7, defaultValue: "'created'" });
    expect(users.checks?.map((c) => c.expression)).toEqual(["status IN ('created', 'running', 'on hold')"]);
    expect(a('score')).toMatchObject({ dataType: 'DECIMAL', length: 10, scale: 2, defaultValue: '-1.5' });
    expect(a('active').defaultValue).toBe('TRUE');
    expect(a('created_at').defaultValue).toBe('now()');
    expect(users.indexes.map((i) => [i.name, i.unique])).toEqual([['UQ_users_email', true]]);
    const posts = m.entities.find((e) => e.name === 'posts')!;
    expect(posts.indexes.map((i) => [i.name, i.unique, i.kind ?? 'btree'])).toEqual([['ux_author_title', true, 'btree'], ['IX_posts_title', false, 'hash']]);
    const tags = m.entities.find((e) => e.name === 'post_tags')!;
    expect(tags.attributes.filter((x) => x.isPK).map((x) => x.name)).toEqual(['post_id', 'tag']);
    const fk = m.relationships.find((r) => r.name === 'fk_editor')!;
    expect([fk.onDelete, fk.onUpdate, fk.optional]).toEqual(['SET NULL', 'CASCADE', true]);
    const ident = m.relationships.find((r) => r.childId === tags.id)!;
    expect([ident.type, ident.onDelete]).toEqual(['identifying', 'CASCADE']);
    const oneToOne = m.relationships.find((r) => r.parentId === m.entities.find((e) => e.name === 'profiles')!.id)!;
    expect(oneToOne.cardinality).toBe('zero-or-one');
    expect(m.groups?.map((g) => [g.name, g.description, g.entityIds.length])).toEqual([['content', 'Writing', 2]]);
    expect(mainSubmodel(m).notes?.map((n) => n.text)).toEqual(['Add comments table']);
    expect(res.notes.join('\n')).toMatch(/expression indexes are not kept/);
    expect(detectInterop(SAMPLE, 'x.txt')).toBe('dbml');
  });

  it('reports errors with their line and never throws anything but Error', () => {
    expect(() => importDbml('Table t {\n  id int\n}\nFoo bar')).toThrow(/line 4/);
    expect(() => importDbml("Table t {\n  id int [note: 'open]\n}")).toThrow(/line 2/);
    expect(() => importDbml('// nothing here')).toThrow(/No Table/);
    expect(importDbml('Table a {\n id int [pk]\n}\nRef: a.id <> a.id').notes.join(' ')).toMatch(/many-to-many/);
    let seed = 11;
    const chars = '{}[]():,.<>-~\'"`#\n abTxyz0123';
    for (let k = 0; k < 2000; k++) {
      const src = SAMPLE.split('');
      for (let j = 0; j < 4; j++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        src[seed % src.length] = chars[seed % chars.length];
      }
      try {
        importDbml(src.join(''));
      } catch (err) {
        expect(err).toBeInstanceOf(Error);
        expect((err as Error).message).toMatch(/^(DBML line \d+|No Table|The DBML)/);
      }
    }
  });
});
