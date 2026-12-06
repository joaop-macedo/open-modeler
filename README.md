# Modeler 0.4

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
  `python e2e/smoke.py` to `smoke5.py`, `python e2e/perf.py`, `python scripts/check_sql.py tests/out`,
  `python scripts/check_exports.py tests/out`, `node scripts/check_mongo.mjs tests/out/warehouse.mongodb.js`.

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
modeler import openapi.json --out api.dmj              # also .avsc, .proto, dbt manifest.json; format guessed
modeler export model.dmj --format docx --out dictionary.docx   # also avro, mongodb, crud, html, csv, stm
export MODELER_DB_URL=postgres://me@db:5432/sales     # keeps the password out of the command line
modeler db-drift model.dmj --model Warehouse --schema public --sql
modeler db-apply model.dmj --model Warehouse --yes     # add --allow-drop to permit dropping tables or columns
```

Model files are plain, deterministic JSON, so they diff and merge in git.

## What is still missing

- **BPMN.** Processes exist as CRUD matrix rows; there is no process flow diagram editor.
- **Live connections other than PostgreSQL, and any live connection from the app.** A browser page cannot open
  database connections, so live work runs in the command line. Other engines need their own catalog readers and
  real servers to test against; none were available.
- **Catalog connectors** (Purview, Collibra, Alation, Unity Catalog) and **bridges** (erwin, PowerDesigner, ER/Studio
  `.dm1`, XMI): no accounts, specifications or sample files to build and test against.
- **Other formats:** Parquet; OpenAPI in YAML (convert it to JSON first).
- **Dictionary:** user-defined types as model objects (keep them as schema objects: `CREATE TYPE ...`), business
  rules, attachments, report templates.
- **In-app macro recorder.** The page's security policy forbids running code typed into it; automation runs through
  `modeler run script.mjs`.
- **Known limits:** removing a domain's reference values does not remove the `CHECK` already generated (delete it in
  the table editor). Manual routing moves the middle segment of a line only; there are no free waypoints.
  Force-directed layout falls back to the hierarchical layout above 400 entities. JSON Schema references to other
  files and Protobuf imports of other files are not followed (the field is kept as JSON and a note says so). dbt
  columns without `data_type` are typed as text. Roll-down drops foreign keys that pointed at the removed supertype
  and reports it.

## Verification status

- **Unit tests (122, vitest):** key propagation, type mapping, naming, generation, DDL, reverse engineering, compare,
  ALTER and merge, governance, exports, subtypes, schema objects, rule settings, layouts, file validation, and for
  0.4: index options on every platform, `/` and `DELIMITER` scripts, domain checks, SCD and audit patterns, the new
  rules, all five schema imports (including hostile and self-referencing input), Avro and MongoDB exports, the
  `.docx` writer (CRC and container checked), CRUD matrix, lineage graph (cycles included), force layout, file format.
- **Real PostgreSQL engine (7 of the 122 tests):** PGlite, which is PostgreSQL 19.0 compiled to WebAssembly. Generated
  DDL runs; check constraints are enforced; a generated trigger fires; the schema read back from the catalog compares
  clean, for every logical type, quoted names, and partial / GIN / BRIN / hash / covering indexes. An ALTER script
  that adds, changes and drops columns, checks, indexes, keys, tables and views runs on a table with data and leaves
  zero differences. The `pg` driver (8.23.1) reads the catalog over a real socket connection.
- **Round trip on all 13 platforms:** model -> DDL -> reverse engineer -> compare reports no difference other than
  what the platform cannot express.
- **SQL syntax:** 60 generated scripts parse in sqlglot for their dialect, 0 failing statements; PostgreSQL output
  also parses in pglast. Synapse and Fabric are checked with the T-SQL grammar after removing `NOT ENFORCED`. Teradata
  `CREATE INDEX name (cols) ON table` (the order in Teradata's documentation) is outside sqlglot's grammar and is not
  checked. Db2 and SAP HANA have no grammar there: their scripts are generated, not parser-checked.
- **Other outputs:** the Avro export parses in fastavro and a row written with it reads back; the `.docx` opens in
  python-docx with its styles and tables; the report prints to a multi-page PDF in Chrome (read back with pypdf);
  the MongoDB script runs against a stand-in `db` object and uses only documented BSON type names.
- **Command line:** 52 checks on the built script, including `db-import`, `db-drift` and `db-apply` against an
  embedded PostgreSQL server through the real driver (dry run, refusal to drop, apply, idempotence, re-read).
- **Browser (Playwright, Chrome, `file://`, CSP on):** 56 workflow steps in five passes, zero console errors, zero
  network requests. Files written by the real 0.1, 0.2 and 0.3 builds open in 0.4.
- **Performance (headless Chrome, software rendering):** 1,000 tables import + layout + first render in 0.83 s; pan
  and drag median frame 16 to 19 ms.

Not verified: nothing ran against a live server other than PostgreSQL. No MongoDB server, no dbt run, no real
Teradata, Db2, HANA, Fabric, Oracle, SQL Server or MySQL instance. The Word file was not opened in Microsoft Word.
Not tested on Windows, Edge or Firefox. Review generated SQL before running it.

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
- Schema files (JSON Schema, OpenAPI, Avro, Protobuf, dbt) are untrusted too: walked with depth and size limits,
  references followed inside the file only, `__proto__`-style keys ignored.
- Three runtime dependencies in the app (react, react-dom, immer). The command line has none, except the optional
  `pg` driver for the live PostgreSQL commands.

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
src/state/     store: immutable document (immer), undo/redo, autosave
src/ui/        React UI: canvas (SVG), explorer, editors, dialogs, governance
cli/           command line entry point; db.ts loads the optional pg driver
tests/ e2e/ scripts/    vitest suites, Playwright passes, CSP step, SQL checker, CLI test
```

File format: `.dmj`, JSON (`format: "modeler-dm"`, `version: 1`). Later versions add optional fields only; 0.1, 0.2
and 0.3 files open unchanged. A newer file opened in an older version loses the new fields on save.

## 0.1 feature list

Logical and physical models; entities, attributes, primary and alternate keys, indexes, views; identifying,
non-identifying, many-to-many and recursive relationships with foreign key propagation, role names and unification;
IE and IDEF1X; naming standards; SQL Server, PostgreSQL, MySQL, Oracle, Snowflake; DDL generation; reverse
engineering from scripts; compare, ALTER script and merge; domains; submodels; validation; drag, marquee, snap,
pan/zoom, overview, auto layout, display levels; explorer and find; undo/redo, autosave, crash recovery; SVG, PNG
and HTML report export.
