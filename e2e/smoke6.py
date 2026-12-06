"""Sixth browser pass: version 1.0 (toolbar DDL and F9, copy/cut/paste, align/distribute, zoom to
selection, business data objects, security roles, property definitions, find and replace, report
builder, JPEG, print, Parquet/DBML/YAML import, DBML/XSD/OWL export, MongoDB containment, Hive)
plus an axe-core accessibility audit of the main screen and the 1.0 dialogs."""
import json
import pathlib
import re
import sys

import docx
import rdflib
from lxml import etree
from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "e2e" / "out"
OUT.mkdir(parents=True, exist_ok=True)
AXE = (ROOT / "node_modules" / "axe-core" / "axe.min.js").read_text()
errors = []
a11y = {}


def menu(page, name, item):
    page.get_by_role("menubar").get_by_role("menuitem", name=name, exact=True).click()
    page.get_by_role("menu").get_by_role("menuitem", name=re.compile("^" + re.escape(item))).click()


def mid(locator):
    b = locator.bounding_box()
    return b["x"] + b["width"] / 2, b["y"] + 12


def closed(page):
    expect(page.get_by_role("dialog")).to_have_count(0)


def download(page, action, name):
    with page.expect_download() as dl:
        action()
    path = OUT / name
    dl.value.save_as(str(path))
    return path


def box(page, text):
    title = page.locator("text[text-anchor='middle'][font-weight='bold']", has_text=re.compile("^" + re.escape(text) + "$"))
    return page.locator("svg.canvas [data-eid]").filter(has=title)


