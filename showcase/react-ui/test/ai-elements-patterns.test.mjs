import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const read = (relative) => readFile(path.join(root, relative), "utf8");
const required = [
  ["Chain of Thought", "patterns/chain-of-thought.tsx", "ChainOfThought"],
  ["Chat", "patterns/chat.tsx", "Chat"],
  ["Checkpoint", "patterns/checkpoint.tsx", "Checkpoint"],
  ["Confirmation", "patterns/confirmation.tsx", "Confirmation"],
  ["Context", "patterns/context.tsx", "Context"],
  ["Inline Citation", "patterns/inline-citation.tsx", "InlineCitation"],
  ["Message", "patterns/message.tsx", "Message"],
  ["Plan", "patterns/plan.tsx", "Plan"],
  ["Queue", "patterns/queue.tsx", "Queue"],
  ["Reasoning", "patterns/reasoning.tsx", "Reasoning"],
  ["Sources", "patterns/sources.tsx", "Sources"],
  ["Task", "patterns/task.tsx", "Task"],
  ["Terminal", "patterns/terminal.tsx", "Terminal"],
  ["Tool", "patterns/tool.tsx", "Tool"],
];
const index = await read("src/components/ai-elements/index.tsx");
const descriptions = index.slice(index.indexOf("export const AI_ELEMENT_PATTERNS"), index.indexOf("];", index.indexOf("export const AI_ELEMENT_PATTERNS")) + 2);
const componentManifestStart = index.indexOf("export const AI_ELEMENT_COMPONENT_EXPORTS");
const componentManifestEnd = index.indexOf("] as const;", componentManifestStart) + "] as const;".length;
const componentManifest = index.slice(componentManifestStart, componentManifestEnd);
const publicExports = index.slice(index.indexOf("export { Badge"), index.indexOf("// Jarvis-specific compatibility helpers"));
const patternSources = (await Promise.all(required.map(([, relative]) => read(`src/components/ai-elements/${relative}`)))).join("\n");
for (const [name, relative, exportName] of required) {
  const source = await read(`src/components/ai-elements/${relative}`);
  assert.ok(new RegExp(`export (?:function ${exportName}\\b|\\{[^}]*\\b${exportName}\\b)`).test(source), `${name} exports ${exportName}`);
  assert.ok(descriptions.includes(`name: "${name}"`), `${name} is listed in the AI Elements manifest`);
  assert.ok(index.includes(`from "./${relative.replace(/\.tsx$/, "")}"`), `${name} is re-exported by the package index`);
}

const primitives = await read("src/components/ai-elements/primitives.tsx");
for (const primitive of ["Trace", "TraceCollapsible", "TraceLine", "CodeBlock", "Badge", "Marker", "Item", "MessageScroller", "Message", "Bubble", "InputGroup"]) {
  assert.match(primitives, new RegExp(`export function ${primitive}\\b`), `shared primitive ${primitive} exists`);
}
assert.match(primitives, /role="log"/, "message scroller exposes an accessible live log");
assert.match(index, /export \{ Chat, ChatComposerFrame, ChatThread \} from "\.\/patterns\/chat"/, "the documented Chat pattern is exported from the public index");
assert.ok(componentManifest.includes('"InlineCitationCard"'), "the full compositional API is listed in the export manifest");
for (const match of componentManifest.matchAll(/"([A-Za-z][A-Za-z0-9]+)"/g)) {
  const name = match[1];
  assert.ok(publicExports.includes(name), `${name} is publicly exported`);
  assert.ok(patternSources.includes(name) || primitives.includes(name), `${name} has a local component implementation`);
}
const reasoning = await read("src/components/ai-elements/patterns/reasoning.tsx");
assert.match(reasoning, /user-facing summaries/);
assert.doesNotMatch(reasoning, /rawReasoning|privateThought/);
const chatPanel = await read("src/chat-panel.tsx");
assert.match(chatPanel, /<ChainOfThought/ , "tool activity uses the Chain of Thought pattern");
assert.match(chatPanel, /<Tool key=/, "tool calls use the Tool pattern");
console.log(`AI Elements: ${required.length} requested patterns and shared primitives passed.`);
