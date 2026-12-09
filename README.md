# Open Modeler 1.1

A data modeling tool in the style of ER/Studio Data Architect: conceptual, logical and physical models, forward
and reverse engineering, compare and merge, governance (glossary, classification, stewardship, lineage), and
BPMN 2.0 process diagrams linked to the data through the CRUD matrix.
The app is one self-contained HTML file. No server, no install, no network. The same engine ships as a
command line for CI/CD.

Functionally modeled on ER/Studio DA workflows. It does not reuse ER/Studio's branding, icons, screen design
or its `.dm1` file format.

## Run

- **App:** open `dist/index.html` (shipped as `open-modeler.html`) in Chrome or Edge.
- **Command line:** `node dist-cli/open-modeler.mjs help` (shipped as `open-modeler.mjs`; needs Node 18+, no other dependency).
  The live PostgreSQL commands also need the driver: `npm install pg` in the folder that holds `open-modeler.mjs`.
- **Develop:** `npm install`, `npm run dev`. **Verify:** `npm test`, `npm run build`, `bash scripts/test_cli.sh`,
  `python e2e/smoke.py` to `smoke7.py`, `python e2e/perf.py [tables]`, `python e2e/perf_bpmn.py [elements]`,
  `python scripts/check_sql.py tests/out`,
  `python scripts/check_exports.py tests/out`, `node scripts/check_mongo.mjs tests/out/warehouse.mongodb.js`.
  `python scripts/make_parquet_fixtures.py` rewrites the Parquet test files (needs pyarrow and duckdb).

## New in 1.1: BPMN 2.0 process diagrams

| Area | What was added |
|---|---|
| Elements | Start, intermediate (catching or throwing) and end events with message, timer, error, signal, escalation, conditional, terminate and compensation triggers; task, user, service, script, manual, business rule, send and receive tasks; sub-processes; exclusive, parallel, inclusive and event-based gateways; data objects and data stores; text annotations; pools and lanes |
| Flows | One Connect tool: the flow kind follows BPMN. Sequence flow inside a pool, message flow between pools (also to a whole pool), data association between data and an activity or event (CRUD letters, R for input, U for output by default), association to an annotation. BPMN-forbidden links are refused with the reason. Conditions, default flows, names |
| Editor | Palette and single-key tools (S, I, E, T, B, X, P, O, G, J, D, A, L, C), place, move, marquee, align and distribute, copy/cut/paste/duplicate, undo, pool resize, lanes editor, Ctrl+wheel zoom, fit. Orthogonal routes; gateway branches leave by a corner |
| Sub-processes | Each sub-process can hold its own diagram: click its + marker to open it, the toolbar button to go back up. Contents nest to 20 levels, copy with their sub-process, and are deleted with it (undo brings them back) |
| Data link | Activities link to business processes (rows of the CRUD matrix); data objects and stores link to tables or entities of any model. **Check… > Update CRUD Matrix** adds the diagram's CRUD letters to the matrix, contents of sub-processes included. It never removes letters |
| Checks | 23 BPMN checks: start and end events per pool, dangling elements, sequence flows across pools, message flows inside one pool, gateway conditions and defaults, event-based gateway targets, elements outside every pool, data not linked, links to deleted processes or entities. Each issue selects the element, also inside sub-process contents |
| BPMN XML | Export and import of BPMN 2.0 with diagram interchange (positions, lanes, waypoints). Sub-process contents are written inside the sub-process with their own BPMNDiagram, as BPMN editors that drill down expect. Links to processes, entities and CRUD letters travel as extension elements and come back by id, then by name. Import keeps what Open Modeler cannot draw out with a note: boundary events become intermediate events, call activities collapsed sub-processes, message flows into a sub-process's content end at the sub-process |
| Elsewhere | Explorer section with sub-process contents nested; SVG, PNG, JPEG and print of the open diagram; report section with the diagram and an activity table (HTML and Word); the sample has an Order to Cash process with a sub-process; command line `processes`, `export --format bpmn`, `import file.bpmn`, `validate --process` |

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
| Automation | `open-modeler run script.mjs model.dmj`: your own JavaScript against the model, with the engine's functions as API |

