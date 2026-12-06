"""Writes the Parquet files the importer is tested against (pyarrow is the reference writer)."""
import pathlib
import sys
import datetime
import decimal

import pyarrow as pa
import pyarrow.parquet as pq

out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "tests/fixtures/parquet")
out.mkdir(parents=True, exist_ok=True)

orders = pa.schema([
    pa.field("order_id", pa.int64(), nullable=False),
    pa.field("customer_code", pa.string(), nullable=False),
    pa.field("status", pa.dictionary(pa.int8(), pa.string())),
    pa.field("total", pa.decimal128(12, 2)),
    pa.field("discount", pa.float32()),
    pa.field("weight_kg", pa.float64()),
    pa.field("paid", pa.bool_()),
    pa.field("placed_at", pa.timestamp("us", tz="UTC"), nullable=False),
    pa.field("local_time", pa.timestamp("ms")),
    pa.field("ship_date", pa.date32()),
    pa.field("pickup_time", pa.time64("us")),
    pa.field("small", pa.int16()),
    pa.field("tiny", pa.int8()),
    pa.field("unsigned", pa.uint32()),
    pa.field("blob", pa.binary()),
    pa.field("fixed", pa.binary(16)),
    pa.field("tags", pa.list_(pa.string())),
    pa.field("ship_to", pa.struct([pa.field("street", pa.string()), pa.field("zip", pa.string(), nullable=False)])),
    pa.field("lines", pa.list_(pa.struct([pa.field("sku", pa.string(), nullable=False), pa.field("qty", pa.int32())]))),
    pa.field("attrs", pa.map_(pa.string(), pa.string())),
])
row = {
    "order_id": [1], "customer_code": ["C1"], "status": ["NEW"], "total": [decimal.Decimal("10.50")], "discount": [0.5],
    "weight_kg": [1.25], "paid": [True], "placed_at": [datetime.datetime(2026, 1, 2, 3, 4, 5, tzinfo=datetime.timezone.utc)],
    "local_time": [datetime.datetime(2026, 1, 2)], "ship_date": [datetime.date(2026, 1, 3)], "pickup_time": [datetime.time(10, 30)],
    "small": [3], "tiny": [1], "unsigned": [7], "blob": [b"ab"], "fixed": [b"0123456789abcdef"], "tags": [["a", "b"]],
    "ship_to": [{"street": "Main", "zip": "13300"}], "lines": [[{"sku": "X", "qty": 2}]], "attrs": [[("k", "v")]],
}
table = pa.Table.from_pydict(row, schema=orders)
pq.write_table(table, out / "orders.parquet")

# legacy writer options: INT96 timestamps and converted types only
legacy = pa.schema([pa.field("id", pa.int32(), nullable=False), pa.field("name", pa.string()), pa.field("ts", pa.timestamp("ns"))])
pq.write_table(pa.Table.from_pydict({"id": [1], "name": ["a"], "ts": [datetime.datetime(2026, 1, 1)]}, schema=legacy),
               out / "legacy.parquet", use_deprecated_int96_timestamps=True, version="1.0", store_schema=False)
# newer logical types: UUID, FLOAT16 and JSON
modern = pa.schema([
    pa.field("id", pa.uuid(), nullable=False),
    pa.field("ratio", pa.float16()),
    pa.field("payload", pa.json_(pa.string())),
    pa.field("ts_ns", pa.timestamp("ns", tz="UTC")),
    pa.field("big", pa.decimal128(30, 4)),
    pa.field("u64", pa.uint64()),
    pa.field("matrix", pa.list_(pa.list_(pa.int32()))),
])
import uuid
pq.write_table(pa.Table.from_pydict({
    "id": [uuid.UUID(int=1).bytes], "ratio": [pa.scalar(0.5, pa.float16()).as_py()], "payload": ['{"a": 1}'],
    "ts_ns": [datetime.datetime(2026, 1, 1, tzinfo=datetime.timezone.utc)], "big": [decimal.Decimal("1.5000")],
    "u64": [1], "matrix": [[[1, 2], [3]]],
}, schema=modern), out / "modern.parquet")

# What pyarrow itself reports for every leaf column: the importer's reader is checked against it.
import json
expected = {}
for f in sorted(out.glob("*.parquet")):
    schema = pq.read_metadata(f).schema
    cols = []
    for i in range(len(schema)):
        c = schema.column(i)
        cols.append({
            "path": c.path, "physical": c.physical_type, "converted": c.converted_type,
            "logical": json.loads(c.logical_type.to_json()), "length": c.length,
            "precision": c.precision, "scale": c.scale,
            "maxDef": c.max_definition_level, "maxRep": c.max_repetition_level,
        })
    md = pq.read_metadata(f)
    # DuckDB reports the schema elements as stored in the footer (pyarrow derives some of them).
    import duckdb
    raw = duckdb.sql(f"select name, type, type_length, repetition_type, num_children, converted_type, scale, precision, logical_type "
                     f"from parquet_schema('{f.as_posix()}')").fetchall()
    elements = [{"name": r[0], "type": r[1], "typeLength": int(r[2]) if r[2] is not None else None, "repetition": r[3],
                 "numChildren": r[4], "converted": r[5], "scale": r[6], "precision": r[7], "logical": r[8]} for r in raw]
    expected[f.name] = {"rows": md.num_rows, "createdBy": md.created_by, "columns": cols, "elements": elements}
(out / "expected.json").write_text(json.dumps(expected, indent=1) + "\n")
print("wrote", sorted(p.name for p in out.glob("*")))
