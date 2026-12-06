# Modeler 0.1

A data modeling tool in the style of ER/Studio Data Architect: logical and physical models, forward and
reverse engineering, compare and merge. It is one self-contained HTML file. No server, no install, no network.

Functionally modeled on ER/Studio DA workflows. It does not reuse ER/Studio's branding, icons, screen design
or its `.dm1` file format.

## Run

- **Use it:** open `dist/index.html` (shipped as `Modeler.html`) in Chrome or Edge.
- **Develop:** `npm install`, then `npm run dev`.
- **Verify:** `npm test` (unit), `npm run build && python e2e/smoke.py && python e2e/smoke2.py` (browser), `python scripts/check_sql.py tests/out` (SQL syntax).

## What works

| Area | Status |
|---|---|
| Logical and physical models, several of each per document | Done |
| Entities/tables, attributes/columns, primary keys, alternate keys, indexes, views | Done |
| Relationships: identifying, non-identifying mandatory/optional, many-to-many (logical), recursive | Done |
| Foreign key propagation: migration, role names, unification of diamond paths, cascade on key change, cycle guard | Done |
| Notation: IE (crow's foot) and IDEF1X, switchable per model | Done |
| Generate physical from logical: naming standards, type mapping, M:N resolved to associative tables, source links | Done |
| Convert a physical model to another platform; generate logical from physical | Done |
| Platforms: SQL Server, PostgreSQL, MySQL, Oracle, Snowflake | Done |
| Forward engineering (DDL): tables, PK, FK, indexes, identity, defaults, comments, views, drops, dependency order | Done |
| Reverse engineering from a DDL script (CREATE TABLE/INDEX/VIEW, ALTER TABLE ADD, COMMENT ON, MS_Description) | Done |
| Compare two models: diff list, per-change selection, ALTER script, merge into the target model | Done |
| Data dictionary: domains bound to attributes; naming standards with abbreviations | Done |
| Submodels with their own layout | Done |
| Model validation (errors, warnings, notes; click to locate) | Done |
| Diagram: drag, marquee, multi-select, snap, pan/zoom, overview window, auto layout, display levels, colors | Done |
| Model explorer with filter; find | Done |
| Undo/redo (200 steps), autosave with crash recovery, unsaved-changes guard | Done |
| Export: SVG, PNG, HTML data dictionary report | Done |

## Not in this version (ER/Studio features still missing)

- Live database connections. Reverse engineering reads a DDL script; forward engineering writes one.
- `.dm1` files, ERwin and other third-party model formats.
- Repository / Team Server, versioning, check-in/check-out.
- Supertype/subtype clusters. Relationships to alternate (non-primary) keys.
- Triggers, procedures, functions, sequences, check constraints, storage and partitioning options, user data types.
- Data lineage, dimensional modeling roles, denormalization mappings, security classification, attachments.
- Macros / automation API. RTF and XML reports. XML schema generation.
- Manual bend points on relationship lines, drawing shapes, text blocks, printing and page layout.
- Other notations and layout styles (circular, orthogonal, tree, symmetric).
- Platforms beyond the five above (DB2, Teradata, MongoDB, Hive, ...).
- Views are stored, generated and imported as SQL text only; they are not compared and their columns are not parsed.
- Copy/paste between models (duplicate within a model exists).

## Verification status

- **Unit tests (40, vitest):** key propagation, type mapping, naming, physical generation, DDL shape, importer on
  hand-written scripts for all five dialects, compare/ALTER/merge, file validation with hostile input, layout, report escaping.
- **Round trip per platform:** model -> DDL -> reverse engineer -> compare must report zero differences. Passes for all five.
- **SQL syntax:** every generated DDL and ALTER script parses in sqlglot for its dialect; PostgreSQL output also
  parses in pglast (the real PostgreSQL parser).
- **Browser test (Playwright, Chrome, `file://`, CSP on):** 22 workflow steps in two passes, zero console errors, zero network requests.
- **Performance (headless Chrome, software rendering):** 1,000 tables / 999 FKs import + layout + render in about 0.5 s,
  pan and drag at about 60 fps. 5,000 tables: about 4 s import, 20 to 50 ms frames.

Not verified: scripts were **not executed against live database servers**. Oracle `ALTER TABLE ... MODIFY` is not
understood by sqlglot, so that statement shape is unchecked. Not tested on Windows, Edge or Firefox. Review generated
SQL before running it.

## Security

- No network: the built file carries a Content-Security-Policy with `default-src 'none'`, `connect-src 'none'` and a
  hash-pinned script. No `eval`, no remote assets, no telemetry.
- Model files are untrusted input: parsed field by field, unknown properties dropped, sizes capped, references checked.
- Reports and SVG output HTML-escape all model content.
- Default values and view SQL are passed into DDL as written. That is the point of a DDL generator, and it means a
  model file from someone else can carry arbitrary SQL. Read scripts before running them.
- Three runtime dependencies: react, react-dom, immer.

## Layout of the code

```
src/core/      pure TypeScript, no DOM, fully unit-tested
  types.ts       document model
  model.ts       mutations + foreign key synchronisation (the heart of the tool)
  datatypes.ts   logical <-> platform type mapping
  naming.ts      naming standards
  physical.ts    derive physical/logical models
  ddl.ts         forward engineering
  sqlimport.ts   reverse engineering (tokenizer + statement parser)
  compare.ts     diff, ALTER script, merge
  validate.ts    model validation
  layout.ts      box metrics, orthogonal routing, layered auto layout
  io.ts          file format, strict parser
  report.ts      HTML data dictionary
src/state/     store: immutable document (immer), undo/redo, autosave
src/ui/        React UI: canvas (SVG), explorer, editors, dialogs
tests/         vitest suites
e2e/           Playwright smoke test and performance probe
scripts/       CSP post-build step, SQL syntax checker
```

File format: `.dmj`, plain JSON (`format: "modeler-dm"`, `version: 1`). Diff-friendly, safe to keep in git.
