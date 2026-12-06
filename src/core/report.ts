import type { Id, ModelDocument } from './types';
import { ENTITY_ROLES, KIND_LABEL, PLATFORM_LABEL } from './types';
import { tableDDL } from './ddl';
import { nodeLabel, validMappings } from './governance';
import { formatType } from './datatypes';
import { fkAttrIds } from './model';
import { escapeHtml as h } from './util';
import { processActivities, processDiagramsInOrder } from './bpmn';

export type ReportSection = 'diagrams' | 'columns' | 'keys' | 'relationships' | 'governance' | 'ddl' | 'domains' | 'glossary' | 'mappings' | 'processes';
export const REPORT_SECTIONS: { id: ReportSection; label: string; htmlOnly?: boolean; off?: boolean }[] = [
  { id: 'diagrams', label: 'Diagram of each model', htmlOnly: true },
  { id: 'columns', label: 'Columns / attributes' },
  { id: 'keys', label: 'Indexes and check constraints' },
  { id: 'relationships', label: 'Relationships' },
  { id: 'governance', label: 'Ownership, classification and properties' },
  { id: 'ddl', label: 'DDL of each table (physical models)', off: true },
  { id: 'domains', label: 'Domains' },
  { id: 'glossary', label: 'Business glossary' },
  { id: 'mappings', label: 'Source-to-target mappings' },
  { id: 'processes', label: 'Process diagrams (BPMN) and their activities' },
];

/** What a report holds: which models, which sections, and its title. Everything by default except DDL. */
export interface ReportOptions {
  title?: string;
  modelIds?: Id[];
  sections?: Partial<Record<ReportSection, boolean>>;
}

export function reportWants(o: ReportOptions | undefined, s: ReportSection): boolean {
  const v = o?.sections?.[s];
  return v ?? !REPORT_SECTIONS.find((x) => x.id === s)?.off;
}

/** The models a report covers, in document order. */
export const reportModels = (doc: ModelDocument, o?: ReportOptions) => (o?.modelIds ? doc.models.filter((m) => o.modelIds!.includes(m.id)) : doc.models);

/**
 * Self-contained HTML data dictionary report. Every model value is HTML-escaped.
 * `diagrams` optionally maps model id -> SVG markup produced by this application, and
 * `process:<diagram id>` -> SVG of a process diagram.
 */
