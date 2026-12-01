import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Exercise the actual transition code with a tiny DOM/RAF harness: the middle frame must be interpolated,
// the final frame must reach the requested palette, and registered canvases must receive each frame.
const source = readFileSync(fileURLToPath(new URL('../../../jarvis/tints.js', import.meta.url)), 'utf8');
const agent = readFileSync(fileURLToPath(new URL('../../../jarvis/agent.js', import.meta.url)), 'utf8');
const vars = new Map();
const makeElement = () => ({
  style: {}, children: [], listeners: {}, className: '',
  setAttribute() {}, addEventListener(name, fn) { this.listeners[name] = fn; },
  appendChild(child) { this.children.push(child); },
  remove() { this.removed = true; },
});
const doc = {
  documentElement: { style: { setProperty: (key, value) => vars.set(key, value) }, dataset: {} },
  head: makeElement(), body: makeElement(),
  getElementById: () => null,
  createElement: () => makeElement(),
};
const queue = new Map();
let nextFrame = 1;
globalThis.window = { Jarvis: {} };
globalThis.document = doc;
globalThis.performance = { now: () => 1000 };
globalThis.requestAnimationFrame = (callback) => { const id = nextFrame++; queue.set(id, callback); return id; };
globalThis.cancelAnimationFrame = (id) => queue.delete(id);
new Function(source)();
const R = window.Jarvis;
const frames = [];
const creatureFrames = [];
R.tiles = [{ creature: { setTint: (palette) => creatureFrames.push(palette[3].map(Math.round)) } }];
R.subscribeTint((palette) => frames.push(palette[3].map(Math.round)));
assert.equal(R.applyTintTheme('red'), true);
assert.equal(R.activeTint, 'red');
assert.equal(R.tintTransitioning, true, 'native cursor-avatar handoff is held during the tint tween');
assert.equal(queue.size, 1, 'a non-reduced-motion change schedules an animation frame');
const runFrame = (timestamp) => {
  const first = queue.entries().next().value;
  assert.ok(first, 'an animation frame is queued');
  queue.delete(first[0]);
  first[1](timestamp);
};
runFrame(1260);
const mid = R.tintPalette[3].map(Math.round);
assert.notDeepEqual(mid, R.tints.teal[3], 'the middle frame has left the old colour');
assert.notDeepEqual(mid, R.tints.red[3], 'the middle frame has not jumped to the new colour');
assert.ok(frames.length >= 2, 'subscribers receive the in-flight palette');
assert.ok(creatureFrames.length >= 1, 'the desktop cursor-following creature receives in-flight palette frames');
assert.notDeepEqual(creatureFrames.at(-1), R.tints.teal[3], 'the cursor creature starts changing color before the transition finishes');
runFrame(1520);
assert.deepEqual(R.tintPalette, R.tints.red, 'the last frame reaches the selected palette exactly');
assert.equal(queue.size, 0, 'the animation ends without leaving a frame queued');
assert.equal(R.tintTransitioning, false, 'native cursor-avatar handoff is re-enabled after the final palette frame');
assert.equal(vars.get('--accent'), '#ff6868', 'the overlay CSS variables use the final accent');
assert.ok(vars.has('--bg') && vars.has('--panel') && vars.has('--line-hi'), 'the native desktop and UI surface tokens are updated together');

assert.match(agent, /if \(R\.tintTransitioning\) \{[\s\S]*?B\.hide\(\);[\s\S]*?return;[\s\S]*?const ok = B\.available\(\)/, 'the native follower stays out while the cursor avatar is redrawn in interpolated colors');
console.log('tint animation tests: passed');
