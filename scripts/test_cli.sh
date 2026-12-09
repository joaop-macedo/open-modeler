#!/usr/bin/env bash
# Exercises the built command line (dist-cli/open-modeler.mjs) against fixtures written by `npm test`.
set -u
cd "$(dirname "$0")/.."
CLI="node dist-cli/open-modeler.mjs"
O=tests/out
fail=0
check() { # check <label> <expected exit> <actual exit> [grep pattern] [file]
  local ok=1
  [ "$2" = "$3" ] || ok=0
  if [ $ok = 1 ] && [ "${4:-}" != "" ] && ! grep -q -- "$4" "$5"; then ok=0; fi
  if [ $ok = 1 ]; then echo "ok   $1"; else echo "FAIL $1 (exit $3, wanted $2${4:+, pattern '$4'})"; fail=1; fi
}
$CLI models $O/sample.dmj > $O/cli_models.txt 2>/dev/null; check "models lists both models" 0 $? "Warehouse	physical	postgres" $O/cli_models.txt
$CLI validate $O/sample.dmj > $O/cli_validate.txt 2>/dev/null; check "validate passes at error level" 0 $?
$CLI validate $O/sample.dmj --fail-on info > $O/cli_validate.txt 2>/dev/null; check "validate fails at info level" 2 $? "has no supporting index" $O/cli_validate.txt
$CLI ddl $O/sample.dmj --model Warehouse --out $O/cli_postgres.sql 2>/dev/null; check "ddl writes a script" 0 $? "CONSTRAINT CK_CUSTOMER_EMAIL CHECK" $O/cli_postgres.sql
$CLI ddl $O/sample.dmj --model Logical > /dev/null 2> $O/cli_err.txt; check "ddl refuses a logical model" 1 $? "needs a physical model" $O/cli_err.txt
$CLI drift $O/sample.dmj --model Warehouse --ddl $O/warehouse.sql > $O/cli_drift.txt 2>/dev/null; check "drift: database matches model" 0 $? "No differences" $O/cli_drift.txt
$CLI drift $O/sample.dmj --model Warehouse --ddl $O/warehouse_drifted.sql > $O/cli_drift.txt 2>/dev/null; check "drift: missing column detected" 2 $? "CUSTOMER: add column EMAIL_ADDRESS" $O/cli_drift.txt
$CLI drift $O/sample.dmj --model Warehouse --ddl $O/warehouse_drifted.sql --sql --out $O/cli_alter_postgres.sql 2>/dev/null; check "drift --sql writes the ALTER script" 2 $? "ALTER TABLE CUSTOMER ADD COLUMN EMAIL_ADDRESS VARCHAR(255) NULL" $O/cli_alter_postgres.sql
$CLI import $O/warehouse.sql --platform postgres --out $O/cli_imported.dmj 2> $O/cli_err.txt; check "import writes a model" 0 $? "7 tables, 0 views, 7 relationships (postgres)" $O/cli_err.txt
$CLI import $O/warehouse.sql --platform nosuch > /dev/null 2> $O/cli_err.txt; check "import rejects an unknown platform" 1 $? "Unknown platform" $O/cli_err.txt
$CLI diff $O/sample.dmj $O/cli_imported.dmj --model Warehouse --target Imported > $O/cli_diff.txt 2>/dev/null; check "diff: model equals its own reverse-engineered DDL" 0 $? "No differences" $O/cli_diff.txt
$CLI export $O/sample.dmj --format dbt --model Warehouse --out $O/cli_schema.yml 2>/dev/null; check "export dbt" 0 $? "version: 2" $O/cli_schema.yml
$CLI export $O/sample.dmj --format jsonschema --model Warehouse > $O/cli_schema.json 2>/dev/null; check "export jsonschema" 0 $? "draft/2020-12" $O/cli_schema.json
$CLI export $O/sample.dmj --format csv > $O/cli_dict.csv 2>/dev/null; check "export csv" 0 $? "Sales Operations" $O/cli_dict.csv
echo '{"format":"modeler-dm","version":1,"models":"x"}' > $O/bad.dmj
$CLI validate $O/bad.dmj > /dev/null 2> $O/cli_err.txt; check "malformed file is rejected with a message" 1 $? "no models" $O/cli_err.txt
$CLI nonsense > /dev/null 2> $O/cli_err.txt; check "unknown command" 1 $? "Unknown command" $O/cli_err.txt
cat > $O/prefix.mjs <<'JS'
// Example automation script: prefix every table of the physical model, then check the model.
export default (doc, api) => {
  const model = doc.models.find((m) => m.kind === 'physical');
  for (const e of model.entities) e.name = 'DW_' + e.name;
  api.syncForeignKeys(model);
  if (api.validateModel(model).some((i) => i.severity === 'error')) throw new Error('script broke the model');
};
JS
$CLI run $O/prefix.mjs $O/sample.dmj --out $O/cli_scripted.dmj 2>/dev/null; check "run applies an automation script" 0 $?
$CLI ddl $O/cli_scripted.dmj --model Warehouse > $O/cli_scripted_postgres.sql 2>/dev/null; check "scripted model generates DDL" 0 $? "CREATE TABLE DW_CUSTOMER" $O/cli_scripted_postgres.sql
echo 'export default 5;' > $O/bad.mjs
$CLI run $O/bad.mjs $O/sample.dmj > /dev/null 2> $O/cli_err.txt; check "run rejects a script without a function" 1 $? "must export a default function" $O/cli_err.txt

