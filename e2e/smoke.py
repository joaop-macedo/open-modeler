"""End-to-end smoke test of the built single-file app in real Chrome (file:// origin, CSP active).
Usage: python e2e/smoke.py            (needs: pip install playwright, Google Chrome)
"""
import json
import pathlib
import re
import sys

from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / "dist" / "index.html").as_uri()
OUT = ROOT / "e2e" / "out"
OUT.mkdir(parents=True, exist_ok=True)

SQL = """
CREATE TABLE dbo.Region (RegionId INT NOT NULL PRIMARY KEY, Name NVARCHAR(50) NOT NULL);
CREATE TABLE dbo.Store (
  StoreId INT IDENTITY(1,1) NOT NULL, RegionId INT NOT NULL, Opened DATE NULL,
  CONSTRAINT PK_Store PRIMARY KEY (StoreId),
  CONSTRAINT FK_Store_Region FOREIGN KEY (RegionId) REFERENCES dbo.Region (RegionId)
);
"""

errors = []


def menu(page, name, item):
    page.get_by_role("menubar").get_by_role("menuitem", name=name, exact=True).click()
    page.get_by_role("menu").get_by_role("menuitem", name=re.compile("^" + re.escape(item))).click()


def entity_count(page):
    return page.locator("svg.canvas [data-eid]").count()


