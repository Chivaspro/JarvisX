# Plugin permissions

A plugin asks for what it needs in `plugin.json`, and nothing else. Anything not listed is denied; an unknown key is an
error, not a silent grant. The install question lists each permission in plain words, and an update says exactly what was
added or removed.

```json
"permissions": {
  "network": { "hosts": ["api.example.com"] },
  "secrets": [{ "name": "api_key", "label": "API key" }],
  "env": ["EXAMPLE_TOKEN"],
  "storage": true,
  "tools": ["read_file"],
  "os": ["info", "list_windows"],
  "ai": { "maxTokens": 1000, "dailyTokens": 10000 },
  "events": ["app.start", "panel.open"],
  "messaging": ["other-plugin"],
  "background": false
}
```

## When the user is asked

There are three moments a plugin can reach something sensitive, and they ask differently:

1. **At install**: the summary says what the plugin may do, e.g. "It asks to use the internet (api.example.com); store a
   key named “API key”; read basic system information." Saying yes installs it; saying no does not.
2. **Once per session, on first use**: a host outside the allowlist, a key's use, the model, and the calmer OS actions
   (list windows, read a window, a screenshot, open an app/link/file) ask the first time and remember the yes until the
   plugin's host stops.
3. **Every time**: `os.act` (typing and clicking) asks on every call, shows the steps, and is refused entirely when
   **Allow File Edits & Commands** is off.

Disabling a plugin, removing it, rolling it back, or entering Safe mode forgets every yes it collected.

## `network`

```json
"network": true
"network": { "hosts": ["api.example.com", "*.example.org"], "any": false }
```

- `true` (or `{ "any": true }`) allows any public host.
- `{ "hosts": [...] }` is an allowlist of up to 20 names. `*.example.org` covers subdomains; list `example.org` too for
  the apex.
- Addresses must be `https`; plain `http` is allowed only for `localhost` / `127.0.0.1`.
- Requests go through Jarvis, follow redirects only to other allowed hosts, time out after 20 seconds and are capped at
  200 KB. Keys go in secrets and headers, never in the URL.
- A host outside the list is asked about once per session.
- `web_search` and `web_fetch` need this permission too.
- In v1, `"network": true` is read as `{ "any": true }`. A v1 plugin with no permission block has no network.

## `secrets`

```json
"secrets": ["api_key", { "name": "region", "label": "Region", "description": "e.g. eu", "required": false }]
```

- Each name starts with a letter, uses letters/digits/`_`, up to 40; at most 16.
- The user enters values in the plugin's native **secrets** section; they are stored in the OS's own safe store
  (Keychain, Windows DPAPI, the desktop keyring) under a namespaced name.
- `jarvis.secret(name)` returns the value on demand; `jarvis.secretSaved(name)` returns whether one is saved. The value is
  never put in page data.
- `required` only guides the panel; the plugin should handle a missing value with a clear message.

## `env`

```json
"env": ["EXAMPLE_TOKEN"]
```

- Exact names only: no prefixes, no wildcards; at most 16.
- Variables that change how Node starts or where it reads from (`NODE_OPTIONS`, `NODE_PATH`, `LD_PRELOAD`,
  `DYLD_INSERT_LIBRARIES`, `HOME`, `USERPROFILE`, `COMSPEC`, ...) cannot be granted.
- `jarvis.env(name)` returns the value or `null`.

## `storage`

```json
"storage": true
```

One small JSON file per plugin, outside its folder (`~/Jarvis/Data/plugins/<slug>.json`). `jarvis.storage.get/set/delete/list`
are the only ways to touch it. The plugin's own folder is read-only.

## `tools`

```json
"tools": ["read_file", "search_files"]
```

A fixed allowlist, at most 12: `web_search`, `web_fetch`, `read_file`, `list_files`, `search_files`, `see_photo`.
Writes, commands and plugin management are deliberately absent. `web_search` and `web_fetch` also need `network`.

## `os`

```json
"os": ["info", "list_windows", "read_window", "screenshot", "open_app", "open_url", "open_file", "act"]
```

| Action | Allows | Asks |
|---|---|---|
| `info` | CPU, memory, uptime, platform, the front app | no |
| `list_windows` | the open windows | once |
| `read_window` | the controls in an app window | once |
| `screenshot` | a screenshot | once |
| `open_app` / `open_url` / `open_file` | open an app, link or file | once |
| `act` | type and click in an app | every time, and only with **Allow File Edits & Commands** on |

These are the same hands Jarvis uses, so the same safety applies: the link and file checks, and the apps in `HANDS_OFF`
(password managers, system security panes, terminals and similar) where nothing is typed or clicked. At most 8 actions.

## `ai`

```json
"ai": true
"ai": { "models": ["default"], "maxTokens": 2000, "dailyTokens": 20000 }
```

- `true` means `{ models: ["default"], maxTokens: 2000, dailyTokens: 20000 }`.
- Up to 3 model ids; `"default"` means whichever model Jarvis is using.
- `maxTokens` is 1–8000 a call; `dailyTokens` is 0–200000 a day.
- `jarvis.ai.complete(prompt, { system, maxTokens })` asks once per session, then spends from the budget. It never sees
  the agent's tools or conversation.

## `events`

```json
"events": ["app.start", "app.ready", "app.quit", "panel.open", "panel.close", "plugin.enabled", "plugin.disabled", "schedule.run"]
```

A fixed catalogue: `app.start`, `app.ready`, `app.quit`, `panel.open`, `panel.close`, `plugin.enabled`, `plugin.disabled`,
`plugin.message`, `schedule.run`, `settings.changed`. At most 12. Payloads are in [`PLUGIN_SDK.md`](PLUGIN_SDK.md).
Listing `background` or `events` needs a runtime `entry`.

## `messaging`

```json
"messaging": ["other-plugin"]
```

The plugins this one may message, at most 10. Both sides must list each other, the receiver must also ask for
`plugin.message`, and the receiver must be running.

## `background`

```json
"background": true
```

Timers via `jarvis.background.every` / `after`, and a host that stays up while it has work. Needs a runtime `entry`.
Declarative `runtime.schedules` do not need this: they are Jarvis's own timers.

## The install screen

Beyond permissions, `checkPlugin` refuses plugin code that:

- starts other programs or threads (`child_process`, `worker_threads`, `cluster`, `vm`, `inspector`, `repl`);
- builds code from text (`eval`, `new Function`);
- loads code by a name worked out at run time;
- reaches into the process (`process.binding/dlopen/kill/chdir/exit`, `process[...]`);
- reaches into globals by name (`globalThis[...]`, `global[...]`);
- reads passwords, keys or sign-in files;
- uses raw network APIs with no network permission (`fetch`, `XMLHttpRequest`, `WebSocket`, `node:net`, ...). A call to
  `jarvis.fetch(...)` is the checked bridge, not a raw socket, and is allowed.

Legacy HTML tabs may not load or embed anything from outside, or reach for the panel around them.

This is a screen, not the wall. The permission model (its own folder only, no writes, no programs, no sockets) and the
sidecar's checks on every bridge call are the wall.

## Safe mode

The **Safe mode** switch (or `JARVIS_SAFE_MODE=1`) starts with every plugin off: no tools, native UI, legacy tabs, events
or hosts load. Nothing is deleted, and turning it off brings everything back. A plugin that crashes three times in a row
is switched off on its own, with the reason shown on its row.