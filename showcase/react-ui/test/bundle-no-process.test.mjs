// Regression guard: the native webview has no `process` global. The library bundle must not
// contain unguarded `process.env` reads (React's CJS build reads process.env.NODE_ENV).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const bundle = fileURLToPath(new URL("../dist/jarvis-react-ui.js", import.meta.url));
if (!existsSync(bundle)) execFileSync("npx", ["vite", "build", "--config", "vite.config.ts"], { cwd: root, stdio: "inherit" });

const code = readFileSync(bundle, "utf8");
const unguarded = code.split("\n").filter((line) => /process\.env\b/.test(line));
assert.equal(unguarded.length, 0, `bundle still reads process.env (${unguarded.length} lines); define it in vite.config.ts`);
console.log("Bundle process-free check: all assertions passed");
