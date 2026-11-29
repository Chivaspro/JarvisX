# Plugin UI

A plugin adds to Jarvis's **own** panel. It never brings HTML, CSS or script: it describes pages, tabs, panels,
settings and sections as data, `plugin-ui.mjs` validates every field, and the native panel renders them with its own
components. That is what keeps a plugin from restyling or escaping the panel, and it is the only supported native UI.

`ui` has five areas:

```json
"ui": {
  "sidebar": [ /* whole pages of its own, in the sidebar */ ],
  "tabs":    [ /* tabs on an existing page */ ],
  "buttons": [ /* buttons on an existing page or built-in tab */ ],
  "panels":  [ /* sheets a button can open */ ],
  "settings":[ /* sections on Abilities → Plugins */ ]
}
```

## Pages, tabs and panels

A **sidebar** entry adds a page of its own. A **tab** entry adds a tab to one of Jarvis's pages. A **panel** is a sheet
that an action can open, rather than a place in the navigation. They share the same shape:

```json
{
  "id": "system",
  "title": "System",
  "description": "CPU, memory and open windows.",
  "icon": "cpu",
  "refresh": 5,
  "sections": [ /* see below */ ],
  "buttons":  [ /* same as an actions section, optional */ ]
}
```

- `id`: lower-case letters, digits or dashes, up to 24, unique within the area.
- `title`: up to 24 characters. `description`: up to 200.
- `icon`: optional, one of `spark home search cloud sun moon bolt heart note code chart cpu folder link mail calendar
  clock star shield music image settings`.
- `refresh`: seconds between reloads of the page's data, 5–300. Default 30.
- At least one section, button or description is required. A description alone is allowed.

A **tab** also needs a `page`:

| Page | Built-in tabs |
|---|---|
| `memory` | `facts`, `commits` |
| `abilities` | `skills`, `connections`, `plugins`, `routines` |
| `model` | `default`, `hybrid`, `crew`, `backups`, `accounts` |
| `appearance` | `look`, `size` |
| `listening` | `talking`, `handsfree` |

`home`, `speaking`, `shortcuts`, `general`, `secondbrain` and `whatsnew` accept tabs too but have no built-in tab ids.

Limits: 4 sidebar pages, 8 tabs, 4 panels and 6 sections per contribution per plugin. Total clickable actions per
plugin (top-level buttons, page/tab buttons and actions sections, cards included): 24.

## Sections

Every section has `id` (unique in its page), `kind`, optional `title` (40) and `description` (200), and usually a
`source` naming one of the plugin's own tools. The tool's JSON return fills the section's data.

### `text`

```json
{ "id": "hello", "kind": "text", "text": "CPU is at {{cpu}}%." }
```

`text` is up to 500 characters. `{{path}}` placeholders are replaced from `source`'s data.

### `stats`

```json
{ "id": "now", "kind": "stats", "source": "snapshot", "items": [
  { "label": "CPU", "value": "{{cpu}}%" },
  { "label": "Memory", "value": "{{memory}}%" },
  { "label": "Uptime", "value": "{{uptime}}" }
]}
```

Up to 8 items. Each is a big value and a small label.

### `list`

```json
{ "id": "history", "kind": "list", "source": "snapshot", "path": "history",
  "empty": "No samples yet.",
  "item": { "title": "{{time}}", "text": "CPU {{cpu}}%", "badge": "{{load}}" } }
```

`path` points at an array in the data (or `items`, or the data itself). Each row's object fills `title`, `text` and
`badge`; `{{title}}` and friends refer to the row. Up to 50 rows.

### `table`

```json
{ "id": "windows", "kind": "table", "source": "snapshot", "path": "windowsList",
  "columns": ["App", "Title"] }
```

Columns are static labels; rows come from `path` (arrays of cells) or a static `rows` list. The data may also return
`{ columns, rows }`. Up to 6 columns and 50 rows. A wide table scrolls sideways.

### `fields`

A form. Its values are collected by the panel and handed to `submit.tool`.

```json
{ "id": "settings", "kind": "fields", "source": "snapshot",
  "fields": [
    { "name": "refresh", "label": "Refresh every", "type": "select", "required": false,
      "options": [[5, "5 seconds"], [10, "10 seconds"], [30, "30 seconds"]] },
    { "name": "windows", "label": "Show open windows", "type": "toggle", "required": false }
  ],
  "submit": { "label": "Save", "tool": "save_settings" }
}
```

