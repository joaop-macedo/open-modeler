# Modeler 0.3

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
  `python e2e/smoke.py` to `smoke4.py`, `python scripts/check_sql.py tests/out`.

## New in 0.3

| Area | What was added |
|---|---|
| Supertype / subtype | Subtype clusters (complete/incomplete, exclusive/inclusive, discriminator) with a diagram symbol and a Subtype tool. Physical generation as one table per entity, roll-up (one table + discriminator) or roll-down (one table per subtype) |
| Platforms | Google BigQuery, Amazon Redshift, Databricks (Delta Lake), Azure Synapse dedicated SQL pool: types, DDL, reverse engineering, ALTER scripts. Nine platforms in total, driven by one capability table (`DIALECT` in `src/core/ddl.ts`) |
| Notations | Barker and UML class style, next to IE and IDEF1X |
| Schema objects | Sequences, materialized views, functions, procedures, triggers, synonyms, grants and schemas as SQL statements, generated in dependency order and reverse engineered where statement ends are unambiguous |
| Storage | Free-text storage clause per table (partitioning, clustering, tablespace) |
| Compare | Views and check constraints are now compared, scripted and merged |
| Naming | Table prefix; name templates for primary keys, foreign keys and indexes; physical names translated back to business names when a logical model is generated |
| Validation | Every rule can be switched off or given another severity per document; identity and foreign-key support checked per platform; subtype rules |
| Layout | Circular and grid arrangements |
| Automation | `modeler run script.mjs model.dmj`: your own JavaScript against the model, with the engine's functions as API |

Team features (shared repository, check-in/out, roles, approvals, portal, SSO) are out of scope by decision: this is a single-user tool.

## New in 0.2

Conceptual models; entity roles for dimensional and Data Vault designs; check constraints; deployment hooks;
relationship inference; baselines; business glossary; classification tags; owner and steward; source-to-target
mappings with lineage and impact; validation fixes; global search; CSV, JSON Schema and dbt exports; command line.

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

## What is still missing

- **Live database connections and direct execution.** A browser page cannot open database connections; this needs a
  native helper and real servers to test against. Reverse engineering and drift checks work from DDL scripts.
- **Platforms:** DB2, Teradata and SAP HANA (no parser here to check their syntax against), Microsoft Fabric Warehouse.
- **Structures:** NoSQL and nested types (JSON, Avro, Parquet, MongoDB); slowly changing dimension handling; index
  types beyond unique / non-unique; structured partitioning and grants (free text only).
- **Imports and bridges:** JSON Schema, Avro, dbt, erwin, PowerDesigner, `.dm1`, XMI, OpenAPI, Protobuf; catalog connectors.
- **Dictionary:** reference values, user-defined types, business rules, attachments, class words.
- **Lineage and governance:** graphical lineage diagram, structured join/filter rules, data quality assertions,
  retention and masking policies as structured data, normalization analysis.
- **Other:** BPMN and CRUD matrices; in-app macro recorder; PDF/DOCX output and report templates; diagram annotations,
  manual line routing, force-directed layout.
- **Known limits:** procedures, functions and triggers are not imported from Oracle or MySQL scripts (their end cannot
  be determined; the importer says so). Roll-down drops foreign keys that pointed at the removed supertype and reports it.
  A drift check against a real database dump can show false differences for views and checks, because servers rewrite
  that SQL text.

## Verification status

- **Unit tests (81, vitest):** key propagation, type mapping, naming, generation, DDL, reverse engineering, compare,
  ALTER and merge, governance, exports, subtype strategies, schema objects, rule settings, layouts, file validation.
- **Round trip on all nine platforms:** model -> DDL -> reverse engineer -> compare reports no difference other than
  what the platform cannot express (for example indexes on BigQuery, foreign keys on Synapse).
- **SQL syntax:** 48 generated scripts parse in sqlglot for their dialect; PostgreSQL output also parses in pglast.
  Synapse is checked with the T-SQL grammar after removing `NOT ENFORCED`, which that grammar does not know; the
  keyword placement follows Microsoft's documentation.
- **Command line:** 19 checks on the built script, exit codes and scripting included.
- **Browser (Playwright, Chrome, `file://`, CSP on):** 42 workflow steps in four passes, zero console errors, zero
  network requests. Files written by the real 0.1 and 0.2 builds open in 0.3.
- **Performance (headless Chrome, software rendering):** 1,000 tables import + layout + render in about 0.55 s,
  pan and drag at about 60 fps.

Not verified: no script was executed against a live database on any platform. Oracle `ALTER TABLE ... MODIFY` and
the Synapse statements `RENAME OBJECT` and `sp_rename` are not understood by the parser used and are unchecked.
The Databricks table feature `delta.feature.allowColumnDefaults` and the BigQuery column option order come from
vendor documentation and memory, not from a run. The dbt `schema.yml` was not run through dbt. Not tested on
Windows, Edge or Firefox. Review generated SQL before running it.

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
  subtypes.ts                                               subtype clusters, roll-up and roll-down
  ddl.ts sqlimport.ts infer.ts compare.ts                   forward, reverse, inference, diff/ALTER/merge
  validate.ts governance.ts exporters.ts report.ts          rules and fixes, lineage and impact, exports
  layout.ts io.ts sample.ts                                 metrics/routing/auto layout, strict file parser
src/state/     store: immutable document (immer), undo/redo, autosave
src/ui/        React UI: canvas (SVG), explorer, editors, dialogs, governance
cli/           command line entry point
tests/ e2e/ scripts/    vitest suites, Playwright passes, CSP step, SQL checker, CLI test
```

File format: `.dmj`, JSON (`format: "modeler-dm"`, `version: 1`). Later versions add optional fields only; 0.1 and
0.2 files open unchanged. A newer file opened in an older version loses the new fields on save.

## 0.1 feature list

Logical and physical models; entities, attributes, primary and alternate keys, indexes, views; identifying,
non-identifying, many-to-many and recursive relationships with foreign key propagation, role names and unification;
IE and IDEF1X; naming standards; SQL Server, PostgreSQL, MySQL, Oracle, Snowflake; DDL generation; reverse
engineering from scripts; compare, ALTER script and merge; domains; submodels; validation; drag, marquee, snap,
pan/zoom, overview, auto layout, display levels; explorer and find; undo/redo, autosave, crash recovery; SVG, PNG
and HTML report export.