def canvas_point(page, eid_locator):
    box = eid_locator.bounding_box()
    return box["x"] + box["width"] / 2, box["y"] + 12


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
    ctx = browser.new_context(viewport={"width": 1500, "height": 900}, accept_downloads=True)
    # Force the download / file-input fallback: native file pickers cannot be driven headless.
    ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("dialog", lambda d: d.accept())
    requests = []
    page.on("request", lambda r: requests.append(r.url))

    page.goto(URL)
    expect(page.get_by_text("This diagram is empty.")).to_be_visible()
    print("1 app boots from file:// under CSP")

    menu(page, "File", "Open Sample")
    expect(page.locator("svg.canvas [data-eid]")).to_have_count(6)
    assert page.locator("svg.canvas [data-rid]").count() == 6
    page.screenshot(path=str(OUT / "1-logical.png"))
    print("2 sample opened: 6 entities, 6 relationships")

    # --- entity editor: add an attribute to Customer, make sure the FK child follows a key change
    customer = page.locator("svg.canvas [data-eid]", has_text="Customer Name")
    x, y = canvas_point(page, customer)
    page.mouse.dblclick(x, y)
    expect(page.get_by_role("dialog", name="Entity Editor")).to_be_visible()
    page.get_by_test_id("attr-add").click()
    rows = page.locator("table.grid tbody tr")
    expect(rows).to_have_count(5)
    name_input = rows.nth(4).locator("td").nth(1).locator("input")
    name_input.fill("Phone Number")
    type_input = rows.nth(4).locator("td").nth(2).locator("input")
    type_input.fill("varchar(30)")
    type_input.blur()
    assert rows.nth(4).locator("td").nth(3).locator("input").input_value() == "30"
    # change the PK data type: FK in Sales Order must follow
    rows.nth(0).locator("td").nth(2).locator("input").fill("BIGINT")
    page.get_by_test_id("entity-ok").click()
    expect(page.get_by_role("dialog")).to_have_count(0)
    order = page.locator("svg.canvas [data-eid]", has_text="Order Date")
    expect(order).to_contain_text("Customer ID (FK)")
    expect(order).to_contain_text("BIGINT")
    expect(customer).to_contain_text("Phone Number")
    print("3 entity editor: attribute added, type parsed, FK followed key type change")

    # --- undo / redo
    page.keyboard.press("Control+z")
    expect(customer).not_to_contain_text("Phone Number")
    page.keyboard.press("Control+y")
    expect(customer).to_contain_text("Phone Number")
    print("4 undo/redo")

    # --- create an entity and an identifying relationship with the tools
    page.get_by_test_id("tool-entity").click()
    canvas = page.get_by_test_id("canvas").bounding_box()
    page.mouse.click(canvas["x"] + 80, canvas["y"] + canvas["height"] - 120)
    expect(page.locator("svg.canvas [data-eid]")).to_have_count(7)
    new_entity = page.locator("svg.canvas [data-eid]", has_text="Entity1")
    page.get_by_test_id("tool-rel-identifying").click()
    page.mouse.click(*canvas_point(page, customer))
    expect(page.get_by_text("Now click the child entity")).to_be_visible()
    page.mouse.click(*canvas_point(page, new_entity))
    expect(page.locator("svg.canvas [data-rid]")).to_have_count(7)
    expect(new_entity).to_contain_text("Customer ID (FK)")
    print("5 entity + identifying relationship created with tools, key migrated")

    # --- drag an entity, check it moved
    before = new_entity.bounding_box()
    x, y = canvas_point(page, new_entity)
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 60, y - 40, steps=5)
    page.mouse.up()
    after = new_entity.bounding_box()
    assert abs((after["x"] - before["x"]) - 60) < 15 and abs((after["y"] - before["y"]) + 40) < 15, (before, after)
    print("6 drag moves entity")

    # --- generate physical model + DDL
    menu(page, "Model", "Generate Physical Model")
    page.get_by_test_id("platform").select_option("postgres")
    page.get_by_test_id("derive-ok").click()
    expect(page.locator("svg.canvas [data-eid]")).to_have_count(8)  # + associative table
    expect(page.locator("svg.canvas [data-eid]", has_text="SUPPLIER_PRODUCT")).to_have_count(1)
    page.screenshot(path=str(OUT / "2-physical.png"))
    menu(page, "Tools", "Generate Database (DDL)")
    ddl = page.get_by_test_id("script").input_value()
    assert "CREATE TABLE CUSTOMER (" in ddl and "PHONE_NUM VARCHAR(30) NULL" in ddl, ddl[:600]
    assert "FOREIGN KEY (CUSTOMER_ID) REFERENCES CUSTOMER (CUSTOMER_ID)" in ddl
    (OUT / "ui_postgres.sql").write_text(ddl)
    page.keyboard.press("Escape")
    print("7 physical model generated (PostgreSQL), DDL produced:", ddl.count("CREATE TABLE"), "tables")

    # --- physical table editor shows DDL tab
    cust_p = page.locator("svg.canvas [data-eid]", has_text="CUSTOMER_NAME")
    page.mouse.dblclick(*canvas_point(page, cust_p))
    page.get_by_role("tab", name="DDL").click()
    expect(page.get_by_test_id("entity-ddl")).to_contain_text("CONSTRAINT PK_CUSTOMER PRIMARY KEY (CUSTOMER_ID)")
    page.keyboard.press("Escape")
    print("8 table editor DDL preview")

    # --- compare logical vs physical after changing logical
    page.get_by_test_id("model-select").select_option(label="Logical")
    expect(page.locator("svg.canvas [data-eid]")).to_have_count(7)
    page.mouse.dblclick(*canvas_point(page, page.locator("svg.canvas [data-eid]", has_text="Supplier Name")))
    page.get_by_test_id("attr-add").click()
    page.locator("table.grid tbody tr").nth(2).locator("td").nth(1).locator("input").fill("Country Code")
    page.get_by_test_id("entity-ok").click()
    menu(page, "Tools", "Compare and Merge")
    expect(page.get_by_test_id("cmp-count")).to_contain_text("difference(s)")
    diff_text = page.locator(".diff-list").inner_text()
    assert "SUPPLIER: add column COUNTRY_CODE" in diff_text, diff_text
    page.get_by_test_id("cmp-sql").click()
    alter = page.get_by_test_id("script").input_value()
    assert "ALTER TABLE SUPPLIER ADD COLUMN COUNTRY_CODE VARCHAR(50) NULL" in alter, alter
    # keep only the add-column change, merge it, and it must disappear from the list
    page.get_by_role("button", name="none", exact=True).click()
    page.locator(".diff", has_text="SUPPLIER: add column COUNTRY_CODE").locator("input").check()
    page.get_by_test_id("cmp-merge").click()
    expect(page.locator(".diff-list")).not_to_contain_text("COUNTRY_CODE")
    page.keyboard.press("Escape")
    print("9 compare: diff found, ALTER script generated, merge applied")

    # --- reverse engineer
    menu(page, "Tools", "Reverse Engineer from SQL")
    page.get_by_test_id("import-sql").fill(SQL)
    page.get_by_test_id("platform").select_option("sqlserver")
    page.get_by_test_id("import-ok").click()
    expect(page.get_by_test_id("import-summary")).to_contain_text("Imported 2 tables, 0 views and 1 relationships")
    page.get_by_test_id("import-done").click()
    expect(page.locator("svg.canvas [data-eid]")).to_have_count(2)
    expect(page.locator("svg.canvas [data-eid]", has_text="Store")).to_contain_text("RegionId (FK)")
    print("10 reverse engineered a SQL Server script")

    # --- validation
    page.keyboard.press("F7")
    expect(page.get_by_test_id("validate-summary")).to_contain_text("0 errors")
    page.keyboard.press("Escape")
    print("11 validation dialog")

    # --- notation + display options + submodel
    page.get_by_test_id("model-select").select_option(label="Logical")
    menu(page, "Model", "Model Properties")
    page.get_by_test_id("notation").select_option("idef1x")
    page.get_by_role("button", name="OK").click()
    expect(page.get_by_text("IDEF1X")).to_be_visible()
    page.keyboard.press("Control+a")
    menu(page, "Model", "New Submodel")
    page.get_by_role("dialog").get_by_label("Name").fill("Everything")
    page.get_by_test_id("submodel-ok").click()
    expect(page.get_by_role("tab", name="Everything")).to_be_visible()
    expect(page.locator("svg.canvas [data-eid]")).to_have_count(7)
    menu(page, "Layout", "Auto Layout")
    page.screenshot(path=str(OUT / "3-idef1x-submodel.png"))
    menu(page, "View", "Show Keys Only")
    expect(page.locator("svg.canvas [data-eid]", has_text="Customer").first).not_to_contain_text("Phone Number")
    menu(page, "View", "Show All Attributes")
    print("12 notation switch, submodel, auto layout, display level")

    # --- find
    page.keyboard.press("Control+f")
    page.get_by_test_id("find-input").fill("unit price")
    page.get_by_role("button", name=re.compile("Product.Unit Price")).click()
    expect(page.get_by_role("dialog")).to_have_count(0)
    print("13 find")

    # --- save (download fallback), reopen through the file input, autosave recovery
    with page.expect_download() as dl:
        page.keyboard.press("Control+s")
    saved = OUT / "roundtrip.dmj"
    dl.value.save_as(str(saved))
    doc = json.loads(saved.read_text())
    assert doc["format"] == "modeler-dm" and len(doc["models"]) == 3, [m["name"] for m in doc["models"]]
    with page.expect_download() as dl:
        menu(page, "File", "Export Diagram as SVG")
    svg = OUT / "diagram.svg"
    dl.value.save_as(str(svg))
    assert svg.read_text().startswith("<svg") and "Customer" in svg.read_text()
    with page.expect_download() as dl:
        menu(page, "File", "Export Diagram as PNG")
    png = OUT / "diagram.png"
    dl.value.save_as(str(png))
    assert png.read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
    with page.expect_download() as dl:
        menu(page, "File", "Data Dictionary Report")
        page.get_by_test_id("report-ok").click()
    dl.value.save_as(str(OUT / "report.html"))
    menu(page, "File", "New")
    expect(page.get_by_text("This diagram is empty.")).to_be_visible()
    with page.expect_file_chooser() as fc:
        menu(page, "File", "Open…")
    fc.value.set_files(str(saved))
    expect(page.locator("svg.canvas [data-eid]")).to_have_count(7)
    page.wait_for_timeout(1200)  # autosave debounce
    page.reload()
    expect(page.locator("svg.canvas [data-eid]")).to_have_count(7)
    print("14 save, SVG/PNG/report export, reopen, autosave recovery after reload")

    # --- a hostile file is rejected with a message, app keeps working
    bad = OUT / "bad.dmj"
    bad.write_text('{"format":"modeler-dm","version":1,"models":"<img src=x onerror=alert(1)>"}')
    with page.expect_file_chooser() as fc:
        menu(page, "File", "Open…")
    fc.value.set_files(str(bad))
    expect(page.get_by_role("status")).to_contain_text("Could not open file")
    expect(page.locator("svg.canvas [data-eid]")).to_have_count(7)
    print("15 malformed file rejected")

    external = [u for u in requests if not u.startswith(("file:", "blob:", "data:"))]
    assert not external, external
    print("16 no network requests:", len(requests), "requests, all local")

    page.screenshot(path=str(OUT / "4-final.png"))
    browser.close()

if errors:
    print("\nCONSOLE PROBLEMS:")
    for e in errors:
        print("  ", e)
    sys.exit(1)
print("\nALL OK, no console errors")
