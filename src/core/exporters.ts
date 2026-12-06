import type { DataModel, ModelDocument } from './types';
import { KIND_LABEL } from './types';
import { convertType, formatType } from './datatypes';
import { validMappings } from './governance';
import { fkAttrIds } from './model';

/**
 * One CSV cell. Besides quoting, values that a spreadsheet would run as a formula
 * (leading = + - @ or control character) get a leading apostrophe: model content is untrusted
 * and "CSV injection" is how a hostile definition would reach whoever opens the export.
 */
export function csvCell(value: string | number | boolean | undefined): string {
  let s = value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const csv = (rows: (string | number | boolean | undefined)[][]): string =>
  '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

/** Data dictionary as CSV (opens in Excel): one row per attribute of every live model. */
export function dictionaryCsv(doc: ModelDocument): string {
  const rows: (string | number | boolean | undefined)[][] = [[
    'Model', 'Model type', 'Platform', 'Entity', 'Role', 'Attribute', 'Data type', 'Nullable', 'Primary key',
    'Foreign key', 'Default', 'Domain', 'Classification', 'Business term', 'Owner', 'Steward', 'Entity definition', 'Attribute definition',
    'Masking', 'Retention', 'Properties',
  ]];
  const props = (...maps: (Record<string, string> | undefined)[]) =>
    maps.flatMap((m) => Object.entries(m ?? {}).map(([k, v]) => `${k}=${v}`)).join('; ');
  const domain = new Map(doc.domains.map((d) => [d.id, d.name]));
  const term = new Map(doc.glossary.map((t) => [t.id, t.name]));
  for (const m of doc.models) {
    if (m.baselineOf) continue;
    const fk = fkAttrIds(m);
    for (const e of m.entities) {
      const head = [m.name, KIND_LABEL[m.kind], m.platform ?? '', e.schema ? `${e.schema}.${e.name}` : e.name, e.role ?? ''];
      const tail = [e.owner ?? '', e.steward ?? '', e.definition ?? ''];
      if (!e.attributes.length) rows.push([...head, '', '', '', '', '', '', '', (e.tags ?? []).join('; '), term.get(e.termId ?? '') ?? '', ...tail, '', '', e.retention ?? '', props(e.props)]);
      for (const a of e.attributes) {
        rows.push([
          ...head, a.name, formatType(a), a.nullable ? 'Y' : 'N', a.isPK ? 'Y' : '', fk.has(a.id) ? 'Y' : '', a.defaultValue ?? '',
          domain.get(a.domainId ?? '') ?? '', [...(e.tags ?? []), ...(a.tags ?? [])].join('; '),
          term.get(a.termId ?? e.termId ?? '') ?? '', ...tail, a.definition ?? '',
          a.masking ?? '', e.retention ?? '', props(e.props, a.props),
        ]);
      }
    }
  }
  return csv(rows);
}

/** Source-to-target mapping specification as CSV. */
export function stmCsv(doc: ModelDocument): string {
  const rows: (string | undefined)[][] = [[
    'Target model', 'Target entity', 'Target attribute', 'Target data type', 'Source model', 'Source entity',
    'Source attribute', 'Source data type', 'Transformation', 'Notes', 'Join', 'Filter', 'Assertion',
  ]];
  const find = (modelId: string, entityId: string, attrId?: string) => {
    const model = doc.models.find((m) => m.id === modelId);
    const entity = model?.entities.find((e) => e.id === entityId);
    const attr = attrId ? entity?.attributes.find((a) => a.id === attrId) : undefined;
    return [model?.name, entity?.name, attr?.name ?? '', attr ? formatType(attr) : ''];
  };
  for (const mp of validMappings(doc)) {
    rows.push([
      ...find(mp.targetModelId, mp.targetEntityId, mp.targetAttrId),
      ...find(mp.sourceModelId, mp.sourceEntityId, mp.sourceAttrId),
      mp.expression ?? '', mp.notes ?? '', mp.join ?? '', mp.filter ?? '', mp.assertion ?? '',
    ]);
  }
  return csv(rows);
}

/** JSON Schema (draft 2020-12): one object definition per table, keyed by table name. */
export function jsonSchema(model: DataModel): string {
  const defs: Record<string, unknown> = {};
  for (const e of model.entities) {
    if (e.kind !== 'table') continue;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const a of e.attributes) {
      const t = convertType(a, model.platform, undefined);
      const base = t.dataType.toUpperCase();
      const p: Record<string, unknown> = {};
      if (['INTEGER', 'SMALLINT', 'BIGINT', 'TINYINT'].includes(base)) p.type = 'integer';
      else if (['DECIMAL', 'NUMERIC', 'FLOAT', 'REAL', 'DOUBLE', 'MONEY'].includes(base)) p.type = 'number';
      else if (base === 'BOOLEAN') p.type = 'boolean';
      else if (base !== 'JSON') {
        p.type = 'string';
        if (base === 'DATE') p.format = 'date';
        else if (base === 'TIME') p.format = 'time';
        else if (['DATETIME', 'TIMESTAMP', 'TIMESTAMPTZ'].includes(base)) p.format = 'date-time';
        else if (base === 'UNIQUEID') p.format = 'uuid';
        else if (t.length !== undefined && t.length > 0 && /CHAR/.test(base)) p.maxLength = t.length;
      }
      if (a.nullable && p.type) p.type = [p.type, 'null'];
      if (a.definition) p.description = a.definition;
      if (a.tags?.length) p['x-classification'] = a.tags;
      properties[a.name] = p;
      if (!a.nullable) required.push(a.name);
    }
    const def: Record<string, unknown> = { type: 'object', properties, additionalProperties: false };
    if (required.length) def.required = required;
    if (e.definition) def.description = e.definition;
    defs[e.name] = def;
  }
  return JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: model.name, $defs: defs }, null, 2) + '\n';
}

