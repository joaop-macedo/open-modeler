"""Rough performance check of the process diagram editor in real Chrome: import a BPMN file with N
elements in a pool with lanes, then pan and drag.
Usage: python e2e/perf_bpmn.py [elements]
"""
import pathlib
import sys
import time

from playwright.sync_api import expect, sync_playwright

N = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "e2e" / "out"
OUT.mkdir(parents=True, exist_ok=True)

# A chain of tasks and gateways laid out in rows over four lanes, one data store read by every 10th task.
COLS = 40
lanes = 4
row_h = 140
height = ((N + COLS - 1) // COLS) * row_h + 100
els, shapes, edges = [], [], []
els.append('<dataStoreReference id="Store" name="Orders" />')
shapes.append('<bpmndi:BPMNShape id="Store_di" bpmnElement="Store"><dc:Bounds x="-200" y="60" width="50" height="50" /></bpmndi:BPMNShape>')
for i in range(N):
    kind = "exclusiveGateway" if i % 9 == 4 else "task"
    w, h = (50, 50) if kind != "task" else (110, 80)
    x = 140 + (i % COLS) * 170
    y = 60 + (i // COLS) * row_h
    extra = ''
    if kind == "task" and i % 10 == 0:
        extra = f'<dataInputAssociation id="DA{i}"><sourceRef>Store</sourceRef><targetRef>P{i}</targetRef></dataInputAssociation>'
        extra = f'<property id="P{i}" name="p" />' + extra
    els.append(f'<{kind} id="N{i}" name="Step {i}">{extra}</{kind}>')
    shapes.append(f'<bpmndi:BPMNShape id="N{i}_di" bpmnElement="N{i}"><dc:Bounds x="{x}" y="{y}" width="{w}" height="{h}" /></bpmndi:BPMNShape>')
    if i:
        els.append(f'<sequenceFlow id="F{i}" sourceRef="N{i - 1}" targetRef="N{i}" />')
lane_xml = "".join(f'<lane id="L{k}" name="Lane {k}" />' for k in range(lanes))
lane_shapes = "".join(
    f'<bpmndi:BPMNShape id="L{k}_di" bpmnElement="L{k}" isHorizontal="true"><dc:Bounds x="0" y="{k * height // lanes}" width="{COLS * 170 + 300}" height="{height // lanes}" /></bpmndi:BPMNShape>'
    for k in range(lanes))
xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" id="D" targetNamespace="t">
<collaboration id="C"><participant id="Pa" name="Big" processRef="Pr" /></collaboration>
<process id="Pr"><laneSet id="LS">{lane_xml}</laneSet>{"".join(els)}</process>
<bpmndi:BPMNDiagram id="Dg"><bpmndi:BPMNPlane id="Pl" bpmnElement="C">
<bpmndi:BPMNShape id="Pa_di" bpmnElement="Pa" isHorizontal="true"><dc:Bounds x="-30" y="0" width="{COLS * 170 + 330}" height="{height}" /></bpmndi:BPMNShape>
{lane_shapes}{"".join(shapes)}
</bpmndi:BPMNPlane></bpmndi:BPMNDiagram></definitions>"""
path = OUT / f"perf_{N}.bpmn"
path.write_text(xml)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
    ctx = browser.new_context(viewport={"width": 1500, "height": 900})
    ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto((ROOT / "dist" / "index.html").as_uri())
    page.get_by_role("menubar").get_by_role("menuitem", name="Tools", exact=True).click()
    with page.expect_file_chooser() as fc:
        page.get_by_role("menu").get_by_role("menuitem", name="Import BPMN 2.0 Process…").click()
    t = time.time()
    fc.value.set_files(str(path))
    nodes = page.get_by_test_id("process-canvas").locator("[data-bid]")
    expect(nodes).to_have_count(N + 1, timeout=120000)
    print(f"import + first render of {N + 1} elements / {N - 1} flows ({len(xml) // 1024} KB file): {time.time() - t:.2f}s")

    measure = """async () => {
      const frames = [];
      let last = performance.now();
      let run = true;
      const tick = () => { const n = performance.now(); frames.push(n - last); last = n; if (run) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      await window.__gesture();
      run = false;
      frames.sort((a, b) => a - b);
      return { frames: frames.length, median: frames[Math.floor(frames.length / 2)], p95: frames[Math.floor(frames.length * 0.95)], max: frames[frames.length - 1] };
    }"""

    def gesture(kind):
        page.evaluate("""(kind) => {
          window.__gesture = async () => {
            const svg = document.querySelector('[data-testid=process-canvas]');
            const r = svg.getBoundingClientRect();
            let x = r.left + r.width / 2, y = r.top + r.height / 2;
            let target = svg;
            if (kind === 'drag') {
              const all = [...svg.querySelectorAll('[data-bid]')];
              const el = all.find((b) => { const q = b.getBoundingClientRect(); return q.width > 20 && q.left > r.left + 100 && q.top > r.top + 100 && q.right < r.right - 300 && q.bottom < r.bottom - 300; }) || all[1];
              const q = el.getBoundingClientRect();
              x = q.left + q.width / 2; y = q.top + q.height / 2; target = el.querySelector('rect, path, circle');
            }
            const fire = (type, el, cx, cy) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: cx, clientY: cy, pointerId: 1, button: kind === 'pan' ? 1 : 0, buttons: 1 }));
            fire('pointerdown', target, x, y);
            for (let i = 1; i <= 60; i++) { fire('pointermove', svg, x + i * 3, y + i * 2); await new Promise(requestAnimationFrame); }
            fire('pointerup', svg, x + 180, y + 120);
          };
        }""", kind)
        return page.evaluate(measure)

    for label, action in (("fit (everything visible)", None), ("100% zoom", "zoom")):
        if action:
            page.get_by_role("menubar").get_by_role("menuitem", name="View", exact=True).click()
            page.get_by_role("menu").get_by_role("menuitem", name="Actual Size").click()
            page.wait_for_timeout(300)
        for kind in ("pan", "drag"):
            r = gesture(kind)
            print(f"{label}, {kind}: median frame {r['median']:.1f} ms, p95 {r['p95']:.1f} ms, max {r['max']:.1f} ms")
    t = time.time()
    page.keyboard.press("Control+z")
    page.wait_for_timeout(50)
    print(f"undo of the drag: {time.time() - t:.2f}s")
    t = time.time()
    page.get_by_test_id("bpmn-check").click()
    expect(page.get_by_test_id("bpmn-summary")).to_be_visible()
    print(f"checks dialog on {N + 1} elements: {time.time() - t:.2f}s")
    print("page errors:", errors or "none")
    browser.close()
