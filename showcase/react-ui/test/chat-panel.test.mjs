import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { toChatMessages } from "../../tauri/sidecar/chat-history.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (relative) => readFile(path.resolve(here, "..", relative), "utf8");

const mapped = toChatMessages([
  { role: "system", content: "Do not show system prompt" },
  { role: "user", content: "[Sun, 29 Nov 2026 3:30 PM Asia/Manila] Please review this image.\n\n[Attached files: sample.png | clip.mp4 (video preview frames)]" },
  { role: "assistant", content: [{ type: "thinking", text: "private reasoning must stay hidden" }, { type: "text", text: "## Result\\n\\n**Looks good.**" }] },
  { role: "assistant", content: [{ type: "tool_call", name: "read_window", args: { secret: "not exposed" } }] },
  { role: "tool", content: [{ toolCallId: "t1", content: "private tool output" }] },
]);
assert.equal(mapped.length, 2);
assert.equal(mapped[0].role, "user");
assert.equal(mapped[0].text, "Please review this image.");
assert.deepEqual(mapped[0].attachments, [
  { id: "saved-1-0", name: "sample.png", kind: "image" },
  { id: "saved-1-1", name: "clip.mp4", kind: "video" },
]);
assert.equal(mapped[1].text, "## Result\\n\\n**Looks good.**");
assert.doesNotMatch(JSON.stringify(mapped), /private reasoning|private tool output|not exposed/);

