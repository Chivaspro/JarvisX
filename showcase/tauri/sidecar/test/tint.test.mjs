import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEFAULT_TINT, TINTS, resolveTint } from '../tints.mjs';

const src = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');

// The page's palettes: one per colour the sidecar offers, the same ids, five shades each.
globalThis.window = { Jarvis: {} };
new Function(src('../../../jarvis/tints.js'))();
const pals = window.Jarvis.tints;
assert.deepEqual(Object.keys(pals), TINTS.map(([id]) => id), 'a palette for every colour, in the same order');
for (const [id, pal] of Object.entries(pals)) {
  assert.equal(pal.length, 5, `${id} has five shades`);
  for (const c of pal) assert.ok(c.length === 3 && c.every((v) => Number.isInteger(v) && v >= 0 && v <= 255), `${id} shade is RGB`);
}
assert.deepEqual(pals.teal, [[4, 16, 18], [14, 92, 96], [40, 196, 184], [120, 255, 226], [230, 255, 250]], 'teal is the look it always was');
assert.equal(DEFAULT_TINT, 'teal');

// Names, in any case, and the words people use around them.
assert.equal(resolveTint('red'), 'red');
assert.equal(resolveTint('Red'), 'red');
assert.equal(resolveTint('turn red'), 'red');
assert.equal(resolveTint('go blue'), 'blue');
assert.equal(resolveTint('make yourself green'), 'green');
assert.equal(resolveTint('please turn white.'), 'white');
// A mode with a colour: "switch to serious mode" is red.
assert.equal(resolveTint('serious'), 'red');
assert.equal(resolveTint('serious mode'), 'red');
assert.equal(resolveTint('switch to serious mode'), 'red');
// Not colours: nothing is guessed, and object keys don't leak in.
assert.equal(resolveTint('purple'), null);
assert.equal(resolveTint(''), null);
assert.equal(resolveTint(undefined), null);
assert.equal(resolveTint('constructor'), null);
assert.equal(resolveTint('__proto__'), null);

// Wiring: each piece is where the feature needs it.
const page = src('../../../desktop.html'), panel = src('../../../panel/index.html');
assert.ok(page.indexOf('jarvis/tints.js') > 0 && page.indexOf('jarvis/tints.js') < page.indexOf('jarvis/12-sidekick.js'), 'desktop.html loads the palettes before the sidekick');
assert.ok(panel.indexOf('../jarvis/tints.js') > 0, 'the panel loads the palettes');
assert.match(src('../../../jarvis/12-sidekick.js'), /pal: Jarvis\.tints\.teal/);
const dither = src('../../../jarvis/10-dither.js');
assert.match(dither, /let PAL = o\.pal/, 'the palette can change');
assert.match(dither, /setTint\(pal\) \{ if \(!pal \|\| pal === PAL\) return;/);
assert.match(dither, /get PAL\(\) \{ return PAL; \}/, 'plugins read the current palette');
assert.match(src('../../../jarvis/host.js'), /m\.kind === 'tint'.*applyTintTheme/);
assert.match(src('../../../jarvis/tints.js'), /R\.subscribeTint =/);
assert.match(src('../../../panel/panel.js'), /subscribeTint\?\.\(\(palette\) => me\.setTint\(palette\)\)/, 'live panel canvases receive every animated tint frame');
assert.match(src('../../../jarvis/agent.js'), /k\.onTint = \(\) => \{ if \(nat\.on \|\| nat\.ask\)/, 'the native follower takes a new picture');
const side = src('../sidekick.mjs');
assert.match(side, /tint: DEFAULT_TINT,/, 'teal is the default');
assert.match(side, /function setTint\(t\) \{/);
assert.match(side, /id\.startsWith\('tint:'\)\) setTint/, 'the Appearance picker sends tint:<id>');
assert.match(side, /tint: tintNow\(\), tints: TINTS/, 'the panel gets the colour and the list');
assert.match(side, /ui\(\{ kind: 'tint', tint: tintNow\(\) \}\)/, 'the page starts with the saved colour');
assert.match(side, /^  setTint,$/m, 'the tools get the colour setter');
const tools = src('../tools.mjs');
assert.match(tools, /name: 'set_color'/);
assert.match(tools, /setTint = \(\) => false, setFishVoice = async \(\) =>/);
assert.match(tools, /Not a colour Jarvis has/, 'an unknown colour is an error the model sees');
assert.match(src('../../../panel/panel.js'), /picks\('Color', state\.tints, state\.tint/, 'the Appearance page has a Color row');

console.log('tint tests: passed');
