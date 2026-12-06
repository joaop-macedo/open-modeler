"""Fifth browser pass: version 0.4 (notes, manual routing, entity patterns, index options, domain values,
class words, schema import, lineage diagram, CRUD matrix, Word/Avro/MongoDB exports, printable report)."""
import json
import pathlib
import re
import sys

import docx
import fastavro
import pypdf
from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "e2e" / "out"
OUT.mkdir(parents=True, exist_ok=True)
errors = []


def menu(page, name, item):
    page.get_by_role("menubar").get_by_role("menuitem", name=name, exact=True).click()
    page.get_by_role("menu").get_by_role("menuitem", name=re.compile("^" + re.escape(item))).click()


def mid(locator):
    b = locator.bounding_box()
    return b["x"] + b["width"] / 2, b["y"] + 12


def closed(page):
    expect(page.get_by_role("dialog")).to_have_count(0)


def ddl_text(page):
    menu(page, "Tools", "Generate Database (DDL)")
    text = page.get_by_test_id("script").input_value()
    page.keyboard.press("Escape")
    closed(page)
    return text


def world_to_screen(page, x, y):
    t = page.locator("svg.canvas > g[transform]").get_attribute("transform")
    tx, ty, z = map(float, re.match(r"translate\(([-\d.e]+),([-\d.e]+)\) scale\(([-\d.e]+)\)", t).groups())
    r = page.get_by_test_id("canvas").bounding_box()
    return r["x"] + tx + x * z, r["y"] + ty + y * z


def segments(d):
    nums = [float(n) for n in re.findall(r"-?\d+(?:\.\d+)?", d)]
    pts = list(zip(nums[0::2], nums[1::2]))
    return [(pts[i], pts[i + 1]) for i in range(0, len(pts) - 1, 2)]


