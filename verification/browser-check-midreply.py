# Reproduces a transcript arriving mid-reply: the original loses her answer, the repaired overlay keeps it. Usage as pw_live.py.
import os
import sys
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
STUB = "window.__TAURI__ = { core: { invoke: async () => true }, event: { listen: async () => () => {} } };"
def send(pg, m): pg.evaluate("m => window.__jarvisHost(m)", m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None, args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    pg.add_init_script(STUB)
    pg.goto(BASE, wait_until="load"); pg.wait_for_timeout(1500)
    send(pg, {"kind": "live", "state": "initializing", "hint": "Live · Starting…"}); pg.wait_for_timeout(900)
    send(pg, {"kind": "live", "state": "listening", "hint": "Live · Listening… tap ⌃+⌥ to hang up"}); pg.wait_for_timeout(300)
    send(pg, {"kind": "live", "turn": True}); send(pg, {"kind": "agent", "e": {"type": "start"}})
    send(pg, {"kind": "agent", "e": {"type": "text", "text": "It is "}}); pg.wait_for_timeout(400)
    # A transcript of her own voice arrives while she answers (the echo case, no echo cancellation on Windows).
    send(pg, {"kind": "live", "heard": "Sure"}); pg.wait_for_timeout(300)
    send(pg, {"kind": "agent", "e": {"type": "text", "text": "noon in Sibul."}}); pg.wait_for_timeout(900)
    send(pg, {"kind": "agent", "e": {"type": "done"}}); pg.wait_for_timeout(700)
    pg.screenshot(path=OUT)
    b.close()
