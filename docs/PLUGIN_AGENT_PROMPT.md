# Prompt for a coding agent: build a Jarvis plugin

Paste everything between the two lines into Claude Code, Codex, Cursor, or any coding agent, then replace the part in
`<<< >>>` with what you want. Return a `.zip` containing one plugin folder.

---

You are building a **plugin** for Jarvis, a desktop assistant. Build exactly one plugin in the supported format below.
It is installed only after the user reviews the summary and approves it. Do not edit Jarvis source files.

Read [`PLUGINS.md`](PLUGINS.md), [`PLUGIN_SDK.md`](PLUGIN_SDK.md), [`PLUGIN_UI.md`](PLUGIN_UI.md) and
[`PLUGIN_PERMISSIONS.md`](PLUGIN_PERMISSIONS.md) if you have them. This prompt is the short version.

## What to build

<<< Describe what the plugin should do, which tool(s) Jarvis should be able to call, whether it needs background work
or events, and what native Jarvis UI it needs: a sidebar page, a tab on a named page, buttons, a panel, or settings. >>>

## Folder layout

```text
my-plugin/
  plugin.json
  main.mjs              (only with runtime.entry: start/stop/onEvent/ui)
  lib/<helper>.mjs      (optional shared helpers)
  tools/<tool>.mjs
```

Only add files required by the requested functionality. Text files only (`.json .mjs .js .html .css .md .txt`). No
images, binaries, `node_modules`, `package.json` or build step.

## plugin.json format (v2)

```json
{
  "manifestVersion": 2,
  "name": "Focus Tools",
  "version": "1.0.0",
  "description": "Starts focus sessions and shows the last few.",
  "runtime": { "entry": "main.mjs" },
  "permissions": { "storage": true, "background": true, "events": ["app.start"] },
  "tools": [
    { "name": "start_focus", "description": "Start a focus session.", "entry": "tools/start.mjs",
      "parameters": { "minutes": { "type": "number", "description": "Duration in minutes." } } },
    { "name": "recent", "description": "The last few focus sessions.", "entry": "tools/recent.mjs" }
  ],
  "ui": {
    "sidebar": [{
      "id": "focus", "title": "Focus", "icon": "clock", "refresh": 15,
      "description": "Start a session and see the last few.",
      "sections": [
        { "id": "stats", "kind": "stats", "source": "recent", "items": [
          { "label": "Today", "value": "{{today}}" }, { "label": "Minutes", "value": "{{minutes}}" }] },
        { "id": "list", "kind": "list", "source": "recent", "path": "sessions", "empty": "No sessions yet.",
          "item": { "title": "{{at}}", "text": "{{minutes}} minutes", "badge": "{{mood}}" } },
        { "id": "start", "kind": "actions", "actions": [
          { "id": "start-25", "label": "Start 25 minutes", "tool": "start_focus", "args": { "minutes": 25 } }] }
      ]
    }]
  }
}
```

## Rules to follow

- `name` ≤40 characters; the slug comes from it. `version` is three numbers. `description` ≤200 characters.
- A plugin must add at least one tool, native UI, legacy tab or prompt addition.
- **Tools**: at most 8. `name` is lower_snake_case, 2–40 characters, unique. `description` is required. `entry` is a
  `.mjs`/`.js` file inside the plugin. Parameters start with a lower-case letter (≤30 characters), types `string`,
  `number`, `boolean`; required unless `"required": false`. At most 8 parameters. `timeoutMs` is optional (1000–30000).
- **Permissions**: ask only for what the plugin uses. Anything not listed is denied, and an unknown key is an error.
  Keys: `network`, `secrets`, `env`, `storage`, `tools`, `os`, `ai`, `events`, `messaging`, `background`.
- **Runtime**: only if you need events, background timers, schedules or dynamic `ui(ctx)`. `start(ctx)`, `stop(ctx)`,
  `onEvent(name, data, ctx)` and `ui(ctx)` are all optional exports. `permissions.background` and `permissions.events`
  require `runtime.entry`.
- **Native UI**: declarative data only. No HTML, CSS or script. Use section kinds `text`, `stats`, `list`, `table`,
  `fields`, `actions`, `card`, `status`, `secrets`, `divider`; sources are the plugin's own tools. Data fills
  `{{path}}` placeholders. Limits: 4 sidebar pages, 8 tabs, 4 panels, 24 actions, 6 sections per contribution.
- **Legacy HTML tabs** (`tabs`, `.html`) exist for old plugins only. Do not use them for new work; use `ui.sidebar` and
  `ui.tabs`.

## Writing a tool (`.mjs`)

```js
export async function run(args, ctx) {
  const minutes = Number(args.minutes);
  if (!Number.isFinite(minutes) || minutes <= 0) throw new Error('minutes must be a positive number');
  const sessions = (await ctx.jarvis.storage.get('sessions')) ?? [];
  sessions.push({ at: new Date().toISOString(), minutes });
  await ctx.jarvis.storage.set('sessions', sessions.slice(-20));
  return `Focus started for ${minutes} minutes.`;
}
```

- Export `run(args, ctx)` (or a default function). Validate `args` yourself.
- Return a string or plain JSON data. Throw an `Error` with a clear message on failure; three failures in a row switch
  the plugin off.
- Use Node built-ins only. The process can read only its own folder, cannot write files or start programs, and has no
  network socket. Everything else goes through `ctx.jarvis`:
  `log`, `note`, `secret`, `secretSaved`, `env`, `storage`, `fetch`, `tools.call`, `os.*`, `ai.complete`,
  `plugins.send`, `ui.refresh`, `background.every/after`.
- `ctx.jarvis.fetch(url, { method, headers, body })` needs `permissions.network` and is limited to allowed hosts. Put
  keys in `permissions.secrets`, not in the URL.
- `ctx.jarvis.os.*` needs `permissions.os` and asks the user; `os.act` also needs **Allow File Edits & Commands** and
  asks every time.
- `ctx.jarvis.ai.complete(prompt, { system, maxTokens })` needs `permissions.ai` and a token budget.

## Writing the runtime entry (only if used)

```js
// main.mjs
export async function start(ctx) {
  await ctx.jarvis.log('focus tools started');
}
export async function onEvent(name, data, ctx) {
  if (name === 'app.start') await ctx.jarvis.ui.refresh();
}
export async function ui(ctx) {
  const sessions = (await ctx.jarvis.storage.get('sessions')) ?? [];
  return { sidebar: [{ id: 'focus', title: 'Focus', sections: [
    { id: 'recent', kind: 'text', text: `${sessions.length} sessions recorded.` }] }] };
}
```

## Before handing it over

1. Validate every `entry` exists; ids, names, tool bindings and permissions match the rules; no file is too large; no
   refused pattern appears.
2. Run every tool locally, including a bad-input case.
3. Check that every `source` tool returns the shape the UI's placeholders expect, and every form `submit.tool` accepts
   its fields.
4. Package one top-level plugin folder, text files only, without hidden files or dependencies:
   `zip -r my-plugin.zip my-plugin -x '*/.*'`
5. Return the file tree, tools and parameters, permissions, native pages/tabs/panels/sections, and the exact zip path.

---