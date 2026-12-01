import json
from playwright.sync_api import sync_playwright
STUB = "window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async () => () => {} } };"
base = json.load(open('state.json'))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1100, 'height': 820})
    pg.add_init_script(STUB)
    pg.goto('http://localhost:8799/panel/index.html', wait_until='load'); pg.wait_for_timeout(600)
    pg.evaluate("s => window.__panel({ kind: 'state', state: s })", base); pg.wait_for_timeout(300)
    pg.screenshot(path='./language-dropdown-closed.png', clip={'x':0,'y':0,'width':1100,'height':420})
    pg.locator('[data-k="lang:open"]').click(); pg.wait_for_timeout(150)
    pg.locator('[data-k="lang:ja"]').click(); pg.wait_for_timeout(150)
    pg.locator('[data-k="lang:ko"]').click(); pg.wait_for_timeout(150)
    pg.screenshot(path='./language-dropdown-open.png', clip={'x':0,'y':0,'width':1100,'height':700})
    print('draft after picks:', pg.locator('[data-k="lang:open"]').inner_text().strip().replace('\n',' '))
    b.close()
