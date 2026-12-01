import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const html = read("panel/index.html");
const panel = read("panel/panel.js");
const sidecar = read("tauri/sidecar/sidekick.mjs");
const agents = read("tauri/sidecar/agents.mjs");
const bridge = read("react-ui/src/bridge.tsx");
const packageJson = JSON.parse(read("react-ui/package.json"));

const nav = [...html.matchAll(/data-page="([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(nav, [
  "home", "chat", "memory", "abilities", "model", "appearance", "speaking",
  "listening", "shortcuts", "general", "secondbrain", "whatsnew",
  "brainmap", "mission", "research",
], "Only the three authorized sidebar sections may be added, and original order must remain intact");

for (const page of ["brainmap", "mission", "research"]) {
  assert.match(html, new RegExp(`id="pane-${page}"`), `${page} pane exists`);
  assert.ok(panel.includes(`${page}:`), `${page} page is registered`);
}
assert.ok(sidecar.includes("agents: agents.snapshot()"), "Panel receives real agent state");
assert.ok(sidecar.includes("panel_agent_start") && sidecar.includes("agents.start("), "Mission Control starts real agents");
assert.ok(sidecar.includes("panel_agent_stop") && sidecar.includes("agents.stop("), "Mission Control stops real agents");
assert.ok(sidecar.includes("panel_agent_answer") && sidecar.includes("agents.answer("), "Approval actions use the agent permission gate");
assert.ok(sidecar.includes("refreshBrainMap") && sidecar.includes("explicit-note-link"), "Brain Map scans Second Brain notes and only records explicit links");
assert.ok(sidecar.includes("panel_research_save") && sidecar.includes("flag: 'wx'"), "Research save is non-overwriting and uses existing Second Brain Research storage");
assert.ok(agents.includes("snapshot: () =>") && agents.includes("report: a.result.report"), "Agent snapshots expose actual lifecycle and report data");

for (const dep of ["sigma", "graphology", "graphology-layout-forceatlas2", "graphology-communities-louvain", "xstate", "marked", "dompurify"]) {
  assert.ok(packageJson.dependencies[dep], `${dep} dependency is declared`);
  assert.ok(bridge.includes(dep === "sigma" ? 'from "sigma"' : dep === "graphology" ? 'from "graphology"' : dep), `${dep} is integrated`);
}

console.log("Native Brain Map, Mission Control and Research Lab contracts: passed");
