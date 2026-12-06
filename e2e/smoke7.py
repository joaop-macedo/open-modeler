"""Seventh browser pass: version 1.1, BPMN 2.0 process diagrams. The sample's diagram, drill-down
into a sub-process and back, the checks, links to business processes and tables, the CRUD matrix
update, building a diagram with the palette and the keyboard (pools, lanes, gateways, message and
data flows), editing, copy/paste, undo, BPMN/SVG/PNG export, printing, BPMN import (a Signavio
file), the HTML report, save and reopen, plus an axe-core audit of the process screens."""
import json
import pathlib
import re
import sys

from lxml import etree
from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "e2e" / "out"
OUT.mkdir(parents=True, exist_ok=True)
AXE = (ROOT / "node_modules" / "axe-core" / "axe.min.js").read_text()
XSD = etree.XMLSchema(etree.parse(str(ROOT / "tests" / "fixtures" / "bpmn-xsd" / "BPMN20.xsd")))
errors = []
a11y = {}


def menu(page, name, item):
    page.get_by_role("menubar").get_by_role("menuitem", name=name, exact=True).click()
    page.get_by_role("menu").get_by_role("menuitem", name=re.compile("^" + re.escape(item))).click()


def closed(page):
    expect(page.get_by_role("dialog")).to_have_count(0)


def download(page, action, name):
    with page.expect_download() as dl:
        action()
    path = OUT / name
    dl.value.save_as(str(path))
    return path


def audit(page, label):
    page.wait_for_timeout(250)
    page.evaluate(AXE)
    res = page.evaluate("""async () => {
        const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) }));
    }""")
    a11y[label] = res


