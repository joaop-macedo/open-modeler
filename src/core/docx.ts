// Data dictionary as a Word document (.docx). The package is written by hand: a handful of
// XML parts in a ZIP container. All model text is XML-escaped and stripped of characters
// that XML 1.0 does not allow.
import type { ModelDocument } from './types';
import { reportModels, reportWants, type ReportOptions, type ReportSection } from './report';
import { tableDDL } from './ddl';
import { ENTITY_ROLES, KIND_LABEL, PLATFORM_LABEL } from './types';
import { formatType } from './datatypes';
import { nodeLabel, validMappings } from './governance';
import { fkAttrIds } from './model';
import { zip } from './zip';
import { processActivities, processDiagramsInOrder } from './bpmn';

const x = (s: string): string =>
  s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const run = (text: string, props = ''): string =>
  text.split(/\r?\n/).map((line, i) => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${x(line)}</w:t></w:r>`).join('');
const para = (text: string, style?: string, props = ''): string =>
  `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${run(text, props)}</w:p>`;

function table(header: string[], rows: string[][], widths: number[]): string {
  const cell = (text: string, w: number, head: boolean) =>
    `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="E2E8F0"/>' : ''}</w:tcPr>${para(text, undefined, head ? '<w:b/>' : '')}</w:tc>`;
  const row = (cells: string[], head: boolean) =>
    `<w:tr>${head ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${cells.map((c, i) => cell(c, widths[i] ?? 1500, head)).join('')}</w:tr>`;
  const border = (side: string) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>`;
  return (
    '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>' +
    ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(border).join('') +
    '</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>' +
    `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>` +
    row(header, true) + rows.map((r) => row(r, false)).join('') +
    '</w:tbl>' + para('')
  );
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Segoe UI" w:hAnsi="Segoe UI" w:cs="Segoe UI"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="80"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="48"/><w:szCs w:val="48"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:pageBreakBefore/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="0F766E"/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtle"><w:name w:val="Subtle"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="64748B"/></w:rPr></w:style>
</w:styles>`;

/** Builds the .docx bytes. `generatedAt` is printed on the cover (pass an ISO date string). */
export function generateDocx(doc: ModelDocument, generatedAt = '', options: ReportOptions = {}): Uint8Array<ArrayBuffer> {
  const body: string[] = [];
  const want = (sec: ReportSection) => reportWants(options, sec);
  const models = reportModels(doc, options);
  const mono = '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>';
  body.push(para(options.title?.trim() || doc.name, 'Title'));
  body.push(para(`Data dictionary${generatedAt ? ' · ' + generatedAt : ''} · ${models.length} model(s)`, 'Subtle'));
  const term = new Map(doc.glossary.map((t) => [t.id, t.name]));
  for (const m of models) {
    const fk = fkAttrIds(m);
    const tables = m.entities.filter((e) => e.kind === 'table');
    const kind = m.kind === 'physical' && m.platform ? `Physical · ${PLATFORM_LABEL[m.platform]}` : KIND_LABEL[m.kind];
    body.push(para(m.name, 'Heading1'));
    body.push(para(`${kind} · ${tables.length} ${m.kind === 'physical' ? 'tables' : 'entities'}, ${m.entities.length - tables.length} views, ${m.relationships.length} relationships${m.baselineOf ? ' · baseline' : ''}`, 'Subtle'));
    for (const e of m.entities) {
      body.push(para(`${e.schema ? e.schema + '.' : ''}${e.name}${e.kind === 'view' ? ' (view)' : ''}`, 'Heading2'));
      if (e.definition) body.push(para(e.definition));
      const facts = [
        e.role ? `Role: ${ENTITY_ROLES.find((r) => r.role === e.role)?.label ?? e.role}` : '',
        e.owner ? `Owner: ${e.owner}` : '',
        e.steward ? `Steward: ${e.steward}` : '',
        e.termId && term.has(e.termId) ? `Business term: ${term.get(e.termId)}` : '',
        e.tags?.length ? `Classification: ${e.tags.join(', ')}` : '',
        e.retention ? `Retention: ${e.retention}` : '',
        e.scd ? `SCD type ${e.scd}` : '',
        ...Object.entries(e.props ?? {}).map(([k, v]) => `${k}: ${v}`),
      ].filter(Boolean);
      if (facts.length && want('governance')) body.push(para(facts.join(' · '), 'Subtle'));
      if (e.kind === 'view') {
        body.push(para(e.viewSql ?? '', undefined, mono));
        continue;
      }
      if (want('columns')) body.push(table(
        ['Name', 'Data type', 'Null', 'Key', 'Default', 'Classification', 'Definition'],
        e.attributes.map((a) => [
          a.name, formatType(a), a.nullable ? 'Yes' : 'No', [a.isPK ? 'PK' : '', fk.has(a.id) ? 'FK' : ''].filter(Boolean).join(', '),
          a.defaultValue ?? '', [...(a.tags ?? []), a.masking ? `mask: ${a.masking}` : ''].filter(Boolean).join(', '),
          [a.termId && term.has(a.termId) ? `[${term.get(a.termId)}]` : '', a.definition ?? ''].filter(Boolean).join(' '),
        ]),
        [1900, 1300, 600, 700, 1000, 1300, 2700],
      ));
      if (e.checks?.length && want('keys')) body.push(table(['Check constraint', 'Expression'], e.checks.map((c) => [c.name, c.expression]), [3000, 6500]));
      if (e.indexes.length && want('keys')) {
        body.push(table(
          ['Index', 'Unique', 'Kind', 'Columns', 'Filter'],
          e.indexes.map((ix) => [ix.name, ix.unique ? 'Yes' : 'No', ix.kind ?? '', ix.attributeIds.map((id) => e.attributes.find((a) => a.id === id)?.name ?? '?').join(', '), ix.where ?? '']),
          [2600, 800, 1100, 3000, 2000],
        ));
      }
      if (want('ddl') && m.kind === 'physical' && m.platform) {
        for (const line of tableDDL(m.platform, e, doc.domains).trimEnd().split('\n')) body.push(para(line, undefined, mono));
      }
    }
    if (m.relationships.length && want('relationships')) {
      body.push(para('Relationships', 'Heading2'));
      body.push(table(
        ['Name', 'Parent', 'Child', 'Type', 'Columns'],
        m.relationships.map((r) => {
          const parent = m.entities.find((e) => e.id === r.parentId);
          const child = m.entities.find((e) => e.id === r.childId);
          const cols = r.pairs.map((p) => `${child?.attributes.find((a) => a.id === p.childAttrId)?.name ?? '?'} -> ${parent?.attributes.find((a) => a.id === p.parentAttrId)?.name ?? '?'}`).join(', ');
          return [r.name, parent?.name ?? '?', child?.name ?? '?', r.type === 'non-identifying' ? `non-identifying, ${r.optional ? 'optional' : 'mandatory'}` : r.type, cols];
        }),
        [2400, 1700, 1700, 1700, 2000],
      ));
    }
  }
  if (doc.domains.length && want('domains')) {
    body.push(para('Domains', 'Heading1'));
    body.push(table(
      ['Name', 'Data type', 'Null', 'Default', 'Allowed values / rule', 'Definition'],
      doc.domains.map((dm) => [dm.name, formatType(dm), dm.nullable ? 'Yes' : 'No', dm.defaultValue ?? '', [dm.values?.join(', '), dm.rule].filter(Boolean).join('; '), dm.definition ?? '']),
      [1700, 1400, 600, 1100, 2000, 2700],
    ));
  }
  if (doc.glossary.length && want('glossary')) {
    body.push(para('Business Glossary', 'Heading1'));
    body.push(table(['Term', 'Definition', 'Synonyms', 'Steward'], doc.glossary.map((t) => [t.name, t.definition ?? '', t.synonyms ?? '', t.steward ?? '']), [2000, 4500, 1700, 1300]));
  }
  const ids = new Set(models.map((m) => m.id));
  const mappings = want('mappings') ? validMappings(doc).filter((mp) => ids.has(mp.sourceModelId) || ids.has(mp.targetModelId)) : [];
  if (mappings.length) {
    body.push(para('Source-to-Target Mappings', 'Heading1'));
    body.push(table(
      ['Target', 'Source', 'Transformation', 'Notes'],
      mappings.map((mp) => [
        nodeLabel(doc, { modelId: mp.targetModelId, entityId: mp.targetEntityId }, mp.targetAttrId),
        nodeLabel(doc, { modelId: mp.sourceModelId, entityId: mp.sourceEntityId }, mp.sourceAttrId),
        [mp.expression, mp.join ? `Join: ${mp.join}` : '', mp.filter ? `Filter: ${mp.filter}` : ''].filter(Boolean).join('\n'),
        [mp.notes, mp.assertion ? `Assertion: ${mp.assertion}` : ''].filter(Boolean).join('\n'),
      ]),
      [2500, 2500, 2700, 1800],
    ));
  }
  const processDiagrams = want('processes') ? processDiagramsInOrder(doc) : [];
  if (processDiagrams.length) {
    body.push(para('Process Diagrams', 'Heading1'));
    for (const d of processDiagrams) {
      body.push(para(d.name, 'Heading2'));
      if (d.documentation) body.push(para(d.documentation));
      body.push(para(`BPMN 2.0 · ${d.nodes.length} elements, ${d.flows.length} flows, ${d.pools.length} pools`, 'Subtle'));
      const rows = processActivities(doc, d);
      if (rows.length) {
        body.push(table(['Activity', 'Type', 'Pool / lane', 'Business process', 'Data (CRUD)'], rows.map((r) => [r.name, r.type, r.lane, r.process, r.data]), [2200, 1400, 1900, 1800, 2300]));
      }
    }
  }
  const documentXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    body.join('') +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>' +
    '</w:body></w:document>';
  return zip([
    {
      name: '[Content_Types].xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
    },
    {
      name: '_rels/.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    },
    {
      name: 'word/_rels/document.xml.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    },
    { name: 'word/document.xml', data: documentXml },
    { name: 'word/styles.xml', data: STYLES },
  ]);
}
