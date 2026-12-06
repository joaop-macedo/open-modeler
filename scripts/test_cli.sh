#!/usr/bin/env bash
# Exercises the built command line (dist-cli/modeler.mjs) against fixtures written by `npm test`.
set -u
cd "$(dirname "$0")/.."
CLI="node dist-cli/modeler.mjs"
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
exit $fail
