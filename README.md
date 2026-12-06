# Modeler 1.0

A data modeling tool in the style of ER/Studio Data Architect: conceptual, logical and physical models, forward
and reverse engineering, compare and merge, plus governance (glossary, classification, stewardship, lineage).
The app is one self-contained HTML file. No server, no install, no network. The same engine ships as a
command line for CI/CD.

Functionally modeled on ER/Studio DA workflows. It does not reuse ER/Studio's branding, icons, screen design
or its `.dm1` file format.

## Run

- **App:** open `dist/index.html` (shipped as `Modeler.html`) in Chrome or Edge.
- **Command line:** `node dist-cli/modeler.mjs help` (shipped as `modeler.mjs`; needs Node 18+, no other dependency).
  The live PostgreSQL commands also need the driver: `npm install pg` in the folder that holds `modeler.mjs`.
- **Develop:** `npm install`, `npm run dev`. **Verify:** `npm test`, `npm run build`, `bash scripts/test_cli.sh`,
  `python e2e/smoke.py` to `smoke6.py`, `python e2e/perf.py [tables]`, `python scripts/check_sql.py tests/out`,
  `python scripts/check_exports.py tests/out`, `node scripts/check_mongo.mjs tests/out/warehouse.mongodb.js`.
  `python scripts/make_parquet_fixtures.py` rewrites the Parquet test files (needs pyarrow and duckdb).

## New in 1.0

| Area | What was added |
|---|---|
| Platform | Apache Hive (Hive 3): types, DDL with informational keys (`DISABLE NOVALIDATE`), reverse engineering, ALTER scripts (`ADD COLUMNS`, `CHANGE COLUMN`; Hive has no `DROP COLUMN`, the script says how to use `REPLACE COLUMNS`). 14 platforms |
| Security | Security roles per physical model with SELECT / INSERT / UPDATE / DELETE per table or view, written as `CREATE ROLE` and `GRANT` in each platform's syntax (BigQuery: IAM note; Databricks: groups, `MODIFY`) |
| Dictionary | Domains with a validation rule (`VALUE > 0`) and reference values, generated as column checks or as a database type (PostgreSQL `CREATE DOMAIN`, SQL Server alias type); property definitions (text, number, date, yes/no, list; required or not; entity, attribute or both) checked by validation and offered as typed fields in the editors |
| Bulk work | Bulk editor for columns (type, domain, nullability across tables); find and replace in names, definitions and notes (whole word, case, all models); the data dictionary CSV now round-trips: export, edit in Excel, import back |
| Diagram | Business data objects (named frames around a set of entities); copy, cut, paste across models with type conversion; align and distribute; zoom to selection; JPEG export; print the diagram only (Ctrl+P); toolbar DDL button and F9 |
| Indexes | Descending key columns on SQL Server, PostgreSQL, MySQL, Oracle and Db2, compared and reverse engineered |
| Formats in | Apache Parquet (the schema is read from the file footer only, any file size), DBML (dbdiagram.io), OpenAPI and JSON Schema written in YAML |
| Formats out | DBML, W3C XML Schema (keys and references as `xs:key` / `xs:keyref`), OWL 2 ontology in Turtle |
| MongoDB | Relationships can embed the child in the parent document: the validator nests it as a subdocument or an array of subdocuments instead of a separate collection |
| Reports | Report builder: choose the models, the sections (diagram, columns, keys, relationships, governance, DDL per table, domains, glossary, mappings) and the title, for HTML and Word |
| Speed | 5,000 tables: reverse engineering 4.8 s -> 1.4 s in the app; data dictionary CSV import 29 s -> 0.9 s; generate model 2.4 s -> 0.5 s; validation 0.75 s -> 0.11 s; dragging reuses box layouts and a faster router |
| Accessibility | The main screen and 28 dialogs and tabs pass axe-core's WCAG 2.1 A/AA rules: labelled grid inputs, tab roles, contrast |

## New in 0.4

