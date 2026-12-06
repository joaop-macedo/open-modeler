"""Third-party checks of non-SQL exports written by `npm test`.
  - warehouse.avsc    parsed by fastavro (the reference Avro implementation for Python)
  - dictionary.docx   opened by python-docx
Usage: python scripts/check_exports.py tests/out
"""
import json
import pathlib
import sys
import zipfile

import docx
import fastavro

out = pathlib.Path(sys.argv[1])
fail = 0

def check(label, ok, detail=""):
    global fail
    print(f"{'ok  ' if ok else 'FAIL'} {label}{(' - ' + detail) if detail else ''}")
    fail += 0 if ok else 1

records = json.loads((out / "warehouse.avsc").read_text())
named = {}
parsed = [fastavro.parse_schema(r, named_schemas=named) for r in records]
check("Avro: every record parses", len(parsed) == len(records) and len(records) == 7, f"{len(records)} records")
# write and read one row through the schema: proves the types are usable, not just well-formed
import datetime, decimal, io
line = next(r for r in records if r["name"] == "ORDER_LINE")
buf = io.BytesIO()
row = {"LINE_NUM": 1, "ORDER_NUM": 10, "QTY": 2, "LINE_AMT": decimal.Decimal("19.90"), "PRODUCT_ID": 5}
fastavro.writer(buf, fastavro.parse_schema(line), [row])
buf.seek(0)
back = list(fastavro.reader(buf))
check("Avro: a row written with the schema reads back", back == [row], str(back))

path = out / "dictionary.docx"
check("DOCX: zip container is intact", zipfile.ZipFile(path).testzip() is None)
d = docx.Document(str(path))
text = "\n".join(p.text for p in d.paragraphs)
check("DOCX: title and headings", d.paragraphs[0].text == "Sales Sample" and "Warehouse" in text and "Business Glossary" in text)
check("DOCX: styles are applied", d.paragraphs[0].style.name == "Title" and any(p.style.name == "heading 1" or p.style.name == "Heading 1" for p in d.paragraphs))
check("DOCX: escaped text reads back as written", 'Buys <things> & "stuff"' in text and "second line" in text)
check("DOCX: tables", len(d.tables) >= 14, f"{len(d.tables)} tables")
first = d.tables[0]
check("DOCX: attribute table content", [c.text for c in first.rows[0].cells][:3] == ["Name", "Data type", "Null"] and first.rows[1].cells[0].text == "Customer ID")
sys.exit(1 if fail else 0)