- `name`: starts with a letter, letters/digits/`_`, up to 30.
- `type`: `text`, `password`, `number`, `toggle`, `select`. A `secret` field must name a secret declared in
  `permissions.secrets` (prefer the `secrets` section below).
- `value` may use placeholders, and a field without one takes the source data's value of the same name.
- `select` needs `options`: pairs of `[value, label]` or plain strings.
- `required` defaults to true.
- `submit.tool` must be one of this plugin's tools. After it runs, the page's data reloads.

### `actions`

```json
{ "id": "actions", "kind": "actions", "actions": [
  { "id": "refresh", "label": "Refresh now", "tool": "sample" },
  { "id": "open", "label": "Open system monitor", "tool": "open_monitor" },
  { "id": "docs", "label": "Read the guide", "action": { "kind": "url", "url": "https://example.com" } }
]}
```

Each action is either a `tool` with fixed, typed `args`, or a native `action`:

| `action.kind` | Fields | What it does |
|---|---|---|
| `panel` | `panel` | Opens one of this plugin's `ui.panels`. |
| `page` | `page` | Switches the panel to a Jarvis page. |
| `url` | `url` | Opens an http(s) link in the browser, after the usual link check. |
| `copy` | `text` | Copies text. |

Up to 10 actions per section. A button cannot call another plugin's tool or dispatch an arbitrary panel action.

### `card`

```json
{ "id": "box", "kind": "card", "title": "More", "sections": [ /* up to 3 nested sections */ ] }
```

Nests other sections in a bordered block. Cards can hold cards up to 3 levels.

### `status`

```json
{ "id": "health", "kind": "status", "state": "ok", "text": "Everything is fine." }
```

`state` is `ok`, `warn` or `error`; it colours a dot. It can also be a placeholder (`"state": "{{state}}"`), resolved
from the section's `source` and clamped to those three, so a health dot can follow the data. `text` takes placeholders.

### `secrets`

```json
{ "id": "keys", "kind": "secrets", "secrets": ["api_key"] }
```

Renders a password field with **Save** and (once saved) **Clear** for each declared secret, and shows whether one is
saved. The value goes straight to the OS's safe store; it never appears in the page data or the plugin's folder. Up to 8
names per section.

### `divider`

```json
{ "id": "rule", "kind": "divider" }
```

A dashed rule.

## Placeholders and data

`{{path}}` is replaced from the section's `source` data: `{{cpu}}`, `{{settings.refresh}}`, `{{rows.0.name}}`. In a
typed placeholder the value is cut to 500 characters. Text is set as text, never as HTML.

A source tool runs with no arguments, is cached for the page's `refresh` interval (30 s by default), and is limited to a
few seconds so a slow plugin can't stall the panel. If it fails, the section shows empty. The panel asks for the data
when the page opens; after a form submits or a key saves, it reloads.

## Buttons

`buttons` (on a page, tab or panel, or in `ui.buttons`) is an actions list that is not tied to a section. A top-level
button also takes a `page` and, optionally, a built-in `tab` to sit on. A button's `tool`, `args` or `action` follow the
same rules as an actions section.

```json
"buttons": [{ "id": "start", "label": "Start 25 minutes", "tool": "start_focus", "args": { "minutes": 25 } }]
```

## Settings

`ui.settings` is a list of sections shown on **Abilities → Plugins** under **Plugin settings**. It uses the same kinds,
so a plugin can offer toggles, a key, or a short status line without a page of its own. A section with a `source` is
filled from that tool just like a page section, and the settings are read again after a form or key there is saved.

## Limits at a glance

| Thing | Limit |
|---|---|
| Sidebar pages / tabs / panels | 4 / 8 / 4 |
| Sections per contribution | 6 |
| Stats items | 8 |
| List and table rows | 50 |
| Table columns | 6 |
| Fields per form | 20 |
| Select options | 20 |
| Actions per section | 10 |
| Secrets per section | 8 |
| Nested cards | 3 |
| Clicks per plugin | 24 |
| Resolved view | 64 KB (trailing sections are dropped) |
| Text / label / description / value | 500 / 40 / 200 / 300 characters |

## What the panel will never do

- Render plugin HTML, CSS or script, or a plugin's selector.
- Run an action that isn't declared by the same plugin.
- Show a secret's value, in the page data or anywhere in the DOM after it is saved.
- Call another plugin's tool, or a Jarvis tool the plugin didn't declare.