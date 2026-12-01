import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (relative) => readFile(path.resolve(here, "..", relative), "utf8");
const pkg = JSON.parse(await read("package.json"));
const config = JSON.parse(await read("components.json"));
const panel = await read("../panel/panel.js");
const panelDrag = await read("../panel/panel-drag.js");
const html = await read("../panel/index.html");
const build = await read("../tauri/build.sh");
const bridge = await read("src/bridge.tsx");
const picker = await read("src/tint-picker.tsx");
const styles = await read("src/styles.css");
const button = await read("src/components/ui/button.tsx");
const onboardingCss = await read("../onboarding/onboarding.css");
const panelCss = await read("../panel/panel.css");
const tintEngine = await read("../jarvis/tints.js");
const nativePanel = await read("../tauri/src-tauri/src/main.rs");
const windowsLauncher = await read("../../Run-JarvisX.bat");
const windowsBootstrap = await read("../../Start-JarvisX.ps1");

for (const dependency of ["react", "react-dom", "@radix-ui/react-radio-group", "class-variance-authority", "clsx", "tailwind-merge"]) {
  assert.ok(pkg.dependencies?.[dependency], `runtime dependency ${dependency} is declared`);
}
for (const dependency of ["vite", "@vitejs/plugin-react", "tailwindcss", "@tailwindcss/vite", "typescript"]) {
  assert.ok(pkg.devDependencies?.[dependency], `build dependency ${dependency} is declared`);
}
assert.equal(config.tsx, true, "shadcn components are configured for TSX");
assert.equal(config.tailwind.css, "src/styles.css");
assert.match(html, /\.\.\/react-ui\/dist\/jarvis-react-ui\.css/);
assert.match(html, /type="module" src="\.\.\/react-ui\/dist\/jarvis-react-ui\.js"/);
assert.match(panel, /data-react-mount.*tint-picker/);
assert.match(panel, /mountReactTintPicker\(pane\)/);
assert.match(panel, /picks\('Color', state\.tints, state\.tint/ , "the original color picker remains as a no-bundle fallback");
assert.match(panel, /act\(`tint:\$\{value\}`\)/, "React color changes use the existing native tint action");
assert.match(panel, /unmountWithin\?\.\(pane\)/);
assert.match(panel, /data-radix-radio-group/);
assert.match(picker, /RadioGroupItem/);
assert.match(picker, /className="px chord"/);
assert.match(bridge, /createRoot/);
assert.match(bridge, /declare global[\s\S]*interface Window[\s\S]*JarvisReact\?: JarvisReactBridge/, "the Window bridge type is declared in the same TSX module that assigns it");
assert.match(bridge, /jarvis-react-ready/);
assert.match(styles, /@import "tailwindcss\/utilities\.css"/);
assert.doesNotMatch(styles, /@import\s+["\']tailwindcss(?:\/preflight)?["\']/, "Tailwind preflight must not reset the native Jarvis panel styles");
assert.match(build, /npm install --prefix "\$REACT_UI_DIR" --no-audit --no-fund/);
assert.match(build, /npx --yes shadcn@latest add --yes/);
assert.match(build, /SHADCN_COMPONENTS=\(dialog dropdown-menu accordion [^)]+\)/);
assert.doesNotMatch(build, /SHADCN_COMPONENTS=\([^)]*\binput-group\b/, "input-group is excluded because its registry dependency would prompt to overwrite Jarvis custom pixel Button");
assert.match(build, /customized pixel-style[\s\S]*input-group is not required/, "the build documents why input-group is intentionally excluded from automatic generation");
assert.match(build, /src\/components\/ui\/\$component\.tsx/);
assert.match(build, /npm run build --prefix "\$REACT_UI_DIR"/);
assert.match(build, /npm ci --prefix "\$SIDECAR_DIR"/ , "the AI sidecar runtime dependencies are installed before bundling");
assert.match(build, /MODE="\$\{1:-release\}"/);
assert.match(build, /cargo tauri dev/ , "run mode launches the native app without creating a release installer");
assert.match(build, /cp -R "\$REACT_UI_DIR\/dist" dist\/react-ui\//);
assert.match(windowsLauncher, /Start-JarvisX\.ps1/ , "the root batch file is the double-click entry point");
assert.match(windowsBootstrap, /OpenJS\.NodeJS\.LTS/ , "the Windows launcher can install Node when missing");
assert.match(windowsBootstrap, /Rustlang\.Rustup/ , "the Windows launcher can install Rust when missing");
assert.match(windowsBootstrap, /Microsoft\.VisualStudio\.2022\.BuildTools/ , "the Windows launcher checks for the MSVC build tools");
assert.match(windowsBootstrap, /build\.sh run/ , "the Windows launcher prepares and starts Jarvis in dev mode");
assert.match(build, /Only replace Tauri's dist directory after the React UI build has succeeded/);
console.log("React/Tailwind/shadcn integration contract: all assertions passed");

// Theme regression checks: form controls, search fields and generated shadcn surfaces must follow Jarvis's palette.
assert.match(onboardingCss, /\.field\s*\{[^}]*--fill:\s*var\(--theme-surface\)/s, "search and form fields use the current theme surface");
assert.match(onboardingCss, /\.field\.select::after\s*\{[^}]*background:\s*var\(--accent-hi\)/s, "select chevron uses the active accent");
assert.doesNotMatch(onboardingCss, /fill='%23b4d8d1'/, "select chevron no longer embeds the default teal color");
assert.match(panelCss, /\.body \.field\s*\{[^}]*--fill:\s*var\(--theme-surface\)/s, "native panel fields override to the dynamic surface");
assert.match(panelCss, /\.body select option\s*\{\s*background:\s*var\(--theme-surface\)/, "dropdown options use the dynamic surface");
assert.match(panelCss, /\.body select option:checked\s*\{\s*background:\s*var\(--selected\)/, "selected dropdown options use the dynamic selection color");
assert.match(styles, /--color-popover:\s*var\(--theme-surface\)/, "shadcn popovers use the active theme surface");
assert.match(styles, /--color-accent:\s*var\(--selected\)/, "shadcn accent states use the active selection color");
assert.match(styles, /--color-primary:\s*var\(--accent\)/, "shadcn primary controls use the active accent color");
assert.match(button, /bg-primary text-primary-foreground/, "shadcn primary button uses semantic theme tokens");
assert.match(tintEngine, /'--theme-surface': hex\(surface\)/, "theme changes publish the surface token used by fields and menus");
console.log("Theme surface regression: all assertions passed");

// Native panel placement and drag-handle regression checks.
assert.match(nativePanel, /static PANEL_FROM_BOTTOM: AtomicBool = AtomicBool::new\(true\)/, "the panel opens from its bottom edge");
assert.match(nativePanel, /fn bottom_right_panel_bounds\(/, "panel bounds are calculated by a testable helper");
assert.match(nativePanel, /let margin = \(24\.0 \* s\)/, "the panel keeps a scaled gutter from screen edges");
assert.match(nativePanel, /bottom_right_panel_bounds\(area, s\)/, "the panel is positioned relative to the usable work area");
assert.match(html, /<header class="head" id="panel-drag">/, "the existing header is the drag handle");
assert.match(html, /<script src="panel-drag\.js"><\/script>/, "the click-safe drag helper loads before the panel code");
assert.match(panel, /JarvisPanelDrag\?\.attach\(\$\('panel-drag'\), window, invoke\)/, "panel header delegates to the click-safe drag helper");
assert.match(panelDrag, /addEventListener\('pointerdown'/, "header press only records a potential drag");
assert.match(panelDrag, /Math\.hypot\(event\.clientX - pending\.x, event\.clientY - pending\.y\) < threshold/, "drag starts only after pointer movement exceeds the click threshold");
assert.match(panelDrag, /invoke\('panel_drag_end'\)/, "pointer-up ends the intentional drag state");
assert.match(panelDrag, /head\.classList\?\.add\('dragging'\)/, "grabbing cursor appears only after a real drag begins");
assert.match(panelDrag, /event\.target\?\.closest\?\.\('button, a, input, select, textarea, \[role="button"\]'\)/, "header controls remain clickable instead of dragging");
assert.match(nativePanel, /static PANEL_DRAGGING: AtomicBool = AtomicBool::new\(false\)/, "native drag state is tracked separately");
assert.match(nativePanel, /if PANEL_DRAGGING\.swap\(false, Ordering::SeqCst\) \{ return; \}/, "only the intentional drag blur is consumed; later blur still dismisses");
assert.match(nativePanel, /fn panel_drag_end\(\)/, "the native drag exemption has an explicit end command");
assert.match(panelCss, /\.head \{[^}]*cursor: grab/s, "the header communicates that it can be dragged");

// Exercise click-vs-drag behavior independently of the desktop window manager.
class Events {
  listeners = new Map();
  addEventListener(type, fn) { const list = this.listeners.get(type) ?? []; list.push(fn); this.listeners.set(type, list); }
  removeEventListener(type, fn) { this.listeners.set(type, (this.listeners.get(type) ?? []).filter((x) => x !== fn)); }
  fire(type, event) { for (const fn of this.listeners.get(type) ?? []) fn(event); }
}
const host = { window: {}, Math, Promise };
vm.runInNewContext(panelDrag, host);
const head = new Events(), win = new Events(), calls = [];
const invokeDrag = async (name) => { calls.push(name); };
const detach = host.window.JarvisPanelDrag.attach(head, win, invokeDrag);
const pointer = (x, y, extra = {}) => ({ button: 0, isPrimary: true, pointerId: 7, clientX: x, clientY: y, target: { closest: () => null }, ...extra });
head.fire("pointerdown", pointer(10, 10));
win.fire("pointerup", pointer(10, 10));
assert.deepEqual(calls, [], "a normal header click does not start a native drag or end command");
head.fire("pointerdown", pointer(10, 10));
win.fire("pointermove", pointer(13, 12));
assert.deepEqual(calls, [], "movement below the click threshold does not drag");
win.fire("pointermove", pointer(16, 12));
assert.deepEqual(calls, ["drag_window"], "deliberate movement starts exactly one native drag");
win.fire("pointerup", pointer(16, 12));
assert.deepEqual(calls, ["drag_window", "panel_drag_end"], "pointer-up ends a deliberate drag");
head.fire("pointerdown", pointer(10, 10, { target: { closest: () => ({}) } }));
win.fire("pointermove", pointer(30, 30));
assert.equal(calls.length, 2, "clicking a header button never starts dragging");
detach();
console.log("Native panel placement and click-versus-drag behavior: all assertions passed");