| Area | What was added |
|---|---|
| Platforms | Microsoft Fabric Warehouse, Teradata, IBM Db2 (LUW), SAP HANA: types, DDL, reverse engineering, ALTER scripts. 13 platforms |
| Live PostgreSQL (command line) | `db-import` reads a live schema from the system catalogs; `db-drift` compares it with a model; `db-apply` makes the database match the model in one transaction (dry run unless `--yes`, refuses to drop tables or columns unless `--allow-drop`, re-reads the schema afterwards). Connection from `MODELER_DB_URL` or the PG* variables |
| Compare | Understands what servers do to SQL text (casts, parentheses, `= ANY (ARRAY[...])` for `IN`, type synonyms), so a live database compares clean. Views that depend on a changed column or on other views are dropped and recreated in order on PostgreSQL and Redshift |
| Indexes | Kinds (clustered, columnstore, hash, GIN, GiST, BRIN, bitmap, full text), filtered/partial indexes, included columns. Each platform writes only what it supports; validation says what is left out |
| Importer | Oracle scripts with `/` block terminators and MySQL scripts with `DELIMITER` now import procedures, functions, triggers and packages |
| Schema formats | Import JSON Schema, OpenAPI/Swagger (JSON), Avro, Protocol Buffers and dbt `manifest.json` (tests become keys and foreign keys, model dependencies become lineage). Export Avro schemas and MongoDB `$jsonSchema` validators |
| Dictionary | Reference values on domains, generated as `CHECK ... IN (...)`; user-defined properties on entities and attributes; masking rule per attribute; retention per entity; class words |
| Patterns | Slowly changing dimension type 1 and 2 columns; audit columns. From the table editor or the Model menu, for every selected table |
| Validation | Repeating groups (first normal form), missing class word, classified personal data without a masking rule, unsupported index options |
| Mappings | Join, filter and assertion per mapping, in the report, Word and CSV exports |
| Lineage | Graphical lineage diagram (Governance > Lineage Diagram, F6): whole document or one entity, click to navigate, save as SVG |
| Business alignment | Business processes and a CRUD matrix per model, with findings (data never created, never read, never used) and CSV export |
| Diagram | Text notes (N), drag a relationship line to move its middle segment, force-directed layout |
| Reports | Data dictionary as Word (.docx). The HTML report prints to PDF: one model per page run, repeated table headers |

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
modeler import openapi.yaml --out api.dmj              # also .json, .avsc, .proto, .dbml, dbt manifest.json; format guessed
modeler import events.parquet --out lake.dmj           # reads only the footer of the Parquet file
modeler export model.dmj --format docx --out dictionary.docx   # also avro, mongodb, crud, html, csv, stm
modeler export model.dmj --format dbml --model Warehouse       # also xsd, owl
export MODELER_DB_URL=postgres://me@db:5432/sales     # keeps the password out of the command line
modeler db-drift model.dmj --model Warehouse --schema public --sql
modeler db-apply model.dmj --model Warehouse --yes     # add --allow-drop to permit dropping tables or columns
```

Model files are plain, deterministic JSON, so they diff and merge in git.

## What is still missing

- **BPMN process diagrams.** They belong to ER/Studio Business Architect, a separate product, not to Data Architect
  Professional. Processes exist as CRUD matrix rows.
- **Live connections other than PostgreSQL, and any live connection from the app.** A browser page cannot open
  database connections, so live work runs in the command line. Other engines need their own catalog readers and
  real servers to test against; none were available.
- **Catalog connectors** (Purview, Collibra, Alation, Unity Catalog) and **bridges** (erwin, PowerDesigner, ER/Studio
  `.dm1`, XMI): no accounts, specifications or sample files to build and test against.
- **Team features** (shared repository, check-in/out, approvals): out of scope by decision; this is a single-user tool.
- **In-app macro recorder.** The page's security policy forbids running code typed into it; automation runs through
  `modeler run script.mjs`.
- **Known limits:** manual routing moves the middle segment of a line only; there are no free waypoints.
  Force-directed layout falls back to the hierarchical layout above 400 entities. JSON Schema references to other
  files and Protobuf imports of other files are not followed. dbt columns without `data_type` are typed as text.
  Parquet structures, lists and repeated fields become child entities and maps become JSON columns; Parquet INT96
  timestamps are read as DATETIME (the import says so). DBML `TablePartial` and `Records` blocks are skipped with a
  note; many-to-many DBML references need an associative table. Hive: the primary key in `CREATE TABLE` is unnamed
  (Hive's grammar), so an ALTER script cannot drop it by name. 5,000-table diagrams pan at about 45 frames per
  second and drag at about 39 in headless Chrome with software rendering; 1,000 tables stay at 60.

## Verification status

- **Unit tests (197, vitest):** key propagation, type mapping, naming, generation, DDL, reverse engineering, compare,
  ALTER and merge, governance, exports, subtypes, schema objects, rules, layouts, file validation, every schema
  import, and for 1.0: descending keys, domain rules and database types, property definitions, roles on every
  platform, business data objects, copy/paste, find and replace, the CSV round trip, Parquet, DBML, YAML, XSD, OWL,
  MongoDB containment, Hive, report options.
- **Property-based tests (fast-check, fixed seed):** 100 random models per platform, 14 platforms: model -> DDL ->
  reverse engineer -> compare finds no difference, and an ALTER script can be written both ways. Random documents
  survive save -> load -> save; DBML export -> import and CSV export -> import change nothing. Fuzzing: the SQL
  importer (every platform), the model file parser, all schema importers, the CSV reader and the Parquet footer
  reader get random and damaged input (300 to 1,000 cases each) and only ever return or throw a plain error, fast.
- **Parquet against reference readers:** three files written by pyarrow (nested lists, structs, maps, decimals,
  every timestamp unit, UUID, FLOAT16, JSON, INT96); every footer element the reader decodes equals what DuckDB
  reports, and every leaf column's levels equal pyarrow's.
- **Real PostgreSQL engine (9 of the 197 tests):** PGlite (PostgreSQL 19.0 in WebAssembly). Generated DDL runs,
  checks are enforced, a generated trigger fires, the catalog reads back clean, domains and grants are created, an
  ALTER script on a table with data leaves zero differences. The `pg` driver reads the catalog over a real socket.
- **SQL syntax:** 91 generated scripts parse in sqlglot for their dialect, 0 failing statements; PostgreSQL output
  also parses in pglast. 24 statements sqlglot has no grammar for (`CREATE ROLE`, SQL Server `CREATE TYPE`, MySQL
  `FULLTEXT` and Oracle `BITMAP` indexes, Oracle `ALTER TABLE ... MODIFY`) are listed by the checker as not checked.
  Synapse and Fabric are checked after removing `NOT ENFORCED`, Hive after removing `DISABLE NOVALIDATE` (both
  documented by their vendors). Db2 and SAP HANA have no grammar in sqlglot.
- **Other outputs (50 checks):** DBML parsed by dbdiagram's own parser (`@dbml/core`) for all 14 platforms; XML
  Schema compiled by lxml for 14 platforms, a sample document validates and one with a repeated key is rejected;
  OWL parsed by rdflib with the expected classes, properties and keys; Avro read by fastavro; `.docx` opened by
  python-docx; the MongoDB script run against a stand-in `db`.
- **Command line:** 59 checks on the built script, including Parquet, DBML (round trip equals the design), XSD and
  OWL, and `db-import` / `db-drift` / `db-apply` against an embedded PostgreSQL server through the real driver.
- **Browser (Playwright, Chrome, `file://`, CSP on):** 70 workflow steps in six passes, zero console errors, zero
  network requests; axe-core finds no WCAG 2.1 A/AA violation on the main screen and 28 dialogs and tabs.