Team features (shared repository, check-in/out, roles, approvals, portal, SSO) are out of scope by decision: this is a single-user tool.

## New in 0.2

Conceptual models; entity roles for dimensional and Data Vault designs; check constraints; deployment hooks;
relationship inference; baselines; business glossary; classification tags; owner and steward; source-to-target
mappings with lineage and impact; validation fixes; global search; CSV, JSON Schema and dbt exports; command line.

## Command line

```
open-modeler validate model.dmj --fail-on warning          # exit 2 when the model has problems
open-modeler ddl model.dmj --model Warehouse --out ddl.sql
open-modeler drift model.dmj --model Warehouse --ddl dump.sql --sql   # exit 2 + ALTER script when the database drifted
open-modeler diff main.dmj branch.dmj --model Warehouse    # review a pull request
open-modeler import dump.sql --platform postgres --infer --out reverse.dmj
open-modeler export model.dmj --format dbt --model Warehouse --out schema.yml
open-modeler import openapi.yaml --out api.dmj              # also .json, .avsc, .proto, .dbml, dbt manifest.json; format guessed
open-modeler import events.parquet --out lake.dmj           # reads only the footer of the Parquet file
open-modeler export model.dmj --format docx --out dictionary.docx   # also avro, mongodb, crud, html, csv, stm
open-modeler export model.dmj --format dbml --model Warehouse       # also xsd, owl
open-modeler processes model.dmj                            # process diagrams, sub-process contents marked
open-modeler export model.dmj --format bpmn --process "Order to Cash" --out order.bpmn
open-modeler import order.bpmn --into model.dmj --out model.dmj     # adds the process to an existing file
open-modeler validate model.dmj --process "Order to Cash" --fail-on warning
export MODELER_DB_URL=postgres://me@db:5432/sales     # keeps the password out of the command line
open-modeler db-drift model.dmj --model Warehouse --schema public --sql
open-modeler db-apply model.dmj --model Warehouse --yes     # add --allow-drop to permit dropping tables or columns
```

Model files are plain, deterministic JSON, so they diff and merge in git.

## What is still missing

- **Live connections other than PostgreSQL, and any live connection from the app.** A browser page cannot open
  database connections, so live work runs in the command line. Other engines need their own catalog readers and
  real servers to test against; none were available.
- **Catalog connectors** (Purview, Collibra, Alation, Unity Catalog) and **bridges** (erwin, PowerDesigner, ER/Studio
  `.dm1`, XMI): no accounts, specifications or sample files to build and test against.
- **Team features** (shared repository, check-in/out, approvals): out of scope by decision; this is a single-user tool.
- **In-app macro recorder.** The page's security policy forbids running code typed into it; automation runs through
  `open-modeler run script.mjs`.
