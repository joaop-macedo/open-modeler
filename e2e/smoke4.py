"""Fourth browser pass: version 0.3 (subtype clusters, notations, new platforms, schema objects, rule settings)."""
import json
import pathlib
import re
import sys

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
    canvas = page.get_by_test_id("canvas").bounding_box()

    # two new entities become subtypes of Customer
    for i, dx in enumerate((60, 260)):
        page.get_by_test_id("tool-entity").click()
        page.mouse.click(canvas["x"] + dx, canvas["y"] + canvas["height"] - 90)
        page.keyboard.press("Enter")
        page.get_by_test_id("entity-name").fill(("Retail Customer", "Corporate Customer")[i])
        page.get_by_test_id("attr-add").click()
        dlg.locator("table.grid tbody tr").first.locator("td").nth(1).locator("input").fill(("Loyalty Tier", "Credit Limit")[i])
        page.get_by_test_id("entity-ok").click()
        closed(page)
    page.keyboard.press("Escape")
    customer = page.locator("svg.canvas [data-eid]", has_text="Customer Name")
    retail = page.locator("svg.canvas [data-eid]", has_text="Loyalty Tier")
    corporate = page.locator("svg.canvas [data-eid]", has_text="Credit Limit")
    page.get_by_test_id("tool-subtype").click()
    page.mouse.click(*mid(customer))
    expect(page.get_by_text("Now click a subtype")).to_be_visible()
    page.keyboard.down("Shift")
    page.mouse.click(*mid(retail))
    page.keyboard.up("Shift")
    page.mouse.click(*mid(corporate))
    expect(page.locator("svg.canvas [data-cid]")).to_have_count(1)
    expect(retail).to_contain_text("Customer ID (FK)")
    expect(corporate).to_contain_text("Customer ID (FK)")
    expect(page.locator("svg.canvas [data-rid]")).to_have_count(6)  # subtype links are drawn by the cluster
    print("1 subtype cluster created with the Subtype tool; keys inherited")

    # cluster editor: complete + discriminator
    sym = page.locator("svg.canvas [data-cid] circle").last.bounding_box()
    page.mouse.dblclick(sym["x"] + sym["width"] / 2, sym["y"] + sym["height"] / 2)
    expect(dlg).to_contain_text("Subtype Cluster of Customer")
    dlg.get_by_label(re.compile("^Complete")).check()
    page.get_by_test_id("cluster-ok").click()
    closed(page)
    expect(page.locator("svg.canvas [data-cid]")).to_contain_text("complete, exclusive")
    print("2 cluster editor")

    # notations
    for notation, probe in (("barker", "# Customer ID"), ("uml", "0..*"), ("idef1x", "Customer ID"), ("ie", "Customer ID")):
        menu(page, "Model", "Model Properties")
        page.get_by_test_id("notation").select_option(notation)
        page.get_by_role("button", name="OK").click()
        closed(page)
        expect(page.locator("svg.canvas")).to_contain_text(probe)
        if notation in ("barker", "uml"):
            menu(page, "Layout", "Auto Layout")
            page.screenshot(path=str(OUT / f"8-{notation}.png"))
    print("3 Barker, UML, IDEF1X and IE notations render")

    # roll-up into a PostgreSQL model
    menu(page, "Model", "Generate Physical Model")
    page.get_by_test_id("platform").select_option("postgres")
    page.get_by_test_id("subtype-strategy").select_option("rollup")
    page.get_by_test_id("derive-ok").click()
    expect(boxes).to_have_count(7)  # 6 sample entities + associative table; the two subtypes were folded in
    cust = page.locator("svg.canvas [data-eid]", has_text="CUSTOMER_NAME")
    expect(cust).to_contain_text("CUSTOMER_TYPE")
    expect(cust).to_contain_text("LOYALTY_TIER")
    expect(cust).to_contain_text("CREDIT_LIMIT")
    print("4 roll-up: subtypes folded into CUSTOMER with a discriminator")

    # schema objects and storage clause reach the DDL
    menu(page, "Model", "Schema Objects")
    page.get_by_test_id("object-add").click()
    page.get_by_test_id("object-name").fill("order_seq")
    page.get_by_test_id("object-sql").fill("CREATE SEQUENCE order_seq START WITH 1000")
    page.get_by_test_id("objects-ok").click()
    closed(page)
    page.mouse.dblclick(*mid(cust))
    page.get_by_role("tab", name="General").click()
    page.get_by_test_id("entity-storage").fill("PARTITION BY RANGE (CREATED_DATE)")
    page.get_by_test_id("entity-ok").click()
    closed(page)
    ddl = ddl_text(page)
    assert ddl.index("CREATE SEQUENCE order_seq") < ddl.index("CREATE TABLE"), ddl[:400]
    assert ")\nPARTITION BY RANGE (CREATED_DATE);" in ddl
    (OUT / "ui4_postgres.sql").write_text(ddl)
    expect(page.locator(".explorer")).to_contain_text("Schema objects (1)")
    print("5 schema object and storage clause in the DDL")

    # convert the same model to BigQuery, then Databricks
    for platform, needles in (("bigquery", ("INT64", "NOT ENFORCED", "PRIMARY KEY (CUSTOMER_ID) NOT ENFORCED")), ("databricks", ("TIMESTAMP_NTZ", "CONSTRAINT PK_CUSTOMER PRIMARY KEY (CUSTOMER_ID)"))):
        menu(page, "Model", "Model Properties")
        page.get_by_test_id("platform").select_option(platform)
        page.get_by_role("button", name="OK").click()
        closed(page)
        ddl = ddl_text(page)
        for needle in needles:
            assert needle in ddl, (platform, needle, ddl[:600])
        (OUT / f"ui4_{platform}.sql").write_text(ddl.replace("CREATE SEQUENCE order_seq START WITH 1000;", "").replace("PARTITION BY RANGE (CREATED_DATE)", ""))
    print("6 platform conversion to BigQuery and Databricks")

    # constraint name template + Synapse from the logical model, one table per entity
    page.get_by_test_id("model-select").select_option(label="Logical")
    menu(page, "Tools", "Naming Standards")
    page.get_by_test_id("table-prefix").fill("DW_")
    page.get_by_test_id("fk-template").fill("FK_{child}_{parent}")
    page.get_by_role("button", name="OK").click()
    closed(page)
    menu(page, "Model", "Generate Physical Model")
    page.get_by_test_id("platform").select_option("synapse")
    page.get_by_test_id("derive-ok").click()
    expect(boxes).to_have_count(9)
    ddl = ddl_text(page)
    assert "CREATE TABLE DW_RETAIL_CUSTOMER (" in ddl and "PRIMARY KEY NONCLUSTERED (CUSTOMER_ID) NOT ENFORCED" in ddl
    assert "foreign key(s) skipped: synapse has no foreign key constraints." in ddl
    (OUT / "ui4_synapse.sql").write_text(ddl)
    menu(page, "Model", "Model Properties")
    page.get_by_test_id("platform").select_option("redshift")
    page.get_by_role("button", name="OK").click()
    closed(page)
    ddl = ddl_text(page)
    assert "ADD CONSTRAINT FK_DW_RETAIL_CUSTOMER_DW_CUSTOMER FOREIGN KEY (CUSTOMER_ID) REFERENCES DW_CUSTOMER (CUSTOMER_ID)" in ddl, ddl[-1500:]
    (OUT / "ui4_redshift.sql").write_text(ddl)
    print("7 table prefix, FK name template, Synapse and Redshift DDL")

    # validation rule switched off for this document
    page.keyboard.press("F7")
    dlg.get_by_label("Show notes").check()
    row = dlg.locator(".issues li", has_text="has no definition").first
    expect(row).to_be_visible()
    before = dlg.locator(".issues li", has_text="has no definition").count()
    row.locator("select").select_option("off")
    expect(dlg.locator(".issues li", has_text="has no definition")).to_have_count(0)
    expect(page.get_by_test_id("rule-overrides")).to_contain_text("1 rule(s) customised")
    page.keyboard.press("Escape")
    closed(page)
    print(f"8 validation rule switched off ({before} findings hidden)")

    # other layouts
    menu(page, "Layout", "Circular Layout")
    menu(page, "Layout", "Grid Layout")
    page.screenshot(path=str(OUT / "9-grid.png"))
    print("9 circular and grid layouts")

    # save, reopen: cluster, objects and rule settings persist
    with page.expect_download() as dl:
        page.keyboard.press("Control+s")
    saved = OUT / "v03.dmj"
    dl.value.save_as(str(saved))
    doc = json.loads(saved.read_text())
    assert len(doc["models"][0]["clusters"]) == 1 and doc["models"][0]["clusters"][0]["complete"] is True
    assert doc["rules"] and doc["naming"]["tablePrefix"] == "DW_" and doc["models"][1]["objects"][0]["name"] == "order_seq"
    menu(page, "File", "New")
    with page.expect_file_chooser() as fc:
        menu(page, "File", "Open…")
    fc.value.set_files(str(saved))
    expect(page.locator("svg.canvas [data-cid]")).to_have_count(1)
    expect(boxes).to_have_count(8)
    # files from 0.1 and 0.2 still open
    for fixture, count in (("v01-sample.dmj", 6), ("v02-sample.dmj", 6)):
        with page.expect_file_chooser() as fc:
            menu(page, "File", "Open…")
        fc.value.set_files(str(ROOT / "e2e" / "fixtures" / fixture))
        expect(boxes).to_have_count(count)
    print("10 save and reopen; 0.1 and 0.2 files still open")
    browser.close()

if errors:
    print("\nCONSOLE PROBLEMS:")
    for e in errors:
        print("  ", e[:300])
    sys.exit(1)
print("\nALL OK, no console errors")