- **Older files:** files written by the real 0.1, 0.2 and 0.3 builds open in the browser; a file written by the real
  0.4 command line opens in 1.0, validates and compares equal to the same import done by 1.0.
- **Performance (headless Chrome, software rendering):** 1,000 tables import + layout + first render in 0.43 s, pan
  and drag at 60 frames per second; 5,000 tables in 1.36 s, pan 21.5 ms and drag 25.9 ms median frame at 100% zoom.

Not verified: nothing ran against a live server other than PostgreSQL. No MongoDB server, no Hive, no dbt run, no
real Teradata, Db2, HANA, Fabric, Oracle, SQL Server or MySQL instance. The Word file was not opened in Microsoft
Word. Not tested on Windows, Edge or Firefox. Review generated SQL before running it.

## Security

- No network: the built app carries a Content-Security-Policy with `default-src 'none'`, `connect-src 'none'` and a
  hash-pinned script. No `eval`, no remote assets, no telemetry. The command line reads and writes local files; only
  `db-import`, `db-drift` and `db-apply` open a connection, and only to the database you name.
- Live database: `db-apply` runs in one transaction, is a dry run unless `--yes`, and refuses statements that drop
  tables or columns unless `--allow-drop`. Schema names reach SQL as bound parameters. Pass the connection in
  `MODELER_DB_URL`, not `--url`: command lines are visible to other users and stay in shell history.
