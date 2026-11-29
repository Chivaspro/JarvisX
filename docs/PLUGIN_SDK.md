# Plugin SDK

A plugin's tools and its optional runtime entry run in one long-lived process under Node's permission model. That
process can see only its own folder and has no network, no file writes, no child processes and no workers. Everything
else goes through `ctx.jarvis`, which sends a request to Jarvis; Jarvis checks `plugin.json` and answers.

Nothing in this document is trusted by the sidecar. These are the calls a plugin can make, not things it is allowed to
do: the permission block decides each one.

## Tools

A tool file exports `run(args, ctx)` (or a default function). `args` contains the declared parameters, already
type-checked by Jarvis. Return a string, or plain JSON data; Jarvis turns it into text. Throw an `Error` with a clear
message to fail.

```js
// tools/sample.mjs
export async function run(args, ctx) {
  const now = await ctx.jarvis.os.info();
  await ctx.jarvis.storage.set('last', { at: Date.now(), cpu: now.cpu });
  return `CPU is at ${now.cpu}%.`;
}
```

- The result may be at most 1.2 MB of JSON.
- A tool runs for 10 seconds by default; `timeoutMs` in its manifest entry sets 1000–30000 ms.
- Three failures in a row switch the plugin off.
- `ctx.jarvis` is the same object in tools, `start`, `onEvent` and `ui`.

### Declaring tools

```json
"tools": [{
  "name": "save_settings",
  "description": "Save the refresh interval and whether windows are listed.",
  "entry": "tools/save_settings.mjs",
  "timeoutMs": 5000,
  "parameters": {
    "refresh": { "type": "number", "required": false, "description": "Seconds between refreshes." },
    "windows": { "type": "boolean", "required": false, "description": "Show the window list." }
  }
}]
```

Names are lower_snake_case, 2–40 characters, unique. Parameters start with a lower-case letter and use letters, digits
or `_` (at most 30). Types are `string`, `number` and `boolean`; parameters are required unless `"required": false`.
At most 8 parameters and 8 tools.

## Runtime entry

`runtime.entry` is a `.mjs`/`.js` file that may export:

```js
// main.mjs
export async function start(ctx) { /* once, when the process starts */ }
export async function stop(ctx) { /* before the process ends */ }
export async function onEvent(name, data, ctx) { /* an event this plugin asked for */ }
export async function ui(ctx) { return { sidebar: [], tabs: [] }; }
```

- `start` runs when the host starts (lazily, on the first tool call, page, event or schedule); `stop` runs when the
  host is stopped (idle, disabled, removed, rollback or quit).
- `onEvent` receives a subscribed event. A method named after the event also works:
  `onAppStart`, `onPanelOpen`, `onPluginMessage`, `onScheduleRun`.
- `ui` may return the same declarative UI shape as `plugin.json`; it is validated and merged in. Use
  `ctx.jarvis.ui.refresh()` after it changes so the panel redraws.
- `permissions.background` needs an `entry` with `start`; `permissions.events` needs an `entry` with `onEvent`.

The process caches imported modules. While developing, editing a file on disk is not picked up until the host restarts:
disable and enable the plugin, or quit and reopen Jarvis.

### Schedules

```json
"runtime": { "entry": "main.mjs", "schedules": [
  { "id": "sample", "every": "1m", "tool": "sample" },
  { "id": "morning", "at": "08:00", "tool": "report", "args": { "brief": true } }
]}
```

- `id` is unique, lower-case, up to 24 characters.
- Use either `every` (a number and `s`/`m`/`h`, from `1m` to `1d`) or `at` (`HH:MM`, local time).
- `tool` names one of this plugin's tools; `args` is checked against that tool's parameters.
- A run that starts its host counts as work; a failed run is reported, not fatal.

## `ctx.jarvis`

### Basics

| Call | What it does |
|---|---|
| `jarvis.version` | `2`. |
| `jarvis.plugin` | `{ slug, name, version }`. |
| `jarvis.log(message)` | Writes to Jarvis's log (up to 4000 characters). Returns `true`. |
| `jarvis.note(text)` | Shows a short line in the panel (up to 400 characters). Returns `true`. |

### Secrets

```js
const key = await ctx.jarvis.secret('api_key');   // the value, or null
const saved = await ctx.jarvis.secretSaved('api_key');
```

Each name must be declared in `permissions.secrets`. The user enters them in the plugin's native **secrets** section;
they are stored in the OS's own safe store under a namespaced name and never sent to the plugin's folder. A missing
value is `null`; a plugin should say what the user needs to add rather than fail silently.

### Environment

```js
const token = await ctx.jarvis.env('MY_TOKEN'); // the value, or null
```

Only exact names declared in `permissions.env` are readable. Names that change how Node starts (`NODE_OPTIONS`,
`LD_PRELOAD`, `HOME`, ...) cannot be granted.

### Storage

```js
await ctx.jarvis.storage.set('settings', { refresh: 10 });
const settings = await ctx.jarvis.storage.get('settings'); // the value, or null
const keys = await ctx.jarvis.storage.list();               // string[]
await ctx.jarvis.storage.delete('settings');
```

