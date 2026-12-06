"""Third-party syntax check of generated scripts.
sqlglot parses every dialect; pglast (the real PostgreSQL parser) checks the Postgres files.
Usage: python scripts/check_sql.py tests/out
"""
import pathlib
import re
import sys

import sqlglot
from sqlglot.errors import ParseError

DIALECT = {"sqlserver": "tsql", "postgres": "postgres", "mysql": "mysql", "oracle": "oracle", "snowflake": "snowflake",
           "bigquery": "bigquery", "redshift": "redshift", "databricks": "databricks", "synapse": "tsql", "fabric": "fabric", "teradata": "teradata",
           "hive": "hive"}
# Db2 and SAP HANA have no grammar in sqlglot; their scripts are generated but not parser-checked.

try:
    import pglast
except ImportError:
    pglast = None

failed = 0
total_opaque = 0
checked = 0
clean = 0
for path in sorted(pathlib.Path(sys.argv[1]).glob("*.sql")):
    platform = path.stem.rsplit("_", 1)[-1]
    if platform not in DIALECT:
        continue
    text = path.read_text()
    text = re.sub(r"^GO\s*$", "", text, flags=re.M)
    if platform in ("synapse", "fabric"):
        # sqlglot's T-SQL grammar predates Synapse's NOT ENFORCED keys (documented by Microsoft);
        # strip the suffix so the rest of each statement is still checked.
        text = text.replace(" NOT ENFORCED", "")
    if platform == "hive":
        # Hive's informational keys end in DISABLE NOVALIDATE [RELY|NORELY] (Apache Hive LanguageManual DDL,
        # "Constraints" and "Alter Table Constraints"); sqlglot's Hive grammar lacks the modifier, so it
        # is removed and the rest of each statement is still checked.
        text = re.sub(r" DISABLE NOVALIDATE( RELY| NORELY)?", "", text)
    stmts = [s.strip() for s in text.split(";\n") if s.strip() and not all(l.startswith("--") or not l.strip() for l in s.splitlines())]
    bad = 0
    opaque = []
    if platform == "teradata":
        # Teradata writes CREATE INDEX name (cols) ON table (vendor documentation, "CREATE INDEX");
        # sqlglot's grammar does not cover that order, so those statements are not parser-checked.
        stmts = [s for s in stmts if not re.search(r"CREATE (UNIQUE )?INDEX \w+ \(", s)]
    for stmt in stmts:
        try:
            tree = sqlglot.parse_one(stmt, read=DIALECT[platform], error_level=sqlglot.ErrorLevel.RAISE)
            if isinstance(tree, sqlglot.exp.Command):
                # sqlglot has no grammar for this statement (e.g. CREATE ROLE): accepted, not checked.
                opaque.append(" ".join(re.sub(r"(--[^\n]*\n)+", "", stmt).split()[:3]))
        except ParseError as exc:
            bad += 1
            print(f"  sqlglot FAIL [{path.name}]: {stmt[:110]!r}\n    {str(exc)[:200]}")
    pg = ""
    if platform == "postgres" and pglast is not None:
        try:
            n = len(pglast.parse_sql(text))
            pg = f", pglast OK ({n} statements)"
        except Exception as exc:  # noqa: BLE001
            bad += 1
            pg = f", pglast FAIL: {exc}"
    unchecked = f", {len(opaque)} not checked (no sqlglot grammar: {', '.join(sorted(set(opaque)))})" if opaque and not pg.startswith(", pglast OK") else ""
    print(f"{path.name}: {len(stmts)} statements, {bad} failed{pg}{unchecked}")
    failed += bad
    total_opaque += 0 if pg.startswith(", pglast OK") else len(opaque)
    checked += 1
    clean += 0 if bad else 1
print(f"TOTAL: {checked} scripts checked, {clean} clean, {failed} failing statements, {total_opaque} statements sqlglot cannot check")
sys.exit(1 if failed else 0)
