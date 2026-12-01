import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const read = (relative) => readFile(path.join(root, relative), "utf8");

const tintSource = await read("showcase/jarvis/tints.js");
const onboarding = await read("showcase/onboarding/onboarding.css");
const panel = await read("showcase/panel/panel.css");
const reactStyles = await read("showcase/react-ui/src/styles.css");

// Evaluate the real palette painter with reduced motion enabled, so every palette paints synchronously.
const published = new Map();
const document = {
  documentElement: {
    style: { setProperty: (name, value) => published.set(name, value) },
    dataset: {},
  },
  body: { appendChild() {} },
  head: { appendChild() {} },
  getElementById() { return null; },
  createElement() {
    return {
      style: {}, classList: { add() {}, remove() {} },
      setAttribute() {}, addEventListener() {}, remove() {},
    };
  },
};
const Jarvis = {};
const window = { Jarvis, matchMedia: () => ({ matches: true }) };
vm.runInNewContext(tintSource, { window, document, console, setTimeout, clearTimeout });

const expected = {
  teal: ["#062124", "#78ffe2"],
  red: ["#260609", "#ff6868"],
  blue: ["#060e27", "#6eacff"],
  amber: ["#271903", "#ffd064"],
  violet: ["#170b28", "#c098ff"],
  green: ["#062610", "#7cff98"],
  white: ["#191d20", "#dce6ec"],
};

for (const [tint, [surface, accent]] of Object.entries(expected)) {
  assert.equal(Jarvis.applyTintTheme(tint), true, `${tint} palette applies`);
  assert.equal(published.get("--theme-surface"), surface, `${tint} controls get their matching surface`);
  assert.equal(published.get("--accent"), accent, `${tint} chevrons and accents get their matching color`);
  assert.equal(document.documentElement.dataset.tint, tint);
}

assert.match(onboarding, /\.field\s*\{[^}]*--fill:\s*var\(--theme-surface\)/s);
assert.match(onboarding, /\.field\.select::after\s*\{[^}]*background:\s*var\(--accent-hi\)/s);
assert.doesNotMatch(onboarding, /fill='%23b4d8d1'/);
assert.match(panel, /\.body \.field\s*\{[^}]*--fill:\s*var\(--theme-surface\)/s);
assert.match(panel, /\.body select option\s*\{\s*background:\s*var\(--theme-surface\)/);
assert.match(panel, /\.body select option:checked\s*\{\s*background:\s*var\(--selected\)/);
for (const token of ["background", "foreground", "popover", "popover-foreground", "primary", "primary-foreground", "accent", "accent-foreground", "border", "input", "ring"]) {
  assert.match(reactStyles, new RegExp(`--color-${token}:\\s*var\\(`), `shadcn semantic token ${token} is theme-aware`);
}

console.log("Theme surface regression: all seven palettes, native fields, select chevrons, and shadcn tokens passed");
