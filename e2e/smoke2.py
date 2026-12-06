"""Second browser pass: the dialogs and gestures the first smoke test does not touch."""
import pathlib
import re
import sys

from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []


def menu(page, name, item):
    page.get_by_role("menubar").get_by_role("menuitem", name=name, exact=True).click()
    page.get_by_role("menu").get_by_role("menuitem", name=re.compile("^" + re.escape(item))).click()


def esc(page):
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).to_have_count(0)


def mid(page, locator):
    b = locator.bounding_box()
    return b["x"] + b["width"] / 2, b["y"] + 12


def rel_point(page, text):
    """Screen point in the middle of the relationship line whose label is `text`."""
    return page.evaluate(
        """(text) => {
          const g = [...document.querySelectorAll('svg.canvas [data-rid]')].find((x) => x.textContent.includes(text));
          const path = g.querySelectorAll('path')[1];
          const p = path.getPointAtLength(path.getTotalLength() * 0.3);
          const m = path.getScreenCTM();
          return [p.x * m.a + m.e, p.y * m.d + m.f];
        }""",
        text,
    )


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
    ctx = browser.new_context(viewport={"width": 1500, "height": 900})
    ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("dialog", lambda d: d.accept())
    page.goto((ROOT / "dist" / "index.html").as_uri())
    menu(page, "File", "Open Sample")
    boxes = page.locator("svg.canvas [data-eid]")
    expect(boxes).to_have_count(6)

    # relationship editor: Customer -> Sales Order becomes identifying, FK joins the child key
    x, y = rel_point(page, "places")
    page.mouse.dblclick(x, y)
    expect(page.get_by_role("dialog", name="Relationship Editor")).to_be_visible()
    page.get_by_test_id("rel-type").select_option("identifying")
    page.get_by_test_id("rel-ok").click()
    order = page.locator("svg.canvas [data-eid]", has_text="Order Date")
    page.mouse.dblclick(*mid(page, order))
    rows = page.locator("table.grid tbody tr")
    fk_row = rows.filter(has=page.locator("span.tag"))
    expect(fk_row).to_have_count(1)
    assert fk_row.locator("td").nth(0).locator("input").is_checked()
    assert fk_row.locator("td").nth(0).locator("input").is_disabled()
    assert fk_row.locator("td").nth(2).locator("input").is_disabled()
    esc(page)
    print("1 relationship editor: type change re-keys the child; FK row locked in the editor")

    # select a relationship and delete it with the keyboard, then undo
    x, y = rel_point(page, "classifies")
    page.mouse.click(x, y)
    page.keyboard.press("Delete")
    expect(page.locator("svg.canvas [data-rid]")).to_have_count(5)
    product = page.locator("svg.canvas [data-eid]", has_text="Unit Price")
    expect(product).not_to_contain_text("Category ID")
    page.keyboard.press("Control+z")
    expect(page.locator("svg.canvas [data-rid]")).to_have_count(6)
    expect(product).to_contain_text("Category ID (FK)")
    print("2 delete relationship removes its FK; undo restores both")

    # many-to-many tool, view tool, duplicate, marquee delete, undo
    page.keyboard.press("m")
    page.mouse.click(*mid(page, page.locator("svg.canvas [data-eid]", has_text="Customer Name")))
    page.mouse.click(*mid(page, product))
    expect(page.locator("svg.canvas [data-rid]")).to_have_count(7)
    page.keyboard.press("v")
    c = page.get_by_test_id("canvas").bounding_box()
    page.mouse.click(c["x"] + 60, c["y"] + 60)
    expect(boxes).to_have_count(7)
    page.keyboard.press("Enter")
    expect(page.get_by_role("dialog", name="View Editor")).to_be_visible()
    page.get_by_test_id("entity-name").fill("Open Orders")
    page.get_by_test_id("entity-ok").click()
    expect(page.locator("svg.canvas [data-eid]", has_text="Open Orders")).to_have_count(1)
    page.keyboard.press("Control+d")
    expect(boxes).to_have_count(8)
    page.keyboard.press("Escape")
    page.mouse.move(c["x"] + 5, c["y"] + 5)
    page.mouse.down()
    page.mouse.move(c["x"] + c["width"] - 5, c["y"] + c["height"] - 5, steps=6)
    page.mouse.up()
    expect(page.get_by_text("8 selected")).to_be_visible()
    page.keyboard.press("Delete")
    expect(boxes).to_have_count(0)
    page.keyboard.press("Control+z")
    expect(boxes).to_have_count(8)
    expect(page.locator("svg.canvas [data-rid]")).to_have_count(7)
    print("3 many-to-many tool, view tool + editor, duplicate, marquee select, delete all, undo")

    # naming standards -> lower case; domains dialog; generate SQL Server physical; DDL options
    menu(page, "Tools", "Naming Standards")
    page.get_by_role("dialog").get_by_label("Case").select_option("lower")
    page.get_by_role("button", name="OK").click()
    menu(page, "Model", "Domains")
    page.get_by_role("button", name="+ Add").click()
    page.get_by_role("button", name="OK").click()
    menu(page, "Model", "Generate Physical Model")
    page.get_by_test_id("platform").select_option("sqlserver")
    page.get_by_test_id("derive-ok").click()
    expect(page.locator("svg.canvas [data-eid]", has_text="customer_product")).to_have_count(1)  # resolved M:N
    menu(page, "Tools", "Generate Database (DDL)")
    page.get_by_label("DROP statements").check()
    page.get_by_label("Quote all identifiers").check()
    ddl = page.get_by_test_id("script").input_value()
    assert "DROP TABLE IF EXISTS [order_line];\nGO" in ddl and "CREATE TABLE [sales_order] (" in ddl and "CREATE VIEW [open_orders] AS" in ddl, ddl[:500]
    esc(page)
    print("4 naming standards, domains, SQL Server physical model, DDL options")

    # convert platform to Oracle through Model Properties
    menu(page, "Model", "Model Properties")
    page.get_by_test_id("platform").select_option("oracle")
    page.get_by_role("button", name="OK").click()
    expect(page.locator("svg.canvas [data-eid]", has_text="customer_name").first).to_contain_text("VARCHAR2(100)")
    menu(page, "Tools", "Generate Database (DDL)")
    ddl = page.get_by_test_id("script").input_value()
    assert "customer_id NUMBER(10) NOT NULL" in ddl, ddl[:400]
    (ROOT / "e2e" / "out" / "ui2_oracle.sql").write_text(ddl)
    esc(page)
    print("5 platform conversion SQL Server -> Oracle")

    # explorer, help, zoom keys, wheel zoom, validate on a model with a problem
    page.locator(".explorer .tree-item", has_text="customer_product").click()
    expect(page.get_by_text("1 selected")).to_be_visible()
    page.keyboard.press("F1")
    expect(page.get_by_role("dialog", name="Help")).to_be_visible()
    esc(page)
    page.mouse.move(c["x"] + 400, c["y"] + 300)
    page.keyboard.down("Control")
    page.mouse.wheel(0, -400)
    page.keyboard.up("Control")
    page.mouse.wheel(0, 200)
    page.keyboard.press("Control+0")
    menu(page, "Layout", "Auto Layout")
    menu(page, "View", "Null Option")
    expect(page.locator("svg.canvas [data-eid]", has_text="customer_name").first).to_contain_text("NOT NULL")
    page.get_by_test_id("tool-entity").click()
    page.mouse.click(c["x"] + 60, c["y"] + c["height"] - 60)
    page.keyboard.press("F7")
    expect(page.get_by_test_id("validate-summary")).to_contain_text("1 errors")
    page.get_by_role("dialog").get_by_role("button", name=re.compile("has no columns")).click()
    esc(page)
    print("6 explorer, help, wheel zoom, display options, validation finds the empty table")

    page.screenshot(path=str(ROOT / "e2e" / "out" / "5-oracle.png"))
    browser.close()

if errors:
    print("\nCONSOLE PROBLEMS:")
    for e in errors:
        print("  ", e[:300])
    sys.exit(1)
print("\nALL OK, no console errors")
