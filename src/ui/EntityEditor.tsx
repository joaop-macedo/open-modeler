import { useMemo, useState } from 'react';
import { produce } from 'immer';
import type { Attribute, Entity, EntityRole, Id, IndexKind, Relationship } from '../core/types';
import { ENTITY_ROLES, INDEX_KINDS } from '../core/types';
import { convertType, parseType, typeNames } from '../core/datatypes';
import { INDEX_DESC, INDEX_FEATURES, tableDDL } from '../core/ddl';
import { addAuditColumns, applyDomainChecks, applyScd } from '../core/patterns';
import { newAttribute, replaceEntity } from '../core/model';
import { uid, uniqueName } from '../core/util';
import { activeModel, updateModel, useStore } from '../state/store';
import { Check, closeDialog, Field, Modal, NumInput, PropsEditor, Tabs, TagChips } from './common';

const COLORS = ['', '#dbe7f6', '#d9f2e3', '#fdecc8', '#fbdada', '#e7defa', '#d5f0f5', '#e5e7eb'];

type Tab = 'attrs' | 'keys' | 'general' | 'ddl';

export function EntityEditor({ id }: { id: Id }) {
  const model = useStore((s) => activeModel(s));
  const domains = useStore((s) => s.doc.domains);
  const tagDefs = useStore((s) => s.doc.tags);
  const glossary = useStore((s) => s.doc.glossary);
  const naming = useStore((s) => s.doc.naming);
  const propertyDefs = useStore((s) => s.doc.propertyDefs);
  const original = model.entities.find((e) => e.id === id);
  const [draft, setDraft] = useState<Entity | undefined>(original);
  const [tab, setTab] = useState<Tab>(original?.kind === 'view' ? 'general' : 'attrs');
  const [sel, setSel] = useState<Id | null>(original?.attributes[0]?.id ?? null);
  const [error, setError] = useState('');
  const physical = model.kind === 'physical';
  const words = physical ? { many: 'Columns', one: 'column' } : { many: 'Attributes', one: 'attribute' };

  // Foreign key attributes are driven by their relationship: type and nullability are locked.
  const fkOf = useMemo(() => {
    const map = new Map<Id, Relationship>();
    for (const r of model.relationships) if (r.childId === id) for (const p of r.pairs) map.set(p.childAttrId, r);
    return map;
  }, [model.relationships, id]);

  if (!draft || !original) return null;
  const view = draft.kind === 'view';
  const edit = (fn: (d: Entity) => void) => {
    setError('');
    setDraft((d) => d && produce(d, (x) => void fn(x)));
  };
  const editAttr = (attrId: Id, fn: (a: Attribute) => void) =>
    edit((d) => {
      const a = d.attributes.find((x) => x.id === attrId);
      if (a) fn(a);
    });

  const addAttr = () => {
    const a = newAttribute(draft, model);
    edit((d) => void d.attributes.push(a));
    setSel(a.id);
  };
  const move = (dir: -1 | 1) =>
    edit((d) => {
      const i = d.attributes.findIndex((a) => a.id === sel);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= d.attributes.length) return;
      [d.attributes[i], d.attributes[j]] = [d.attributes[j], d.attributes[i]];
    });
  const removeAttr = () => {
    if (!sel || fkOf.has(sel)) return;
    const i = draft.attributes.findIndex((a) => a.id === sel);
    edit((d) => {
      d.attributes = d.attributes.filter((a) => a.id !== sel);
      for (const ix of d.indexes) {
        ix.attributeIds = ix.attributeIds.filter((x) => x !== sel);
        if (ix.includeIds) ix.includeIds = ix.includeIds.filter((x) => x !== sel);
      }
      d.indexes = d.indexes.filter((ix) => ix.attributeIds.length > 0);
    });
    setSel(draft.attributes[i + 1]?.id ?? draft.attributes[i - 1]?.id ?? null);
  };

  const save = () => {
    const name = draft.name.trim();
    if (!name) return setError('Name is required.');
    const seen = new Set<string>();
    for (const a of draft.attributes) {
      const n = a.name.trim().toLowerCase();
      if (!n) return setError(`Every ${words.one} needs a name.`);
      if (seen.has(n)) return setError(`Duplicate ${words.one} name "${a.name}".`);
      seen.add(n);
      if (!a.dataType.trim()) return setError(`"${a.name}" needs a data type.`);
    }
    const checks = (draft.checks ?? []).filter((ck) => ck.expression.trim()).map((ck) => ({ ...ck, name: ck.name.trim() || `CK_${name}`, expression: ck.expression.trim() }));
    const clean: Entity = {
      ...draft,
      checks: checks.length ? checks : undefined,
      name,
      retention: draft.retention?.trim() || undefined,
      attributes: draft.attributes.map((a) => ({ ...a, name: a.name.trim(), dataType: a.dataType.trim().toUpperCase(), masking: a.masking?.trim() || undefined })),
      indexes: draft.indexes.map((ix) => ({
        ...ix,
        descIds: ix.descIds?.filter((x) => ix.attributeIds.includes(x)).length ? ix.descIds.filter((x) => ix.attributeIds.includes(x)) : undefined,
        where: ix.where?.trim() || undefined,
        includeIds: ix.includeIds?.filter((x) => !ix.attributeIds.includes(x)).length ? ix.includeIds.filter((x) => !ix.attributeIds.includes(x)) : undefined,
      })),
    };
    updateModel((m, d) => {
      replaceEntity(m, clean);
      applyDomainChecks(m, d.domains);
    });
    closeDialog();
  };

  const selected = draft.attributes.find((a) => a.id === sel);
  const feat = model.platform ? INDEX_FEATURES[model.platform] : undefined;
  const types = typeNames(model.platform);
  const tabs: [Tab, string][] = view
    ? [['general', 'General']]
    : [['attrs', words.many], ['keys', 'Keys & Indexes'], ['general', 'General']];
  if (physical) tabs.push(['ddl', 'DDL']);

  return (
    <Modal
      title={`${view ? 'View' : physical ? 'Table' : 'Entity'} Editor`}
      width={940}
      footer={
        <>
          <span className="error">{error}</span>
          <button onClick={closeDialog}>Cancel</button>
          <button className="primary" onClick={save} data-testid="entity-ok">OK</button>
        </>
      }
    >
      <div className="row">
        <Field label="Name" wide>
          <input data-autofocus value={draft.name} onChange={(e) => edit((d) => void (d.name = e.target.value))} maxLength={255} data-testid="entity-name" />
        </Field>
        {physical && (
          <Field label="Schema">
            <input value={draft.schema ?? ''} onChange={(e) => edit((d) => void (d.schema = e.target.value.trim() || undefined))} maxLength={255} />
          </Field>
        )}
      </div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'attrs' && (
        <>
          <div className="grid-toolbar">
            <button onClick={addAttr} data-testid="attr-add">+ Add {words.one}</button>
            <button onClick={removeAttr} disabled={!sel || fkOf.has(sel)} title={sel && fkOf.has(sel) ? 'Foreign keys are removed by deleting the relationship' : ''}>Delete</button>
            <button onClick={() => move(-1)} disabled={!sel}>↑</button>
            <button onClick={() => move(1)} disabled={!sel}>↓</button>
            <span className="muted">Type "varchar(50)" in Data type to set length in one go.</span>
          </div>
          <div className="grid-wrap">
            <table className="grid">
              <thead>
                <tr>
                  <th title="Primary key">PK</th>
                  <th>Name</th>
                  <th>Data type</th>
                  <th title="Length / precision">Len</th>
                  <th>Scale</th>
                  <th title="Allows NULL">Null</th>
                  {physical && <th title="Identity / auto increment">Ident</th>}
                  <th>Default</th>
                  <th>Domain</th>
                </tr>
              </thead>
              <tbody>
                {draft.attributes.map((a, i) => {
                  const rel = fkOf.get(a.id);
                  const locked = !!rel;
                  const bound = !!a.domainId;
                  const who = a.name || `row ${i + 1}`;
                  return (
                    <tr key={a.id} className={a.id === sel ? 'sel' : ''} onFocus={() => setSel(a.id)} onClick={() => setSel(a.id)}>
                      <td className="c">
                        <input
                          type="checkbox" checked={a.isPK} disabled={rel?.type === 'identifying'} aria-label={`Primary key: ${who}`}
                          onChange={(e) => editAttr(a.id, (x) => {
                            x.isPK = e.target.checked;
                            if (x.isPK) x.nullable = false;
                          })}
                        />
                      </td>
                      <td>
                        <div className="name-cell">
                          <input value={a.name} maxLength={255} aria-label={`Name, row ${i + 1}`} onChange={(e) => editAttr(a.id, (x) => void (x.name = e.target.value))} />
                          {rel && <span className="tag" title={`Foreign key of relationship ${rel.name}`}>FK</span>}
                        </div>
                      </td>
                      <td>
                        <input
                          list="type-names" value={a.dataType} disabled={locked || bound} maxLength={128} aria-label={`Data type: ${who}`}
                          onChange={(e) => editAttr(a.id, (x) => void (x.dataType = e.target.value))}
                          onBlur={(e) => {
                            if (!e.target.value.includes('(')) return;
                            const t = parseType(e.target.value);
                            editAttr(a.id, (x) => {
                              x.dataType = t.dataType;
                              x.length = t.length;
                              x.scale = t.scale;
                            });
                          }}
                        />
                      </td>
                      <td><NumInput className="num" value={a.length} disabled={locked || bound} min={-1} title="-1 = MAX" label={`Length or precision: ${who}`} onChange={(v) => editAttr(a.id, (x) => void (x.length = v))} /></td>
                      <td><NumInput className="num" value={a.scale} disabled={locked || bound} label={`Scale: ${who}`} onChange={(v) => editAttr(a.id, (x) => void (x.scale = v))} /></td>
                      <td className="c">
                        <input type="checkbox" checked={a.nullable} disabled={locked || a.isPK} aria-label={`Allows NULL: ${who}`} onChange={(e) => editAttr(a.id, (x) => void (x.nullable = e.target.checked))} />
                      </td>
                      {physical && (
                        <td className="c">
                          <input type="checkbox" checked={!!a.identity} disabled={locked} aria-label={`Identity: ${who}`} onChange={(e) => editAttr(a.id, (x) => void (x.identity = e.target.checked || undefined))} />
                        </td>
                      )}
                      <td><input value={a.defaultValue ?? ''} maxLength={4000} aria-label={`Default: ${who}`} onChange={(e) => editAttr(a.id, (x) => void (x.defaultValue = e.target.value || undefined))} /></td>
                      <td>
                        <select
                          value={a.domainId ?? ''} disabled={locked} aria-label={`Domain: ${who}`}
                          onChange={(e) => editAttr(a.id, (x) => {
                            const d = domains.find((dm) => dm.id === e.target.value);
                            x.domainId = d?.id;
                            if (!d) return;
                            const t = convertType(d, undefined, model.platform);
                            x.dataType = t.dataType;
                            x.length = t.length;
                            x.scale = t.scale;
                            if (!x.isPK) x.nullable = d.nullable;
                            x.defaultValue = d.defaultValue;
                          })}
                        >
                          <option value="">—</option>
                          {domains.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
                {!draft.attributes.length && (
                  <tr><td colSpan={physical ? 9 : 8} className="muted pad">No {words.many.toLowerCase()} yet. Click "+ Add {words.one}".</td></tr>
                )}
              </tbody>
            </table>
            <datalist id="type-names">{types.map((t) => <option key={t} value={t} />)}</datalist>
          </div>
          <div className="row top">
            <Field label={selected ? `Definition of ${selected.name || words.one}` : 'Definition'} wide>
              <textarea
                rows={3} disabled={!selected} value={selected?.definition ?? ''} maxLength={100000}
                onChange={(e) => selected && editAttr(selected.id, (x) => void (x.definition = e.target.value || undefined))}
              />
            </Field>
            <div className="field" style={{ width: 330 }}>
              <span>Business term</span>
              <select aria-label="Business term" disabled={!selected} value={selected?.termId ?? ''} onChange={(e) => selected && editAttr(selected.id, (x) => void (x.termId = e.target.value || undefined))}>
                <option value="">—</option>
                {glossary.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <span>Classification</span>
              <TagChips all={tagDefs} value={selected?.tags} disabled={!selected} onChange={(tags) => selected && editAttr(selected.id, (x) => void (x.tags = tags))} />
              <span>Masking rule</span>
              <input
                disabled={!selected} list="masking-rules" value={selected?.masking ?? ''} maxLength={255} placeholder="e.g. hash, partial, redact" data-testid="attr-masking"
                onChange={(e) => selected && editAttr(selected.id, (x) => void (x.masking = e.target.value || undefined))}
              />
              <datalist id="masking-rules">{['hash', 'partial', 'redact', 'tokenize', 'nullify', 'shuffle'].map((m) => <option key={m} value={m} />)}</datalist>
            </div>
          </div>
          <details>
            <summary>Properties of {selected?.name || words.one}</summary>
            {selected && <PropsEditor key={selected.id} defs={propertyDefs} applies="attribute" value={selected.props} onChange={(props) => editAttr(selected.id, (x) => void (x.props = props))} />}
          </details>
        </>
      )}

      {tab === 'keys' && (
        <>
          <div className="row">
            <Field label="Primary key">
              <input readOnly value={draft.attributes.filter((a) => a.isPK).map((a) => a.name).join(', ') || '(none)'} />
            </Field>
            {physical && (
              <Field label="PK constraint name">
                <input value={draft.pkName ?? ''} placeholder={`PK_${draft.name}`} maxLength={255} onChange={(e) => edit((d) => void (d.pkName = e.target.value.trim() || undefined))} />
              </Field>
            )}
          </div>
          <div className="grid-toolbar">
            <button
              disabled={!draft.attributes.length}
              onClick={() => edit((d) => void d.indexes.push({
                id: uid(),
                name: uniqueName(physical ? `IX_${d.name}` : `AK ${d.name}`, d.indexes.map((x) => x.name), '_'),
                unique: !physical,
                attributeIds: [d.attributes[0].id],
              }))}
            >
              + Add {physical ? 'index' : 'alternate key'}
            </button>
          </div>
          {draft.indexes.map((ix) => (
            <div className="index-card" key={ix.id}>
              <div className="row">
                <Field label="Name" wide>
                  <input value={ix.name} maxLength={255} onChange={(e) => edit((d) => void (d.indexes.find((x) => x.id === ix.id)!.name = e.target.value))} />
                </Field>
                <Check label="Unique" checked={ix.unique} onChange={(v) => edit((d) => void (d.indexes.find((x) => x.id === ix.id)!.unique = v))} />
                {physical && (
                  <Field label="Kind">
                    <select
                      value={ix.kind ?? ''} data-testid="index-kind"
                      onChange={(e) => edit((d) => void (d.indexes.find((x) => x.id === ix.id)!.kind = (e.target.value || undefined) as IndexKind | undefined))}
                    >
                      <option value="">Default (B-tree)</option>
                      {INDEX_KINDS.map((k) => (
                        <option key={k.id} value={k.id}>{k.label}{feat?.kinds.includes(k.id) ? '' : ` (not on ${model.platform})`}</option>
                      ))}
                    </select>
                  </Field>
                )}
                <button onClick={() => edit((d) => void (d.indexes = d.indexes.filter((x) => x.id !== ix.id)))}>Delete</button>
              </div>
              {physical && (
                <Field label={`Filter: WHERE condition of a partial index${feat?.where ? '' : ` (not supported on ${model.platform})`}`} wide>
                  <input className="mono" value={ix.where ?? ''} maxLength={4000} placeholder="e.g. IS_ACTIVE = 1" data-testid="index-where" onChange={(e) => edit((d) => void (d.indexes.find((x) => x.id === ix.id)!.where = e.target.value || undefined))} />
                </Field>
              )}
              <div className="chips">
                {draft.attributes.map((a) => {
                  const pos = ix.attributeIds.indexOf(a.id);
                  return (
                    <button
                      key={a.id} className={pos >= 0 ? 'chip on' : 'chip'}
                      onClick={() => edit((d) => {
                        const target = d.indexes.find((x) => x.id === ix.id)!;
                        if (pos >= 0) {
                          if (target.attributeIds.length > 1) target.attributeIds.splice(pos, 1);
                        } else target.attributeIds.push(a.id);
                      })}
                    >
                      {pos >= 0 ? `${pos + 1}. ` : ''}{a.name}
                    </button>
                  );
                })}
              </div>
              {physical && model.platform && INDEX_DESC.has(model.platform) && (
                <div className="chips">
                  <span className="muted">Sort order:</span>
                  {ix.attributeIds.map((aid) => {
                    const desc = ix.descIds?.includes(aid) ?? false;
                    return (
                      <button
                        key={aid} className={desc ? 'chip on' : 'chip'} aria-pressed={desc} data-testid="index-desc"
                        onClick={() => edit((d) => {
                          const target = d.indexes.find((x) => x.id === ix.id)!;
                          const next = desc ? (target.descIds ?? []).filter((x) => x !== aid) : [...(target.descIds ?? []), aid];
                          target.descIds = next.length ? next : undefined;
                        })}
                      >
                        {draft.attributes.find((a) => a.id === aid)?.name} {desc ? 'DESC' : 'ASC'}
                      </button>
                    );
                  })}
                </div>
              )}
              {physical && feat?.include && (!ix.kind || ix.kind === 'gist' || !feat.kinds.includes(ix.kind)) && (
                <div className="chips">
                  <span className="muted">Included (non-key) columns:</span>
                  {draft.attributes.filter((a) => !ix.attributeIds.includes(a.id)).map((a) => {
                    const on = ix.includeIds?.includes(a.id) ?? false;
                    return (
                      <button
                        key={a.id} className={on ? 'chip on' : 'chip'} aria-pressed={on} data-testid="index-include"
                        onClick={() => edit((d) => {
                          const target = d.indexes.find((x) => x.id === ix.id)!;
                          const next = on ? (target.includeIds ?? []).filter((x) => x !== a.id) : [...(target.includeIds ?? []), a.id];
                          target.includeIds = next.length ? next : undefined;
                        })}
                      >
                        {a.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          {!draft.indexes.length && <p className="muted">No {physical ? 'indexes' : 'alternate keys'} defined.</p>}
          <div className="grid-toolbar">
            <button
              data-testid="check-add"
              onClick={() => edit((d) => {
                d.checks = [...(d.checks ?? []), { id: uid(), name: uniqueName(`CK_${d.name}`, (d.checks ?? []).map((x) => x.name), '_'), expression: '' }];
              })}
            >
              + Add check constraint
            </button>
          </div>
          {(draft.checks ?? []).map((ck) => (
            <div className="row" key={ck.id}>
              <Field label="Check name">
                <input value={ck.name} maxLength={255} onChange={(e) => edit((d) => void (d.checks!.find((x) => x.id === ck.id)!.name = e.target.value))} />
              </Field>
              <Field label="Expression (SQL condition)" wide>
                <input className="mono" value={ck.expression} maxLength={8000} placeholder="e.g. QTY > 0" data-testid="check-expr" onChange={(e) => edit((d) => void (d.checks!.find((x) => x.id === ck.id)!.expression = e.target.value))} />
              </Field>
              <button onClick={() => edit((d) => void (d.checks = d.checks!.filter((x) => x.id !== ck.id)))}>Delete</button>
            </div>
          ))}
        </>
      )}

      {tab === 'general' && (
        <>
          {view && (
            <Field label="View SQL (SELECT statement)" wide>
              <textarea rows={8} className="mono" value={draft.viewSql ?? ''} maxLength={1000000} onChange={(e) => edit((d) => void (d.viewSql = e.target.value))} />
            </Field>
          )}
          <Field label="Definition" wide>
            <textarea rows={4} value={draft.definition ?? ''} maxLength={100000} onChange={(e) => edit((d) => void (d.definition = e.target.value || undefined))} />
          </Field>
          <Field label="Notes" wide>
            <textarea rows={3} value={draft.note ?? ''} maxLength={100000} onChange={(e) => edit((d) => void (d.note = e.target.value || undefined))} />
          </Field>
          {!view && (
            <div className="row">
              <Field label="Design role">
                <select value={draft.role ?? ''} onChange={(e) => edit((d) => void (d.role = (e.target.value || undefined) as EntityRole | undefined))} data-testid="entity-role">
                  <option value="">(none)</option>
                  {['Dimensional', 'Data Vault', 'Other'].map((g) => (
                    <optgroup key={g} label={g}>
                      {ENTITY_ROLES.filter((r) => r.group === g).map((r) => <option key={r.role} value={r.role}>{r.label}</option>)}
                    </optgroup>
                  ))}
                </select>
              </Field>
              <Field label="Business term">
                <select value={draft.termId ?? ''} onChange={(e) => edit((d) => void (d.termId = e.target.value || undefined))}>
                  <option value="">—</option>
                  {glossary.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </Field>
              <Field label="Data owner" wide>
                <input value={draft.owner ?? ''} maxLength={255} data-testid="entity-owner" onChange={(e) => edit((d) => void (d.owner = e.target.value || undefined))} />
              </Field>
              <Field label="Data steward" wide>
                <input value={draft.steward ?? ''} maxLength={255} onChange={(e) => edit((d) => void (d.steward = e.target.value || undefined))} />
              </Field>
            </div>
          )}
          <div className="field">
            <span>Classification</span>
            <TagChips all={tagDefs} value={draft.tags} onChange={(tags) => edit((d) => void (d.tags = tags))} />
          </div>
          {!view && (
            <div className="row">
              <Field label="Slowly changing dimension">
                <select value={draft.scd ?? ''} data-testid="entity-scd" onChange={(e) => edit((d) => void (d.scd = e.target.value === '1' ? 1 : e.target.value === '2' ? 2 : undefined))}>
                  <option value="">Not a slowly changing dimension</option>
                  <option value="1">Type 1: overwrite</option>
                  <option value="2">Type 2: keep history</option>
                </select>
              </Field>
              <button
                disabled={!draft.scd} data-testid="entity-scd-apply" title="Adds the columns this SCD type needs, named by the naming standards"
                onClick={() => edit((d) => void applyScd(model, d, d.scd!, naming))}
              >
                Add SCD columns
              </button>
              <button onClick={() => edit((d) => void addAuditColumns(model, d, naming))} data-testid="entity-audit">Add audit columns</button>
              <Field label="Retention" wide>
                <input value={draft.retention ?? ''} maxLength={255} placeholder="e.g. 7 years after account closure" data-testid="entity-retention" onChange={(e) => edit((d) => void (d.retention = e.target.value || undefined))} />
              </Field>
            </div>
          )}
          <div className="field">
            <span>Properties</span>
            <PropsEditor defs={propertyDefs} applies="entity" value={draft.props} onChange={(props) => edit((d) => void (d.props = props))} />
          </div>
          {physical && !view && (
            <Field label="Storage clause (after the column list: partitioning, clustering, tablespace...)" wide>
              <input className="mono" value={draft.storage ?? ''} maxLength={8000} placeholder="e.g. PARTITION BY DATE(created_at)" data-testid="entity-storage" onChange={(e) => edit((d) => void (d.storage = e.target.value || undefined))} />
            </Field>
          )}
          <div className="field">
            <span>Header color</span>
            <div className="swatches">
              {COLORS.map((c) => (
                <button
                  key={c || 'default'} title={c || 'Default'} aria-label={c || 'Default color'}
                  className={(draft.color ?? '') === c ? 'swatch on' : 'swatch'}
                  style={{ background: c || '#ffffff' }}
                  onClick={() => edit((d) => void (d.color = c || undefined))}
                />
              ))}
            </div>
          </div>
        </>
      )}

      {tab === 'ddl' && model.platform && <pre className="code" data-testid="entity-ddl">{tableDDL(model.platform, draft, domains)}</pre>}
    </Modal>
  );
}