Each plugin gets one small JSON file outside its folder (`~/Jarvis/Data/plugins/<slug>.json`). Values are JSON data.
Requires `permissions.storage: true`.

### Web

```js
const res = await ctx.jarvis.fetch('https://api.example.com/status', {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
  body: JSON.stringify({ ping: true }),
});
res.status; res.ok; res.headers; res.text(); res.json();
```

- Only `https` addresses (plain `http` only for `localhost` / `127.0.0.1`).
- The host must be allowed by `permissions.network`: either `true` (any public host) or `{ "hosts": [...] }`. A host
  outside the list is asked about once per session, and a no ends the call.
- Redirects are followed only to other allowed hosts. The request times out after 20 seconds; the body is capped at
  200 KB. Only ordinary headers (plus `x-*`) are sent.
- No key in the URL: put it in a secret and send it as a header.

### Jarvis's own tools

```js
const text = await ctx.jarvis.tools.call('read_file', { path: '~/Desktop/notes.txt' });
const names = await ctx.jarvis.tools.list();
```

The allowlist is `web_search`, `web_fetch`, `read_file`, `list_files`, `search_files`, `see_photo`, declared in
`permissions.tools`. `web_search` and `web_fetch` also need `permissions.network`. Writes, commands and plugin management
are not available.

### The computer

| Call | Needs `permissions.os` | Asks the user |
|---|---|---|
| `jarvis.os.info()` → `{ platform, arch, host, cores, cpu, memory, memoryUsed, memoryTotal, load, uptime, front, frontTitle }` | `info` | no |
| `jarvis.os.windows()` → `[{ app, title, id, front }]` | `list_windows` | once |
| `jarvis.os.readWindow('front' \| app)` | `read_window` | once |
| `jarvis.os.screenshot('front' \| 'screen')` → `{ mediaType, data }` | `screenshot` | once |
| `jarvis.os.openApp(name)` / `openUrl(url)` / `openFile(path)` | `open_app` / `open_url` / `open_file` | once |
| `jarvis.os.act({ target, steps })` | `act` | every time, and only when **Allow File Edits & Commands** is on |

`act` takes the same steps as Jarvis's own hands: `[{ op: 'click', x, y }, { op: 'type', text }, { op: 'key', key }]`,
and so on. It is the most powerful call a plugin can make: it asks every time, shows the steps, and is refused entirely
when app control is off. The hands helpers also refuse to type or click in the apps in `HANDS_OFF`.

### The model

```js
const answer = await ctx.jarvis.ai.complete('Summarise this in one line: ...', {
  system: 'You are terse.',
  maxTokens: 200,
});
```

Requires `permissions.ai` (`true`, or `{ models, maxTokens, dailyTokens }`). It asks once per session, spends at most
`maxTokens` per call and `dailyTokens` per day, and never sees the agent's tools or conversation. It returns a string.

### Other plugins

```js
await ctx.jarvis.plugins.send('other-plugin', 'ping', { at: Date.now() });
```

Both plugins must list each other in `permissions.messaging`, the receiver must list `plugin.message` in
`permissions.events`, and the receiver must be running. The receiver's `onEvent('plugin.message', { from, type, data })`
gets it. Returns `true` when sent.

### UI

```js
await ctx.jarvis.ui.refresh(); // re-read ui(ctx) and redraw the panel
await ctx.jarvis.ui.note('Refreshed.'); // same as jarvis.note
```

### Background work

```js
const tick = await ctx.jarvis.background.every(60, async () => { /* every minute */ });
tick.stop();

const later = await ctx.jarvis.background.after(30, async () => { /* once, in 30 s */ });
later.cancel();
```

Requires `permissions.background: true` and a runtime `entry`. Timers run only while the app is running and are cleared
when the plugin is disabled or the app quits. For work that must survive a restart, use a declarative `schedule`.

## Events

Jarvis sends these to a plugin that lists them in `permissions.events`:

| Event | Data |
|---|---|
| `app.start` | `{ at }` |
| `app.ready` | `{ at }` |
| `app.quit` | `{ at }` |
| `panel.open` | `{ at }` |
| `panel.close` | `{ why, ms }` |
| `plugin.enabled` | `{ slug }` |
| `plugin.disabled` | `{ slug }` |
| `plugin.message` | `{ from, type, data }` |
| `schedule.run` | `{ schedule, tool }` |

`settings.changed` is accepted in a manifest and reserved for a plugin's own settings changes; Jarvis does not send it
on its own. Use `ctx.jarvis.ui.refresh()` after changing what a page shows.

## A complete example

`examples/plugins/system-monitor/` is the reference: a runtime entry, a schedule, storage, `os.info`, `os.windows`,
a stats/list/fields/actions page, and tools. Its `lib/stats.mjs` shows a shared helper, and `tools/save_settings.mjs`
shows a tool that validates its arguments and returns plain data.

`examples/plugins/github-limits/` shows the rest: a secret read only when saved (`ctx.jarvis.secretSaved` /
`ctx.jarvis.secret`), a checked network call (`ctx.jarvis.fetch`), a table, a status dot driven by `{{state}}`, a card
with actions, and settings sections on the Plugins page.