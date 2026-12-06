"""Third-party checks of non-SQL exports written by `npm test`.
  - warehouse.avsc    parsed by fastavro (the reference Avro implementation for Python)
  - dictionary.docx   opened by python-docx
  - bpmn/*.bpmn       validated against the OMG BPMN 2.0 XML Schema by lxml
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

# XML Schema: lxml compiles every schema; the sample document validates; the one with a
# repeated key is rejected.
from lxml import etree
for xsd in sorted((out / "xsd").glob("*.xsd")):
    schema = etree.XMLSchema(etree.parse(str(xsd)))
    good = xsd.with_suffix(".xml")
    bad = xsd.with_name(xsd.stem + ".bad.xml")
    ok = schema.validate(etree.parse(str(good)))
    check(f"XSD {xsd.stem}: sample document is valid", ok, "" if ok else str(schema.error_log.last_error))
    rejected = not schema.validate(etree.parse(str(bad)))
    reason = str(schema.error_log.last_error) if rejected else "accepted"
    check(f"XSD {xsd.stem}: repeated key is rejected", rejected and ("Duplicate key" in reason or "duplicate" in reason.lower()), reason[:120])

# OWL: rdflib parses each ontology; classes and properties match the model.
import rdflib
from rdflib.namespace import OWL, RDF
for ttl in sorted((out / "owl").glob("*.ttl")):
    g = rdflib.Graph()
    g.parse(str(ttl), format="turtle")
    want = json.loads(ttl.with_suffix(".json").read_text())
    got = {
        "classes": len(set(g.subjects(RDF.type, OWL.Class))),
        "datatypeProperties": len(set(g.subjects(RDF.type, OWL.DatatypeProperty))),
        "objectProperties": len(set(g.subjects(RDF.type, OWL.ObjectProperty))),
        "keys": len(set(g.subjects(OWL.hasKey, None))),
    }
    check(f"OWL {ttl.stem}: parses and matches the model", got == want, f"{got} vs {want}")

# BPMN 2.0: every file the exporter wrote validates against the OMG schema (BPMN20.xsd with DI).
bpmn_xsd = pathlib.Path(__file__).resolve().parent.parent / "tests" / "fixtures" / "bpmn-xsd" / "BPMN20.xsd"
bpmn_schema = etree.XMLSchema(etree.parse(str(bpmn_xsd)))
bpmn_files = sorted((out / "bpmn").glob("*.bpmn"))
bad = []
for f in bpmn_files:
    if not bpmn_schema.validate(etree.parse(str(f))):
        bad.append(f"{f.name}: {bpmn_schema.error_log.last_error}")
check(f"BPMN: {len(bpmn_files)} exported files validate against the OMG BPMN 2.0 schema", len(bpmn_files) >= 30 and not bad, "; ".join(bad[:3]))
sample = etree.parse(str(out / "bpmn" / "order_to_cash.bpmn"))
ns = {"bpmn": "http://www.omg.org/spec/BPMN/20100524/MODEL", "bpmndi": "http://www.omg.org/spec/BPMN/20100524/DI"}
check("BPMN: sample has 2 participants, 2 lanes, 3 message flows, 2 diagrams",
      [len(sample.findall(p, ns)) for p in (".//bpmn:participant", ".//bpmn:lane", ".//bpmn:messageFlow", "bpmndi:BPMNDiagram")] == [2, 2, 3, 2])

proc = docx.Document(str(out / "process_report.docx"))
ptext = [p.text for p in proc.paragraphs]
check("DOCX: process diagrams section with activity tables", "Process Diagrams" in ptext and "Pick and pack" in ptext
      and [c.text for c in proc.tables[-1].rows[0].cells] == ["Activity", "Type", "Pool / lane", "Business process", "Data (CRUD)"])

sys.exit(1 if fail else 0)