def download(page, action, name):
    with page.expect_download() as dl:
        action()
    path = OUT / name
    dl.value.save_as(str(path))
    return path


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
    ctx = browser.new_context(viewport={"width": 1500, "height": 900}, accept_downloads=True)
    ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
    page = ctx.new_page()
    requests = []
    page.on("request", lambda r: requests.append(r.url))
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("dialog", lambda d: d.accept())
    page.goto((ROOT / "dist" / "index.html").as_uri())
    menu(page, "File", "Open Sample")
    boxes = page.locator("svg.canvas [data-eid]")
    notes = page.locator("svg.canvas [data-nid]")
    expect(boxes).to_have_count(6)
    dlg = page.get_by_role("dialog")
    canvas = page.get_by_test_id("canvas").bounding_box()

    # --- 1 notes: place, write, move, resize, delete, undo; an empty note is dropped
    page.keyboard.press("-")
    page.keyboard.press("-")
    page.keyboard.press("n")
    expect(page.get_by_text("Click where the note goes")).to_be_visible()
    page.mouse.click(canvas["x"] + 30, canvas["y"] + canvas["height"] - 130)
    expect(dlg).to_contain_text("Note")
    page.get_by_test_id("note-text").fill("Draft: order lifecycle still under review with the sales team")
    page.get_by_role("button", name="Note color #dbeafe").click()
    page.get_by_test_id("note-ok").click()
    closed(page)
    expect(notes).to_have_count(1)
    expect(notes).to_contain_text("Draft: order lifecycle")
    assert notes.locator("rect").first.get_attribute("fill") == "#dbeafe"
    before = notes.bounding_box()
    page.mouse.move(before["x"] + 20, before["y"] + 10)
    page.mouse.down()
    page.mouse.move(before["x"] + 80, before["y"] - 20, steps=6)
    page.mouse.up()
    after = notes.bounding_box()
    assert after["x"] > before["x"] + 40 and after["y"] < before["y"] - 10, (before, after)
    handle = page.locator("svg.canvas [data-nresize]")
    expect(handle).to_have_count(1)
    hb = handle.bounding_box()
    page.mouse.move(hb["x"] + 4, hb["y"] + 4)
    page.mouse.down()
    page.mouse.move(hb["x"] + 70, hb["y"] + 50, steps=6)
    page.mouse.up()
    grown = notes.locator("rect").first.bounding_box()
    assert grown["width"] > after["width"] + 30 and grown["height"] > after["height"] + 20, (after, grown)
    page.keyboard.press("Delete")
    expect(notes).to_have_count(0)
    page.keyboard.press("Control+z")
    expect(notes).to_have_count(1)
    page.get_by_test_id("tool-note").click()
    page.mouse.click(canvas["x"] + 30, canvas["y"] + 40)
    expect(dlg).to_contain_text("Note")
    page.keyboard.press("Escape")
    closed(page)
    expect(notes).to_have_count(1)
    print("1 notes: placed, written, coloured, moved, resized, deleted, undone; empty note dropped")

    # --- 2 manual routing: drag a line's middle segment, then reset
    page.keyboard.press("Escape")
    rels = page.locator("svg.canvas [data-rid]")
    target = None
    for i in range(rels.count()):
        d = rels.nth(i).locator("path").first.get_attribute("d")
        if len(segments(d)) == 3:
            target = rels.nth(i)
            break
    assert target is not None, "no three-segment line"
    rid = target.get_attribute("data-rid")
    line = page.locator(f'svg.canvas [data-rid="{rid}"]')
    original = line.locator("path").first.get_attribute("d")
    (ax, ay), (bx, by) = segments(original)[1]
    sx, sy = world_to_screen(page, (ax + bx) / 2, (ay + by) / 2)
    page.mouse.move(sx, sy)
    page.mouse.down()
    page.mouse.move(sx + 45, sy + 45, steps=8)
    page.mouse.up()
    closed(page)
    bent = line.locator("path").first.get_attribute("d")
    assert bent != original, "line did not move"
    assert segments(bent)[0][0] == segments(original)[0][0], "the end points must stay attached"
    menu(page, "Layout", "Reset Line Routing")
    expect(line.locator("path").first).to_have_attribute("d", original)
    page.keyboard.press("Control+z")
    expect(line.locator("path").first).to_have_attribute("d", bent)
    print("2 a relationship line's middle segment is dragged, reset and restored with undo")

    # --- 3 entity patterns: SCD type 2, audit columns, retention, properties, masking
    customer = boxes.filter(has_text="Customer Name")
    page.mouse.dblclick(*mid(customer))
    page.get_by_role("tab", name="General").click()
    page.get_by_test_id("entity-scd").select_option("2")
    page.get_by_test_id("entity-scd-apply").click()
    page.get_by_test_id("entity-retention").fill("7 years after the last order")
    dlg.get_by_test_id("prop-add").click()
    dlg.get_by_label("Property name").fill("Source system")
    dlg.get_by_label("Property value").fill("CRM")
    page.get_by_role("tab", name="Attributes").click()
    dlg.locator("table.grid tbody tr").nth(2).click()
    page.get_by_test_id("attr-masking").fill("partial")
    page.get_by_test_id("entity-ok").click()
    closed(page)
    for col in ("Valid From", "Valid To", "Is Current"):
        expect(customer).to_contain_text(col)
    supplier = boxes.filter(has_text="Supplier Name")
    page.mouse.click(*mid(supplier))
    menu(page, "Model", "Add Audit Columns to Selection")
    expect(supplier).to_contain_text("Created By")
    expect(page.locator(".toast")).to_contain_text("4 audit column(s) added")
    print("3 SCD type 2 and audit columns, retention, properties and masking from the editor and the menu")

    # --- 4 domain with reference values bound to Order Status; class words
    menu(page, "Model", "Domains")
    dlg.get_by_role("button", name="+ Add").click()
    dlg.get_by_label("Name", exact=True).fill("Order Status Code")
    dlg.get_by_label("Length").fill("20")
    page.get_by_test_id("domain-values").fill("NEW\nPAID\n\nSHIPPED")
    dlg.get_by_role("button", name="OK").click()
    closed(page)
    order = boxes.filter(has_text="Order Status")
    page.mouse.dblclick(*mid(order))
    dlg.locator("table.grid tbody tr").nth(2).locator("td").last.locator("select").select_option(label="Order Status Code")
    page.get_by_test_id("entity-ok").click()
    closed(page)
    menu(page, "Tools", "Naming Standards")
    page.get_by_test_id("class-words").fill("ID, Name, Date, Number, Code, Amount, Price")
    dlg.get_by_role("button", name="OK").click()
    closed(page)
    page.keyboard.press("F7")
    dlg.get_by_label("Show notes").check()
    expect(dlg.locator(".issues li", has_text="does not end with a class word").first).to_be_visible()
    expect(dlg).to_contain_text('"Customer.Is Current" does not end with a class word')
    page.keyboard.press("Escape")
    closed(page)
    print("4 domain reference values, class-word rule reported by validation")

    # --- 5 generate PostgreSQL: the CHECK, the SCD columns; index kinds and options in the table editor
    menu(page, "Model", "Generate Physical Model")
    page.get_by_test_id("platform").select_option("postgres")
    page.get_by_test_id("derive-ok").click()
    expect(boxes).to_have_count(7)
    ddl = ddl_text(page)
    assert "CONSTRAINT CK_SALES_ORDER_ORDER_STATUS CHECK (ORDER_STATUS IN ('NEW', 'PAID', 'SHIPPED'))" in ddl, ddl[:1500]
    assert "VALID_FROM TIMESTAMP NOT NULL" in ddl and "IS_CURRENT BOOLEAN NOT NULL" in ddl
    pcust = boxes.filter(has_text="CUSTOMER_NAME")
    page.mouse.dblclick(*mid(pcust))
    page.get_by_role("tab", name="Keys & Indexes").click()
    dlg.get_by_role("button", name="+ Add index").click()
    page.get_by_test_id("index-kind").last.select_option("hash")
    page.get_by_test_id("index-where").last.fill("EMAIL_ADDRESS IS NOT NULL")
    dlg.get_by_role("button", name="+ Add index").click()
    dlg.locator(".index-card").last.locator(".chips").first.get_by_role("button", name="CUSTOMER_ID").click()  # cannot remove the only column
    dlg.locator(".index-card").last.locator(".chips").first.get_by_role("button", name="CUSTOMER_NAME").click()
    page.get_by_test_id("index-include").filter(has_text="CREATED_DATE").last.click()
    page.get_by_role("tab", name="DDL").click()
    preview = page.get_by_test_id("entity-ddl").inner_text()
    assert "USING hash (CUSTOMER_ID) WHERE EMAIL_ADDRESS IS NOT NULL" in preview, preview
    assert "(CUSTOMER_ID, CUSTOMER_NAME) INCLUDE (CREATED_DATE)" in preview, preview
    page.get_by_test_id("entity-ok").click()
    closed(page)
    # changing the domain's values updates the existing physical model: one check, new list
    menu(page, "Model", "Domains")
    dlg.locator(".list-item", has_text="Order Status Code").click()
    page.get_by_test_id("domain-values").fill("NEW\nPAID\nSHIPPED\nCANCELLED")
    dlg.get_by_role("button", name="OK").click()
    closed(page)
    ddl = ddl_text(page)
    assert ddl.count("ORDER_STATUS IN (") == 1 and "'CANCELLED'" in ddl, ddl[:1500]
    (OUT / "ui5_postgres.sql").write_text(ddl)
    print("5 PostgreSQL: domain CHECK (updated in place), SCD columns, hash partial index, covering index")

    # --- 6 mapping with join / filter / assertion
    menu(page, "Governance", "Source-to-Target Mappings")
    page.get_by_test_id("map-add").click()
    page.get_by_test_id("map-expr").fill("UPPER(TRIM(CUSTOMER_NAME))")
    page.get_by_test_id("map-join").fill("c.id = o.customer_id")
    page.get_by_test_id("map-filter").fill("c.active = 1")
    page.get_by_test_id("map-assert").fill("row count = source")
    page.get_by_test_id("map-ok").click()
    closed(page)
    print("6 mapping with join, filter and assertion")

    # --- 7 lineage diagram: whole document, click-through, focus on one entity
    page.keyboard.press("Escape")
    page.keyboard.press("F6")
    graph = page.get_by_test_id("lineage-graph")
    expect(graph.get_by_test_id("lineage-node")).to_have_count(12)
    expect(graph.get_by_test_id("lineage-edge-generated")).to_have_count(6)
    expect(graph.get_by_test_id("lineage-edge-mapping")).to_have_count(1)
    page.locator('[data-testid="lineage-node"]').filter(has=page.locator("title", has_text="Product (Logical)")).click()
    closed(page)
    expect(page.get_by_test_id("model-select")).to_have_value(re.compile(".+"))
    assert page.get_by_test_id("model-select").locator("option:checked").inner_text() == "Logical"
    expect(boxes.filter(has_text="Unit Price").locator("rect").first).to_have_attribute("stroke", re.compile("#2563eb", re.I))
    page.keyboard.press("F6")
    expect(dlg.get_by_label(re.compile("^Only what flows"))).to_be_checked()
    expect(graph.get_by_test_id("lineage-node")).to_have_count(2)
    svg_path = download(page, lambda: dlg.get_by_role("button", name="Save as SVG…").click(), "lineage.svg")
    assert svg_path.read_text().startswith("<svg") and "Product" in svg_path.read_text()
    page.keyboard.press("Escape")
    closed(page)
    print("7 lineage diagram: 12 nodes, 6 generated and 1 mapping edge, click goes to the entity, focus mode, SVG")

    # --- 8 CRUD matrix
    page.get_by_test_id("model-select").select_option(label="Physical - PostgreSQL")
    menu(page, "Governance", "CRUD Matrix")
    page.get_by_test_id("crud-add").click()
    page.get_by_test_id("crud-add").click()
    page.get_by_test_id("crud-name").nth(0).fill("Take order")
    page.get_by_test_id("crud-name").nth(1).fill("Bill customer")
    page.get_by_test_id("crud-SALES_ORDER-C").nth(0).click()
    page.get_by_test_id("crud-SALES_ORDER-R").nth(0).click()
    page.get_by_test_id("crud-ORDER_LINE-C").nth(0).click()
    page.get_by_test_id("crud-CUSTOMER-R").nth(0).click()
    page.get_by_test_id("crud-SALES_ORDER-U").nth(1).click()
    page.get_by_test_id("crud-SALES_ORDER-U").nth(1).click()  # off again
    page.get_by_test_id("crud-SALES_ORDER-R").nth(1).click()
    expect(page.get_by_test_id("crud-SALES_ORDER-C").nth(0)).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_test_id("crud-SALES_ORDER-U").nth(1)).to_have_attribute("aria-pressed", "false")
    gaps = page.get_by_test_id("crud-gaps")
    expect(gaps).to_contain_text("CUSTOMER is never created by any process.")
    expect(gaps).to_contain_text("ORDER_LINE is never read by any process.")
    expect(gaps).to_contain_text("PRODUCT is not used by any process.")
    csv_path = download(page, lambda: dlg.get_by_role("button", name="OK and export CSV…").click(), "crud.csv")
    rows = csv_path.read_text(encoding="utf-8-sig").strip().split("\n")
    header = rows[0].strip().split(",")
    take = rows[1].strip().split(",")
    assert take[0] == "Take order" and take[header.index("SALES_ORDER")] == "CR" and take[header.index("CUSTOMER")] == "R", rows
    assert rows[2].strip().split(",")[header.index("SALES_ORDER")] == "R", rows
    menu(page, "Governance", "CRUD Matrix")
    expect(page.get_by_test_id("crud-ORDER_LINE-C").nth(0)).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Escape")
    closed(page)
    print("8 CRUD matrix: cells toggle, findings, CSV export, kept after OK")

    # --- 9 Word, Avro and MongoDB exports
    docx_path = download(page, lambda: (menu(page, "File", "Data Dictionary (Word)"), page.get_by_test_id("report-ok").click()), "ui5.docx")
    d = docx.Document(str(docx_path))
    body = "\n".join(par.text for par in d.paragraphs)
    assert "Physical - PostgreSQL" in body and "Retention: 7 years after the last order" in body and "Source system: CRM" in body, body[:500]
    assert any("mask: partial" in c.text for t in d.tables for r in t.rows for c in r.cells)
    avro_path = download(page, lambda: menu(page, "File", "Avro Schemas"), "ui5.avsc")
    records = json.loads(avro_path.read_text())
    named = {}
    for r in records:
        fastavro.parse_schema(r, named_schemas=named)
    assert {r["name"] for r in records} >= {"CUSTOMER", "SALES_ORDER", "ORDER_LINE"}
    mongo_path = download(page, lambda: menu(page, "File", "MongoDB Validators"), "ui5.mongodb.js")
    assert 'db.createCollection("CUSTOMER"' in mongo_path.read_text()
    print(f"9 Word ({len(d.tables)} tables, opened by python-docx), Avro ({len(records)} records, parsed by fastavro), MongoDB exports")

    # --- 10 printable report: Chrome prints it to PDF, one model per page run
    html_path = download(page, lambda: (menu(page, "File", "Data Dictionary Report (HTML)"), page.get_by_test_id("report-ok").click()), "ui5-report.html")
    rp = ctx.new_page()
    rp.goto(html_path.as_uri())
    pdf_path = OUT / "ui5-report.pdf"
    rp.pdf(path=str(pdf_path), format="A4", print_background=True)
    rp.close()
    reader = pypdf.PdfReader(str(pdf_path))
    pages = [pg.extract_text() for pg in reader.pages]
    # (pypdf maps the hyphen of this font to a private-use code point, hence the wildcard)
    starts = [i for i, t in enumerate(pages) if re.match(r"Physical . PostgreSQL\n", t.lstrip())]
    repeated = [i for i, t in enumerate(pages) if t.lstrip().startswith("Name Data type Null Key")]
    assert len(pages) >= 3 and starts and repeated, (len(pages), [t[:60] for t in pages])
    print(f"10 report prints to a {len(pages)}-page PDF; the physical model starts a new page ({starts[0] + 1}); table headers repeat on {len(repeated)} page(s)")

    # --- 11 schema import: JSON Schema pasted, format detected; garbage refused
    menu(page, "Tools", "Import Schema File")
    page.get_by_test_id("schema-text").fill((ROOT / "tests" / "fixtures" / "order.schema.json").read_text())
    expect(page.get_by_test_id("schema-format").locator("option").first).to_have_text("Detect (JSON Schema)")
    page.get_by_test_id("schema-ok").click()
    expect(page.get_by_test_id("schema-summary")).to_contain_text("3 entities and 2 relationships")
    page.get_by_test_id("schema-done").click()
    closed(page)
    expect(boxes).to_have_count(3)
    expect(boxes.filter(has_text="customerId")).to_have_count(2)  # Customer key, migrated into Order
    menu(page, "Tools", "Import Schema File")
    page.get_by_test_id("schema-text").fill("this is not a schema")
    page.get_by_test_id("schema-ok").click()
    expect(page.get_by_test_id("schema-error")).to_contain_text("could not be recognised")
    page.get_by_test_id("schema-format").select_option("protobuf")
    page.get_by_test_id("schema-ok").click()
    expect(page.get_by_test_id("schema-error")).to_contain_text("No message definitions")
    page.keyboard.press("Escape")
    closed(page)
    print("11 JSON Schema imported (3 entities, 2 relationships); unreadable input gets a message")

    # --- 12 force-directed layout: no overlaps
    page.get_by_test_id("model-select").select_option(label="Physical - PostgreSQL")
    menu(page, "Layout", "Force-Directed Layout")
    page.wait_for_timeout(200)
    rects = [boxes.nth(i).locator("rect").first.bounding_box() for i in range(boxes.count())]
    for i in range(len(rects)):
        for j in range(i + 1, len(rects)):
            a, b = rects[i], rects[j]
            overlap = a["x"] < b["x"] + b["width"] and b["x"] < a["x"] + a["width"] and a["y"] < b["y"] + b["height"] and b["y"] < a["y"] + a["height"]
            assert not overlap, (i, j, a, b)
    page.screenshot(path=str(OUT / "12-force.png"))
    print(f"12 force-directed layout: {len(rects)} boxes, no overlaps")

    # --- 13 save and reopen keeps everything new; 0.3 file opens
    page.get_by_test_id("model-select").select_option(label="Logical")
    saved = download(page, lambda: page.keyboard.press("Control+s"), "v04.dmj")
    doc = json.loads(saved.read_text())
    logical = next(m for m in doc["models"] if m["name"] == "Logical")
    cust = next(e for e in logical["entities"] if e["name"] == "Customer")
    assert cust["scd"] == 2 and cust["retention"].startswith("7 years") and cust["props"] == {"Source system": "CRM"}
    assert next(a for a in cust["attributes"] if a["name"] == "Email Address")["masking"] == "partial"
    assert logical["submodels"][0]["notes"][0]["text"].startswith("Draft:") and logical["submodels"][0]["bends"]
    assert [p["name"] for p in doc["processes"]] == ["Take order", "Bill customer"]
    assert next(dm for dm in doc["domains"] if dm["name"] == "Order Status Code")["values"] == ["NEW", "PAID", "SHIPPED", "CANCELLED"]
    assert doc["naming"]["classWords"][:2] == ["ID", "Name"]
    mp = doc["mappings"][0]
    assert (mp["join"], mp["filter"], mp["assertion"]) == ("c.id = o.customer_id", "c.active = 1", "row count = source")
    phys = next(m for m in doc["models"] if m["name"] == "Physical - PostgreSQL")
    ix = [i for e in phys["entities"] if e["name"] == "CUSTOMER" for i in e["indexes"]]
    assert ix[0]["kind"] == "hash" and ix[0]["where"] == "EMAIL_ADDRESS IS NOT NULL" and len(ix[1]["includeIds"]) == 1
    menu(page, "File", "New")
    with page.expect_file_chooser() as fc:
        menu(page, "File", "Open…")
    fc.value.set_files(str(saved))
    expect(boxes).to_have_count(6)
    expect(notes).to_have_count(1)
    # the saved offset is applied to the reopened line (its end points moved: Customer grew three columns)
    segs = segments(line.locator("path").first.get_attribute("d"))
    start, end = segs[0][0], segs[-1][1]
    (mx1, my1), (mx2, my2) = segs[1]
    offset = my1 - (start[1] + end[1]) / 2 if my1 == my2 else mx1 - (start[0] + end[0]) / 2
    assert abs(offset - logical["submodels"][0]["bends"][rid]) < 0.01, (offset, logical["submodels"][0]["bends"])
    with page.expect_file_chooser() as fc:
        menu(page, "File", "Open…")
    fc.value.set_files(str(ROOT / "e2e" / "fixtures" / "v03-sample.dmj"))
    expect(boxes).to_have_count(7)
    expect(page.locator("svg.canvas [data-cid]")).to_have_count(1)
    print("13 save and reopen keep notes, routing, patterns, processes, domain values, index options; a 0.3 file opens")

    external = [u for u in requests if not u.startswith(("file:", "blob:", "data:"))]
    assert not external, external
    print(f"14 no network requests: {len(requests)} requests, all local")
    browser.close()

if errors:
    print("\nCONSOLE PROBLEMS:")
    for e in errors:
        print("  ", e[:300])
    sys.exit(1)
print("\nALL OK, no console errors")
