# Modeler 0.2

A data modeling tool in the style of ER/Studio Data Architect: conceptual, logical and physical models, forward
and reverse engineering, compare and merge, plus governance (glossary, classification, stewardship, lineage).
The app is one self-contained HTML file. No server, no install, no network. The same engine ships as a
command line for CI/CD.

Functionally modeled on ER/Studio DA workflows. It does not reuse ER/Studio's branding, icons, screen design
or its `.dm1` file format.

## Run

- **App:** open `dist/index.html` (shipped as `Modeler.html`) in Chrome or Edge.
- **Command line:** `node dist-cli/modeler.mjs help` (shipped as `modeler.mjs`; needs Node 18+, no other dependency).
- **Develop:** `npm install`, `npm run dev`. **Verify:** `npm test`, `npm run build`, `bash scripts/test_cli.sh`,
  `python e2e/smoke.py && python e2e/smoke2.py && python e2e/smoke3.py`, `python scripts/check_sql.py tests/out`.

## New in 0.2

| Area | What was added |
|---|---|
| Model tiers | Conceptual models; conceptual -> logical -> physical generation, one logical to many physical |
| Dimensional / Data Vault | Entity roles (fact, dimension, bridge, hub, link, satellite, reference, staging) with diagram badge and structure rules |
| Constraints | Check constraints: edited, generated, reverse engineered (not on Snowflake, which has none) |
| Deployment | Pre- and post-deployment SQL hooks per physical model |
| Reverse engineering | Relationship inference from column names when a script declares no foreign keys |
| Baselines | Frozen snapshots of a model; Compare diffs the live model against any baseline, renames included |
| Business glossary | Terms with definition, synonyms, hierarchy, steward; bound to entities and attributes; usage list |
| Classification | Tag catalogue (PII, PHI, PCI, ...) with colours; markers on the diagram; in search, report and exports |
| Stewardship | Data owner and steward per entity; rule: classified data needs an owner |
| Lineage | Source-to-target mappings with transformation text; lineage and impact view across models, any depth; where-used |
| Validation | Unindexed foreign keys with one-click fix, circular dependencies, identifiers that need quoting, role rules |
| Search | One search across all models: names, definitions, tags, business terms |
| Exports | Data dictionary CSV, mapping specification CSV, JSON Schema, dbt `schema.yml` |
| CI/CD | `modeler` command line: `validate`, `ddl`, `diff`, `drift`, `import`, `export`, with exit codes for pipelines |

Everything from 0.1 is unchanged: see the feature list at the end.

## Command line

```
modeler validate model.dmj --fail-on warning          # exit 2 when the model has problems
modeler ddl model.dmj --model Warehouse --out ddl.sql
modeler drift model.dmj --model Warehouse --ddl dump.sql --sql   # exit 2 + ALTER script when the database drifted
modeler diff main.dmj branch.dmj --model Warehouse    # review a pull request
modeler import dump.sql --platform postgres --infer --out reverse.dmj
modeler export model.dmj --format dbt --model Warehouse --out schema.yml
```

Model files are plain, deterministic JSON, so they diff and merge in git.

## Requirement coverage

Status of the nine requirement areas. "Needs a server" means it cannot be built inside an offline single-file
app and belongs to a separate backend phase.

| # | Area | Done | Not done |
|---|---|---|---|
| 1 | Modeling and diagram engine | Three tiers, IE and IDEF1X, core relational constructs, M:N resolution, views, indexes, PK/FK/unique/check/default, roles for dimensional and Data Vault, submodels, display levels, hierarchical layout, overview, colours, 5,000-table performance | Barker and UML notations; supertype/subtype; SCD handling; triggers, procedures, sequences, tablespaces, partitioning, synonyms, grants; materialized views; index types beyond unique/non-unique; NoSQL and nested structures; DB2, Teradata, HANA, BigQuery, Redshift, Databricks, Synapse; other layout styles; manual line routing; annotations |
| 2 | Forward / reverse / compare | DDL with object selection, dependency order, drops, quoting, hooks; reverse from DDL with FK inference; model-to-model, model-to-DDL and model-to-baseline compare; per-change selection; ALTER script; merge | Live database connections and direct execution (needs a server or native shell); JSON/Avro/dbt import; constraint naming templates; storage clauses; views and check constraints in Compare |
| 3 | Data dictionary and naming | Domains with propagation; abbreviation dictionary, casing, separator, length limit; reserved-word and identifier validation | Reference values, user-defined types, business rules, attachments; domain check constraints; class words, prefixes and suffixes; physical-to-logical name translation |
| 4 | Lineage and impact | Entity- and column-level mappings with transformation text; lineage across models; where-used; STM export to CSV | Graphical lineage diagram; join/filter/aggregation as structured fields; data quality assertions |
| 5 | Governance and quality | Glossary with bindings; classification tags with diagram overlay; owner and steward; validation with severities and one automatic fix | Formulas on terms; retention and masking policies as structured data; accountability directory; user-configurable rule sets; normalization analysis |
| 6 | Repository and DevOps | Git-friendly file format; command line for DDL, drift and lint; local baselines with diff | Multi-user repository, check-in/out, locking, RBAC, approvals, REST/GraphQL API, web portal (all need a server) |
| 7 | Business architecture | — | BPMN, CRUD matrices |
| 8 | Extensibility and reporting | HTML report, CSV dictionary, SVG and PNG diagrams, JSON Schema and dbt export | Scripting API and macros; erwin, PowerDesigner, `.dm1`, XMI, OpenAPI, Avro, Protobuf bridges; catalog connectors; PDF/DOCX; report templates |
| 9 | Non-functional | 5,000 entities usable; global search; no network, strict CSP, validated input | SSO, audit log, encryption at rest, SaaS and container deployment (need a server) |