def center(loc):
    b = loc.bounding_box()
    return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
    ctx = browser.new_context(viewport={"width": 1500, "height": 900}, accept_downloads=True)
    ctx.add_init_script(
        "delete window.showSaveFilePicker; delete window.showOpenFilePicker;"
        "window.print = () => { window.__printed = !!document.querySelector('#print-root svg [data-bid]');"
        " window.dispatchEvent(new Event('afterprint')); };"
    )
    page = ctx.new_page()
    requests = []
    page.on("request", lambda r: requests.append(r.url))
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("dialog", lambda d: d.accept())
    page.goto((ROOT / "dist" / "index.html").as_uri())
    dlg = page.get_by_role("dialog")
    toast = page.locator(".toast")
    canvas = page.get_by_test_id("process-canvas")
    nodes = canvas.locator("[data-bid]")
    flows = canvas.locator("[data-fid]")
    status = page.locator(".statusbar")

    def node(name):
        return nodes.filter(has_text=re.compile("^" + re.escape(name) + "$"))

    def to_screen(wx, wy):
        """World coordinates of the open diagram to page coordinates."""
        t = canvas.locator("g[transform^='translate']").first.get_attribute("transform")
        tx, ty, z = map(float, re.match(r"translate\(([-\d.e]+),([-\d.e]+)\) scale\(([-\d.e]+)\)", t).groups())
        r = canvas.bounding_box()
        return r["x"] + tx + wx * z, r["y"] + ty + wy * z

    # --- 1 the sample's process diagram
    menu(page, "File", "Open Sample")
    items = page.get_by_test_id("process-item")
    expect(items).to_have_count(2)
    expect(items.nth(1)).to_have_text("↳ Pick and pack")
    items.first.click()
    expect(canvas).to_be_visible()
    expect(nodes).to_have_count(10)
    expect(flows).to_have_count(13)
    expect(page.get_by_test_id("canvas")).to_have_count(0)
    expect(status).to_contain_text("Process diagram: Order to Cash")
    audit(page, "process canvas (sample)")
    print("1 sample diagram: 10 elements, 13 flows, two pools, lanes, a gateway and a data store")

    # --- 2 drill down into the sub-process and back up
    page.mouse.click(*center(canvas.locator("[data-drill]")))
    expect(nodes).to_have_count(4)
    expect(page.get_by_test_id("process-up")).to_contain_text("Order to Cash")
    expect(node("Pick items")).to_have_count(1)
    page.get_by_test_id("process-up").click()
    expect(nodes).to_have_count(10)
    expect(status).to_contain_text("1 selected")
    print("2 drill-down into 'Pick and pack' (4 elements) and back up with the sub-process selected")

    # --- 3 checks; link activities to business processes; update the CRUD matrix
    page.get_by_test_id("bpmn-check").click()
    expect(page.get_by_test_id("bpmn-summary")).to_contain_text("0 errors · 0 warnings · 2 notes")
    expect(page.get_by_test_id("bpmn-issues")).to_contain_text("uses data but is not linked to a business process")
    audit(page, "process diagram: checks dialog")
    page.keyboard.press("Escape")
    closed(page)
    for name in ("Check order", "Pick and pack"):
        page.mouse.dblclick(*center(node(name)))
        expect(dlg).to_be_visible()
        page.get_by_test_id("bpmn-process").select_option("+")
        if name == "Check order":
            audit(page, "BPMN element editor: task")
        page.get_by_test_id("bpmn-ok").click()
        closed(page)
    page.get_by_test_id("bpmn-check").click()
    expect(page.get_by_test_id("bpmn-summary")).to_contain_text("0 errors · 0 warnings · 0 notes")
    page.get_by_test_id("bpmn-sync").click()
    expect(toast).to_contain_text("4 CRUD matrix cell(s) updated.")
    page.keyboard.press("Escape")
    closed(page)
    menu(page, "Governance", "CRUD Matrix")
    expect(page.get_by_test_id("crud-Sales Order-R").nth(0)).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_test_id("crud-Order Line-U").nth(1)).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_test_id("crud-name")).to_have_count(2)
    page.keyboard.press("Escape")
    closed(page)
    print("3 checks: 2 notes until the activities are linked; Update CRUD Matrix fills 4 cells")

    # --- 4 a new diagram, built with the palette and the keyboard
    menu(page, "Tools", "New Process Diagram")
    expect(page.get_by_test_id("process-name")).to_have_value("Process")
    page.get_by_test_id("process-name").fill("Returns")
    page.get_by_test_id("process-ok").click()
    closed(page)
    expect(nodes).to_have_count(3)
    expect(flows).to_have_count(2)
    expect(items).to_have_count(3)
    page.keyboard.press("l")
    expect(page.get_by_test_id("bpmn-tool-pool")).to_have_attribute("aria-pressed", "true")
    page.mouse.click(*to_screen(60, 70))
    pool_heads = canvas.locator("[data-pid]")
    expect(pool_heads).to_have_count(1)
    page.mouse.dblclick(*center(pool_heads.first))
    expect(dlg).to_contain_text("Participant name")
    page.get_by_test_id("bpmn-name").fill("Shop")
    page.get_by_test_id("lane-add").click()
    page.get_by_test_id("lane-add").click()
    page.get_by_test_id("lane-name").first.fill("Clerk")
    audit(page, "BPMN element editor: pool and lanes")
    page.get_by_test_id("bpmn-ok").click()
    closed(page)
    expect(canvas.locator("text", has_text=re.compile("^Clerk$"))).to_have_count(1)
    page.keyboard.press("Control+0")  # fit the pool to the window
    page.keyboard.press("x")
    page.mouse.click(*to_screen(560, 170))
    page.keyboard.press("t")
    page.mouse.click(*to_screen(720, 110))
    expect(nodes).to_have_count(5)
    # e selects the end event tool here, not the data model's entity tool.
    page.keyboard.press("e")
    expect(page.get_by_test_id("bpmn-tool-endEvent")).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Escape")
    page.keyboard.press("c")
    page.mouse.click(*center(node("Task").first))
    page.mouse.click(*center(nodes.nth(3)))  # the gateway
    expect(flows).to_have_count(3)
    page.keyboard.press("c")
    page.mouse.click(*center(nodes.nth(3)))
    page.mouse.click(*center(nodes.nth(4)))
    expect(flows).to_have_count(4)
    print("4 new diagram 'Returns': pool with 2 lanes, gateway and task placed, two flows connected")

    # --- 5 a second pool with a message flow; a data store linked to a table
    page.keyboard.press("l")
    page.mouse.click(*to_screen(60, 400))
    expect(pool_heads).to_have_count(2)
    page.keyboard.press("Control+0")
    page.keyboard.press("t")
    page.mouse.click(*to_screen(300, 500))
    page.keyboard.press("c")
    page.mouse.click(*center(nodes.nth(4)))
    page.mouse.click(*center(nodes.nth(5)))
    expect(flows).to_have_count(5)
    page.keyboard.press("Enter")  # the new flow is selected
    expect(dlg).to_contain_text("Message flow")
    audit(page, "BPMN element editor: message flow")
    page.get_by_test_id("bpmn-name").fill("Refund request")
    page.get_by_test_id("bpmn-ok").click()
    closed(page)
    expect(canvas.locator("text", has_text="Refund request")).to_have_count(1)
    page.keyboard.press("d")
    page.mouse.click(*to_screen(860, 210))
    store = nodes.nth(6)
    page.mouse.dblclick(*center(store))
    expect(dlg).to_contain_text("Tables and entities this data holds")
    page.get_by_test_id("bpmn-name").fill("Returns DB")
    page.get_by_test_id("bpmn-entities").get_by_label("Logical / Customer").check()
    audit(page, "BPMN element editor: data store")
    page.get_by_test_id("bpmn-ok").click()
    closed(page)
    page.keyboard.press("c")
    page.mouse.click(*center(nodes.nth(4)))
    page.mouse.click(*center(store))
    expect(flows).to_have_count(6)
    page.keyboard.press("Enter")
    expect(dlg).to_contain_text("Data association")
    expect(page.get_by_test_id("bpmn-crud").get_by_label("Update")).to_be_checked()
    page.get_by_test_id("bpmn-crud").get_by_label("Create").check()
    page.get_by_test_id("bpmn-ok").click()
    closed(page)
    expect(canvas.locator("text", has_text=re.compile("^CU$"))).to_have_count(1)
    print("5 second pool, message flow named, data store linked to Customer, data flow with CU")

    # --- 6 edit, move, delete, undo, copy, paste, duplicate, marquee
    before = nodes.count()
    g = node("Task").first
    x0 = g.bounding_box()["x"]
    a = center(g)
    page.mouse.move(*a)
    page.mouse.down()
    page.mouse.move(a[0] + 60, a[1], steps=6)
    page.mouse.up()
    assert node("Task").first.bounding_box()["x"] > x0 + 30
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Delete")
    expect(nodes).to_have_count(before - 1)
    page.keyboard.press("Control+z")
    expect(nodes).to_have_count(before)
    page.mouse.click(*center(node("Task").first))
    page.keyboard.press("Control+c")
    page.keyboard.press("Control+v")
    expect(nodes).to_have_count(before + 1)
    page.keyboard.press("Control+d")
    expect(nodes).to_have_count(before + 2)
    page.keyboard.press("Control+z")
    page.keyboard.press("Control+z")
    expect(nodes).to_have_count(before)
    page.keyboard.press("Control+a")
    expect(status).to_contain_text(f"{before + 2} selected")  # nodes and pools
    page.keyboard.press("Escape")
    expect(status).not_to_contain_text("selected")
    c = canvas.bounding_box()
    page.mouse.move(c["x"] + 5, c["y"] + c["height"] - 5)
    page.mouse.down()
    page.mouse.move(c["x"] + c["width"] - 5, c["y"] + 5, steps=8)
    page.mouse.up()
    expect(status).to_contain_text("selected")
    page.keyboard.press("Escape")
    scale = lambda: float(re.search(r"scale\(([-\d.e]+)\)", canvas.locator("g[transform^='translate']").first.get_attribute("transform")).group(1))
    z0 = scale()
    page.mouse.move(c["x"] + c["width"] / 2, c["y"] + c["height"] / 2)
    page.keyboard.down("Control")
    page.mouse.wheel(0, -300)
    page.keyboard.up("Control")
    expect(canvas.locator("g[transform^='translate']").first).not_to_have_attribute("transform", re.compile(rf"scale\({z0}\)$"))
    assert scale() > z0 and page.evaluate("window.visualViewport.scale") == 1
    # Resize a pool by its corner handle; its lanes keep filling it.
    page.keyboard.press("Control+0")
    page.mouse.click(*center(pool_heads.first))
    handle = canvas.locator("[data-presize]")
    expect(handle).to_have_count(1)
    h0 = pool_heads.first.bounding_box()["height"]
    hx, hy = center(handle)
    page.mouse.move(hx, hy)
    page.mouse.down()
    page.mouse.move(hx + 40, hy + 60, steps=5)
    page.mouse.up()
    assert pool_heads.first.bounding_box()["height"] > h0 + 20
    page.keyboard.press("Control+z")
    assert abs(pool_heads.first.bounding_box()["height"] - h0) < 1
    menu(page, "View", "Zoom In")
    t1 = canvas.locator("g[transform^='translate']").first.get_attribute("transform")
    menu(page, "View", "Fit to Window")
    assert canvas.locator("g[transform^='translate']").first.get_attribute("transform") != t1
    print("6 drag, nudge, delete and undo, copy/paste/duplicate, select all, marquee, Ctrl+wheel zoom, pool resize")

    # --- 7 checks on the new diagram, CRUD, exports, print
    page.mouse.dblclick(*center(nodes.nth(4)))  # the task that writes to the data store
    page.get_by_test_id("bpmn-process").select_option("+")
    page.get_by_test_id("bpmn-ok").click()
    closed(page)
    page.get_by_test_id("bpmn-check").click()
    issues = page.get_by_test_id("bpmn-issues")
    expect(issues).to_contain_text('Pool "Pool" has no start event.')
    expect(issues).not_to_contain_text("is not linked to a business process")
    page.get_by_test_id("bpmn-sync").click()
    expect(toast).to_contain_text("1 CRUD matrix cell(s) updated.")
    bpmn = download(page, lambda: page.get_by_role("button", name="Export BPMN 2.0…").click(), "returns.bpmn")
    tree = etree.parse(str(bpmn))
    assert XSD.validate(tree), XSD.error_log.last_error
    ns = {"bpmn": "http://www.omg.org/spec/BPMN/20100524/MODEL"}
    assert len(tree.findall(".//bpmn:participant", ns)) == 2 and len(tree.findall(".//bpmn:lane", ns)) == 2
    assert tree.find(".//bpmn:messageFlow", ns).get("name") == "Refund request"
    page.keyboard.press("Escape")
    closed(page)
    svg = download(page, lambda: menu(page, "File", "Export Diagram as SVG"), "returns.svg").read_text()
    assert svg.startswith("<svg") and "Refund request" in svg and "Clerk" in svg, svg[:200]
    png = download(page, lambda: menu(page, "File", "Export Diagram as PNG"), "returns.png").read_bytes()
    assert png[:8] == b"\x89PNG\r\n\x1a\n" and len(png) > 5000
    page.keyboard.press("Control+p")
    assert page.evaluate("window.__printed") is True
    expect(page.locator("#print-root")).to_have_count(0)
    print("7 checks flag the second pool; CRUD cell from the data flow; BPMN export validates against the OMG schema; SVG, PNG, print")

    # --- 8 import a Signavio file; undo it
    count = items.count()
    with page.expect_file_chooser() as fc:
        menu(page, "Tools", "Import BPMN 2.0 Process")
    fc.value.set_files(str(ROOT / "tests" / "fixtures" / "bpmn-corpus" / "vendor__signavio-complex-no-extensions.bpmn"))
    expect(toast).to_contain_text("Imported vendor__signavio-complex-no-extensions.bpmn. 1 sub-process content diagram(s).")
    expect(nodes).to_have_count(105)
    expect(canvas.locator("[data-pid]")).to_have_count(17)
    expect(items).to_have_count(count + 2)
    audit(page, "process canvas (imported Signavio file)")
    page.keyboard.press("Control+z")
    expect(items).to_have_count(count)
    expect(page.get_by_test_id("canvas")).to_be_visible()  # the diagram is gone: back to the data model
    print("8 Signavio file: 105 elements, 17 pools and a sub-process diagram imported; Ctrl+Z removes it")

    # --- 9 report, save and reopen, help, close
    html = download(page, lambda: (menu(page, "File", "Data Dictionary Report (HTML)"), page.get_by_test_id("report-ok").click()), "ui7.html").read_text()
    assert '<h2 id="processes">Process Diagrams</h2>' in html and "<h3>Returns</h3>" in html and "data-bid" in html
    dmj = download(page, lambda: menu(page, "File", "Save As"), "ui7.dmj")
    saved = json.loads(dmj.read_text())
    assert [d["name"] for d in saved["processDiagrams"]] == ["Order to Cash", "Pick and pack", "Returns"]
    menu(page, "File", "New")
    expect(items).to_have_count(0)
    with page.expect_file_chooser() as fc:
        menu(page, "File", "Open…")
    fc.value.set_files(str(dmj))
    expect(items).to_have_count(3)
    items.nth(2).click()
    expect(nodes).to_have_count(7)
    expect(flows).to_have_count(6)
    page.keyboard.press("F1")
    expect(dlg.get_by_role("tab", name="Process diagrams (BPMN 2.0)")).to_have_attribute("aria-selected", "true")
    expect(dlg).to_contain_text("click its + marker to open it")
    audit(page, "help: process diagrams")
    dlg.get_by_role("tab", name="Data models").click()
    expect(dlg).to_contain_text("Work top-down")
    audit(page, "help: data models")
    page.keyboard.press("Escape")
    closed(page)
    page.get_by_test_id("process-close").click()
    expect(page.get_by_test_id("canvas")).to_be_visible()
    print("9 HTML report has the diagrams; save, new, reopen keeps all three; help; close")

    external = [u for u in requests if not u.startswith(("file:", "blob:", "data:"))]
    assert not external, external
    print(f"10 no network requests: {len(requests)} requests, all local")
    browser.close()

problems = 0
print("\nACCESSIBILITY (axe-core, WCAG 2.1 A/AA):")
for label, violations in a11y.items():
    serious = [v for v in violations if v["impact"] in ("serious", "critical")]
    problems += len(violations)
    print(f"  {label}: {len(violations)} rule(s) violated, {len(serious)} serious or critical")
    for v in violations:
        print(f"    [{v['impact']}] {v['id']}: {v['help']} -> {v['nodes']}")
(OUT / "a11y7.json").write_text(json.dumps(a11y, indent=1))

if errors:
    print("\nCONSOLE PROBLEMS:")
    for e in errors:
        print("  ", e[:300])
    sys.exit(1)
if problems:
    print(f"\n{problems} accessibility problem(s)")
    sys.exit(1)
print("\nALL OK, no console errors, no accessibility problems")