# --- 0.4: schema formats ---------------------------------------------------------------------
F=tests/fixtures
$CLI import $F/order.schema.json --out $O/cli_js.dmj 2> $O/cli_err.txt; check "import JSON Schema (format guessed)" 0 $? "3 entities, 2 relationships, 0 lineage links (jsonschema)" $O/cli_err.txt
$CLI import $F/petstore.json --out $O/cli_api.dmj 2> $O/cli_err.txt; check "import OpenAPI" 0 $? "2 entities, 1 relationships, 0 lineage links (openapi)" $O/cli_err.txt
$CLI import $F/order.avsc --out $O/cli_avro.dmj 2> $O/cli_err.txt; check "import Avro" 0 $? "2 entities, 1 relationships, 0 lineage links (avro)" $O/cli_err.txt
$CLI import $F/shop.proto --out $O/cli_proto.dmj 2> $O/cli_err.txt; check "import Protocol Buffers" 0 $? "3 entities, 2 relationships, 0 lineage links (protobuf)" $O/cli_err.txt
$CLI import $F/manifest.json --out $O/cli_dbt.dmj 2> $O/cli_err.txt; check "import dbt manifest" 0 $? "2 entities, 1 relationships, 1 lineage links (dbt)" $O/cli_err.txt
$CLI ddl $O/cli_dbt.dmj --model jaffle > $O/cli_dbt_postgres.sql 2>/dev/null; check "dbt model generates DDL with its foreign key" 0 $? "FOREIGN KEY (customer_id) REFERENCES analytics.customers (customer_id)" $O/cli_dbt_postgres.sql
$CLI validate $O/cli_js.dmj > /dev/null 2>&1; check "imported JSON Schema model has no errors" 0 $?
echo 'not json at all' > $O/bad.json
$CLI import $O/bad.json --format avro > /dev/null 2> $O/cli_err.txt; check "bad schema file is rejected with a message" 1 $? "Not valid JSON" $O/cli_err.txt
$CLI import $F/shop.proto --format nosuch > /dev/null 2> $O/cli_err.txt; check "unknown import format" 1 $? "Unknown format" $O/cli_err.txt
$CLI export $O/sample.dmj --format avro --model Warehouse --out $O/cli_warehouse.avsc 2>/dev/null; check "export avro" 0 $? '"logicalType": "decimal"' $O/cli_warehouse.avsc
$CLI export $O/sample.dmj --format mongodb --model Warehouse --out $O/cli_warehouse.mongodb.js 2>/dev/null; check "export mongodb" 0 $? 'db.createCollection("CUSTOMER"' $O/cli_warehouse.mongodb.js
$CLI export $O/sample.dmj --format docx --out $O/cli_dictionary.docx 2>/dev/null; check "export docx" 0 $?
python3 -c "import docx,sys; d=docx.Document('$O/cli_dictionary.docx'); sys.exit(0 if len(d.tables)>5 else 1)"; check "exported docx opens in python-docx" 0 $?
$CLI export $O/sample.dmj --format docx > /dev/null 2> $O/cli_err.txt; check "docx to stdout is refused" 1 $? "binary" $O/cli_err.txt
$CLI export $O/sample.dmj --format crud --model Logical > $O/cli_crud.csv 2>/dev/null; check "export crud matrix" 0 $? "Process,Description" $O/cli_crud.csv