const pkg = JSON.parse(await read("package.json"));
assert.ok(pkg.dependencies["react-markdown"], "ChatGPT-style Markdown renderer is installed");
assert.ok(pkg.dependencies["remark-gfm"], "GFM tables, task lists and strikethrough are enabled");
const panelHtml = await read("../panel/index.html");
const panel = await read("../panel/panel.js");
const bridge = await read("src/bridge.tsx");
const sidecar = await read("../tauri/sidecar/sidekick.mjs");
const store = await read("../tauri/sidecar/store.mjs");
const elements = await read("src/components/ai-elements/index.tsx");
const chat = await read("src/chat-panel.tsx");
const chatCss = await read("src/chat.css");
const panelCss = await read("../panel/panel.css");
const nativeControls = await read("../onboarding/onboarding.css");
const build = await read("../tauri/build.sh");
for (const pattern of ["nav-chat", "pane-chat"]) assert.ok(panelHtml.includes(pattern), `${pattern} is wired into the native sidebar`);
for (const pattern of ["panel_chat_open", "panel_chat_send", "panel_chat_new", "panel_chat_history", "panel_chat_load", "mountReactChatPanel"]) assert.ok(panel.includes(pattern), `${pattern} exists in the native panel`);
assert.match(panel, /import\('\.\.\/react-ui\/dist\/jarvis-react-ui\.js'\)/, "the Chat mount retries the React bridge if the module has not registered yet");
assert.match(panel, /Loading Jarvis Chat/, "the native panel shows a loading state instead of remaining blank");
assert.match(panel, /Chat panel could not load/, "React bundle failures are visible and provide a retry action");
const chatLoadError = panel.slice(panel.indexOf("function chatLoadError"), panel.indexOf("function loadChatReactBridge"));
assert.ok(chatLoadError.indexOf("mount.dataset.reactLoading = 'false'") < chatLoadError.indexOf("if (!mount.isConnected || tab !== 'chat')"), "failed Chat loads release the loading guard even after navigating away");
const chatLoadResolve = panel.slice(panel.indexOf("loadChatReactBridge().then"), panel.indexOf("}).catch((error) => chatLoadError"));
assert.ok(chatLoadResolve.indexOf("mount.dataset.reactLoading = 'false'") < chatLoadResolve.indexOf("if (!mount.isConnected || tab !== 'chat')"), "successful loads release the loading guard even after navigating away");
assert.match(panelCss, /\.jc-chat-load-error/, "Chat bridge failures use the native pixel panel styling");
for (const pattern of ["panel_chat_send", "panel_chat_new", "panel_chat_history", "panel_chat_load", "scheduleSessionSync", "assistant-delta"]) assert.ok(sidecar.includes(pattern), `${pattern} is wired to the existing agent/session`);
assert.match(store, /export async function listSessions/);
assert.match(store, /export async function loadSessionById/);
assert.match(store, /export async function loadFoldedMessages/);
assert.match(bridge, /mountChatPanel/);
assert.match(bridge, /jarvis-chat-event/);
assert.match(chat, /ReactMarkdown/);
assert.match(chat, /remarkGfm/);
assert.match(chat, /document\.createElement\("video"\)/);
assert.match(chat, /videoFrames/);
assert.match(chat, /onLoadHistory/);
assert.doesNotMatch(chat, /Your conversation is saved on this device/i);
assert.doesNotMatch(chat, /<Context label="Session"/);
assert.doesNotMatch(chat, /<ModelSelector/);
assert.match(chat, /setCopiedMessageId/);
assert.match(chat, /<Check size=\{14\}/);
assert.match(chat, /The sidecar emits the authoritative user-message event/);
assert.match(chat, /defaultValue="" onInput=/);
assert.match(chat, /deltaBuffer/ , "assistant token chunks are buffered before rendering");
assert.match(chat, /requestAnimationFrame\(\(\) => \{ deltaFrame\.current = null; flushAssistantDeltas\(\); \}\)/, "stream updates are batched to animation frames");
assert.match(chat, /jc-stream-cursor/, "the active assistant bubble shows a subtle streaming cursor");
assert.match(chatCss, /@keyframes jc-cursor-blink/, "the streaming cursor blinks without a JavaScript timer");
assert.doesNotMatch(chat, /elementsOpen|AI Elements|aria-label="AI Elements"/, "the AI Elements toggle is not part of the Chat UI");
assert.match(chat, /className="px chord jc-icon-btn"/, "Chat action buttons reuse the native pixel-button base");
assert.match(chat, /className="px chord jc-send-btn"/, "send/stop controls reuse the native pixel button style");
assert.match(chat, /className="px jc-composer"/, "the composer uses the native pixel frame");
assert.match(nativeControls, /\.field\.select::after/, "Chat dropdowns reuse the native pixel chevron");
assert.doesNotMatch(chatCss, /\.jc-chat \.field\.select::after/, "Chat does not invent a separate dropdown style");
assert.match(chatCss, /\.jc-chat \.field\.select select/, "Chat select controls use native select sizing and typography");
assert.match(chatCss, /\.ai-model-selector \{ --bc: var\(--line\); --fill: var\(--panel\);/, "model status uses a native pixel surface");
assert.match(elements, /className=\{`px ai-attachment /, "media attachment cards use the native pixel frame");
assert.match(chat, /<MessageContent>/, "chat turns use the AI Elements MessageContent part");
assert.match(chat, /<BubbleContent>/, "chat bubbles use the AI Elements BubbleContent part");
assert.match(elements, /px chord ai-attachment-remove/, "attachment actions use native pixel buttons");
const toolPattern = await read("src/components/ai-elements/patterns/tool.tsx");
assert.match(toolPattern, /<TraceCollapsible/, "tool activity uses the AI Elements accessible collapsible pattern");
assert.match(bridge, /mountChatPanel/);
assert.match(elements, /export \{ Tool, type ToolStatus \} from "\.\/patterns\/tool"/, "Tool is exported from its reusable AI Elements pattern module");
assert.match(elements, /px chord ai-trace-summary/, "tool activity dropdown trigger uses a native pixel button");
assert.match(nativeControls, /^\.px \{/m, "native pixel control contract remains available");
assert.match(panelCss, /\.frame::before/);
assert.match(panelCss, /--notch: var\(--pixel-notch\)/, "the main panel frame reuses the shared stepped pixel geometry");
assert.match(nativeControls, /--pixel-notch: polygon\(/, "the native controls define one shared stepped corner token");
assert.doesNotMatch(panelCss, /--corner-cut: 14px/, "legacy diagonal frame cut is removed");
const indexedPatterns = [
  ["ChainOfThought", "patterns/chain-of-thought"], ["Chat", "patterns/chat"], ["Checkpoint", "patterns/checkpoint"],
  ["Confirmation", "patterns/confirmation"], ["Context", "patterns/context"], ["InlineCitation", "patterns/inline-citation"],
  ["Message", "patterns/message"], ["Plan", "patterns/plan"], ["Queue", "patterns/queue"],
  ["Reasoning", "patterns/reasoning"], ["Sources", "patterns/sources"], ["Task", "patterns/task"],
  ["Terminal", "patterns/terminal"], ["Tool", "patterns/tool"],
];
for (const [name, modulePath] of indexedPatterns) {
  const exportLine = elements.split("\n").find((line) => line.includes(`from "./${modulePath}"`));
  assert.ok(exportLine?.includes(name), `AI Element pattern ${name} is exported from ${modulePath}`);
}
for (const name of ["FileTree", "ModelSelector", "PromptInput", "StackTrace", "Subagent", "Suggestion", "TestResults"]) {
  assert.match(elements, new RegExp(`export function ${name}\\b`), `Jarvis compatibility helper ${name} exists`);
}
assert.match(build, /npm install --prefix/);
assert.match(build, /SHADCN_COMPONENTS=/);
console.log("Jarvis Chat panel, AI Elements, media preview and persistent history contracts: passed");