/** dbt properties file (schema.yml) with column docs and not_null / unique / relationships tests. */
export function dbtSchemaYaml(model: DataModel): string {
  const q = (s: string) => JSON.stringify(s); // a JSON string is a valid YAML double-quoted scalar
  const lines: string[] = ['version: 2', '', 'models:'];
  for (const e of model.entities) {
    if (e.kind !== 'table') continue;
    lines.push(`  - name: ${q(e.name)}`);
    if (e.definition) lines.push(`    description: ${q(e.definition)}`);
    const meta: string[] = [];
    if (e.owner) meta.push(`      owner: ${q(e.owner)}`);
    if (e.steward) meta.push(`      steward: ${q(e.steward)}`);
    if (e.tags?.length) meta.push(`      classification: [${e.tags.map(q).join(', ')}]`);
    if (meta.length) lines.push('    meta:', ...meta);
    if (!e.attributes.length) continue;
    lines.push('    columns:');
    const pk = e.attributes.filter((a) => a.isPK);
    const uniqueCols = new Set(e.indexes.filter((ix) => ix.unique && ix.attributeIds.length === 1).map((ix) => ix.attributeIds[0]));
    for (const a of e.attributes) {
      lines.push(`      - name: ${q(a.name)}`);
      if (a.definition) lines.push(`        description: ${q(a.definition)}`);
      lines.push(`        data_type: ${q(formatType(a).toLowerCase())}`);
      if (a.tags?.length) lines.push(`        meta:`, `          classification: [${a.tags.map(q).join(', ')}]`);
      const tests: string[] = [];
      if (!a.nullable) tests.push('          - not_null');
      if ((pk.length === 1 && a.isPK) || uniqueCols.has(a.id)) tests.push('          - unique');
      for (const r of model.relationships) {
        if (r.childId !== e.id) continue;
        const pair = r.pairs.find((p) => p.childAttrId === a.id);
        const parent = model.entities.find((x) => x.id === r.parentId);
        const pa = pair && parent?.attributes.find((x) => x.id === pair.parentAttrId);
        if (parent && pa) tests.push('          - relationships:', `              to: ref(${q(parent.name).replace(/"/g, "'")})`, `              field: ${q(pa.name)}`);
      }
      if (tests.length) lines.push('        tests:', ...tests);
    }
  }
  return lines.join('\n') + '\n';
}