- Model files are untrusted input: parsed field by field, unknown properties dropped, sizes capped, references
  checked, colours restricted to `#rrggbb`.
- Reports and SVG output HTML-escape all model content. CSV exports neutralise spreadsheet formulas.
- Default values, check expressions, view SQL and deployment hooks go into DDL as written. A model file from someone
  else can therefore carry arbitrary SQL: read scripts before running them.
- Classification tags document sensitivity; they do not enforce it. The tool stores metadata, never row data.
- Schema files (JSON Schema, OpenAPI, Avro, Protobuf, dbt, DBML, Parquet) are untrusted too: walked with depth and
  size limits, references followed inside the file only, `__proto__`-style keys ignored. YAML is read with the core
  schema, no custom tags and at most 100 aliases. Parquet footers are bounds-checked byte by byte; encrypted footers
  are refused.
- Four runtime dependencies in the app (react, react-dom, immer, yaml), bundled into the single file. The command line
  bundles yaml and needs nothing else, except the optional `pg` driver for the live PostgreSQL commands.

## Code layout

```
src/core/      pure TypeScript, no DOM, unit-tested; shared by the app and the command line
  types.ts model.ts datatypes.ts naming.ts physical.ts      document model, key propagation, types, derivation
  subtypes.ts                                               subtype clusters, roll-up and roll-down
  ddl.ts sqlimport.ts infer.ts compare.ts                   forward, reverse, inference, diff/ALTER/merge
  validate.ts governance.ts exporters.ts report.ts          rules and fixes, lineage and impact, exports
  layout.ts io.ts sample.ts                                 metrics/routing/auto layout, strict file parser
  patterns.ts process.ts                                    domain checks, SCD/audit columns; CRUD matrix
  interop.ts docx.ts zip.ts pgcatalog.ts                    schema formats, Word writer, live PostgreSQL reader
  parquet.ts dbml.ts semantic.ts bulk.ts                    Parquet footer reader, DBML, XSD/OWL, bulk edit and CSV
src/state/     store: immutable document (immer), undo/redo, autosave
src/ui/        React UI: canvas (SVG), explorer, editors, dialogs, governance
cli/           command line entry point; db.ts loads the optional pg driver
tests/ e2e/ scripts/    vitest suites, Playwright passes, CSP step, SQL checker, CLI test
```

File format: `.dmj`, JSON (`format: "modeler-dm"`, `version: 1`). Later versions add optional fields only; 0.1 to
0.4 files open unchanged. A newer file opened in an older version loses the new fields on save.

## 0.1 feature list

Logical and physical models; entities, attributes, primary and alternate keys, indexes, views; identifying,
non-identifying, many-to-many and recursive relationships with foreign key propagation, role names and unification;
IE and IDEF1X; naming standards; SQL Server, PostgreSQL, MySQL, Oracle, Snowflake; DDL generation; reverse
engineering from scripts; compare, ALTER script and merge; domains; submodels; validation; drag, marquee, snap,
pan/zoom, overview, auto layout, display levels; explorer and find; undo/redo, autosave, crash recovery; SVG, PNG
and HTML report export.
