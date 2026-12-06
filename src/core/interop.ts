// Interchange with other schema formats.
// Imports: JSON Schema, OpenAPI, Avro, Protocol Buffers, dbt manifest, Apache Parquet (footer).
// Exports: Avro schemas, MongoDB collection validators.
// Every input is untrusted text: it is parsed, walked with depth and size limits, and only
// plain values are copied into the model.
import type { Attribute, DataModel, Entity, Mapping, Platform, Relationship } from './types';
import { convertType, parseType, toPlatformType } from './datatypes';
import { layoutEntities } from './layout';
import { addRelationship, createModel, fkAttrIds, mainSubmodel, syncForeignKeys } from './model';
import { NameSet, uid, uniqueName } from './util';
import { readParquetMeta, type ParquetElement, type ParquetNode } from './parquet';
import { parse as parseYamlText } from 'yaml';
import { importDbml } from './dbml';

export interface InteropResult {
  model: DataModel;
  notes: string[];
  entities: number;
  relationships: number;
  /** Entity-level lineage found in the source (dbt dependencies). Both ends are in `model`. */
  mappings: Mapping[];
}

const MAX_ENTITIES = 5000;
const MAX_FIELDS = 2000;
const MAX_DEPTH = 24;

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max = 100000): string | undefined => (typeof v === 'string' && v.trim() ? v.slice(0, max) : undefined);
const safeKeys = (v: Json): string[] => Object.keys(v).filter((k) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype');

interface Field {
  name: string;
  type: string;
  length?: number;
  scale?: number;
  nullable: boolean;
  pk?: boolean;
  unique?: boolean;
  definition?: string;
}
interface Shape {
  name: string;
  schema?: string;
  definition?: string;
  fields: Field[];
}
interface Link {
  parent: string;
  child: string;
  optional: boolean;
  /** Existing columns to use as the foreign key. Without them the parent key migrates into the child. */
  childField?: string;
  parentField?: string;
}

/** YAML 1.2 (core schema) with alias expansion capped; no custom tags are executed. */
export function parseYaml(source: string): unknown {
  return parseYamlText(source, { schema: 'core', version: '1.2', uniqueKeys: true, maxAliasCount: 100, prettyErrors: false, logLevel: 'error' });
}

/** JSON first; YAML when the text is not JSON (OpenAPI and JSON Schema are often written in YAML). */
function parseJson(source: string, what: string): unknown {
  try {
    return JSON.parse(source);
  } catch {
    // not JSON
  }
  if (/^\s*[{[]/.test(source)) throw new Error(`Not valid JSON: this does not look like ${what}.`);
  let value: unknown;
  try {
    value = parseYaml(source);
  } catch (err) {
    const why = err instanceof Error ? err.message.split('\n')[0].slice(0, 160) : '';
    throw new Error(`Not valid JSON or YAML${why ? ` (${why})` : ''}: this does not look like ${what}.`);
  }
  // Plain text is valid YAML (a single string): treat it as what it is, not a document.
  if (!isObj(value) && !Array.isArray(value)) throw new Error(`Not valid JSON or YAML: this does not look like ${what}.`);
  return value;
}

const titleCase = (s: string): string =>
  s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_\-.]+/g, ' ').trim().replace(/\b[a-z]/g, (c) => c.toUpperCase());
const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Marks the natural key of a shape when a field is named id, <entity>id or <entity>_id. */
function detectKey(shape: Shape): void {
  if (shape.fields.some((f) => f.pk)) return;
  const want = new Set(['id', norm(shape.name) + 'id']);
  const key = shape.fields.find((f) => want.has(norm(f.name)));
  if (key) {
    key.pk = true;
    key.nullable = false;
  }
}

/** Turns collected shapes and links into a model. */
function build(name: string, kind: 'logical' | 'physical', platform: Platform | undefined, shapes: Shape[], links: Link[], notes: string[]): InteropResult {
  const model = createModel(kind, name, platform);
  const entityOf = new Map<string, Entity>();
  const entityNames = new NameSet();
  const relNames = new NameSet();
  for (const shape of shapes.slice(0, MAX_ENTITIES)) {
    const names: string[] = [];
    const attributes: Attribute[] = [];
    for (const f of shape.fields.slice(0, MAX_FIELDS)) {
      const attrName = uniqueName(f.name || 'field', names, '_');
      names.push(attrName);
      attributes.push({
        id: uid(), name: attrName, dataType: f.type, length: f.length, scale: f.scale,
        nullable: f.pk ? false : f.nullable, isPK: !!f.pk, definition: f.definition,
      });
    }
    const entity: Entity = {
      id: uid(), kind: 'table', name: entityNames.take(shape.name || 'Entity', '_'),
      schema: shape.schema, definition: shape.definition, attributes, indexes: [],
    };
    shape.fields.slice(0, MAX_FIELDS).forEach((f, i) => {
      if (f.unique && !f.pk) entity.indexes.push({ id: uid(), name: `UQ_${entity.name}_${attributes[i].name}`, unique: true, attributeIds: [attributes[i].id] });
    });
    model.entities.push(entity);
    entityOf.set(shape.name, entity);
  }
  if (shapes.length > MAX_ENTITIES) notes.push(`Only the first ${MAX_ENTITIES} of ${shapes.length} objects were imported.`);

  const seen = new Set<string>();
  for (const link of links) {
    const parent = entityOf.get(link.parent);
    const child = entityOf.get(link.child);
    if (!parent || !child) continue;
    const key = `${parent.id}>${child.id}>${link.childField ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (link.childField) {
      const ca = child.attributes.find((a) => a.name.toLowerCase() === link.childField!.toLowerCase());
      const pa = parent.attributes.find((a) => a.name.toLowerCase() === (link.parentField ?? '').toLowerCase());
      if (!ca || !pa) {
        notes.push(`Relationship ${child.name}.${link.childField} -> ${parent.name}.${link.parentField ?? '?'} skipped: column not found.`);
        continue;
      }
      const pk = parent.attributes.filter((a) => a.isPK);
      if (!pk.length) {
        pa.isPK = true;
        pa.nullable = false;
        notes.push(`${parent.name}.${pa.name} is referenced by a relationship and was made the primary key.`);
      } else if (pk.length !== 1 || pk[0].id !== pa.id) {
        notes.push(`Relationship ${child.name}.${ca.name} -> ${parent.name}.${pa.name} skipped: it does not reference the primary key.`);
        continue;
      }
      ca.dataType = pa.dataType;
      ca.length = pa.length;
      ca.scale = pa.scale;
      const rel: Relationship = {
        id: uid(), name: relNames.take(`FK_${child.name}_${parent.name}`, '_'),
        parentId: parent.id, childId: child.id, type: 'non-identifying', optional: ca.nullable, cardinality: 'zero-or-more',
        onDelete: 'NO ACTION', onUpdate: 'NO ACTION', pairs: [{ parentAttrId: pa.id, childAttrId: ca.id, migrated: false }],
      };
      model.relationships.push(rel);
      continue;
    }
    if (!parent.attributes.some((a) => a.isPK)) {
      const t = convertType({ dataType: 'INTEGER' }, undefined, platform);
      parent.attributes.unshift({
        id: uid(), name: uniqueName(kind === 'physical' ? `${parent.name}_id` : `${parent.name} ID`, parent.attributes.map((a) => a.name), '_'),
        dataType: t.dataType, nullable: false, isPK: true, definition: 'Surrogate key added on import: the source declares no key.',
      });
      notes.push(`${parent.name} has no key in the source; a surrogate key was added so that related objects can reference it.`);
    }
    const res = addRelationship(model, parent.id, child.id, 'non-identifying', link.optional);
    if (!res.relationship && res.note) notes.push(`${parent.name} -> ${child.name}: ${res.note}`);
  }
  syncForeignKeys(model);
  mainSubmodel(model).positions = layoutEntities(model.entities, model.relationships, fkAttrIds(model));
  return { model, notes, entities: model.entities.length, relationships: model.relationships.length, mappings: [] };
}

// --- JSON Schema and OpenAPI ----------------------------------------------------------------

function scalarField(name: string, s: Json, nullable: boolean, notes: string[], owner: string): Field {
  let type = s.type;
  if (Array.isArray(type)) {
    const rest = type.filter((t) => t !== 'null');
    if (rest.length !== type.length) nullable = true;
    type = rest.length === 1 ? rest[0] : undefined;
  }
  const format = typeof s.format === 'string' ? s.format : '';
  const field: Field = { name, type: 'JSON', nullable, definition: text(s.description) };
  const values = Array.isArray(s.enum) ? s.enum.filter((v) => typeof v === 'string' || typeof v === 'number').slice(0, 200) : [];
  if (type === 'string' || (type === undefined && values.length && values.every((v) => typeof v === 'string'))) {
    if (format === 'date') field.type = 'DATE';
    else if (format === 'date-time') field.type = 'DATETIME';
    else if (format === 'time') field.type = 'TIME';
    else if (format === 'uuid') field.type = 'UNIQUEID';
    else if (format === 'byte' || format === 'binary') field.type = 'BLOB';
    else {
      const longest = values.length ? Math.max(...values.map((v) => String(v).length)) : undefined;
      const max = typeof s.maxLength === 'number' && s.maxLength > 0 && s.maxLength <= 65535 ? Math.trunc(s.maxLength) : longest;
      if (max) {
        field.type = 'VARCHAR';
        field.length = max;
      } else {
        field.type = 'TEXT';
      }
    }
  } else if (type === 'integer') field.type = format === 'int64' ? 'BIGINT' : 'INTEGER';
  else if (type === 'number') field.type = format === 'float' ? 'REAL' : 'DOUBLE';
  else if (type === 'boolean') field.type = 'BOOLEAN';
  else if (type !== 'object' && type !== 'array') notes.push(`${owner}.${name}: no single type in the schema; kept as JSON.`);
  if (values.length) field.definition = [field.definition, `Allowed values: ${values.join(', ')}.`].filter(Boolean).join(' ');
  return field;
}

function schemasToModel(defs: Json, root: Json | undefined, rootName: string, modelName: string, notes: string[]): InteropResult {
  const shapes = new Map<string, Shape>();
  const links: Link[] = [];
  const refName = (ref: string): string | undefined => {
    if (!ref.startsWith('#/')) return undefined;
    const last = ref.split('/').pop() ?? '';
    let name = last;
    try {
      name = decodeURIComponent(last);
    } catch {
      // keep the raw segment
    }
    name = name.replace(/~1/g, '/').replace(/~0/g, '~');
    return safeKeys(defs).includes(name) ? name : undefined;
  };
  /** Follows $ref chains. Returns the final schema and the name of the last definition passed. */
  const deref = (schema: unknown): { schema: Json; name?: string } | null => {
    let s = schema;
    let name: string | undefined;
    for (let i = 0; i < 16; i++) {
      if (!isObj(s)) return null;
      if (typeof s.$ref !== 'string') return { schema: s, name };
      const target = refName(s.$ref);
      if (!target) {
        notes.push(`Reference ${String(s.$ref).slice(0, 80)} points outside this document; kept as JSON.`);
        return null;
      }
      name = target;
      s = defs[target];
    }
    return null;
  };
  const isObjectSchema = (s: Json): boolean => isObj(s.properties) || s.type === 'object' || Array.isArray(s.allOf);
  /** Properties and required names of a schema, including those pulled in with allOf. */
  const merged = (schema: Json, depth: number): { properties: Json; required: Set<string> } => {
    const properties: Json = {};
    const required = new Set<string>();
    const visit = (s: Json, d: number) => {
      if (d > MAX_DEPTH) return;
      for (const part of Array.isArray(s.allOf) ? s.allOf.slice(0, 50) : []) {
        const r = deref(part);
        if (r) visit(r.schema, d + 1);
      }
      if (isObj(s.properties)) for (const k of safeKeys(s.properties)) properties[k] = s.properties[k];
      if (Array.isArray(s.required)) for (const k of s.required) if (typeof k === 'string') required.add(k);
    };
    visit(schema, depth);
    return { properties, required };
  };

  const objectShape = (name: string, schema: Json, depth: number): void => {
    if (shapes.has(name) || shapes.size >= MAX_ENTITIES || depth > MAX_DEPTH) return;
    const shape: Shape = { name, definition: text(schema.description) ?? text(schema.title), fields: [] };
    shapes.set(name, shape);
    const { properties, required } = merged(schema, depth);
    for (const prop of safeKeys(properties).slice(0, MAX_FIELDS)) {
      const raw = properties[prop];
      if (!isObj(raw)) continue;
      let nullable = !required.has(prop) || raw.nullable === true;
      let spec: Json = raw;
      const alts = Array.isArray(raw.anyOf) ? raw.anyOf : Array.isArray(raw.oneOf) ? raw.oneOf : null;
      if (alts) {
        const real = alts.filter((a) => isObj(a) && a.type !== 'null');
        if (real.length !== alts.length) nullable = true;
        if (real.length === 1 && isObj(real[0])) spec = { ...real[0], description: raw.description ?? real[0].description };
        else {
          notes.push(`${name}.${prop}: several alternative types; kept as JSON.`);
          shape.fields.push({ name: prop, type: 'JSON', nullable, definition: text(raw.description) });
          continue;
        }
      }
      const r = deref(spec);
      if (!r) {
        shape.fields.push({ name: prop, type: 'JSON', nullable, definition: text(raw.description) });
        continue;
      }
      const s = r.schema;
      if (Array.isArray(s.type) && s.type.includes('null')) nullable = true;
      const type = Array.isArray(s.type) ? s.type.find((t) => t !== 'null') : s.type;
      if (type === 'array' || (type === undefined && s.items !== undefined)) {
        const item = deref(s.items);
        if (item && isObjectSchema(item.schema) && (isObj(item.schema.properties) || Array.isArray(item.schema.allOf))) {
          const childName = item.name ?? `${name} ${titleCase(prop)}`;
          objectShape(childName, item.schema, depth + 1);
          links.push({ parent: name, child: childName, optional: false });
        } else if (item) {
          // A list of plain values becomes a child with one value column.
          const childName = `${name} ${titleCase(prop)}`;
          if (!shapes.has(childName) && shapes.size < MAX_ENTITIES) {
            shapes.set(childName, { name: childName, definition: text(s.description), fields: [{ ...scalarField('Value', item.schema, false, notes, childName) }] });
          }
          links.push({ parent: name, child: childName, optional: false });
        } else {
          shape.fields.push({ name: prop, type: 'JSON', nullable, definition: text(s.description) });
        }
        continue;
      }
      if (isObjectSchema(s) && (isObj(s.properties) || Array.isArray(s.allOf))) {
        if (r.name) {
          // A reference to a named object: this object points at it.
          objectShape(r.name, s, depth + 1);
          links.push({ parent: r.name, child: name, optional: nullable });
        } else {
          // An object written in place is a part of this one.
          const childName = `${name} ${titleCase(prop)}`;
          objectShape(childName, s, depth + 1);
          links.push({ parent: name, child: childName, optional: false });
        }
        continue;
      }
      shape.fields.push(scalarField(prop, { ...s, description: raw.description ?? s.description }, nullable, notes, name));
    }
    detectKey(shape);
  };

  if (root && isObjectSchema(root) && (isObj(root.properties) || Array.isArray(root.allOf))) objectShape(rootName, root, 0);
  for (const key of safeKeys(defs)) {
    const def = defs[key];
    if (isObj(def) && isObjectSchema(def) && (isObj(def.properties) || Array.isArray(def.allOf))) objectShape(key, def, 0);
  }
  if (!shapes.size) throw new Error('No object definitions with properties were found.');
  return build(modelName, 'logical', undefined, [...shapes.values()], links, notes);
}

/** JSON Schema (draft 4 to 2020-12): the root object and every entry of $defs / definitions. */
export function importJsonSchema(source: string, name = 'JSON Schema'): InteropResult {
  const root = parseJson(source, 'a JSON Schema');
  if (!isObj(root)) throw new Error('A JSON Schema must be a JSON object.');
  const defs: Json = {};
  for (const section of [root.definitions, root.$defs]) if (isObj(section)) for (const k of safeKeys(section)) defs[k] = section[k];
  return schemasToModel(defs, root, text(root.title, 200) ?? name, text(root.title, 200) ?? name, []);
}

/** OpenAPI 3.x or Swagger 2.0 document in JSON: every schema under components.schemas / definitions. */
export function importOpenApi(source: string, name = 'API'): InteropResult {
  const root = parseJson(source, 'an OpenAPI document');
  if (!isObj(root) || (typeof root.openapi !== 'string' && typeof root.swagger !== 'string')) {
    throw new Error('Not an OpenAPI document: the "openapi" (or "swagger") version field is missing.');
  }
  const defs: Json = {};
  const components = isObj(root.components) && isObj(root.components.schemas) ? root.components.schemas : undefined;
  for (const section of [root.definitions, components]) if (isObj(section)) for (const k of safeKeys(section)) defs[k] = section[k];
  const title = (isObj(root.info) && text(root.info.title, 200)) || name;
  return schemasToModel(defs, undefined, title, title, []);
}

// --- Avro -----------------------------------------------------------------------------------

/** Avro schema (.avsc): one record, or a list of them. Nested records and arrays become child entities. */
export function importAvro(source: string, name = 'Avro'): InteropResult {
  const root = parseJson(source, 'an Avro schema');
  const notes: string[] = [];
  const shapes = new Map<string, Shape>();
  const links: Link[] = [];
  const PRIMITIVE: Record<string, string> = { boolean: 'BOOLEAN', int: 'INTEGER', long: 'BIGINT', float: 'REAL', double: 'DOUBLE', bytes: 'BLOB', string: 'TEXT' };

  const record = (schema: Json, depth: number): string | undefined => {
    const recName = text(schema.name, 255);
    if (!recName || depth > MAX_DEPTH) return undefined;
    const short = recName.split('.').pop()!;
    if (shapes.has(short) || shapes.size >= MAX_ENTITIES) return short;
    const shape: Shape = { name: short, definition: text(schema.doc), fields: [] };
    shapes.set(short, shape);
    for (const f of Array.isArray(schema.fields) ? schema.fields.slice(0, MAX_FIELDS) : []) {
      if (!isObj(f) || typeof f.name !== 'string') continue;
      let type: unknown = f.type;
      let nullable = false;
      if (Array.isArray(type)) {
        const real = type.filter((t) => t !== 'null');
        nullable = real.length !== type.length;
        if (real.length !== 1) {
          notes.push(`${short}.${f.name}: union of ${real.length} types; kept as JSON.`);
          shape.fields.push({ name: f.name, type: 'JSON', nullable, definition: text(f.doc) });
          continue;
        }
        type = real[0];
      }
      const field: Field = { name: f.name, type: 'JSON', nullable, definition: text(f.doc) };
      if (typeof type === 'string') {
        if (PRIMITIVE[type]) field.type = PRIMITIVE[type];
        else if (shapes.has(type.split('.').pop()!)) {
          links.push({ parent: type.split('.').pop()!, child: short, optional: nullable });
          continue;
        } else notes.push(`${short}.${f.name}: unknown type ${type.slice(0, 60)}; kept as JSON.`);
      } else if (isObj(type)) {
        const logical = typeof type.logicalType === 'string' ? type.logicalType : '';
        if (type.type === 'record') {
          const childName = record(type, depth + 1);
          if (childName) links.push({ parent: short, child: childName, optional: false });
          continue;
        }
        if (type.type === 'array') {
          const items = type.items;
          const childName = isObj(items) && items.type === 'record' ? record(items, depth + 1)
            : typeof items === 'string' && shapes.has(items.split('.').pop()!) ? items.split('.').pop()!
            : undefined;
          if (childName) {
            links.push({ parent: short, child: childName, optional: false });
          } else {
            const listName = `${short} ${titleCase(f.name)}`;
            const itemType = typeof items === 'string' ? PRIMITIVE[items] : isObj(items) && typeof items.type === 'string' ? PRIMITIVE[items.type] : undefined;
            if (!shapes.has(listName) && shapes.size < MAX_ENTITIES) shapes.set(listName, { name: listName, definition: text(f.doc), fields: [{ name: 'Value', type: itemType ?? 'JSON', nullable: false }] });
            links.push({ parent: short, child: listName, optional: false });
          }
          continue;
        }
        if (logical === 'decimal') {
          field.type = 'DECIMAL';
          field.length = typeof type.precision === 'number' ? Math.trunc(type.precision) : 38;
          field.scale = typeof type.scale === 'number' ? Math.trunc(type.scale) : 0;
        } else if (logical === 'date') field.type = 'DATE';
        else if (logical === 'uuid') field.type = 'UNIQUEID';
        else if (logical.startsWith('time-')) field.type = 'TIME';
        else if (logical.startsWith('local-timestamp')) field.type = 'DATETIME';
        else if (logical.startsWith('timestamp')) field.type = 'TIMESTAMPTZ';
        else if (type.type === 'enum') {
          const symbols = Array.isArray(type.symbols) ? type.symbols.filter((v): v is string => typeof v === 'string').slice(0, 200) : [];
          field.type = 'VARCHAR';
          field.length = Math.max(1, ...symbols.map((v) => v.length));
          field.definition = [field.definition, `Allowed values: ${symbols.join(', ')}.`].filter(Boolean).join(' ');
        } else if (type.type === 'fixed') {
          field.type = 'BINARY';
          field.length = typeof type.size === 'number' ? Math.trunc(type.size) : undefined;
        } else if (typeof type.type === 'string' && PRIMITIVE[type.type]) field.type = PRIMITIVE[type.type];
        // maps and anything else stay JSON
      }
      shape.fields.push(field);
    }
    detectKey(shape);
    return short;
  };
  for (const schema of Array.isArray(root) ? root.slice(0, MAX_ENTITIES) : [root]) {
    if (isObj(schema) && schema.type === 'record') record(schema, 0);
  }
  if (!shapes.size) throw new Error('No Avro record was found.');
  const first = Array.isArray(root) ? root[0] : root;
  const namespace = isObj(first) ? text(first.namespace, 200) : undefined;
  return build(namespace ?? name, 'logical', undefined, [...shapes.values()], links, notes);
}

// --- Protocol Buffers -----------------------------------------------------------------------

interface ProtoField {
  label: string;
  type: string;
  name: string;
}
interface ProtoMessage {
  full: string;
  fields: ProtoField[];
}

/** Protocol Buffers (.proto, proto2 and proto3): every message, nested ones included. */
export function importProtobuf(source: string, name = 'Protobuf'): InteropResult {
  const notes: string[] = [];
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
  const tokens = clean.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[A-Za-z_][\w.]*|\d[\w.]*|[{}=;<>,()[\]]|-/g) ?? [];
  if (tokens.length > 2_000_000) throw new Error('The .proto file is too large.');
  let i = 0;
  const messages: ProtoMessage[] = [];
  const enums = new Map<string, string[]>();
  let pkg = '';
  const skipStatement = () => {
    let depth = 0;
    while (i < tokens.length) {
      const t = tokens[i++];
      if (t === '{') depth++;
      else if (t === '}') {
        if (--depth <= 0) return;
      } else if (t === ';' && depth === 0) return;
    }
  };
  const parseEnum = (scope: string) => {
    const full = scope ? `${scope}.${tokens[i]}` : tokens[i];
    i++;
    const values: string[] = [];
    if (tokens[i] !== '{') return;
    i++;
    while (i < tokens.length && tokens[i] !== '}') {
      if (tokens[i] === 'option' || tokens[i] === 'reserved') skipStatement();
      else {
        if (/^[A-Za-z_]/.test(tokens[i]) && tokens[i + 1] === '=') values.push(tokens[i]);
        while (i < tokens.length && tokens[i] !== ';' && tokens[i] !== '}') i++;
        if (tokens[i] === ';') i++;
      }
    }
    i++;
    enums.set(full, values.slice(0, 200));
  };
  const parseMessage = (scope: string, depth: number) => {
    const full = scope ? `${scope}.${tokens[i]}` : tokens[i];
    i++;
    if (tokens[i] !== '{' || depth > MAX_DEPTH) {
      skipStatement();
      return;
    }
    i++;
    const msg: ProtoMessage = { full, fields: [] };
    messages.push(msg);
    const field = (inOneof: boolean) => {
      let label = inOneof ? 'optional' : '';
      if (['repeated', 'optional', 'required'].includes(tokens[i])) label = tokens[i++];
      let type = tokens[i++];
      if (type === 'map' && tokens[i] === '<') {
        while (i < tokens.length && tokens[i] !== '>') i++;
        i++;
        type = 'map';
      }
      const fieldName = tokens[i++];
      if (tokens[i] === '=' && /^[A-Za-z_]/.test(fieldName ?? '') && type) msg.fields.push({ label, type, name: fieldName });
      while (i < tokens.length && tokens[i] !== ';' && tokens[i] !== '}') {
        if (tokens[i] === '[') while (i < tokens.length && tokens[i] !== ']') i++;
        i++;
      }
      if (tokens[i] === ';') i++;
    };
    while (i < tokens.length && tokens[i] !== '}') {
      const t = tokens[i];
      if (t === 'message') {
        i++;
        parseMessage(full, depth + 1);
      } else if (t === 'enum') {
        i++;
        parseEnum(full);
      } else if (t === 'oneof') {
        i += 2;
        if (tokens[i] === '{') {
          i++;
          while (i < tokens.length && tokens[i] !== '}') {
            if (tokens[i] === 'option') skipStatement();
            else field(true);
          }
          i++;
        }
      } else if (['option', 'reserved', 'extensions', 'extend', 'group'].includes(t)) {
        i++;
        skipStatement();
      } else if (t === ';') i++;
      else field(false);
    }
    i++;
  };
  while (i < tokens.length) {
    const t = tokens[i++];
    if (t === 'package') {
      pkg = tokens[i] ?? '';
      skipStatement();
    } else if (t === 'message') parseMessage('', 0);
    else if (t === 'enum') parseEnum('');
    else if (t === ';') continue;
    else skipStatement();
  }
  if (!messages.length) throw new Error('No message definitions were found.');

  const SCALAR: Record<string, string> = {
    double: 'DOUBLE', float: 'REAL', int32: 'INTEGER', sint32: 'INTEGER', uint32: 'INTEGER', fixed32: 'INTEGER', sfixed32: 'INTEGER',
    int64: 'BIGINT', sint64: 'BIGINT', uint64: 'BIGINT', fixed64: 'BIGINT', sfixed64: 'BIGINT', bool: 'BOOLEAN', string: 'TEXT', bytes: 'BLOB',
    'google.protobuf.Timestamp': 'TIMESTAMPTZ', 'google.protobuf.Duration': 'VARCHAR', 'google.protobuf.Struct': 'JSON', 'google.protobuf.Any': 'JSON',
  };
  const display = (full: string) => full.split('.').join(' ');
  const byFull = new Map(messages.map((m) => [m.full, m]));
  /** Resolves a type name the way protoc does: innermost scope first. */
  const resolve = <T>(type: string, scope: string, table: Map<string, T>): string | undefined => {
    let t = type.startsWith('.') ? type.slice(1) : type;
    if (pkg && t.startsWith(pkg + '.')) t = t.slice(pkg.length + 1);
    const parts = scope.split('.');
    for (let n = parts.length; n >= 0; n--) {
      const candidate = [...parts.slice(0, n), t].join('.');
      if (table.has(candidate)) return candidate;
    }
    return undefined;
  };
  const shapes: Shape[] = [];
  const links: Link[] = [];
  for (const m of messages.slice(0, MAX_ENTITIES)) {
    const shape: Shape = { name: display(m.full), fields: [] };
    for (const f of m.fields.slice(0, MAX_FIELDS)) {
      const repeated = f.label === 'repeated';
      const nullable = f.label === 'optional';
      const target = resolve(f.type, m.full, byFull);
      if (target) {
        if (repeated) links.push({ parent: display(m.full), child: display(target), optional: false });
        else links.push({ parent: display(target), child: display(m.full), optional: true });
        continue;
      }
      const en = resolve(f.type, m.full, enums);
      let field: Field;
      if (en) {
        const values = enums.get(en)!;
        field = { name: f.name, type: 'VARCHAR', length: Math.max(1, ...values.map((v) => v.length)), nullable, definition: `Enum ${en}: ${values.join(', ')}.` };
      } else if (SCALAR[f.type]) {
        field = { name: f.name, type: SCALAR[f.type], nullable };
        if (f.type === 'google.protobuf.Duration') field.length = 40;
      } else {
        if (f.type !== 'map') notes.push(`${m.full}.${f.name}: type ${f.type.slice(0, 60)} is not defined in this file; kept as JSON.`);
        field = { name: f.name, type: 'JSON', nullable: true };
      }
      if (repeated) {
        const listName = `${display(m.full)} ${titleCase(f.name)}`;
        shapes.push({ name: listName, fields: [{ ...field, name: 'Value', nullable: false }] });
        links.push({ parent: display(m.full), child: listName, optional: false });
      } else {
        shape.fields.push(field);
      }
    }
    detectKey(shape);
    shapes.push(shape);
  }
  return build(pkg || name, 'logical', undefined, shapes, links, notes);
}

// --- dbt ------------------------------------------------------------------------------------

const DBT_ADAPTER: Record<string, Platform> = {
  postgres: 'postgres', redshift: 'redshift', snowflake: 'snowflake', bigquery: 'bigquery', databricks: 'databricks', spark: 'databricks',
  sqlserver: 'sqlserver', synapse: 'synapse', fabric: 'fabric', teradata: 'teradata', oracle: 'oracle', mysql: 'mysql', db2: 'db2',
};

/**
 * dbt manifest.json: models, seeds, snapshots and sources become tables; unique / not_null /
 * relationships tests become keys and foreign keys; model dependencies become lineage.
 */
export function importDbtManifest(source: string, name = 'dbt project'): InteropResult {
  const root = parseJson(source, 'a dbt manifest.json');
  if (!isObj(root) || !isObj(root.nodes)) throw new Error('Not a dbt manifest: the "nodes" section is missing.');
  const notes: string[] = [];
  const adapter = isObj(root.metadata) && typeof root.metadata.adapter_type === 'string' ? root.metadata.adapter_type : '';
  const platform = DBT_ADAPTER[adapter] ?? 'postgres';
  if (!DBT_ADAPTER[adapter]) notes.push(`Adapter "${adapter.slice(0, 40) || 'unknown'}" is not a supported platform; the model was created as PostgreSQL.`);
  const fallback = toPlatformType({ dataType: 'TEXT' }, platform);
  const shapes: Shape[] = [];
  const shapeOf = new Map<string, Shape>(); // unique_id -> shape
  const byRefName = new Map<string, Shape>(); // ref('name') / source('src','name')
  let untyped = 0;
  const addNode = (id: string, node: Json, refKeys: string[]) => {
    if (shapes.length >= MAX_ENTITIES) return;
    const tableName = text(node.alias, 255) ?? text(node.identifier, 255) ?? text(node.name, 255);
    if (!tableName) return;
    const shape: Shape = { name: uniqueName(tableName, shapes.map((s) => s.name), '_'), schema: text(node.schema, 255), definition: text(node.description), fields: [] };
    const columns = isObj(node.columns) ? node.columns : {};
    for (const key of safeKeys(columns).slice(0, MAX_FIELDS)) {
      const c = columns[key];
      if (!isObj(c)) continue;
      const declared = text(c.data_type, 128);
      if (!declared) untyped++;
      const t = declared ? parseType(declared) : fallback;
      shape.fields.push({ name: text(c.name, 255) ?? key, type: t.dataType, length: t.length, scale: t.scale, nullable: true, definition: text(c.description) });
    }
    shapes.push(shape);
    shapeOf.set(id, shape);
    for (const k of refKeys) byRefName.set(k.toLowerCase(), shape);
  };
  for (const id of safeKeys(root.nodes)) {
    const node = root.nodes[id];
    if (isObj(node) && ['model', 'seed', 'snapshot'].includes(String(node.resource_type))) addNode(id, node, [String(node.name ?? '')]);
  }
  if (isObj(root.sources)) {
    for (const id of safeKeys(root.sources)) {
      const node = root.sources[id];
      if (isObj(node)) addNode(id, node, [`${String(node.source_name ?? '')}.${String(node.name ?? '')}`]);
    }
  }
  if (!shapes.length) throw new Error('The manifest has no models, seeds, snapshots or sources.');
  if (untyped) notes.push(`${untyped} column(s) have no data_type in the manifest and were typed ${fallback.dataType}.`);

  // Tests: unique, not_null and relationships.
  const links: Link[] = [];
  const uniques = new Map<Field, boolean>();
  const refTarget = (to: string): Shape | undefined => {
    const m = /^\s*(ref|source)\s*\(\s*['"]([^'"]+)['"]\s*(?:,\s*['"]([^'"]+)['"]\s*)?\)\s*$/.exec(to);
    if (!m) return undefined;
    return byRefName.get((m[1] === 'source' ? `${m[2]}.${m[3] ?? ''}` : m[3] ?? m[2]).toLowerCase());
  };
  for (const id of safeKeys(root.nodes)) {
    const node = root.nodes[id];
    if (!isObj(node) || node.resource_type !== 'test' || !isObj(node.test_metadata)) continue;
    const meta = node.test_metadata;
    const kwargs = isObj(meta.kwargs) ? meta.kwargs : {};
    const column = text(kwargs.column_name, 255) ?? text(node.column_name, 255);
    const deps = isObj(node.depends_on) && Array.isArray(node.depends_on.nodes) ? node.depends_on.nodes.filter((x): x is string => typeof x === 'string') : [];
    const attached = text(node.attached_node, 500);
    const owner = (attached && shapeOf.get(attached)) || (meta.name === 'relationships' ? shapeOf.get(deps[deps.length - 1] ?? '') : shapeOf.get(deps[0] ?? ''));
    const field = owner?.fields.find((f) => f.name.toLowerCase() === (column ?? '').toLowerCase());
    if (!owner || !field) continue;
    if (meta.name === 'not_null') field.nullable = false;
    else if (meta.name === 'unique') uniques.set(field, true);
    else if (meta.name === 'relationships') {
      const parent = typeof kwargs.to === 'string' ? refTarget(kwargs.to) : undefined;
      const parentField = text(kwargs.field, 255);
      if (parent && parentField) links.push({ parent: parent.name, child: owner.name, optional: true, childField: field.name, parentField });
      else notes.push(`relationships test on ${owner.name}.${field.name}: target ${String(kwargs.to).slice(0, 80)} is not in the manifest.`);
    }
  }
  for (const shape of shapes) {
    const keys = shape.fields.filter((f) => uniques.get(f) && !f.nullable);
    if (keys.length === 1) keys[0].pk = true;
    for (const f of shape.fields) if (uniques.get(f) && !f.pk) f.unique = true;
  }
  const result = build(text(isObj(root.metadata) ? root.metadata.project_name : undefined, 200) ?? name, 'physical', platform, shapes, links, notes);
  // Dependencies between models are entity-level lineage.
  const entityByShape = new Map(shapes.slice(0, MAX_ENTITIES).map((s, idx) => [s, result.model.entities[idx]]));
  for (const id of safeKeys(root.nodes)) {
    const node = root.nodes[id];
    const target = shapeOf.get(id);
    if (!isObj(node) || !target || !isObj(node.depends_on) || !Array.isArray(node.depends_on.nodes)) continue;
    for (const dep of node.depends_on.nodes.slice(0, 500)) {
      const src = typeof dep === 'string' ? shapeOf.get(dep) : undefined;
      const se = src && entityByShape.get(src);
      const te = entityByShape.get(target);
      if (!se || !te || se === te) continue;
      result.mappings.push({ id: uid(), sourceModelId: result.model.id, sourceEntityId: se.id, targetModelId: result.model.id, targetEntityId: te.id, notes: 'dbt dependency' });
    }
  }
  return result;
}

// --- Apache Parquet ---------------------------------------------------------------------------

const REQUIRED = 0, OPTIONAL = 1, REPEATED = 2;
const isGroup = (n: ParquetNode): boolean => n.children.length > 0 || n.el.type === undefined;
const isList = (n: ParquetNode): boolean => n.el.logical?.kind === 'LIST' || n.el.convertedType === 3;
const isMap = (n: ParquetNode): boolean => n.el.logical?.kind === 'MAP' || n.el.convertedType === 1 || n.el.convertedType === 2;

function parquetInt(el: ParquetElement, physicalBits: 32 | 64): { type: string; length?: number; scale?: number } {
  const CONVERTED: Record<number, [number, boolean]> = { 11: [8, false], 12: [16, false], 13: [32, false], 14: [64, false], 15: [8, true], 16: [16, true], 17: [32, true], 18: [64, true] };
  const lt = el.logical?.kind === 'INTEGER' ? el.logical : undefined;
  const [bits, signed] = lt && lt.bitWidth ? [lt.bitWidth, lt.signed !== false] : CONVERTED[el.convertedType ?? -1] ?? [physicalBits, true];
  if (signed) return { type: bits <= 8 ? 'TINYINT' : bits <= 16 ? 'SMALLINT' : bits <= 32 ? 'INTEGER' : 'BIGINT' };
  return bits <= 8 ? { type: 'SMALLINT' } : bits <= 16 ? { type: 'INTEGER' } : bits <= 32 ? { type: 'BIGINT' } : { type: 'DECIMAL', length: 20, scale: 0 };
}

/** Logical type of a Parquet leaf column. */
function parquetType(el: ParquetElement, owner: string, notes: string[]): { type: string; length?: number; scale?: number } {
  const lt = el.logical;
  const ct = el.convertedType;
  if (lt?.kind === 'DECIMAL' || ct === 5) {
    const precision = lt?.precision ?? el.precision;
    const scale = lt?.scale ?? el.scale ?? 0;
    if (precision && precision > 0 && precision <= 76) return { type: 'DECIMAL', length: precision, scale: Math.min(Math.max(scale, 0), precision) };
    notes.push(`${owner}: decimal without a valid precision; imported as DECIMAL(38, 0).`);
    return { type: 'DECIMAL', length: 38, scale: 0 };
  }
  switch (el.type) {
    case 0: return { type: 'BOOLEAN' };
    case 1:
      if (lt?.kind === 'DATE' || ct === 6) return { type: 'DATE' };
      if (lt?.kind === 'TIME' || ct === 7) return { type: 'TIME' };
      return parquetInt(el, 32);
    case 2:
      if (lt?.kind === 'TIMESTAMP') return { type: lt.utc === false ? 'DATETIME' : 'TIMESTAMPTZ' };
      // The old converted timestamp annotations always meant instants in UTC.
      if (ct === 9 || ct === 10) return { type: 'TIMESTAMPTZ' };
      if (lt?.kind === 'TIME' || ct === 8) return { type: 'TIME' };
      return parquetInt(el, 64);
    case 3:
      notes.push(`${owner}: INT96 is a legacy timestamp encoding; imported as DATETIME. Use TIMESTAMPTZ if the writer stored UTC instants (Spark does).`);
      return { type: 'DATETIME' };
    case 4: return { type: 'REAL' };
    case 5: return { type: 'DOUBLE' };
    case 6:
      if (lt?.kind === 'STRING' || lt?.kind === 'ENUM' || ct === 0 || ct === 4) return { type: 'TEXT' };
      if (lt?.kind === 'JSON' || ct === 19) return { type: 'JSON' };
      return { type: 'BLOB' };
    case 7:
      if (lt?.kind === 'UUID') return { type: 'UNIQUEID' };
      if (lt?.kind === 'FLOAT16') return { type: 'REAL' };
      if (ct === 21) notes.push(`${owner}: INTERVAL has no portable SQL type; imported as BINARY(12).`);
      return { type: 'BINARY', length: el.typeLength && el.typeLength > 0 && el.typeLength <= 65535 ? el.typeLength : undefined };
    default:
      notes.push(`${owner}: unknown physical type; kept as JSON.`);
      return { type: 'JSON' };
  }
}

/** The element of a LIST group, following the format's rules for older two-level lists. */
function listElement(list: ParquetNode): { node: ParquetNode; optional: boolean } | null {
  if (list.children.length !== 1) return null;
  const repeated = list.children[0];
  if (repeated.el.repetition !== REPEATED) return null;
  if (!isGroup(repeated)) return { node: repeated, optional: false };
  if (repeated.children.length > 1 || repeated.el.name === 'array' || repeated.el.name === `${list.el.name}_tuple`) return { node: repeated, optional: false };
  const el = repeated.children[0];
  return { node: el, optional: el.el.repetition === OPTIONAL };
}

/**
 * Apache Parquet: the schema in the file footer becomes one entity; structures, lists and
 * repeated fields become child entities linked by relationships, maps become JSON columns.
 * `bytes` is the whole file or at least its footer and the 8 bytes after it.
 */
export function importParquet(bytes: Uint8Array, name = 'Parquet', tableName?: string): InteropResult {
  const meta = readParquetMeta(bytes);
  const notes: string[] = [];
  const shapes = new Map<string, Shape>();
  const links: Link[] = [];
  const table = (shapeName: string, nodes: ParquetNode[], depth: number, definition?: string): string => {
    if (depth > MAX_DEPTH) {
      notes.push(`${shapeName}: nested too deeply; not imported.`);
      return shapeName;
    }
    let unique = shapeName;
    for (let k = 2; shapes.has(unique); k++) unique = `${shapeName}_${k}`;
    const shape: Shape = { name: unique, definition, fields: [] };
    shapes.set(unique, shape);
    const child = (field: string, inner: ParquetNode[], optionalValue: boolean, leaf?: ParquetNode) => {
      if (shapes.size >= MAX_ENTITIES) return;
      const childName = `${unique} ${titleCase(field)}`;
      if (leaf) {
        let n = childName;
        for (let k = 2; shapes.has(n); k++) n = `${childName}_${k}`;
        const t = isGroup(leaf) ? { type: 'JSON' } : parquetType(leaf.el, `${n}.Value`, notes);
        shapes.set(n, { name: n, fields: [{ name: 'Value', type: t.type, length: t.length, scale: t.scale, nullable: optionalValue }] });
        links.push({ parent: unique, child: n, optional: false });
        return;
      }
      links.push({ parent: unique, child: table(childName, inner, depth + 1), optional: false });
    };
    for (const node of nodes.slice(0, MAX_FIELDS)) {
      const fname = node.el.name || 'field';
      const owner = `${unique}.${fname}`;
      if (isGroup(node)) {
        if (isMap(node)) {
          shape.fields.push({ name: fname, type: 'JSON', nullable: node.el.repetition !== REQUIRED, definition: 'Map of keys to values in the source file.' });
          continue;
        }
        if (isList(node)) {
          const el = listElement(node);
          if (!el) {
            notes.push(`${owner}: list with an unexpected layout; kept as JSON.`);
            shape.fields.push({ name: fname, type: 'JSON', nullable: node.el.repetition !== REQUIRED });
          } else if (isGroup(el.node) && !isList(el.node) && !isMap(el.node)) child(fname, el.node.children, false);
          else child(fname, [], el.optional, el.node);
          continue;
        }
        // A repeated group (old list form) or a structure: its fields go to a child entity.
        child(fname, node.children, false);
        continue;
      }
      if (node.el.repetition === REPEATED) {
        child(fname, [], false, node);
        continue;
      }
      const t = parquetType(node.el, owner, notes);
      shape.fields.push({ name: fname, type: t.type, length: t.length, scale: t.scale, nullable: node.el.repetition !== REQUIRED });
    }
    if (nodes.length > MAX_FIELDS) notes.push(`${unique}: only the first ${MAX_FIELDS} of ${nodes.length} columns were imported.`);
    detectKey(shape);
    return unique;
  };
  if (!meta.root.children.length) throw new Error('The Parquet schema has no columns.');
  const rows = meta.numRows.toString();
  table(tableName || name, meta.root.children, 0, `Read from an Apache Parquet file footer (${rows} rows${meta.createdBy ? `, written by ${meta.createdBy}` : ''}).`);
  return build(name, 'logical', undefined, [...shapes.values()], links, notes);
}

export type InteropFormat = 'jsonschema' | 'openapi' | 'avro' | 'protobuf' | 'dbt' | 'parquet' | 'dbml';
export const INTEROP_FORMATS: { id: InteropFormat; label: string; extensions: string; binary?: boolean }[] = [
  { id: 'jsonschema', label: 'JSON Schema', extensions: '.json' },
  { id: 'openapi', label: 'OpenAPI / Swagger', extensions: '.json,.yaml,.yml' },
  { id: 'avro', label: 'Avro schema', extensions: '.avsc,.json' },
  { id: 'protobuf', label: 'Protocol Buffers', extensions: '.proto' },
  { id: 'dbt', label: 'dbt manifest', extensions: '.json' },
  { id: 'parquet', label: 'Apache Parquet (file schema)', extensions: '.parquet', binary: true },
  { id: 'dbml', label: 'DBML (dbdiagram.io)', extensions: '.dbml' },
];

/** True when the bytes start like a Parquet file ("PAR1"). */
export const isParquetBytes = (b: Uint8Array): boolean => b.length >= 4 && b[0] === 0x50 && b[1] === 0x41 && b[2] === 0x52 && b[3] === 0x31;

/**
 * Imports a schema file. Text formats take a string; Parquet takes the file bytes.
 * `tableName` names the single table of a Parquet file (the file name without extension).
 */
export function importInterop(format: InteropFormat, source: string | Uint8Array, name?: string, tableName?: string): InteropResult {
  if (source.length > 64 * 1024 * 1024) throw new Error('File is too large.');
  if (format === 'parquet') {
    if (typeof source === 'string') throw new Error('A Parquet file is binary: open the file itself instead of pasting text.');
    return importParquet(source, name, tableName);
  }
  const text = typeof source === 'string' ? source : new TextDecoder('utf-8').decode(source);
  switch (format) {
    case 'jsonschema': return importJsonSchema(text, name);
    case 'openapi': return importOpenApi(text, name);
    case 'avro': return importAvro(text, name);
    case 'protobuf': return importProtobuf(text, name);
    case 'dbt': return importDbtManifest(text, name);
    case 'dbml': return importDbml(text, name);
  }
}

/** Guesses the format of a schema file from its content. */
export function detectInterop(source: string, fileName = ''): InteropFormat | null {
  if (/\.proto$/i.test(fileName) || /^\s*(syntax\s*=|package\s+[\w.]+\s*;|message\s+\w+\s*\{)/m.test(source.slice(0, 20000))) return 'protobuf';
  if (/\.dbml$/i.test(fileName) || /^\s*(Table|Project|TableGroup|Enum)\s+("[^"\n]*"|[\w.]+)[^\n]*\{/im.test(source.slice(0, 20000))) {
    if (!/^\s*[{[]/.test(source)) return 'dbml';
  }
  let root: unknown;
  try {
    root = JSON.parse(source);
  } catch {
    if (!/^\s*(openapi|swagger|\$schema|\$defs|definitions|properties|type|title)\s*:/m.test(source.slice(0, 20000))) return null;
    try {
      root = parseYaml(source);
    } catch {
      return null;
    }
  }
  if (Array.isArray(root)) return root.some((r) => isObj(r) && r.type === 'record') ? 'avro' : null;
  if (!isObj(root)) return null;
  if (typeof root.openapi === 'string' || typeof root.swagger === 'string') return 'openapi';
  if (isObj(root.nodes) && isObj(root.metadata)) return 'dbt';
  if (root.type === 'record' && Array.isArray(root.fields)) return 'avro';
  if (isObj(root.properties) || isObj(root.$defs) || isObj(root.definitions) || typeof root.$schema === 'string') return 'jsonschema';
  return null;
}

// --- Exports --------------------------------------------------------------------------------

const logicalOf = (model: DataModel, a: Attribute) => {
  const t = convertType(a, model.platform, undefined);
  return { base: t.dataType.toUpperCase(), length: t.length, scale: t.scale };
};
const avroName = (s: string): string => {
  const n = s.replace(/[^A-Za-z0-9_]/g, '_');
  return /^[A-Za-z_]/.test(n) ? n : `_${n}`;
};

/** Avro schemas: a JSON array with one record per table. */
export function avroSchema(model: DataModel): string {
  const namespace = avroName(model.name).toLowerCase();
  const records = model.entities.filter((e) => e.kind === 'table').map((e) => {
    const used: string[] = [];
    const fields = e.attributes.map((a) => {
      const { base, length, scale } = logicalOf(model, a);
      let type: unknown = 'string';
      if (['INTEGER', 'SMALLINT', 'TINYINT'].includes(base)) type = 'int';
      else if (base === 'BIGINT') type = 'long';
      else if (['DECIMAL', 'NUMERIC', 'MONEY'].includes(base)) {
        const precision = length !== undefined && length > 0 ? length : 38;
        type = { type: 'bytes', logicalType: 'decimal', precision, scale: Math.min(Math.max(scale ?? (base === 'MONEY' ? 4 : 0), 0), precision) };
      } else if (base === 'REAL') type = 'float';
      else if (base === 'FLOAT' || base === 'DOUBLE') type = 'double';
      else if (base === 'BOOLEAN') type = 'boolean';
      else if (base === 'DATE') type = { type: 'int', logicalType: 'date' };
      else if (base === 'TIME') type = { type: 'long', logicalType: 'time-micros' };
      else if (base === 'DATETIME' || base === 'TIMESTAMP') type = { type: 'long', logicalType: 'local-timestamp-micros' };
      else if (base === 'TIMESTAMPTZ') type = { type: 'long', logicalType: 'timestamp-micros' };
      else if (['BINARY', 'VARBINARY', 'BLOB'].includes(base)) type = 'bytes';
      else if (base === 'UNIQUEID') type = { type: 'string', logicalType: 'uuid' };
      const fieldName = uniqueName(avroName(a.name), used, '_');
      used.push(fieldName);
      const field: Record<string, unknown> = { name: fieldName, type: a.nullable ? ['null', type] : type };
      if (a.definition) field.doc = a.definition;
      if (a.nullable) field.default = null;
      return field;
    });
    const rec: Record<string, unknown> = { type: 'record', name: avroName(e.name), namespace };
    if (e.definition) rec.doc = e.definition;
    rec.fields = fields;
    return rec;
  });
  return JSON.stringify(records, null, 2) + '\n';
}

const bsonOf = (model: DataModel, a: Attribute): { bson: string; length?: number; base: string } => {
  const { base, length } = logicalOf(model, a);
  let bson = 'string';
  if (['INTEGER', 'SMALLINT', 'TINYINT'].includes(base)) bson = 'int';
  else if (base === 'BIGINT') bson = 'long';
  else if (['DECIMAL', 'NUMERIC', 'MONEY'].includes(base)) bson = 'decimal';
  else if (['FLOAT', 'REAL', 'DOUBLE'].includes(base)) bson = 'double';
  else if (base === 'BOOLEAN') bson = 'bool';
  else if (['DATE', 'DATETIME', 'TIMESTAMP', 'TIMESTAMPTZ'].includes(base)) bson = 'date';
  else if (['BINARY', 'VARBINARY', 'BLOB', 'UNIQUEID'].includes(base)) bson = 'binData';
  else if (base === 'JSON') bson = 'object';
  return { bson, length, base };
};

/**
 * mongosh script: one collection per table with a $jsonSchema validator, plus its indexes.
 * Relationships marked "embedded" put the child inside its parent document: as a subdocument
 * when the child cardinality is zero-or-one or exactly-one, as an array of subdocuments otherwise.
 */
export function mongoValidators(model: DataModel): string {
  const out: string[] = [`// MongoDB collections for model "${model.name.replace(/[\r\n]/g, ' ')}". Run with mongosh.`];
  const ents = new Map(model.entities.map((e) => [e.id, e]));
  const embeds = new Map<string, Relationship[]>();
  const embeddedChild = new Set<string>();
  for (const r of model.relationships) {
    if (!r.embedded || r.type === 'many-to-many' || r.parentId === r.childId) continue;
    if (ents.get(r.parentId)?.kind !== 'table' || ents.get(r.childId)?.kind !== 'table' || embeddedChild.has(r.childId)) continue;
    embeddedChild.add(r.childId);
    embeds.set(r.parentId, [...(embeds.get(r.parentId) ?? []), r]);
  }
  // A table embedded only within a cycle of embeddings would never be written: keep it a collection.
  const reached = new Set<string>();
  const walk = (id: string) => {
    if (reached.has(id)) return;
    reached.add(id);
    for (const r of embeds.get(id) ?? []) walk(r.childId);
  };
  for (const e of model.entities) if (e.kind === 'table' && !embeddedChild.has(e.id)) walk(e.id);
  for (const e of model.entities) {
    if (e.kind !== 'table' || reached.has(e.id)) continue;
    embeddedChild.delete(e.id);
    walk(e.id);
  }
  const schemaOf = (e: Entity, skip: Set<string>, path: Set<string>): Record<string, unknown> => {
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const a of e.attributes) {
      if (skip.has(a.id)) continue;
      const { bson, length, base } = bsonOf(model, a);
      const p: Record<string, unknown> = { bsonType: a.nullable ? [bson, 'null'] : bson };
      if (bson === 'string' && /CHAR/.test(base) && length !== undefined && length > 0) p.maxLength = length;
      if (a.definition) p.description = a.definition;
      properties[a.name] = p;
      if (!a.nullable) required.push(a.name);
    }
    for (const r of embeds.get(e.id) ?? []) {
      const child = ents.get(r.childId)!;
      if (path.has(child.id)) continue;
      const name = uniqueName(child.name, Object.keys(properties), '_');
      const inner = schemaOf(child, new Set(r.pairs.map((pp) => pp.childAttrId)), new Set([...path, child.id]));
      const single = r.cardinality === 'zero-or-one' || r.cardinality === 'exactly-one';
      const doc: Record<string, unknown> = single
        ? { ...inner, bsonType: r.cardinality === 'exactly-one' ? 'object' : ['object', 'null'] }
        : { bsonType: 'array', items: inner, ...(r.cardinality === 'one-or-more' ? { minItems: 1 } : {}) };
      if (r.definition || r.verbPhrase) doc.description = r.definition ?? `${e.name} ${r.verbPhrase} ${child.name}`;
      properties[name] = doc;
      if (r.cardinality === 'exactly-one' || r.cardinality === 'one-or-more') required.push(name);
    }
    const schema: Record<string, unknown> = { bsonType: 'object', title: e.name };
    if (e.definition) schema.description = e.definition;
    if (required.length) schema.required = required;
    schema.properties = properties;
    return schema;
  };
  for (const e of model.entities) {
    if (e.kind !== 'table' || embeddedChild.has(e.id)) continue;
    const schema = schemaOf(e, new Set(), new Set([e.id]));
    out.push(`db.createCollection(${JSON.stringify(e.name)}, ${JSON.stringify({ validator: { $jsonSchema: schema } }, null, 2)});`);
    const keyDoc = (ids: string[]) =>
      Object.fromEntries(ids.map((id) => e.attributes.find((a) => a.id === id)?.name).filter((n): n is string => !!n).map((n) => [n, 1]));
    const pk = e.attributes.filter((a) => a.isPK).map((a) => a.id);
    if (pk.length) out.push(`db.getCollection(${JSON.stringify(e.name)}).createIndex(${JSON.stringify(keyDoc(pk))}, ${JSON.stringify({ unique: true, name: e.pkName || `PK_${e.name}` })});`);
    for (const ix of e.indexes) {
      out.push(`db.getCollection(${JSON.stringify(e.name)}).createIndex(${JSON.stringify(keyDoc(ix.attributeIds))}, ${JSON.stringify({ unique: ix.unique, name: ix.name })});`);
    }
  }
  return out.join('\n\n') + '\n';
}
