"""Rough performance check in real Chrome: reverse engineer N tables, then pan/drag/edit.
Usage: python e2e/perf.py [tables]
"""
import pathlib
import sys
import time

from playwright.sync_api import expect, sync_playwright

N = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
ROOT = pathlib.Path(__file__).resolve().parent.parent
parts = []
for i in range(N):
    cols = ",\n  ".join(f"col_{j} VARCHAR(50) NULL" for j in range(8))
    fk = f",\n  parent_id INT NULL,\n  CONSTRAINT fk_{i} FOREIGN KEY (parent_id) REFERENCES t_{(i - 1) // 4} (id)" if i else ""
    parts.append(f"CREATE TABLE t_{i} (\n  id INT NOT NULL,\n  {cols}{fk},\n  CONSTRAINT pk_{i} PRIMARY KEY (id)\n);")
sql = "\n".join(parts)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
    page = browser.new_page(viewport={"width": 1500, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto((ROOT / "dist" / "index.html").as_uri())
    page.get_by_role("menubar").get_by_role("menuitem", name="Tools", exact=True).click()
    page.get_by_role("menu").get_by_role("menuitem", name="Reverse Engineer from SQL…").click()
    # set the value the way a paste would (Playwright's fill() is very slow for 400 KB of text)
    page.get_by_test_id("import-sql").evaluate(
        """(el, text) => {
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, text);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }""",
        sql,
    )
    page.get_by_test_id("platform").select_option("postgres")
    t = time.time()
    page.get_by_test_id("import-ok").click()
    expect(page.get_by_test_id("import-summary")).to_contain_text(f"Imported {N} tables", timeout=120000)
    print(f"import + layout + first render of {N} tables / {N - 1} FKs ({len(sql) // 1024} KB script): {time.time() - t:.2f}s")
    page.get_by_test_id("import-done").click()

    measure = """async (fn) => {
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
        # synthetic pointer events dispatched from inside the page, one per animation frame
        page.evaluate("""(kind) => {
          window.__gesture = async () => {
            const svg = document.querySelector('svg.canvas');
            const r = svg.getBoundingClientRect();
            let x = r.left + r.width / 2, y = r.top + r.height / 2;
            let target = svg;
            if (kind === 'drag') {
              const boxes = [...svg.querySelectorAll('[data-eid]')];
              const el = boxes.find((b) => { const q = b.getBoundingClientRect(); return q.width > 20 && q.left > r.left + 100 && q.top > r.top + 100 && q.right < r.right - 300 && q.bottom < r.bottom - 300; }) || boxes[0];
              const q = el.getBoundingClientRect();
              x = q.left + q.width / 2; y = q.top + 5; target = el.querySelector('rect');
            }
            const fire = (type, el, cx, cy, extra = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: cx, clientY: cy, pointerId: 1, button: kind === 'pan' ? 1 : 0, buttons: 1, ...extra }));
            fire('pointerdown', target, x, y);
            for (let i = 1; i <= 60; i++) { fire('pointermove', svg, x + i * 3, y + i * 2); await new Promise(requestAnimationFrame); }
            fire('pointerup', svg, x + 180, y + 120);
          };
        }""", kind)
        return page.evaluate(measure)

    for zoom_label, action in (("fit (everything visible)", None), ("100% zoom", "zoom")):
        if action:
            page.get_by_role("menubar").get_by_role("menuitem", name="View", exact=True).click()
            page.get_by_role("menu").get_by_role("menuitem", name="Actual Size").click()
            page.wait_for_timeout(300)
        visible = page.locator("svg.canvas [data-eid]").count()
        for kind in ("pan", "drag"):
            r = gesture(kind)
            print(f"{zoom_label}, {visible} boxes drawn, {kind}: median frame {r['median']:.1f} ms, p95 {r['p95']:.1f} ms, max {r['max']:.1f} ms")
    if "--probe" in sys.argv:
        page.get_by_role("menubar").get_by_role("menuitem", name="View", exact=True).click()
        page.get_by_role("menu").get_by_role("menuitem", name="✓ Grid", exact=True).click()
        r = gesture("pan")
        print(f"probe grid off, pan: median {r['median']:.1f} ms")
        page.evaluate("document.querySelector('.explorer .tree').style.display='none'")
        r = gesture("pan")
        print(f"probe grid off + explorer tree display:none, pan: median {r['median']:.1f} ms")
        page.evaluate("document.querySelectorAll('svg.canvas [data-rid]').forEach(e => e.remove())")
        r = gesture("pan")
        print(f"probe + relationship nodes removed from DOM, pan: median {r['median']:.1f} ms")
    t = time.time()
    page.keyboard.press("Control+z")
    page.wait_for_timeout(50)
    print(f"undo of the drag: {time.time() - t:.2f}s")
    print("page errors:", errors or "none")
    browser.close()
