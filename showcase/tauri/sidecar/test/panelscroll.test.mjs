// The panel's scrolling and the Color row: the window holds long lists (the sidebar, pages, plugin tabs), the
// scrollbars sit inside it, and picking a colour refreshes the panel so the chosen chip shows.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkWhatsNew } from '../whatsnew.mjs';

const src = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const css = src('../../../panel/panel.css');
const rule = (sel) => { const i = css.indexOf(`\n${sel} {`); assert.ok(i >= 0, `${sel} is in panel.css`); return css.slice(i, css.indexOf('}', i)); };

// The split row is bounded by the window, so a long sidebar or page scrolls instead of stretching past it.
assert.match(rule('.split'), /grid-template-rows: minmax\(0, 1fr\)/);
// The sidebar scrolls, and so does every page that isn't paged; their scrollbars are styled to stay visible.
assert.match(rule('.side'), /overflow-y: auto/);
assert.match(rule('.side'), /min-height: 0/);
assert.match(css, /\.side, \.pane:not\(\.paged\) \{ scrollbar-width: thin;/);
assert.match(css, /\.pane:not\(\.paged\)::-webkit-scrollbar \{ width: 8px; \}/, 'WebKit keeps its scrollbar visible');
// Nothing pushes a page's scrollbar past the window's edge (that clipped it, so it never showed).
const pane = rule('.pane:not(.paged)');
assert.match(pane, /overflow-y: auto/);
assert.ok(!/margin-inline-end: calc\(-1 \* var\(--gut\)\)/.test(pane), 'the scrollbar is not pushed outside the window');
assert.match(pane, /scrollbar-gutter: stable/);

// Picking a colour (or a look, the size) refreshes the panel: the sidecar's copy of the colour is what the chip shows.
const side = src('../sidekick.mjs');
const setTint = side.slice(side.indexOf('function setTint(t) {'), side.indexOf('\n}\n', side.indexOf('function setTint(t) {')));
assert.match(setTint, /ui\(\{ kind: 'tint', tint: id \}\); menu\(\); panel\(\);/, 'the panel is told the new colour');

// The panel's preview can show a plugin with a sidebar page and a long tab (?composio), for checking this by eye.
const panelJs = src('../../../panel/panel.js');
assert.match(panelJs, /q\.has\('composio'\)/);

// The What's new entry for this change follows the file's rules (the same check the commit command runs).
const data = JSON.parse(src('../../../panel/whatsnew.json'));
assert.deepEqual(checkWhatsNew(data), []);
assert.equal(data.updates[0].version, null, 'the change is unreleased, so it sits above the released ones');

console.log('panel scroll tests: passed');

// The row of tabs scrolls sideways when it's crowded, and its scrollbar only shows when there's overflow.
{
  const tabs = rule('.tabs');
  assert.match(tabs, /overflow-x: auto/, 'a crowded row scrolls');
  assert.match(css, /\n\.tab \{ flex: none; white-space: nowrap; \}/, 'a tab keeps its width, so the row overflows rather than squeezing');
  const pjs = src('../../../panel/panel.js');
  assert.match(pjs, /row\.addEventListener\('wheel'.*row\.scrollWidth > row\.clientWidth/, 'the wheel moves a crowded row');
  assert.match(pjs, /tabScroll\.get\(label\)/, 'a re-render keeps the scroll');
  assert.match(pjs, /a\.right > b\.right/, 'the picked tab is brought into view');
}
console.log('tab scroll tests: passed');
