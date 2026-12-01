import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const vite = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
const html = readFileSync(new URL("../chat-preview.html", import.meta.url), "utf8");
const source = readFileSync(new URL("../src/chat-dev-preview.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/chat-preview.css", import.meta.url), "utf8");

assert.match(pkg.scripts["dev:chat"], /vite .*chat-preview\.html/);
assert.match(vite, /server:\s*\{\s*fs:\s*\{\s*allow:/);
assert.match(html, /chat-dev-preview\.tsx/);
assert.match(source, /<ChatPanel/);
assert.match(source, /assistant-delta/);
assert.match(source, /Local Preview/);
assert.match(source, /jarvis-image-preview\.png/);
assert.match(source, /jarvis-video-preview\.mp4/);
assert.match(css, /\.preview-frame/);
assert.ok(existsSync(new URL("../public/preview-assets/jarvis-image-preview.png", import.meta.url)));
assert.ok(existsSync(new URL("../public/preview-assets/jarvis-video-preview.mp4", import.meta.url)));
assert.ok(statSync(new URL("../public/preview-assets/jarvis-video-preview.mp4", import.meta.url)).size > 1000);
console.log("Chat browser preview contract passed");
