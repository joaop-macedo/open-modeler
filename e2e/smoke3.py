"""Third browser pass: the version 0.2 features (governance, lineage, baselines, modeling depth)."""
import csv
import io
import json
import pathlib
import re
import sys

from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "e2e" / "out"
OUT.mkdir(parents=True, exist_ok=True)
errors = []
STAGING = """
CREATE TABLE stg_customer (cust_no INT NOT NULL PRIMARY KEY, mail VARCHAR(255), full_name VARCHAR(200));
CREATE TABLE stg_order (order_no INT NOT NULL PRIMARY KEY, stg_customer_id INT NOT NULL, total NUMERIC(12,2));
"""


def menu(page, name, item):
    page.get_by_role("menubar").get_by_role("menuitem", name=name, exact=True).click()
    page.get_by_role("menu").get_by_role("menuitem", name=re.compile("^" + re.escape(item))).click()


def mid(locator):
    b = locator.bounding_box()
    return b["x"] + b["width"] / 2, b["y"] + 12


def closed(page):
    expect(page.get_by_role("dialog")).to_have_count(0)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
    ctx = browser.new_context(viewport={"width": 1500, "height": 900}, accept_downloads=True)
    ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("dialog", lambda d: d.accept())
    page.goto((ROOT / "dist" / "index.html").as_uri())
    menu(page, "File", "Open Sample")
    boxes = page.locator("svg.canvas [data-eid]")
    expect(boxes).to_have_count(6)
    dlg = page.get_by_role("dialog")

    # glossary and a new classification tag
    menu(page, "Governance", "Business Glossary")
    page.get_by_test_id("term-add").click()
    page.get_by_test_id("term-name").fill("Customer")
    page.get_by_test_id("term-def").fill("A party that buys from us.")
    page.get_by_test_id("glossary-ok").click()
    closed(page)
    expect(page.locator(".explorer")).to_contain_text("(1 terms)")
    menu(page, "Governance", "Classification Tags")
    page.get_by_test_id("tag-add").click()
    dlg.locator("table.grid tbody tr").last.locator("td").nth(1).locator("input").fill("LGPD")
    page.get_by_test_id("tags-ok").click()
    closed(page)
    print("1 glossary term and classification tag created")

    # entity editor: role, owner, term, tags (entity and attribute), check constraint
    customer = page.locator("svg.canvas [data-eid]", has_text="Customer Name")
    page.mouse.dblclick(*mid(customer))
    rows = dlg.locator("table.grid tbody tr")
    rows.nth(2).locator("td").nth(1).locator("input").click()  # Email Address
    dlg.get_by_role("button", name="PII", exact=True).click()
    dlg.get_by_role("button", name="LGPD", exact=True).click()
    page.get_by_role("tab", name="Keys & Indexes").click()
    page.get_by_test_id("check-add").click()
    page.get_by_test_id("check-expr").fill("CUSTOMER_NAME <> ''")
    page.get_by_role("tab", name="General").click()
    page.get_by_test_id("entity-role").select_option("dimension")
    page.get_by_test_id("entity-owner").fill("Sales Operations")
    dlg.get_by_label("Business term").select_option(label="Customer")
    dlg.get_by_role("button", name="Confidential", exact=True).click()
    page.get_by_test_id("entity-ok").click()
    closed(page)
    expect(customer).to_contain_text("Dimensional: Dimension")
    expect(customer).to_contain_text("Classification: Confidential")
    expect(customer).to_contain_text("Classification: PII, LGPD")
    page.screenshot(path=str(OUT / "6-governance.png"))
    print("2 role badge and classification markers on the diagram")

    # physical model keeps the metadata; check constraint and deployment hook reach the DDL
    menu(page, "Model", "Generate Physical Model")
    page.get_by_test_id("platform").select_option("postgres")
    page.get_by_test_id("derive-ok").click()
    expect(boxes).to_have_count(7)
    menu(page, "Model", "Model Properties")
    page.get_by_test_id("pre-sql").fill("SET search_path TO sales;")
    page.get_by_role("button", name="OK").click()
    closed(page)
    menu(page, "Tools", "Generate Database (DDL)")
    ddl = page.get_by_test_id("script").input_value()
    assert "CHECK (CUSTOMER_NAME <> '')" in ddl, ddl[:800]
    assert ddl.index("SET search_path TO sales;") < ddl.index("CREATE TABLE")
    page.keyboard.press("Escape")
    closed(page)
    print("3 check constraint and pre-deployment hook in generated DDL")

    # validation: automatic fix creates the missing FK indexes
    page.keyboard.press("F7")
    page.get_by_test_id("fix-all").click()
    expect(page.get_by_test_id("fix-all")).to_have_count(0)
    page.keyboard.press("Escape")
    closed(page)
    menu(page, "Tools", "Generate Database (DDL)")
    ddl = page.get_by_test_id("script").input_value()
    assert ddl.count("CREATE INDEX IX_") == 6, ddl.count("CREATE INDEX IX_")
    (OUT / "ui3_postgres.sql").write_text(ddl)
    page.keyboard.press("Escape")
    closed(page)
    print("4 validation auto-fix created 6 foreign key indexes")

    # baseline, then change the live model and compare against the baseline
    menu(page, "Model", "Save Baseline")
    expect(page.locator(".explorer .badge.baseline")).to_have_count(1)
    supplier = page.locator("svg.canvas [data-eid]", has_text="SUPPLIER_NAME")
    page.mouse.dblclick(*mid(supplier))
    page.get_by_test_id("entity-name").fill("VENDOR")
    page.get_by_test_id("attr-add").click()
    page.get_by_test_id("entity-ok").click()
    closed(page)
    menu(page, "Tools", "Compare and Merge")
    page.get_by_test_id("cmp-target").select_option(index=2)
    diff = page.locator(".diff-list").inner_text()
    assert "Rename table SUPPLIER to VENDOR" in diff and "VENDOR: add column column" in diff, diff
    page.keyboard.press("Escape")
    closed(page)
    print("5 baseline saved; compare against it shows the rename and the new column")

    # staging model without foreign keys: relationship inferred, then mapped into the warehouse
    menu(page, "Tools", "Reverse Engineer from SQL")
    page.get_by_test_id("import-sql").fill(STAGING)
    page.get_by_test_id("platform").select_option("postgres")
    page.get_by_test_id("import-ok").click()
    expect(page.get_by_test_id("import-summary")).to_contain_text("Imported 2 tables, 0 views and 1 relationships")
    expect(dlg).to_contain_text("inferred from column names")
    page.get_by_test_id("import-done").click()
    closed(page)
    page.get_by_test_id("model-select").select_option(label="Physical - PostgreSQL")
    expect(boxes).to_have_count(7)
    page.locator(".explorer .tree-item", has_text=re.compile("^CUSTOMER$")).click()
    menu(page, "Governance", "Source-to-Target Mappings")
    page.get_by_test_id("map-add").click()
    row = dlg.locator("table.grid tbody tr").first
    row.locator("select").nth(1).select_option(label="EMAIL_ADDRESS")
    row.locator("select").nth(2).select_option(label="Imported - PostgreSQL")
    row.locator("select").nth(4).select_option(label="mail")
    page.get_by_test_id("map-expr").fill("LOWER(TRIM(mail))")
    page.get_by_test_id("map-ok").click()
    closed(page)
    page.locator(".explorer .tree-item", has_text=re.compile("^CUSTOMER$")).click()
    page.keyboard.press("F4")
    expect(page.get_by_test_id("impact-up")).to_contain_text("Logical / Customer")
    expect(page.get_by_test_id("impact-up")).to_contain_text("Imported - PostgreSQL / stg_customer")
    expect(page.get_by_test_id("impact-up")).to_contain_text("mail -> EMAIL_ADDRESS: LOWER(TRIM(mail))")
    expect(page.get_by_test_id("impact-used")).to_contain_text("Child SALES_ORDER references it")
    page.screenshot(path=str(OUT / "7-impact.png"))
    page.get_by_test_id("impact-up").get_by_role("button", name="Imported - PostgreSQL / stg_customer").click()
    closed(page)
    expect(boxes).to_have_count(2)
    expect(page.get_by_text("1 selected")).to_be_visible()
    print("6 inferred relationship, source-to-target mapping, lineage and impact navigation")

    # global search finds classified columns in every model
    page.keyboard.press("Control+f")
    page.get_by_test_id("find-input").fill("lgpd")
    expect(dlg.locator(".list-item")).to_have_count(2)
    expect(dlg.locator(".list")).to_contain_text("Logical / Customer.Email Address")
    dlg.locator(".list-item", has_text="Physical - PostgreSQL / CUSTOMER.EMAIL_ADDRESS").click()
    closed(page)
    expect(boxes).to_have_count(7)
    print("7 global search by classification tag jumps across models")

    # conceptual model
    menu(page, "Model", "New Model")
    page.get_by_test_id("new-kind").select_option("conceptual")
    page.get_by_role("button", name="Create").click()
    closed(page)
    expect(page.locator(".explorer .badge.conceptual")).to_have_count(1)
    expect(page.get_by_test_id("tool-rel-m2m")).to_be_visible()
    print("8 conceptual model")

    # exports and file round trip
    files = {}
    for item, name in (("Data Dictionary (CSV", "dict.csv"), ("JSON Schema", "schema.json"), ("dbt schema.yml", "schema.yml")):
        page.get_by_test_id("model-select").select_option(label="Physical - PostgreSQL")
        with page.expect_download() as dl:
            menu(page, "File", item)
        dl.value.save_as(str(OUT / name))
        files[name] = (OUT / name).read_text(encoding="utf-8-sig")
    rows = list(csv.reader(io.StringIO(files["dict.csv"])))
    cust = [r for r in rows if r[0] == "Physical - PostgreSQL" and r[3] == "CUSTOMER"]
    assert cust[0][4] == "" and cust[0][12] == "Confidential" and cust[0][14] == "Sales Operations", cust[0]
    assert any(r[4] == "EMAIL_ADDRESS" and r[12] == "PII; LGPD" for r in cust), cust
    assert json.loads(files["schema.json"])["$defs"]["CUSTOMER"]["properties"]["EMAIL_ADDRESS"]["x-classification"] == ["PII", "LGPD"]
    assert "to: ref('CUSTOMER')" in files["schema.yml"]
    with page.expect_download() as dl:
        menu(page, "Governance", "Export Mapping Specification")
    dl.value.save_as(str(OUT / "stm.csv"))
    assert "LOWER(TRIM(mail))" in (OUT / "stm.csv").read_text(encoding="utf-8-sig")
    with page.expect_download() as dl:
        page.keyboard.press("Control+s")
    saved = OUT / "v02.dmj"
    dl.value.save_as(str(saved))
    doc = json.loads(saved.read_text())
    assert len(doc["glossary"]) == 1 and len(doc["mappings"]) == 1 and any(m.get("baselineOf") for m in doc["models"])
    menu(page, "File", "New")
    with page.expect_file_chooser() as fc:
        menu(page, "File", "Open…")
    fc.value.set_files(str(saved))
    expect(page.locator(".explorer")).to_contain_text("(1 terms)")
    expect(page.locator(".explorer .badge.baseline")).to_have_count(1)
    print("9 CSV, JSON Schema, dbt and mapping exports; save and reopen keeps governance data")

    # a version 0.1 file still opens
    with page.expect_file_chooser() as fc:
        menu(page, "File", "Open…")
    fc.value.set_files(str(ROOT / "e2e" / "fixtures" / "v01-sample.dmj"))  # written by the real 0.1 build
    expect(boxes).to_have_count(6)
    expect(page.locator(".explorer")).to_contain_text("(0 terms)")
    expect(page.locator(".explorer")).to_contain_text("Physical - Microsoft SQL Server")
    print("10 a file written by the 0.1 build opens in 0.2")
    browser.close()

if errors:
    print("\nCONSOLE PROBLEMS:")
    for e in errors:
        print("  ", e[:300])
    sys.exit(1)
print("\nALL OK, no console errors")