# --- 1.0: Parquet, DBML, XML Schema, OWL ---------------------------------------------------
$CLI import tests/fixtures/parquet/orders.parquet --out $O/cli_parquet.dmj 2> $O/cli_err.txt; check "import a Parquet file's schema (footer only)" 0 $? "4 entities, 3 relationships, 0 lineage links (parquet)" $O/cli_err.txt
printf 'PAR1 not really' > $O/cli_bad.parquet
$CLI import $O/cli_bad.parquet > /dev/null 2> $O/cli_err.txt; check "a damaged Parquet file is a clear error" 1 $? "PAR1" $O/cli_err.txt
$CLI export $O/sample.dmj --format dbml --model Warehouse --out $O/cli_model.dbml 2>/dev/null; check "export dbml" 0 $? 'Table "CUSTOMER"' $O/cli_model.dbml
$CLI import $O/cli_model.dbml --out $O/cli_dbml.dmj 2> $O/cli_err.txt; check "import dbml (format from the extension)" 0 $? "(dbml)" $O/cli_err.txt
$CLI diff $O/sample.dmj $O/cli_dbml.dmj --model Warehouse --target Warehouse > $O/cli_diff.txt 2>/dev/null; check "DBML round trip equals the design" 0 $? "No differences" $O/cli_diff.txt
$CLI export $O/sample.dmj --format xsd --model Warehouse --out $O/cli_model.xsd 2>/dev/null; check "export xsd" 0 $? "<xs:keyref" $O/cli_model.xsd
$CLI export $O/sample.dmj --format owl --model Warehouse --out $O/cli_model.ttl 2>/dev/null; check "export owl" 0 $? "owl:hasKey" $O/cli_model.ttl

# --- 1.1: BPMN process diagrams ------------------------------------------------------------
$CLI processes $O/sample.dmj > $O/cli_processes.txt 2>/dev/null; check "processes lists diagrams and sub-process contents" 0 $? 'content of "Pick and pack" in Order to Cash' $O/cli_processes.txt
$CLI export $O/sample.dmj --format bpmn --out $O/cli_order.bpmn 2>/dev/null; check "export bpmn (the only top diagram)" 0 $? "<bpmn:collaboration" $O/cli_order.bpmn
python3 -c "
from lxml import etree; import sys
s = etree.XMLSchema(etree.parse('tests/fixtures/bpmn-xsd/BPMN20.xsd'))
sys.exit(0 if s.validate(etree.parse('$O/cli_order.bpmn')) else 1)"; check "exported bpmn validates against the OMG schema" 0 $?
$CLI export $O/sample.dmj --format bpmn --process "pick and pack" > $O/cli_pick.bpmn 2>/dev/null; check "export bpmn of a sub-process content, name in any case" 0 $? 'name="Pick items"' $O/cli_pick.bpmn
$CLI export $O/sample.dmj --format bpmn --process nosuch > /dev/null 2> $O/cli_err.txt; check "export bpmn: unknown diagram" 1 $? "No process diagram named" $O/cli_err.txt
$CLI import $O/cli_order.bpmn --out $O/cli_bpmn.dmj 2> $O/cli_err.txt; check "import bpmn into a new document" 0 $? '"Order to Cash": 10 elements, 13 flows, 2 pools, 1 sub-process diagram(s) (bpmn)' $O/cli_err.txt
$CLI import $O/cli_order.bpmn --into $O/sample.dmj --out $O/cli_into.dmj 2> /dev/null; check "import bpmn into an existing document" 0 $?
$CLI processes $O/cli_into.dmj > $O/cli_processes.txt 2>/dev/null; check "the imported diagram gets a free name" 0 $? "Order to Cash 2" $O/cli_processes.txt
$CLI validate $O/cli_into.dmj --process "Order to Cash 2" --fail-on info > $O/cli_validate.txt 2>/dev/null; check "validate one process diagram" 2 $? "uses data but is not linked to a business process" $O/cli_validate.txt
$CLI validate $O/cli_into.dmj --model Warehouse --process x > /dev/null 2> $O/cli_err.txt; check "validate: --model and --process together are refused" 1 $? "not both" $O/cli_err.txt
$CLI import tests/fixtures/bpmn-corpus/vendor__signavio-complex-no-extensions.bpmn --out $O/cli_signavio.dmj 2> $O/cli_err.txt; check "import a Signavio file (format from the content)" 0 $? "17 pools, 1 sub-process diagram(s) (bpmn)" $O/cli_err.txt
$CLI import tests/fixtures/bpmn-corpus/error__not-bpmn.bpmn > /dev/null 2> $O/cli_err.txt; check "a file that is not BPMN is a clear error" 1 $? "Not a BPMN 2.0 file" $O/cli_err.txt
printf '<?xml version="1.0"?><!DOCTYPE d [<!ENTITY a "aaaaaaaa">]><definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL">&a;</definitions>' > $O/cli_bomb.bpmn
$CLI import $O/cli_bomb.bpmn > /dev/null 2> $O/cli_err.txt; check "DOCTYPE and entities are refused" 1 $? "DOCTYPE and entity declarations are not allowed" $O/cli_err.txt