## Verification status

- **Unit tests (57, vitest):** everything from 0.1 plus conceptual derivation, check constraints on all five platforms
  (generate, reverse engineer, compare), hooks, inference, validation fixes, lineage and impact, baselines,
  exporters including CSV formula-injection escaping, and file compatibility with hostile governance content.
- **Round trip per platform:** model -> DDL -> reverse engineer -> compare reports zero differences on all five.
- **SQL syntax:** 17 generated scripts parse in sqlglot for their dialect; PostgreSQL output also parses in pglast.
- **Command line:** 16 checks on the built script, exit codes included.
- **Browser (Playwright, Chrome, `file://`, CSP on):** 32 workflow steps in three passes, zero console errors, zero
  network requests. A file written by the real 0.1 build opens in 0.2.
- **Performance (headless Chrome, software rendering):** 1,000 tables import + layout + render in about 0.5 s,
  pan and drag at about 60 fps.

Not verified: no script was executed against a live database server. Oracle `ALTER TABLE ... MODIFY` is not
understood by sqlglot, so that statement shape is unchecked. The dbt `schema.yml` was not run through dbt.
Not tested on Windows, Edge or Firefox. Review generated SQL before running it.

## Security

- No network: the built app carries a Content-Security-Policy with `default-src 'none'`, `connect-src 'none'` and a
  hash-pinned script. No `eval`, no remote assets, no telemetry. The command line only reads and writes local files.
- Model files are untrusted input: parsed field by field, unknown properties dropped, sizes capped, references
  checked, colours restricted to `#rrggbb`.
- Reports and SVG output HTML-escape all model content. CSV exports neutralise spreadsheet formulas.
- Default values, check expressions, view SQL and deployment hooks go into DDL as written. A model file from someone
  else can therefore carry arbitrary SQL: read scripts before running them.
- Classification tags document sensitivity; they do not enforce it. The tool stores metadata, never row data.
- Three runtime dependencies in the app (react, react-dom, immer); none in the command line.

## Code layout

```
src/core/      pure TypeScript, no DOM, unit-tested; shared by the app and the command line
  types.ts model.ts datatypes.ts naming.ts physical.ts      document model, key propagation, types, derivation
  ddl.ts sqlimport.ts infer.ts compare.ts                   forward, reverse, inference, diff/ALTER/merge
  validate.ts governance.ts exporters.ts report.ts          rules and fixes, lineage and impact, exports
  layout.ts io.ts sample.ts                                 metrics/routing/auto layout, strict file parser
src/state/     store: immutable document (immer), undo/redo, autosave
src/ui/        React UI: canvas (SVG), explorer, editors, dialogs, governance
cli/           command line entry point
tests/ e2e/ scripts/    vitest suites, Playwright passes, CSP step, SQL checker, CLI test
```

File format: `.dmj`, JSON (`format: "modeler-dm"`, `version: 1`). 0.2 adds optional fields only; 0.1 files open
unchanged. A 0.2 file opened in 0.1 loses the new fields on save.

## 0.1 feature list

Logical and physical models; entities, attributes, primary and alternate keys, indexes, views; identifying,
non-identifying, many-to-many and recursive relationships with foreign key propagation, role names and unification;
IE and IDEF1X; naming standards; SQL Server, PostgreSQL, MySQL, Oracle, Snowflake; DDL generation; reverse
engineering from scripts; compare, ALTER script and merge; domains; submodels; validation; drag, marquee, snap,
pan/zoom, overview, auto layout, display levels; explorer and find; undo/redo, autosave, crash recovery; SVG, PNG
and HTML report export.
