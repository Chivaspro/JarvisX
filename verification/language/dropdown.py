# Interaction check for the Language dropdown: opens it, picks, Apply, Cancel, Automatic; prints what the panel sends.
# Serve showcase/ on port 8799 (python3 -m http.server 8799 from showcase/) and run from verification/language/.
import json
from playwright.sync_api import sync_playwright
STUB = """window.__sent = [];
window.__TAURI__ = { core: { invoke: async (cmd, args) => { if (cmd === 'sidecar_send') window.__sent.push(args.msg); return null; } }, event: { listen: async () => () => {} } };"""
base = json.load(open('state.json'))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1100, 'height': 820})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script(STUB)
    pg.goto('http://localhost:8799/panel/index.html', wait_until='load'); pg.wait_for_timeout(600)
    pg.evaluate("s => window.__panel({ kind: 'state', state: s })", base); pg.wait_for_timeout(300)
    sent = lambda: pg.evaluate('window.__sent.filter(m => m.type === "reply_langs")')
    trig = pg.locator('[data-k="lang:open"]')
    print('trigger text (saved):', trig.inner_text().strip(), '| expanded:', trig.get_attribute('aria-expanded'))
    print('apply present when closed:', pg.locator('[data-k="lang:apply"]').count())
    trig.click(); pg.wait_for_timeout(200)
    print('expanded after open:', pg.locator('[data-k="lang:open"]').get_attribute('aria-expanded'))
    print('checked before pick:', [pg.locator(f'[data-k="lang:{c}"]').get_attribute('aria-checked') for c in ['tl','en','ja']])
    print('apply disabled (nothing changed):', pg.locator('[data-k="lang:apply"]').is_disabled())
    # pick Japanese and remove English: multi-select within one draft
    pg.locator('[data-k="lang:ja"]').click(); pg.wait_for_timeout(120)
    pg.locator('[data-k="lang:en"]').click(); pg.wait_for_timeout(120)
    print('draft summary:', pg.locator('[data-k="lang:open"]').inner_text().strip())
    print('apply enabled after change:', not pg.locator('[data-k="lang:apply"]').is_disabled())
    print('nothing sent before Apply:', len(sent()))
    pg.locator('[data-k="lang:apply"]').click(); pg.wait_for_timeout(200)
    print('sent on Apply:', json.dumps(sent()))
    print('closed after Apply:', pg.locator('[data-k="lang:open"]').get_attribute('aria-expanded'))
    # Automatic clears the draft; Cancel restores the saved list
    trig.click(); pg.wait_for_timeout(150)
    pg.locator('[data-k="lang:auto"]').click(); pg.wait_for_timeout(120)
    pg.locator('[data-k="lang:cancel"]').click(); pg.wait_for_timeout(150)
    print('after Cancel, summary:', pg.locator('[data-k="lang:open"]').inner_text().strip(), '| sent count still', len(sent()))
    # Automatic then Apply sends an empty list
    trig.click(); pg.wait_for_timeout(150)
    pg.locator('[data-k="lang:auto"]').click(); pg.wait_for_timeout(120)
    pg.locator('[data-k="lang:apply"]').click(); pg.wait_for_timeout(150)
    print('sent for Automatic:', json.dumps(sent()[-1:]))
    print('page errors:', errs)
    b.close()
