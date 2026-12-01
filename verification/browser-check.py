# Drives the real overlay (showcase/desktop.html) through a Live call with fake events. Usage:
#   python3 browser-check.py http://localhost:8765/desktop.html out-prefix   (serve showcase/ with: python3 -m http.server 8765)
# CHROMIUM=/path/to/chrome optional (default: the Playwright-bundled Chromium).
import os
import sys, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1]           # http://localhost:8765/desktop.html (repaired) or the original copy
OUT = sys.argv[2]            # output prefix
STUB = "window.__TAURI__ = { core: { invoke: async () => true }, event: { listen: async () => () => {} } };"
def send(pg, m): pg.evaluate("m => window.__jarvisHost(m)", m)
def wait(pg, ms): pg.wait_for_timeout(ms)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None, args=["--no-sandbox","--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    errs = []
    pg.on("pageerror", lambda e: errs.append(f"PAGEERROR: {e}"))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "404" not in m.text else None)
    pg.add_init_script(STUB)
    pg.goto(BASE, wait_until="load"); wait(pg, 1200)
    snaps = {}
    def snap(name):
        wait(pg, 450)
        path = f"{OUT}-{name}.png"; pg.screenshot(path=path); snaps[name] = path
    # 1. Ctrl+Alt: the bubble shows at once, Starting
    send(pg, {"kind": "live", "state": "initializing", "hint": "Live · Starting…"}); snap("1-initializing")
    # 2. session up, mic not open yet: still Connecting (no listening bars, no Listening)
    send(pg, {"kind": "live", "state": "connecting", "hint": "Live · Connecting…"}); snap("2-connecting")
    # 3. mic's first frame: Listening, bars silent (idle)
    send(pg, {"kind": "live", "state": "listening", "hint": "Live · Listening… tap ⌃+⌥ to hang up"})
    send(pg, {"kind": "live", "level": 0.0}); snap("3-listening-silent")
    # 4. loud speech: bars rise and follow the mic
    for v in [0.85, 0.9, 0.7, 0.95, 0.8]:
        send(pg, {"kind": "live", "level": v}); wait(pg, 60)
    snap("4-listening-loud")
    # 5. quiet speech after that
    for v in [0.25, 0.2, 0.22]:
        send(pg, {"kind": "live", "level": v}); wait(pg, 60)
    snap("5-listening-quiet")
    # 6. back to silence: idle again
    for v in [0.0, 0.0, 0.0]:
        send(pg, {"kind": "live", "level": v}); wait(pg, 60)
    snap("6-idle-again")
    # 7. they speak: their words appear progressively
    send(pg, {"kind": "live", "heard": "What time"}); snap("7-heard-partial")
    send(pg, {"kind": "live", "heard": "What time is it"}); snap("8-heard-full")
    # 8. her reply: thinking, then her words stream in; her bubble is not taken by the listening bubble
    send(pg, {"kind": "live", "turn": True})
    send(pg, {"kind": "live", "state": "thinking"})
    send(pg, {"kind": "agent", "e": {"type": "start"}})
    send(pg, {"kind": "agent", "e": {"type": "text", "text": "It is "}}); wait(pg, 300)
    send(pg, {"kind": "agent", "e": {"type": "text", "text": "noon in "}}); wait(pg, 300)
    send(pg, {"kind": "agent", "e": {"type": "text", "text": "Sibul."}}); snap("9-reply-streaming")
    send(pg, {"kind": "agent", "e": {"type": "done"}}); snap("10-reply-done")
    # 9. cut in: the bubble listens to them again
    send(pg, {"kind": "live", "state": "interrupted", "hint": "Live · Listening… tap ⌃+⌥ to hang up"})
    send(pg, {"kind": "live", "heard": "stop"}); snap("11-cut-in")
    # 10. a reconnect says so, then listening again
    send(pg, {"kind": "live", "state": "reconnecting", "hint": "Live · Reconnecting…"}); snap("12-reconnecting")
    send(pg, {"kind": "live", "state": "listening", "hint": "Live · Listening… tap ⌃+⌥ to hang up"}); snap("13-back-listening")
    send(pg, {"kind": "live", "state": "closed"}); wait(pg, 600)
    pg.screenshot(path=f"{OUT}-14-closed.png")
    print(json.dumps({"snaps": snaps, "errors": errs[:10]}, indent=1))
    b.close()