def audit(page, label):
    """axe-core, WCAG 2.1 A/AA rules. The script is evaluated through the debugger, so the page's
    own Content-Security-Policy stays in force."""
    page.wait_for_timeout(250)  # let the dialog's opening animation finish
    page.evaluate(AXE)
    res = page.evaluate("""async () => {
        const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) }));
    }""")
    a11y[label] = res


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
    ctx = browser.new_context(viewport={"width": 1500, "height": 900}, accept_downloads=True)
    ctx.add_init_script(
        "delete window.showSaveFilePicker; delete window.showOpenFilePicker;"
        "window.__prints = 0;"
        "window.print = () => { window.__printed = !!document.querySelector('#print-root svg') && document.body.classList.contains('printing-diagram');"
        " window.__prints++; window.dispatchEvent(new Event('afterprint')); };"
    )
    page = ctx.new_page()
    requests = []
    page.on("request", lambda r: requests.append(r.url))
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("dialog", lambda d: d.accept())
    page.goto((ROOT / "dist" / "index.html").as_uri())
    menu(page, "File", "Open Sample")
    boxes = page.locator("svg.canvas [data-eid]")
    expect(boxes).to_have_count(6)
    dlg = page.get_by_role("dialog")
    audit(page, "main screen (logical model)")

    # --- 1 physical model, toolbar DDL button and F9
    menu(page, "Model", "Generate Physical Model")
    page.get_by_test_id("platform").select_option("postgres")
    page.get_by_test_id("derive-ok").click()
    expect(boxes).to_have_count(7)
    page.get_by_test_id("tb-ddl").click()
    expect(page.get_by_test_id("script")).to_have_value(re.compile("CREATE TABLE CUSTOMER"))
    page.keyboard.press("Escape")
    closed(page)
    page.keyboard.press("F9")
    expect(page.get_by_test_id("script")).to_have_value(re.compile("CREATE TABLE CUSTOMER"))
    page.keyboard.press("Escape")
    closed(page)
    print("1 DDL from the toolbar and from F9")

    # --- 2 copy, paste, cut, undo
    rels = page.locator("svg.canvas [data-rid]")
    rel_count = rels.count()
    page.mouse.click(*mid(box(page, "CUSTOMER")))
    page.keyboard.press("Control+c")
    page.keyboard.press("Control+v")
    expect(boxes).to_have_count(8)
    expect(box(page, "CUSTOMER_2")).to_have_count(1)
    page.keyboard.press("Control+z")
    expect(boxes).to_have_count(7)
    page.mouse.click(*mid(box(page, "SUPPLIER")))
    page.keyboard.press("Control+x")
    expect(boxes).to_have_count(6)
    page.keyboard.press("Control+v")
    expect(boxes).to_have_count(7)
    expect(box(page, "SUPPLIER")).to_have_count(1)
    page.keyboard.press("Control+z")
    page.keyboard.press("Control+z")
    expect(boxes).to_have_count(7)
    expect(rels).to_have_count(rel_count)
    print("2 copy/paste gives CUSTOMER_2; cut and paste; undo restores every relationship")

    # --- 3 align and distribute, zoom to selection
    names = ["CUSTOMER", "PRODUCT", "SUPPLIER"]
    c0 = page.get_by_test_id("canvas").bounding_box()
    page.mouse.click(*mid(box(page, names[0])))
    for n in names[1:]:
        page.keyboard.down("Shift")
        page.mouse.click(*mid(box(page, n)))
        page.keyboard.up("Shift")
    menu(page, "Layout", "Align Left")
    xs = [box(page, n).bounding_box()["x"] for n in names]
    assert max(xs) - min(xs) < 1.5, xs
    menu(page, "Layout", "Distribute Vertically")
    rects = sorted((box(page, n).bounding_box() for n in names), key=lambda b: b["y"])
    gaps = [rects[i + 1]["y"] - (rects[i]["y"] + rects[i]["height"]) for i in range(2)]
    assert abs(gaps[0] - gaps[1]) < 2, gaps
    page.keyboard.press("Control+z")
    page.keyboard.press("Control+z")
    page.mouse.click(c0["x"] + 5, c0["y"] + c0["height"] - 5)  # empty canvas: clears the selection
    page.mouse.click(*mid(box(page, "SUPPLIER")))
    closed(page)
    menu(page, "View", "Zoom to Selection")
    c = page.get_by_test_id("canvas").bounding_box()
    s = box(page, "SUPPLIER").bounding_box()
    assert abs((s["x"] + s["width"] / 2) - (c["x"] + c["width"] / 2)) < 60, (s, c)
    page.keyboard.press("Control+0")
    print("3 align left, distribute vertically (equal gaps), undo; zoom to selection centres the table")

    # --- 4 business data object (group)
    page.mouse.click(*mid(box(page, "CUSTOMER")))
    page.keyboard.down("Shift")
    page.mouse.click(*mid(box(page, "SALES_ORDER")))
    page.keyboard.up("Shift")
    menu(page, "Model", "Business Data Object from Selection")
    expect(page.get_by_test_id("group-name")).to_be_visible()
    audit(page, "business data object editor")
    page.get_by_test_id("group-name").fill("Order to Cash")
    page.get_by_test_id("group-ok").click()
    closed(page)
    groups = page.locator("svg.canvas [data-gid]")
    expect(groups).to_have_count(1)
    expect(page.locator("svg.canvas")).to_contain_text("Order to Cash")
    print("4 business data object drawn around its members and renamed")

    # --- 5 security roles reach the DDL
    menu(page, "Model", "Security Roles")
    page.get_by_test_id("role-add").click()
    page.get_by_test_id("role-name").fill("analyst")
    page.get_by_test_id("priv-CUSTOMER-S").click()
    page.get_by_test_id("priv-SALES_ORDER-I").click()
    audit(page, "security roles")
    page.get_by_test_id("roles-ok").click()
    closed(page)
    page.keyboard.press("F9")
    ddl = page.get_by_test_id("script").input_value()
    assert "CREATE ROLE analyst" in ddl and "GRANT SELECT ON CUSTOMER TO analyst" in ddl and "GRANT INSERT ON SALES_ORDER TO analyst" in ddl, ddl[-600:]
    page.keyboard.press("Escape")
    closed(page)
    print("5 security role with privileges written into the DDL")

    # --- 6 property definitions drive validation
    menu(page, "Governance", "Property Definitions")
    page.get_by_test_id("propdef-add").click()
    page.get_by_test_id("propdef-name").fill("Source system")
    page.get_by_test_id("propdef-type").select_option("list")
    page.get_by_test_id("propdef-options").fill("CRM\nERP")
    page.get_by_test_id("propdef-applies").select_option("entity")
    dlg.get_by_label("Required").check()
    audit(page, "property definitions")
    page.get_by_test_id("propdefs-ok").click()
    closed(page)
    page.get_by_role("button", name="Validate").click()
    expect(dlg).to_contain_text('has no value for required property "Source system"')
    page.keyboard.press("Escape")
    closed(page)
    page.mouse.dblclick(*mid(box(page, "PRODUCT")))
    dlg.get_by_role("tab", name="General").click()
    expect(dlg.get_by_label("Source system")).to_be_visible()
    dlg.get_by_label("Source system").select_option("ERP")
    page.get_by_role("button", name="OK").click()
    closed(page)
    print("6 required list property: validation reports it, the entity editor offers its values")

    # --- 7 find and replace, then undo
    page.keyboard.press("Control+h")
    page.get_by_test_id("find-text").fill("SUPPLIER")
    page.get_by_test_id("replace-text").fill("VENDOR")
    expect(page.get_by_test_id("find-count")).to_contain_text(re.compile(r"\d"))
    audit(page, "find and replace")
    page.get_by_test_id("replace-all").click()
    page.keyboard.press("Escape")
    closed(page)
    expect(box(page, "VENDOR")).to_have_count(1)
    page.keyboard.press("Control+z")
    expect(box(page, "SUPPLIER")).to_have_count(1)
    print("7 find and replace renamed SUPPLIER to VENDOR; undo put it back")

    # --- 8 report builder: one model, DDL section, HTML and Word
    menu(page, "File", "Data Dictionary Report (HTML)")
    audit(page, "report builder")
    dlg.get_by_label(re.compile(r"^Logical \(")).uncheck()
    dlg.get_by_label(re.compile(r"^DDL of each table")).check()
    page.get_by_test_id("report-title").fill("Warehouse dictionary")
    html = download(page, lambda: page.get_by_test_id("report-ok").click(), "ui6-report.html").read_text()
    closed(page)
    assert "<h1>Warehouse dictionary</h1>" in html and "CREATE TABLE CUSTOMER" in html and "<svg" in html, html[:300]
    assert ">Logical</a>" not in html
    menu(page, "File", "Data Dictionary (Word)")
    dlg.get_by_label(re.compile(r"^DDL of each table")).check()
    path = download(page, lambda: page.get_by_test_id("report-ok").click(), "ui6.docx")
    closed(page)
    text = "\n".join(par.text for par in docx.Document(str(path)).paragraphs)
    assert "CREATE TABLE CUSTOMER" in text and "Logical" in text, text[:300]
    print("8 report builder: HTML limited to one model with DDL and diagram; Word with DDL")

    # --- 9 JPEG and print
    jpg = download(page, lambda: menu(page, "File", "Export Diagram as JPEG"), "ui6.jpg")
    assert jpg.read_bytes()[:3] == b"\xff\xd8\xff"
    menu(page, "File", "Print Diagram")
    page.wait_for_function("window.__prints === 1")
    assert page.evaluate("window.__printed") is True
    expect(page.locator("#print-root")).to_have_count(0)
    assert page.evaluate("document.body.classList.contains('printing-diagram')") is False
    print("9 JPEG export; print shows only the diagram and cleans up afterwards")

    # --- 10 MongoDB containment from the relationship editor
    before = download(page, lambda: menu(page, "File", "MongoDB Validators"), "ui6-before.js").read_text().count("db.createCollection(")
    line = page.locator("svg.canvas [data-rid]").first
    lb = line.bounding_box()
    page.mouse.dblclick(lb["x"] + lb["width"] / 2, lb["y"] + lb["height"] / 2)
    expect(dlg).to_contain_text("Relationship Editor")
    dlg.get_by_label(re.compile("^Embed the child")).check()
    audit(page, "relationship editor")
    page.get_by_test_id("rel-ok").click()
    closed(page)
    script = download(page, lambda: menu(page, "File", "MongoDB Validators"), "ui6-after.js").read_text()
    assert script.count("db.createCollection(") == before - 1, (before, script.count("db.createCollection("))
    assert '"bsonType": "array"' in script or '"bsonType": "object"' in script
    print(f"10 embedded relationship: {before} collections become {before - 1}, the child is nested in its parent")

    # --- 11 DBML, XSD and OWL exports, checked by their own parsers
    dbml = download(page, lambda: menu(page, "File", "DBML"), "ui6.dbml").read_text()
    assert 'Table "CUSTOMER"' in dbml and "Ref " in dbml
    xsd = download(page, lambda: menu(page, "File", "XML Schema"), "ui6.xsd")
    etree.XMLSchema(etree.parse(str(xsd)))
    ttl = download(page, lambda: menu(page, "File", "OWL Ontology"), "ui6.ttl")
    g = rdflib.Graph()
    g.parse(str(ttl), format="turtle")
    assert len(g) > 50
    print(f"11 DBML, XSD (compiled by lxml) and OWL ({len(g)} triples, parsed by rdflib) exports")

    # --- 12 import: Parquet file, DBML text, OpenAPI in YAML
    menu(page, "Tools", "Import Schema File")
    with page.expect_file_chooser() as fc:
        page.get_by_role("button", name="Load file…").click()
    fc.value.set_files(str(ROOT / "tests" / "fixtures" / "parquet" / "orders.parquet"))
    expect(page.get_by_test_id("schema-binary")).to_contain_text("orders.parquet")
    expect(page.get_by_test_id("schema-format")).to_contain_text("Detect (Apache Parquet")
    audit(page, "import schema file")
    page.get_by_test_id("schema-ok").click()
    expect(page.get_by_test_id("schema-summary")).to_contain_text("Imported 4 entities and 3 relationships")
    page.get_by_test_id("schema-done").click()
    closed(page)
    expect(boxes).to_have_count(4)
    menu(page, "Tools", "Import Schema File")
    page.get_by_test_id("schema-text").fill("Table users {\n  id integer [pk]\n  email varchar(120) [not null]\n}\nTable posts {\n  id int [pk]\n  user_id integer [ref: > users.id]\n}\n")
    expect(page.get_by_test_id("schema-format")).to_contain_text("Detect (DBML")
    page.get_by_test_id("schema-ok").click()
    expect(page.get_by_test_id("schema-summary")).to_contain_text("Imported 2 entities and 1 relationships")
    page.get_by_test_id("schema-done").click()
    menu(page, "Tools", "Import Schema File")
    page.get_by_test_id("schema-text").fill("openapi: 3.0.3\ninfo:\n  title: Shop API\n  version: '1'\npaths: {}\ncomponents:\n  schemas:\n    Customer:\n      type: object\n      properties:\n        id: {type: integer}\n        name: {type: string, maxLength: 80}\n")
    expect(page.get_by_test_id("schema-format")).to_contain_text("Detect (OpenAPI")
    page.get_by_test_id("schema-ok").click()
    expect(page.get_by_test_id("schema-summary")).to_contain_text("Imported 1 entities")
    page.get_by_test_id("schema-done").click()
    closed(page)
    print("12 imports: Parquet footer (4 entities), DBML text, OpenAPI written in YAML")

    # --- 13 Apache Hive physical model
    page.get_by_test_id("model-select").select_option(label="Logical")
    menu(page, "Model", "Generate Physical Model")
    page.get_by_test_id("platform").select_option("hive")
    page.get_by_test_id("derive-ok").click()
    page.keyboard.press("F9")
    hive = page.get_by_test_id("script").input_value()
    assert "PRIMARY KEY (CUSTOMER_ID) DISABLE NOVALIDATE" in hive and "FOREIGN KEY" in hive and "DISABLE NOVALIDATE" in hive, hive[:500]
    page.keyboard.press("Escape")
    closed(page)
    print("13 Apache Hive model: informational keys written as DISABLE NOVALIDATE")

    # --- 14 the entity editor dialog for the audit, then no network
    page.mouse.dblclick(*mid(box(page, "CUSTOMER")))
    expect(dlg).to_be_visible()
    audit(page, "entity editor: columns")
    dlg.get_by_role("tab", name="Keys & Indexes").click()
    audit(page, "entity editor: keys and indexes")
    dlg.get_by_role("tab", name="General").click()
    audit(page, "entity editor: general")
    page.keyboard.press("Escape")
    closed(page)
    for top, item, label in (("Model", "Domains", "domains"), ("Model", "Validate Model", "validation"), ("Tools", "Bulk Editor", "bulk editor"),
                             ("Tools", "Generate Database (DDL)", "DDL"), ("Tools", "Compare and Merge", "compare"), ("Governance", "Business Glossary", "glossary"),
                             ("Tools", "Naming Standards", "naming standards"), ("Tools", "Reverse Engineer from SQL", "reverse engineer"),
                             ("Governance", "Classification Tags", "classification tags"), ("Governance", "Source-to-Target Mappings", "mappings"),
                             ("Governance", "Lineage Diagram", "lineage diagram"), ("Governance", "CRUD Matrix", "CRUD matrix"),
                             ("Model", "Model Properties", "model properties"), ("Model", "New Submodel", "new submodel"), ("Model", "Schema Objects", "schema objects"),
                             ("Model", "New Model", "new model"), ("Model", "Generate Model", "generate model"), ("Tools", "Import Data Dictionary", "CSV import")):
        menu(page, top, item)
        expect(dlg).to_be_visible()
        audit(page, label)
        page.keyboard.press("Escape")
        closed(page)
    external = [u for u in requests if not u.startswith(("file:", "blob:", "data:"))]
    assert not external, external
    print(f"14 no network requests: {len(requests)} requests, all local")
    browser.close()

problems = 0
print("\nACCESSIBILITY (axe-core, WCAG 2.1 A/AA):")
for label, violations in a11y.items():
    serious = [v for v in violations if v["impact"] in ("serious", "critical")]
    problems += len(serious)
    print(f"  {label}: {len(violations)} rule(s) violated, {len(serious)} serious or critical")
    for v in violations:
        print(f"    [{v['impact']}] {v['id']}: {v['help']} -> {v['nodes']}")
(OUT / "a11y.json").write_text(json.dumps(a11y, indent=1))

if errors:
    print("\nCONSOLE PROBLEMS:")
    for e in errors:
        print("  ", e[:300])
    sys.exit(1)
if problems:
    print(f"\n{problems} serious accessibility problem(s)")
    sys.exit(1)
print("\nALL OK, no console errors, no serious accessibility problems")
