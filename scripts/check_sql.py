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
           "bigquery": "bigquery", "redshift": "redshift", "databricks": "databricks", "synapse": "tsql"}

try:
    import pglast
except ImportError:
    pglast = None

failed = 0
for path in sorted(pathlib.Path(sys.argv[1]).glob("*.sql")):
    platform = path.stem.rsplit("_", 1)[-1]
    if platform not in DIALECT:
        continue
    text = path.read_text()
    text = re.sub(r"^GO\s*$", "", text, flags=re.M)
    if platform == "synapse":
        # sqlglot's T-SQL grammar predates Synapse's NOT ENFORCED keys (documented by Microsoft);
        # strip the suffix so the rest of each statement is still checked.
        text = text.replace(" NOT ENFORCED", "")
    stmts = [s.strip() for s in text.split(";\n") if s.strip() and not all(l.startswith("--") or not l.strip() for l in s.splitlines())]
    bad = 0
    for stmt in stmts:
        try:
            sqlglot.parse_one(stmt, read=DIALECT[platform], error_level=sqlglot.ErrorLevel.RAISE)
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
    print(f"{path.name}: {len(stmts)} statements, {bad} failed{pg}")
    failed += bad
sys.exit(1 if failed else 0)