- **Known limits:** manual routing moves the middle segment of a line only; there are no free waypoints.
  Force-directed layout falls back to the hierarchical layout above 400 entities. JSON Schema references to other
  files and Protobuf imports of other files are not followed. dbt columns without `data_type` are typed as text.
  Parquet structures, lists and repeated fields become child entities and maps become JSON columns; Parquet INT96
  timestamps are read as DATETIME (the import says so). DBML `TablePartial` and `Records` blocks are skipped with a
  note; many-to-many DBML references need an associative table. Hive: the primary key in `CREATE TABLE` is unnamed
  (Hive's grammar), so an ALTER script cannot drop it by name. 5,000-table diagrams pan at about 45 frames per
  second and drag at about 39 in headless Chrome with software rendering; 1,000 tables stay at 60.
- **BPMN limits:** a sub-process is drawn collapsed; its content is a diagram of its own, never drawn expanded
  inside the parent. Flows are routed automatically (no bend points); only pools resize, other shapes keep their
  standard size (imported sizes are kept). No boundary events (imported as free intermediate events), no
  choreography or conversation diagrams, no groups, nested lanes are flattened, no loop or multi-instance markers,
  no execution attributes (Camunda, Zeebe), no simulation. Data associations between a sub-process's content and
  the outer process are drawn to the sub-process. The XML reader takes UTF-8, UTF-16 and any encoding the XML
  declaration names that the browser knows; it refuses DOCTYPEs. Read and tested: files as bpmn-moddle writes them
  (the library bpmn.io and Camunda Modeler save with) and the Signavio, Bizagi, Yaoqiang and Case Agile files of the
  bpmn-moddle test suite. No other BPMN tool was run to read its exports.

## Verification status

- **Unit tests (232, vitest):** key propagation, type mapping, naming, generation, DDL, reverse engineering, compare,
  ALTER and merge, governance, exports, subtypes, schema objects, rules, layouts, file validation, every schema
  import, and for 1.0: descending keys, domain rules and database types, property definitions, roles on every
  platform, business data objects, copy/paste, find and replace, the CSV round trip, Parquet, DBML, YAML, XSD, OWL,
  MongoDB containment, Hive, report options. For 1.1 (35 tests): connect rules, routing, checks, lanes, copy and
  paste, CRUD update, sub-processes, hostile `.dmj` content (loops between sub-process contents are cut), BPMN XML
  in both directions, ids made safe for XML, encodings, the SVG drawing.
- **BPMN against bpmn-moddle (the parser of bpmn.io and Camunda Modeler):** every export reads with zero warnings;
  a file written by bpmn-moddle imports cleanly, so does one re-saved by it after export (links kept); 120 random
  diagrams built with Connect export, read back with equal elements and positions. A corpus of 58 BPMN files from
  the bpmn-moddle test suite (MIT, includes Signavio, Bizagi, Yaoqiang, Case Agile files): every one imports or is
  refused with a message, and every import exports again without warnings. 700 random and damaged XML inputs only
  ever give a plain error.
- **Property-based tests (fast-check, fixed seed):** 100 random models per platform, 14 platforms: model -> DDL ->
  reverse engineer -> compare finds no difference, and an ALTER script can be written both ways. Random documents
  survive save -> load -> save; DBML export -> import and CSV export -> import change nothing. Fuzzing: the SQL
  importer (every platform), the model file parser, all schema importers, the CSV reader and the Parquet footer
  reader get random and damaged input (300 to 1,000 cases each) and only ever return or throw a plain error, fast.
- **Parquet against reference readers:** three files written by pyarrow (nested lists, structs, maps, decimals,
  every timestamp unit, UUID, FLOAT16, JSON, INT96); every footer element the reader decodes equals what DuckDB
  reports, and every leaf column's levels equal pyarrow's.
- **Real PostgreSQL engine (9 of the 232 tests):** PGlite (PostgreSQL 19.0 in WebAssembly). Generated DDL runs,
  checks are enforced, a generated trigger fires, the catalog reads back clean, domains and grants are created, an
  ALTER script on a table with data leaves zero differences. The `pg` driver reads the catalog over a real socket.
- **SQL syntax:** 91 generated scripts parse in sqlglot for their dialect, 0 failing statements; PostgreSQL output
  also parses in pglast. 24 statements sqlglot has no grammar for (`CREATE ROLE`, SQL Server `CREATE TYPE`, MySQL
  `FULLTEXT` and Oracle `BITMAP` indexes, Oracle `ALTER TABLE ... MODIFY`) are listed by the checker as not checked.
  Synapse and Fabric are checked after removing `NOT ENFORCED`, Hive after removing `DISABLE NOVALIDATE` (both
  documented by their vendors). Db2 and SAP HANA have no grammar in sqlglot.
- **Other outputs (53 checks):** DBML parsed by dbdiagram's own parser (`@dbml/core`) for all 14 platforms; XML
  Schema compiled by lxml for 14 platforms, a sample document validates and one with a repeated key is rejected;
  OWL parsed by rdflib with the expected classes, properties and keys; Avro read by fastavro; `.docx` opened by
  python-docx; the MongoDB script run against a stand-in `db`; 34 exported BPMN files validate against the OMG
  BPMN 2.0 XML Schema (with DI) in lxml.
- **Command line:** 72 checks on the built script, including Parquet, DBML (round trip equals the design), XSD and
  OWL, BPMN export (schema-valid), import into a new or an existing file, a Signavio file, a DOCTYPE refused, and
  `db-import` / `db-drift` / `db-apply` against an embedded PostgreSQL server through the real driver.
- **Browser (Playwright, Chrome, `file://`, CSP on):** 80 workflow steps in seven passes, zero console errors, zero
  network requests; axe-core finds no WCAG 2.1 A/AA violation on the main screen, the process editor, 35 dialogs
  and tabs (38 views).
- **Older files:** files written by the real 0.1, 0.2 and 0.3 builds open in the browser; a file written by the real
  0.4 command line opens in 1.0, validates and compares equal to the same import done by 1.0. A file written by the
  real 1.0 command line opens in 1.1 and compares equal to the design; a 1.1 file with process diagrams opens in 1.0
  (without the diagrams).
- **Performance (headless Chrome, software rendering):** 1,000 tables import + layout + first render in 0.43 s, pan
  and drag at 60 frames per second; 5,000 tables in 1.36 s, pan 21.5 ms and drag 25.9 ms median frame at 100% zoom.
  Process diagrams: 2,000 elements import and draw in 0.29 s, 5,000 (the per-diagram limit) in 0.70 s; pan and
  drag at 16 to 19 ms median frame at both sizes. Off-screen shapes are not drawn, far zoomed out shows outlines,
  and dashed lines are cut to the visible area and drawn solid while the view moves.

Not verified: nothing ran against a live server other than PostgreSQL. No MongoDB server, no Hive, no dbt run, no
real Teradata, Db2, HANA, Fabric, Oracle, SQL Server or MySQL instance. Exported BPMN was checked by bpmn-moddle and
the OMG schema, not opened in the bpmn.io web modeler, Camunda Modeler, Signavio or ARIS. The Word file was not opened
in Microsoft Word. Not tested on Windows, Edge or Firefox. Review generated SQL before running it.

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
- BPMN files are read by a small XML parser of our own: no DOCTYPE, no entity declarations (so no external
  entities and no entity expansion), at most 64 MB, 500,000 elements and 256 levels. Ids, names and coordinates are
  checked like a model file. On export, internal ids become valid XML ids and every text is escaped.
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
  bpmn.ts                                                   process diagrams: editing, rules, CRUD link, BPMN XML in/out
src/state/     store: immutable document (immer), undo/redo, autosave
src/ui/        React UI: canvas (SVG), explorer, editors, dialogs, governance
  Process.tsx BpmnDraw.tsx bpmnActions.ts                   process editor, BPMN shapes, process commands
cli/           command line entry point; db.ts loads the optional pg driver
tests/ e2e/ scripts/    vitest suites, Playwright passes, CSP step, SQL checker, CLI test
```

File format: `.dmj`, JSON (`format: "modeler-dm"`, `version: 1`). Later versions add optional fields only; 0.1 to
1.0 files open unchanged. 1.1 adds `processDiagrams`. A newer file opened in an older version loses the new fields
on save.

The project was called Modeler up to 1.1. The identifiers stored in files and scripts keep that name, so existing
files and pipelines work: the `modeler-dm` format marker, the `urn:modeler:bpmn:1` BPMN extension namespace and
`MODELER_DB_URL`. The command line is now `open-modeler.mjs`.

## License

Apache License 2.0: see `LICENSE` and `NOTICE`. Test fixtures from other projects keep their own licenses, listed
in `NOTICE`.

## 0.1 feature list

Logical and physical models; entities, attributes, primary and alternate keys, indexes, views; identifying,
non-identifying, many-to-many and recursive relationships with foreign key propagation, role names and unification;
IE and IDEF1X; naming standards; SQL Server, PostgreSQL, MySQL, Oracle, Snowflake; DDL generation; reverse
engineering from scripts; compare, ALTER script and merge; domains; submodels; validation; drag, marquee, snap,
pan/zoom, overview, auto layout, display levels; explorer and find; undo/redo, autosave, crash recovery; SVG, PNG
and HTML report export.