# --- 0.4: live PostgreSQL (embedded server, real driver) -------------------------------------
PORT=54377
node scripts/pg_server.mjs $PORT > $O/pg_server.log 2>&1 &
PGPID=$!
for i in $(seq 1 100); do grep -q ready $O/pg_server.log 2>/dev/null && break; sleep 0.2; done
URL="postgres://postgres@127.0.0.1:$PORT/postgres?sslmode=disable"
$CLI db-drift $O/sample.dmj --model Warehouse > /dev/null 2> $O/cli_err.txt; check "db commands need a connection" 1 $? "MODELER_DB_URL" $O/cli_err.txt
MODELER_DB_URL="postgres://postgres@127.0.0.1:1/x" $CLI db-drift $O/sample.dmj --model Warehouse > /dev/null 2> $O/cli_err.txt; check "unreachable server is a clear error" 1 $? "Cannot connect to PostgreSQL" $O/cli_err.txt
export MODELER_DB_URL="$URL"
$CLI db-drift $O/sample.dmj --model Logical > /dev/null 2> $O/cli_err.txt; check "db-drift refuses a logical model" 1 $? "needs a physical model" $O/cli_err.txt
$CLI db-drift $O/sample.dmj --model Warehouse > $O/cli_db.txt 2>/dev/null; check "db-drift: empty database differs" 2 $? "Create table CUSTOMER" $O/cli_db.txt
$CLI db-apply $O/sample.dmj --model Warehouse > $O/cli_db_apply.sql 2> $O/cli_err.txt; check "db-apply without --yes is a dry run" 2 $? "dry run" $O/cli_err.txt
$CLI db-drift $O/sample.dmj --model Warehouse > /dev/null 2>&1; check "dry run changed nothing" 2 $?
$CLI db-apply $O/sample.dmj --model Warehouse --yes > /dev/null 2> $O/cli_err.txt; check "db-apply --yes creates the schema" 0 $? "0 difference(s) left" $O/cli_err.txt
$CLI db-drift $O/sample.dmj --model Warehouse > $O/cli_db.txt 2>/dev/null; check "db-drift: database now matches" 0 $? "No differences" $O/cli_db.txt
$CLI db-apply $O/sample.dmj --model Warehouse --yes > $O/cli_db.txt 2>/dev/null; check "db-apply is idempotent" 0 $? "nothing to apply" $O/cli_db.txt
$CLI db-import --out $O/cli_live.dmj 2> $O/cli_err.txt; check "db-import reverse engineers the live schema" 0 $? "7 tables, 0 views, 7 relationships (schema public)" $O/cli_err.txt
$CLI diff $O/sample.dmj $O/cli_live.dmj --model Warehouse --target public > $O/cli_diff.txt 2>/dev/null; check "live import equals the design" 0 $? "No differences" $O/cli_diff.txt
cat > $O/evolve.mjs <<'JS'
// The design moves on: one column added, one widened, one dropped.
export default (doc) => {
  const m = doc.models.find((x) => x.name === 'Warehouse');
  const c = m.entities.find((e) => e.name === 'CUSTOMER');
  c.attributes.push({ id: 'newcol', name: 'PHONE', dataType: 'VARCHAR', length: 30, nullable: true, isPK: false });
  c.attributes.find((a) => a.name === 'CUSTOMER_NAME').length = 200;
  const s = m.entities.find((e) => e.name === 'SUPPLIER');
  s.attributes = s.attributes.filter((a) => a.name !== 'LEGACY_CODE' && a.name !== 'SUPPLIER_NAME');
};
JS
$CLI run $O/evolve.mjs $O/sample.dmj --out $O/cli_evolved.dmj 2>/dev/null; check "design evolves" 0 $?
$CLI db-drift $O/cli_evolved.dmj --model Warehouse --sql > $O/cli_db_alter.sql 2>/dev/null; check "db-drift --sql writes the ALTER script" 2 $? "ALTER TABLE public.customer ADD COLUMN PHONE VARCHAR(30) NULL" $O/cli_db_alter.sql
$CLI db-apply $O/cli_evolved.dmj --model Warehouse --yes > /dev/null 2> $O/cli_err.txt; check "db-apply refuses to drop a column" 1 $? "would delete data" $O/cli_err.txt
$CLI db-drift $O/cli_evolved.dmj --model Warehouse > /dev/null 2>&1; check "refusal changed nothing" 2 $?
$CLI db-apply $O/cli_evolved.dmj --model Warehouse --yes --allow-drop > /dev/null 2> $O/cli_err.txt; check "db-apply --allow-drop applies everything" 0 $? "0 difference(s) left" $O/cli_err.txt
$CLI db-drift $O/cli_evolved.dmj --model Warehouse > $O/cli_db.txt 2>/dev/null; check "evolved design matches the database" 0 $? "No differences" $O/cli_db.txt
$CLI db-import --schema nosuch --out $O/cli_none.dmj > /dev/null 2> $O/cli_err.txt; check "an empty schema gives an empty model, not an error" 0 $? "0 tables" $O/cli_err.txt
unset MODELER_DB_URL
kill $PGPID 2>/dev/null
wait $PGPID 2>/dev/null
exit $fail
