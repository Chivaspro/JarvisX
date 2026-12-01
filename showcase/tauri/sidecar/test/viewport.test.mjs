// Viewports: the video, picture and webcam box on the screen. The page draws it and is click-through only over it;
// the sidecar's tools say what to show, and a local file goes through the same read check as read_file.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkWhatsNew } from '../whatsnew.mjs';

const src = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const tools = src('../tools.mjs');
const page = '../../../';

// The tools: what the model can ask for, with the file checks in place.
assert.match(tools, /name: 'show_viewport'/);
assert.match(tools, /kind: z\.enum\(\['video', 'image', 'webcam'\]\)/);
assert.match(tools, /name: 'close_viewport'/);
assert.match(tools, /const file = allowed\(checkRead\(at\(source\), HOME\)\);/, 'a local file gets the read_file check');
assert.match(tools, /That isn't a \${kind} file I can show/, 'only a file of the right kind');
assert.match(tools, /data\.length > \(kind === 'video' \? 25e6 : 10e6\)/, 'size limits');
assert.match(tools, /Object\.hasOwn\(MEDIA_TYPES, ext\)/, 'no guessing a type from an unknown extension');
assert.match(tools, /ui\(\{ kind: 'viewport', action: 'close' \}\)/);
assert.match(tools, /name: 'control_viewport'/);
assert.match(tools, /z\.enum\(\['pause', 'resume', 'toggle'\]\)/);

// The page: it's hit-tested for click-through, both places the host asks, and it gets the messages.
const core = src(page + 'jarvis/core.js'), host = src(page + 'jarvis/host.js');
assert.equal((core.match(/!!R\.viewportHit\?\.\(x, y\)/g) || []).length, 2, 'the pointer check and the hit test both count the viewport');
assert.match(host, /m\.kind === 'viewport'\)?|kind === 'viewport'\) Jarvis\.viewport\?\.handle\(m\)/);
assert.match(host, /Jarvis\.viewportRect\?\.\(\)/, 'on Linux its rectangle is a click area too');
const desk = src(page + 'desktop.html');
assert.ok(desk.indexOf('jarvis/viewport.js') > desk.indexOf('jarvis/core.js') && desk.indexOf('jarvis/viewport.js') < desk.indexOf('jarvis/host.js'), 'loaded after core.js, before host.js');
const vp = src(page + 'jarvis/viewport.js');
assert.match(vp, /R\.viewportHit = \(x, y\) =>/);
assert.match(vp, /playBtn\.addEventListener\('click', \(\) => toggle\(\)\)/, 'the footer button pauses and resumes');
assert.match(vp, /v\.onpause = \(\) => \{ if \(gen === myGen\) setPlaying\(false\); \}/, 'the button follows the video');
assert.match(vp, /youtube-nocookie\.com\/embed/, 'YouTube plays in its own player');
assert.match(vp, /Camera access is off/, 'a camera refused says why');
assert.match(vp, /\.vp\.is-opening \{ animation: vp-enter 220ms/, 'the existing overlay gets an opening animation');
assert.match(vp, /\.vp\.is-closing \{ animation: vp-exit 160ms/, 'the existing overlay gets a closing animation');
assert.match(vp, /@keyframes vp-enter[\s\S]*?@keyframes vp-exit/, 'both transitions are defined on the viewport shell');
assert.match(vp, /prefers-reduced-motion: reduce/, 'the transitions respect reduced-motion preferences');
assert.match(vp, /close_\(false\);[\s\S]*?startOpening\(\);/, 'replacing a viewport does not run a close animation before opening');
assert.doesNotMatch(vp, /innerHTML/, 'nothing from the model is written as HTML');

// macOS: the camera is declared, as the hardened runtime requires.
assert.match(src('../../src-tauri/Info.plist'), /NSCameraUsageDescription/);
assert.match(src('../../src-tauri/Jarvis.entitlements'), /com\.apple\.security\.device\.camera/);

// The What's new entry is in the file and follows its rules.
const data = JSON.parse(src(page + 'panel/whatsnew.json'));
assert.deepEqual(checkWhatsNew(data), []);
console.log('viewport tests: passed');
