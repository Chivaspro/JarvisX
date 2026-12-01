import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const components = JSON.parse(readFileSync(path.join(root, "components.json"), "utf8"));
const deps = pkg.dependencies ?? {};

assert.ok(deps.cn, "shadcn's generated `import { cn } from \"cn\"` requires the cn package");
assert.ok(deps["radix-ui"], "new-york shadcn primitives require the unified radix-ui package");
assert.equal(components.aliases.utils, "@/lib/utils", "keep the existing Jarvis utils alias for custom components");
assert.equal(components.aliases.ui, "@/components/ui");

console.log("shadcn dependency contracts passed");
