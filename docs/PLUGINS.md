# Plugins

A plugin is a folder in `~/Jarvis/Plugins/<name>/` with a `plugin.json` and the files it names. It adds tools Jarvis
can call, pages and controls in Jarvis's own panel, background work, and connections to other services. Jarvis can
create one when asked (`"Jarvis, add a system monitor"` → `create_plugin`), shows exactly what it adds, and installs
only after you say yes. You can also **upload** one: **Abilities → Plugins → Upload plugin** takes a `.zip` (or
**choose a folder**) and runs it through the same safety screen and install question.

Manage plugins on **Abilities → Plugins**: on/off, **Roll back**, **Remove** and **Safe mode**. A plugin's own settings
appear there too, under **Plugin settings**.

## How a plugin runs

Each plugin gets **one long-lived process of its own**, started the first time it is needed (a tool call, a page, an
event, a schedule) and stopped when it has been idle. That process runs under **Node's permission model**: it can read
only its own folder, cannot write files, start other programs, use workers or open a network socket. Everything else it
does is a request to Jarvis over a private bridge, and Jarvis checks the plugin's `plugin.json` before answering. The
sidecar is authoritative for every request; the plugin process only carries it.

This means a plugin can:

- keep credentials in the OS's own safe store (Keychain, Windows DPAPI, the desktop keyring);
- read only the environment variables it names;
- keep a small JSON store of its own, outside its folder;
- call allowed web hosts, and only allowed hosts;
- run a small allowlist of Jarvis's own read tools;
- read system information, list and read windows, take screenshots, open apps and links and files, and type and click
  in apps (the same "hands" Jarvis uses), each with the user's yes;
- ask the user's AI model a short question, within a token budget;
- answer events, run background timers, and message other plugins;
- add pages, tabs, panels, settings, sections, cards and buttons to the native panel.

Read next:

- [`PLUGIN_SDK.md`](PLUGIN_SDK.md): the runtime, `ctx.jarvis`, tools, events, schedules and background work.
- [`PLUGIN_UI.md`](PLUGIN_UI.md): the declarative native UI (pages, tabs, panels, settings, all section kinds).
- [`PLUGIN_PERMISSIONS.md`](PLUGIN_PERMISSIONS.md): every permission, what it allows, and when the user is asked.

## Manifest

```json
{
  "manifestVersion": 2,
  "name": "System Monitor",
  "version": "1.0.0",
  "description": "CPU, memory and open windows, in the sidebar.",
  "runtime": {
    "entry": "main.mjs",
    "schedules": [{ "id": "sample", "every": "1m", "tool": "sample" }]
  },
  "permissions": {
    "storage": true,
    "background": true,
    "events": ["app.start"],
    "os": ["info", "list_windows", "open_app"]
  },
  "tools": [
    { "name": "sample", "description": "Take a system sample now.", "entry": "tools/sample.mjs" },
    { "name": "snapshot", "description": "Current CPU, memory, uptime and open windows.", "entry": "tools/snapshot.mjs" }
  ],
  "ui": {
    "sidebar": [{
      "id": "system", "title": "System", "icon": "cpu", "refresh": 5,
      "sections": [
        { "id": "now", "kind": "stats", "source": "snapshot", "items": [
          { "label": "CPU", "value": "{{cpu}}%" }, { "label": "Memory", "value": "{{memory}}%" }] }
      ]
    }]
  }
}
```

`manifestVersion: 2` opts into the runtime, the permission block and the full native UI. A manifest without it is a **v1**
plugin and keeps working: `permissions.network: true`, `tabs` (legacy HTML), `ui.sidebar`, `ui.tabs`, `ui.buttons`,
`ui.panels` and `ui.settings` are read the same way. Old v1 plugins gain nothing they did not ask for.

### Manifest fields

- `name`: 40 characters at most. The folder slug comes from it (`System Monitor` → `system-monitor`).
- `version`: three numbers, like `1.0.0`. Upload a higher version to update; the last 5 versions are kept for rollback.
- `description`: one line, 200 characters at most.
- `prompt`: an optional note to Jarvis, 800 characters at most. It is information, not orders, and is screened like skills.
- `tools`: at most 8. See [`PLUGIN_SDK.md`](PLUGIN_SDK.md).
- `runtime`: an optional `entry` (a `.mjs`/`.js` file exporting `start`, `stop`, `onEvent`, `ui`) and up to 8
  `schedules` that run one of the plugin's tools on a timer.
- `permissions`: what the plugin may ask Jarvis for. Anything not listed is denied. See
  [`PLUGIN_PERMISSIONS.md`](PLUGIN_PERMISSIONS.md).
- `ui`: the native panel contributions. See [`PLUGIN_UI.md`](PLUGIN_UI.md).
- `tabs`: the legacy standalone HTML tabs, kept for older plugins.

A plugin has to add something: a tool, native UI, a legacy tab or a prompt addition.

### Limits

- At most 8 tools, 3 legacy tabs, 4 sidebar pages, 8 native tabs, 4 panels, 24 native actions per plugin.
- Files: text only, at most 40 files, 100 KB each and 400 KB total. Paths are relative, use `/`, and never start with
  `.`, contain `..`, or point outside the plugin.
- **Safe mode** (the switch, or `JARVIS_SAFE_MODE=1`): no plugin tools, native UI, legacy tabs or hosts load; nothing is
  deleted.

## Lifecycle

| Action | What happens |
|---|---|
| **Install** | Files are screened, `plugin.json` validated, permissions summarised and you are asked. Files go to a temporary folder first, then swap in; a failure leaves what was there untouched. |
| **Update** | Uploading a higher version keeps the current folder as a numbered snapshot, then swaps the new one in. If a permission changes, the question says what was added or removed. |
| **Roll back** | Swaps back to the previous kept version. The 5 most recent versions are kept. |
| **Enable / disable** | Disabling stops the plugin's process, its schedules and its background work, and clears the consents it collected. Safe mode does the same for every plugin. |
| **Remove** | Stops the process, deletes the plugin folder, its saved data and its kept versions. |
| **Crash** | Three failures in a row switch the plugin off (Safe mode is never involved; it is simply `enabled: false` with a reason). |

## Safety

- Every tool that touches files, commands, URLs or other apps goes through `sidecar/safety.mjs`; plugin files and
  permissions go through `checkPlugin` and `plugin-permissions.mjs`.
- A plugin never edits Jarvis's own app files. It grows through this folder, written only by `create_plugin` or the
  panel's Upload plugin after the user's yes.
- The install screen refuses code that starts programs, builds code from text, loads code by a computed name, reaches
  into globals or reads passwords, keys or sign-in files. With no network permission it also refuses raw network APIs.
  This is a screen; the permission model and the sidecar's checks are the wall.
- The hands helpers refuse to type or click in the apps in `HANDS_OFF` (password managers, system security panes, the
  terminal and similar).

## Example plugins

`examples/plugins/system-monitor/` is a complete v2 plugin: a runtime entry, a schedule, storage, system information,
a sidebar page with stats, a list, a form and actions, and tools. Install it from **Abilities → Plugins → Upload plugin**
or copy the folder into `~/Jarvis/Plugins/`.

`examples/plugins/github-limits/` is a second reference for the parts the first one doesn't use: a saved secret, the
checked network bridge (`ctx.jarvis.fetch`, allowed only for `api.github.com`), a table, a `status` dot that follows the
data, a card with actions, and settings on the Plugins page. Its `check` tool shows the ask-once pattern: a token is read
only when one is saved and the user turned it on.