export function generateReport(doc: ModelDocument, diagrams: Record<string, string> = {}, options: ReportOptions = {}): string {
  const out: string[] = [];
  const want = (sec: ReportSection) => reportWants(options, sec);
  const models = reportModels(doc, options);
  const title = options.title?.trim() || doc.name;
  out.push(
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    `<title>${h(title)} - Data Dictionary</title>`,
    '<style>',
    'body{font:14px/1.45 "Segoe UI",system-ui,sans-serif;color:#1e293b;margin:32px;max-width:1100px}',
    'h1{font-size:24px;margin:0 0 4px}h2{font-size:19px;margin:36px 0 8px;border-bottom:2px solid #334155;padding-bottom:4px}',
    'h3{font-size:15px;margin:24px 0 6px}table{border-collapse:collapse;width:100%;margin:6px 0 12px}',
    'th,td{border:1px solid #cbd5e1;padding:4px 8px;text-align:left;vertical-align:top}th{background:#f1f5f9}',
    '.muted{color:#64748b}.diagram{overflow:auto;border:1px solid #cbd5e1;margin:8px 0;padding:8px}',
    'code{font-family:Consolas,monospace;font-size:13px}nav a{margin-right:12px}',
    '.tag{border:1px solid;border-left-width:5px;border-radius:3px;padding:0 4px;font-size:12px;white-space:nowrap}',
    // Printing (and "Save as PDF"): one model per page run, table headers repeated, rows kept whole.
    '@page{size:A4;margin:14mm}',
    '@media print{body{margin:0;max-width:none;font-size:11px}nav{display:none}h2{break-before:page}h2:first-of-type{break-before:auto}',
    'h3{break-after:avoid}thead{display:table-header-group}tr{break-inside:avoid}.diagram{overflow:visible;border:0;padding:0}',
    '.diagram svg{max-width:100%;height:auto}th{background:#f1f5f9 !important;-webkit-print-color-adjust:exact;print-color-adjust:exact}}',
    '</style></head><body>',
    `<h1>${h(title)}</h1><p class="muted">Data dictionary report &middot; ${models.length} model(s)</p>`,
    '<nav>',
  );
  models.forEach((m, i) => out.push(`<a href="#m${i}">${h(m.name)}</a>`));
  const processDiagrams = want('processes') ? processDiagramsInOrder(doc) : [];
  if (processDiagrams.length) out.push('<a href="#processes">Process diagrams</a>');
  out.push('</nav>');

  const term = new Map(doc.glossary.map((t) => [t.id, t.name]));
  const tagHtml = (tags?: string[]) =>
    (tags ?? []).map((t) => `<span class="tag" style="border-color:${doc.tags.find((d) => d.name === t)?.color ?? '#64748b'}">${h(t)}</span>`).join(' ');
  models.forEach((m, i) => {
    const fk = fkAttrIds(m);
    const kind = m.kind === 'physical' && m.platform ? `Physical &middot; ${h(PLATFORM_LABEL[m.platform])}` : KIND_LABEL[m.kind];
    const tables = m.entities.filter((e) => e.kind === 'table');
    const views = m.entities.filter((e) => e.kind === 'view');
    out.push(`<h2 id="m${i}">${h(m.name)}</h2>`);
    out.push(`<p class="muted">${kind} &middot; ${tables.length} ${m.kind === 'physical' ? 'tables' : 'entities'}, ${views.length} views, ${m.relationships.length} relationships</p>`);
    if (want('diagrams') && diagrams[m.id]) out.push(`<div class="diagram">${diagrams[m.id]}</div>`);
    for (const e of m.entities) {
      out.push(`<h3>${h(e.schema ? `${e.schema}.${e.name}` : e.name)}${e.kind === 'view' ? ' <span class="muted">(view)</span>' : ''}</h3>`);
      if (e.definition) out.push(`<p>${h(e.definition)}</p>`);
      const facts = [
        e.role ? `Role: ${h(ENTITY_ROLES.find((r) => r.role === e.role)?.label ?? e.role)}` : '',
        e.owner ? `Owner: ${h(e.owner)}` : '',
        e.steward ? `Steward: ${h(e.steward)}` : '',
        e.termId && term.has(e.termId) ? `Business term: ${h(term.get(e.termId)!)}` : '',
        e.tags?.length ? `Classification: ${tagHtml(e.tags)}` : '',
        e.retention ? `Retention: ${h(e.retention)}` : '',
        e.scd ? `SCD type ${e.scd}` : '',
        ...Object.entries(e.props ?? {}).map(([k, v]) => `${h(k)}: ${h(v)}`),
      ].filter(Boolean);
      if (facts.length && want('governance')) out.push(`<p class="muted">${facts.join(' &middot; ')}</p>`);
      if (e.note) out.push(`<p class="muted">${h(e.note)}</p>`);
      if (e.kind === 'view') {
        out.push(`<pre><code>${h(e.viewSql ?? '')}</code></pre>`);
        continue;
      }
      if (want('columns')) out.push('<table><thead><tr><th>Name</th><th>Data type</th><th>Null</th><th>Key</th><th>Default</th><th>Classification</th><th>Definition</th></tr></thead>');
      for (const a of want('columns') ? e.attributes : []) {
        const key = [a.isPK ? 'PK' : '', fk.has(a.id) ? 'FK' : ''].filter(Boolean).join(', ');
        out.push(
          `<tr><td>${h(a.name)}</td><td><code>${h(formatType(a))}</code></td><td>${a.nullable ? 'Yes' : 'No'}</td>` +
            `<td>${key}</td><td>${h(a.defaultValue ?? '')}</td><td>${tagHtml(a.tags)}${a.masking ? ` <span class="muted">mask: ${h(a.masking)}</span>` : ''}</td>` +
            `<td>${a.termId && term.has(a.termId) ? `<i>${h(term.get(a.termId)!)}</i>. ` : ''}${h(a.definition ?? '')}</td></tr>`,
        );
      }
      if (want('columns')) out.push('</table>');
      if (e.checks?.length && want('keys')) {
        out.push('<table><tr><th>Check constraint</th><th>Expression</th></tr>');
        for (const c of e.checks) out.push(`<tr><td>${h(c.name)}</td><td><code>${h(c.expression)}</code></td></tr>`);
        out.push('</table>');
      }
      if (e.indexes.length && want('keys')) {
        out.push('<table><tr><th>Index</th><th>Unique</th><th>Kind</th><th>Columns</th><th>Filter</th></tr>');
        for (const ix of e.indexes) {
          const cols = ix.attributeIds.map((id) => e.attributes.find((a) => a.id === id)?.name ?? '?').join(', ');
          out.push(`<tr><td>${h(ix.name)}</td><td>${ix.unique ? 'Yes' : 'No'}</td><td>${h(ix.kind ?? '')}</td><td>${h(cols)}</td><td><code>${h(ix.where ?? '')}</code></td></tr>`);
        }
        out.push('</table>');
      }
      if (want('ddl') && m.kind === 'physical' && m.platform) out.push(`<pre><code>${h(tableDDL(m.platform, e, doc.domains))}</code></pre>`);
    }
    if (m.relationships.length && want('relationships')) {
      out.push('<h3>Relationships</h3><table><tr><th>Name</th><th>Parent</th><th>Child</th><th>Type</th><th>Columns</th></tr>');
      for (const r of m.relationships) {
        const parent = m.entities.find((e) => e.id === r.parentId);
        const child = m.entities.find((e) => e.id === r.childId);
        const cols = r.pairs
          .map((p) => {
            const pa = parent?.attributes.find((a) => a.id === p.parentAttrId)?.name ?? '?';
            const ca = child?.attributes.find((a) => a.id === p.childAttrId)?.name ?? '?';
            return `${ca} -> ${pa}`;
          })
          .join(', ');
        const type = r.type === 'non-identifying' ? `non-identifying, ${r.optional ? 'optional' : 'mandatory'}` : r.type;
        out.push(
          `<tr><td>${h(r.name)}</td><td>${h(parent?.name ?? '?')}</td><td>${h(child?.name ?? '?')}</td><td>${h(type)}</td><td>${h(cols)}</td></tr>`,
        );
      }
      out.push('</table>');
    }
  });
  if (doc.domains.length && want('domains')) {
    out.push('<h2>Domains</h2><table><tr><th>Name</th><th>Data type</th><th>Null</th><th>Default</th><th>Definition</th></tr>');
    for (const d of doc.domains) {
      out.push(
        `<tr><td>${h(d.name)}</td><td><code>${h(formatType(d))}</code></td><td>${d.nullable ? 'Yes' : 'No'}</td>` +
          `<td>${h(d.defaultValue ?? '')}</td><td>${h(d.definition ?? '')}</td></tr>`,
      );
    }
    out.push('</table>');
  }
  if (doc.glossary.length && want('glossary')) {
    out.push('<h2>Business Glossary</h2><table><tr><th>Term</th><th>Definition</th><th>Synonyms</th><th>Steward</th></tr>');
    for (const t of doc.glossary) {
      out.push(`<tr><td>${h(t.name)}</td><td>${h(t.definition ?? '')}</td><td>${h(t.synonyms ?? '')}</td><td>${h(t.steward ?? '')}</td></tr>`);
    }
    out.push('</table>');
  }
  const ids = new Set(models.map((m) => m.id));
  const mappings = want('mappings') ? validMappings(doc).filter((mp) => ids.has(mp.sourceModelId) || ids.has(mp.targetModelId)) : [];
  if (mappings.length) {
    out.push('<h2>Source-to-Target Mappings</h2><table><tr><th>Target</th><th>Source</th><th>Transformation</th><th>Notes</th></tr>');
    for (const mp of mappings) {
      out.push(
        `<tr><td>${h(nodeLabel(doc, { modelId: mp.targetModelId, entityId: mp.targetEntityId }, mp.targetAttrId))}</td>` +
          `<td>${h(nodeLabel(doc, { modelId: mp.sourceModelId, entityId: mp.sourceEntityId }, mp.sourceAttrId))}</td>` +
          `<td><code>${h(mp.expression ?? '')}</code>${mp.join ? `<br>Join: <code>${h(mp.join)}</code>` : ''}${mp.filter ? `<br>Filter: <code>${h(mp.filter)}</code>` : ''}</td>` +
          `<td>${h(mp.notes ?? '')}${mp.assertion ? `<br>Assertion: <code>${h(mp.assertion)}</code>` : ''}</td></tr>`,
      );
    }
    out.push('</table>');
  }
  if (processDiagrams.length) {
    out.push('<h2 id="processes">Process Diagrams</h2>');
    for (const d of processDiagrams) {
      out.push(`<h3>${h(d.name)}</h3>`);
      if (d.documentation) out.push(`<p>${h(d.documentation)}</p>`);
      out.push(`<p class="muted">BPMN 2.0 &middot; ${d.nodes.length} elements, ${d.flows.length} flows, ${d.pools.length} pools</p>`);
      const svg = diagrams[`process:${d.id}`];
      if (svg) out.push(`<div class="diagram">${svg}</div>`);
      const rows = processActivities(doc, d);
      if (rows.length) {
        out.push('<table><thead><tr><th>Activity</th><th>Type</th><th>Pool / lane</th><th>Business process</th><th>Data (CRUD)</th></tr></thead>');
        for (const r of rows) out.push(`<tr><td>${h(r.name)}</td><td>${h(r.type)}</td><td>${h(r.lane)}</td><td>${h(r.process)}</td><td>${h(r.data)}</td></tr>`);
        out.push('</table>');
      }
    }
  }
  out.push('</body></html>');
  return out.join('\n');
}
