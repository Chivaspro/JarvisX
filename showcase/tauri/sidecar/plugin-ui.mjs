// The native panel's plugin UI, as data. A plugin declares pages, tabs, panels, settings and sections in plugin.json
// (or returns the same shape from ui(ctx)); the sidecar validates every field here and the panel renders it with its own
// components. No plugin HTML, CSS, script, selector or panel action ever reaches the native panel.
//
// Pure: validation and placeholder resolution only. The caller supplies the declared tools, pages and secret names.

export const UI_KINDS = ['text', 'stats', 'list', 'table', 'fields', 'actions', 'card', 'status', 'secrets', 'divider'];
export const FIELD_TYPES = ['text', 'password', 'number', 'toggle', 'select', 'secret'];
export const ICONS = ['spark', 'home', 'search', 'cloud', 'sun', 'moon', 'bolt', 'heart', 'note', 'code', 'chart', 'cpu', 'folder', 'link', 'mail', 'calendar', 'clock', 'star', 'shield', 'music', 'image', 'settings'];
const ID = /^[a-z0-9][a-z0-9-]{0,23}$/;
const FIELD_NAME = /^[a-z][A-Za-z0-9_]{0,29}$/;
const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_.-]{1,60})\s*\}\}/g;
const ONE = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const LIST = (x) => Array.isArray(x) ? x : [];

export const UI_LIMITS = { sidebar: 4, tabs: 8, panels: 4, buttons: 24, sections: 6, stats: 8, rows: 50, fields: 20, actions: 10, options: 20, secrets: 8, text: 500, label: 40, desc: 200, value: 300, payload: 64_000, placeholders: 20, nested: 3 };

/** A plugin button's action: either a declared tool with fixed typed args, or a native action. */
function action(raw, where, { tools, panels, pages, errors, actionIds }) {
  const id = String(raw?.id ?? ''), label = ONE(raw?.label, 32), description = ONE(raw?.description, UI_LIMITS.desc);
  if (!ID.test(id)) errors.push(`${where}: action id "${id}" must be lower case letters, digits or dashes, up to 24 characters.`);
  else if (actionIds.has(id)) errors.push(`${where}: action id "${id}" is used twice.`);
  else actionIds.add(id);
  if (!label) errors.push(`${where} action "${id}": add a label.`);
  const hasTool = raw?.tool != null, hasAction = raw?.action != null;
  if (hasTool === hasAction) { errors.push(`${where} action "${id}": use either tool or action, not both.`); return { id, label, description }; }
  if (hasTool) {
    const toolName = String(raw.tool ?? '');
    const tool = tools.get(toolName);
    if (!tool) { errors.push(`${where} action "${id}": tool must name a tool declared by this plugin.`); return { id, label, description, tool: toolName, args: {} }; }
    const args = {};
    const supplied = raw?.args == null ? {} : raw.args;
    if (!isObj(supplied)) errors.push(`${where} action "${id}": args must be an object.`);
    else {
      for (const [key, value] of Object.entries(supplied)) {
        const def = tool.parameters[key];
        if (!def) { errors.push(`${where} action "${id}": ${key} isn't a parameter of ${toolName}.`); continue; }
        if (typeof value !== def.type || (def.type === 'number' && !Number.isFinite(value)) || (def.type === 'string' && value.length > 20_000)) {
          errors.push(`${where} action "${id}": ${key} must be a ${def.type}${def.type === 'string' ? ' of at most 20,000 characters' : ''}.`);
          continue;
        }
        args[key] = value;
      }
      for (const [key, def] of Object.entries(tool.parameters)) if (def.required && !Object.prototype.hasOwnProperty.call(args, key)) errors.push(`${where} action "${id}": ${toolName} requires the ${key} argument.`);
    }
    return { id, label, description, tool: toolName, args };
  }
  const a = isObj(raw.action) ? raw.action : null;
  if (!a) { errors.push(`${where} action "${id}": action must be an object.`); return { id, label, description }; }
  const kind = String(a.kind ?? '');
  if (!['panel', 'url', 'page', 'copy'].includes(kind)) { errors.push(`${where} action "${id}": action.kind must be panel, url, page or copy.`); return { id, label, description }; }
  if (kind === 'panel') {
    const panel = String(a.panel ?? '');
    if (!panels.has(panel)) errors.push(`${where} action "${id}": panel "${panel}" isn't declared in ui.panels.`);
    return { id, label, description, action: { kind, panel } };
  }
  if (kind === 'page') {
    const page = String(a.page ?? '');
    if (!pages.has(page)) errors.push(`${where} action "${id}": page must be one of ${[...pages].join(', ')}.`);
    return { id, label, description, action: { kind, page } };
  }
  if (kind === 'url') {
    const url = String(a.url ?? '');
    let ok = false;
    try { const u = new URL(url); ok = (u.protocol === 'https:' || u.protocol === 'http:') && url.length <= 2000; } catch { ok = false; }
    if (!ok) errors.push(`${where} action "${id}": url must be an http or https address.`);
    return { id, label, description, action: { kind, url } };
  }
  const text = String(a.text ?? '').slice(0, 2000);
  if (!text) errors.push(`${where} action "${id}": copy needs text.`);
  return { id, label, description, action: { kind, text } };
}

function buttons(raw, where, ctx) {
  if (raw == null) return [];
  if (!Array.isArray(raw)) { ctx.errors.push(`${where}: buttons must be a list.`); return []; }
  if (raw.length > UI_LIMITS.buttons) ctx.errors.push(`${where}: at most ${UI_LIMITS.buttons} buttons.`);
  return raw.slice(0, UI_LIMITS.buttons).map((b) => {
    const a = action({ ...b, action: b?.action ?? (b?.tool != null ? undefined : { kind: 'panel', panel: b?.panel }) }, where, ctx);
    return a;
  });
}

function section(raw, where, ctx, itemSections) {
  const id = String(raw?.id ?? '');
  if (!ID.test(id)) ctx.errors.push(`${where}: section id "${id}" must be lower case letters, digits or dashes, up to 24 characters.`);
  else if (itemSections.has(id)) ctx.errors.push(`${where}: section id "${id}" is used twice.`);
  else itemSections.add(id);
  const kind = String(raw?.kind ?? '');
  if (!UI_KINDS.includes(kind)) { ctx.errors.push(`${where} section "${id}": kind must be one of ${UI_KINDS.join(', ')}.`); return { id, kind: 'text', text: '' }; }
  const title = ONE(raw?.title, UI_LIMITS.label), description = ONE(raw?.description, UI_LIMITS.desc);
  const source = raw?.source == null ? '' : String(raw.source);
  if (source && !ctx.tools.has(source)) ctx.errors.push(`${where} section "${id}": source "${source}" isn't a tool declared by this plugin.`);
  const out = { id, kind, title, description, ...(source ? { source } : {}) };

  if (kind === 'text') {
    out.text = String(raw?.text ?? '').slice(0, UI_LIMITS.text);
    if (!out.text) ctx.errors.push(`${where} section "${id}": text is empty.`);
  } else if (kind === 'stats') {
    const items = LIST(raw?.items).slice(0, UI_LIMITS.stats);
    if (!items.length) ctx.errors.push(`${where} section "${id}": stats needs items.`);
    out.items = items.map((x, i) => ({ label: ONE(x?.label, UI_LIMITS.label) || `Stat ${i + 1}`, value: String(x?.value ?? '').slice(0, UI_LIMITS.value) }));
  } else if (kind === 'list') {
    const item = isObj(raw?.item) ? raw.item : {};
    out.item = { title: String(item.title ?? '{{title}}').slice(0, UI_LIMITS.value), text: String(item.text ?? '').slice(0, UI_LIMITS.text), badge: String(item.badge ?? '').slice(0, 40) };
    out.empty = ONE(raw?.empty, UI_LIMITS.desc) || 'Nothing here yet.';
    if (raw?.path != null) out.path = ONE(raw.path, 60);
  } else if (kind === 'table') {
    out.columns = LIST(raw?.columns).slice(0, 6).map((c) => ONE(c, UI_LIMITS.label));
    if (!out.columns.length) ctx.errors.push(`${where} section "${id}": table needs columns.`);
    out.rows = LIST(raw?.rows).slice(0, UI_LIMITS.rows).map((r) => LIST(r).slice(0, out.columns.length).map((c) => String(c ?? '').slice(0, UI_LIMITS.value)));
    if (raw?.path != null) out.path = ONE(raw.path, 60);
  } else if (kind === 'fields') {
    const fields = LIST(raw?.fields).slice(0, UI_LIMITS.fields);
    if (!fields.length) ctx.errors.push(`${where} section "${id}": fields needs at least one field.`);
    const seen = new Set();
    out.fields = fields.map((f) => {
      const name = String(f?.name ?? '');
      if (!FIELD_NAME.test(name)) ctx.errors.push(`${where} section "${id}": field "${name}" must start with a letter and use letters, digits or _ (at most 30).`);
      else if (seen.has(name)) ctx.errors.push(`${where} section "${id}": field "${name}" is used twice.`);
      else seen.add(name);
      const type = String(f?.type ?? 'text');
      if (!FIELD_TYPES.includes(type)) ctx.errors.push(`${where} section "${id}" field "${name}": type must be one of ${FIELD_TYPES.join(', ')}.`);
      if (type === 'secret' && !ctx.secretNames.has(name)) ctx.errors.push(`${where} section "${id}" field "${name}": a secret field must name a secret declared in permissions.secrets.`);
      const options = type === 'select' ? LIST(f?.options).slice(0, UI_LIMITS.options).map((o) => Array.isArray(o) ? [String(o[0] ?? '').slice(0, 100), ONE(o[1] ?? o[0], UI_LIMITS.label)] : [String(o ?? '').slice(0, 100), ONE(o, UI_LIMITS.label)]) : undefined;
      if (type === 'select' && !options?.length) ctx.errors.push(`${where} section "${id}" field "${name}": a select needs options.`);
      return { name, label: ONE(f?.label, UI_LIMITS.label) || name, type, placeholder: ONE(f?.placeholder, 80), value: String(f?.value ?? '').slice(0, UI_LIMITS.value), required: f?.required !== false, ...(options ? { options } : {}) };
    });
    const submit = isObj(raw?.submit) ? raw.submit : null;
    if (!submit) ctx.errors.push(`${where} section "${id}": fields needs a submit { label, tool }.`);
    else {
      const toolName = String(submit.tool ?? '');
      if (!ctx.tools.has(toolName)) ctx.errors.push(`${where} section "${id}": submit tool "${toolName}" isn't declared by this plugin.`);
      out.submit = { label: ONE(submit.label, 32) || 'Save', tool: toolName };
    }
  } else if (kind === 'actions') {
    const list = LIST(raw?.actions).slice(0, UI_LIMITS.actions);
    if (!list.length) ctx.errors.push(`${where} section "${id}": actions needs at least one action.`);
    out.actions = list.map((a) => action(a, `${where} section "${id}"`, ctx));
  } else if (kind === 'card') {
    const nested = LIST(raw?.sections).slice(0, UI_LIMITS.nested);
    out.sections = nested.map((s) => section(s, `${where} section "${id}"`, ctx, itemSections));
  } else if (kind === 'status') {
    const rawState = String(raw?.state ?? 'ok');
    const dynamic = /\{\{/.test(rawState);
    if (!dynamic && !['ok', 'warn', 'error'].includes(rawState)) ctx.errors.push(`${where} section "${id}": state must be ok, warn or error (or a {{placeholder}}).`);
    out.state = dynamic ? rawState.slice(0, 60) : (['ok', 'warn', 'error'].includes(rawState) ? rawState : 'ok');
    out.text = String(raw?.text ?? '').slice(0, UI_LIMITS.text);
  } else if (kind === 'secrets') {
    const names = LIST(raw?.secrets).slice(0, UI_LIMITS.secrets).map(String);
    if (!names.length) ctx.errors.push(`${where} section "${id}": secrets needs at least one name.`);
    for (const n of names) if (!ctx.secretNames.has(n)) ctx.errors.push(`${where} section "${id}": "${n}" isn't declared in permissions.secrets.`);
    out.secrets = names;
  }
  return out;
}

function item(raw, where, ctx, { page = false } = {}) {
  const id = String(raw?.id ?? ''), title = ONE(raw?.title, 24), description = ONE(raw?.description, UI_LIMITS.desc);
  if (!ID.test(id)) ctx.errors.push(`${where}: id "${id}" must be lower case letters, digits or dashes, up to 24 characters.`);
  if (!title) ctx.errors.push(`${where}: add a title.`);
  const icon = raw?.icon == null ? '' : String(raw.icon);
  if (icon && !ICONS.includes(icon)) ctx.errors.push(`${where}: icon "${icon}" isn't one of ${ICONS.join(', ')}.`);
  const refresh = raw?.refresh == null ? null : Number(raw.refresh);
  if (refresh != null && (!Number.isInteger(refresh) || refresh < 5 || refresh > 300)) ctx.errors.push(`${where}: refresh must be a whole number of seconds from 5 to 300.`);
  const out = { id, title, description, ...(icon ? { icon } : {}), ...(refresh != null ? { refresh } : {}) };
  if (page) {
    const p = String(raw?.page ?? '');
    if (!ctx.pages.has(p)) ctx.errors.push(`${where}: page must be one of ${[...ctx.pages].join(', ')}.`);
    out.page = p;
  }
  const seenSections = new Set();
  out.sections = LIST(raw?.sections).slice(0, UI_LIMITS.sections).map((s) => section(s, where, ctx, seenSections));
  out.buttons = buttons(raw?.buttons, where, ctx);
  if (!out.sections.length && !out.buttons.length && !out.description) ctx.errors.push(`${where}: add at least one section, button or description.`);
  return out;
}

/**
 * plugin.json's ui → { ui, errors }. `tools` is a Map of declared tools, `pages` a Set of native pages, `pageTabs` a
 * Map of page → built-in tab ids, `secretNames` a Set from permissions.secrets. Everything comes back cleaned.
 */
export function validateUI(raw, { tools = new Map(), pages = new Set(), pageTabs = new Map(), secretNames = new Set() } = {}) {
  const errors = [];
  const ctx = { tools, pages, pageTabs, secretNames, errors, actionIds: new Set() };
  const ui = { sidebar: [], tabs: [], buttons: [], panels: [], settings: [] };
  if (raw == null) return { ui, errors };
  if (!isObj(raw)) return { ui, errors: ['ui: must be an object with optional sidebar, tabs, buttons, panels and settings.'] };
  for (const key of Object.keys(raw)) if (!['sidebar', 'tabs', 'buttons', 'panels', 'settings'].includes(key)) errors.push(`ui.${key}: not a UI area I know (sidebar, tabs, buttons, panels, settings).`);

  for (const key of ['sidebar', 'tabs', 'panels']) {
    if (raw[key] != null && !Array.isArray(raw[key])) errors.push(`ui.${key}: must be a list.`);
    if (Array.isArray(raw[key]) && raw[key].length > UI_LIMITS[key]) errors.push(`ui.${key}: at most ${UI_LIMITS[key]} entries per plugin.`);
  }

  // Panels first, so actions can point at them.
  const panelIds = new Set();
  for (const p of LIST(raw.panels).slice(0, UI_LIMITS.panels)) {
    const id = String(p?.id ?? '');
    if (!ID.test(id) || panelIds.has(id)) errors.push(`ui.panels: panel id "${id}" must be unique, lower case letters, digits or dashes, up to 24 characters.`);
    else panelIds.add(id);
  }
  ctx.panels = panelIds;

  const seenPages = new Set(), seenTabs = new Set(), seenPanels = new Set();
  for (const p of LIST(raw.sidebar).slice(0, UI_LIMITS.sidebar)) {
    const it = item(p, `ui.sidebar page "${p?.id ?? ''}"`, ctx);
    if (seenPages.has(it.id)) errors.push(`ui.sidebar: page id "${it.id}" is used twice.`);
    else seenPages.add(it.id);
    ui.sidebar.push(it);
  }
  for (const t of LIST(raw.tabs).slice(0, UI_LIMITS.tabs)) {
    const it = item(t, `ui.tabs tab "${t?.id ?? ''}"`, ctx, { page: true });
    if (seenTabs.has(it.id)) errors.push(`ui.tabs: tab id "${it.id}" is used twice.`);
    else seenTabs.add(it.id);
    ui.tabs.push(it);
  }
  for (const p of LIST(raw.panels).slice(0, UI_LIMITS.panels)) {
    const it = item(p, `ui.panels panel "${p?.id ?? ''}"`, ctx);
    if (seenPanels.has(it.id)) errors.push(`ui.panels: panel id "${it.id}" is used twice.`);
    else seenPanels.add(it.id);
    ui.panels.push(it);
  }

  ui.buttons = buttons(raw.buttons, 'ui.buttons', ctx).map((b) => {
    const page = String(raw?.buttons?.find?.((x) => x?.id === b.id)?.page ?? '');
    const tab = raw?.buttons?.find?.((x) => x?.id === b.id)?.tab == null ? '' : String(raw.buttons.find((x) => x?.id === b.id).tab);
    if (!pages.has(page)) errors.push(`ui.buttons action "${b.id}": page must be one of ${[...pages].join(', ')}.`);
    else if (tab && !pageTabs.get(page)?.has(tab)) errors.push(`ui.buttons action "${b.id}": tab "${tab}" isn't a built-in tab on ${page}; omit tab to place it on the whole page.`);
    return { ...b, page, tab };
  });

  if (raw.settings != null && !Array.isArray(raw.settings)) errors.push('ui.settings: must be a list of sections.');
  if (Array.isArray(raw.settings)) {
    if (raw.settings.length > UI_LIMITS.sections) errors.push(`ui.settings: at most ${UI_LIMITS.sections} sections.`);
    const seen = new Set();
    ui.settings = raw.settings.slice(0, UI_LIMITS.sections).map((s) => section(s, 'ui.settings', ctx, seen));
  }

  // Every clickable thing counts once: top-level buttons, page/tab buttons, and actions inside sections (cards too).
  const countActions = (sections) => (sections ?? []).reduce((n, s) => n + (s.kind === 'actions' ? s.actions.length : s.kind === 'card' ? countActions(s.sections) : 0), 0);
  const buttonCount = ui.buttons.length + ui.sidebar.reduce((n, p) => n + p.buttons.length + countActions(p.sections), 0) + ui.tabs.reduce((n, t) => n + t.buttons.length + countActions(t.sections), 0);
  if (buttonCount > UI_LIMITS.buttons) errors.push(`At most ${UI_LIMITS.buttons} native UI actions per plugin.`);
  return { ui, errors };
}

// ---------- resolving a view ----------
const getPath = (data, path) => {
  let at = data;
  for (const key of String(path).split('.')) {
    if (at == null) return undefined;
    if (Array.isArray(at) && /^\d+$/.test(key)) at = at[Number(key)];
    else if (typeof at === 'object') at = at[key];
    else return undefined;
  }
  return at;
};
const textOf = (v) => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  try { return JSON.stringify(v); } catch { return ''; }
};
const resolveString = (s, data) => String(s ?? '').replace(PLACEHOLDER, (_, path) => textOf(getPath(data, path)).slice(0, 500));

function resolveSection(s, sources) {
  const data = s.source ? (sources?.[s.source] ?? {}) : {};
  const out = { ...s };
  if (s.kind === 'text') out.text = resolveString(s.text, data);
  else if (s.kind === 'stats') out.items = s.items.map((x) => ({ label: resolveString(x.label, data), value: resolveString(x.value, data) }));
  else if (s.kind === 'list') {
    const at = s.path ? getPath(data, s.path) : data;
    const rows = Array.isArray(at) ? at : Array.isArray(at?.items) ? at.items : [];
    out.rows = rows.slice(0, UI_LIMITS.rows).map((row) => ({
      title: resolveString(s.item.title, { ...data, ...(isObj(row) ? row : { value: row }) }),
      text: resolveString(s.item.text, { ...data, ...(isObj(row) ? row : { value: row }) }),
      badge: resolveString(s.item.badge, { ...data, ...(isObj(row) ? row : { value: row }) }),
    }));
    delete out.item;
  } else if (s.kind === 'table') {
    const at = s.path ? getPath(data, s.path) : data;
    const rows = Array.isArray(at) ? at : Array.isArray(at?.rows) ? at.rows : s.rows ?? [];
    out.columns = (Array.isArray(data?.columns) && data.columns.length ? data.columns : s.columns).map((c) => resolveString(c, data));
    out.rows = rows.slice(0, UI_LIMITS.rows).map((r) => (Array.isArray(r) ? r : []).slice(0, out.columns.length).map((c) => resolveString(c, data)));
  } else if (s.kind === 'fields') {
    out.fields = s.fields.map((f) => ({ ...f, value: resolveString(f.value ?? '', data) || (f.name && data?.[f.name] != null ? textOf(data[f.name]).slice(0, UI_LIMITS.value) : ''), placeholder: resolveString(f.placeholder, data) }));
  } else if (s.kind === 'actions') {
    out.actions = s.actions.map((a) => ({ ...a, label: resolveString(a.label, data), description: resolveString(a.description, data) }));
  } else if (s.kind === 'card') {
    out.sections = s.sections.map((x) => resolveSection(x, sources));
  } else if (s.kind === 'status') {
    out.text = resolveString(s.text, data);
    // A state may be a placeholder too ("{{state}}"): it must still come out as one of the three.
    if (/\{\{/.test(String(s.state ?? ''))) {
      const v = resolveString(s.state, data).toLowerCase();
      out.state = ['ok', 'warn', 'error'].includes(v) ? v : 'ok';
    }
  }
  else if (s.kind === 'secrets') out.saved = s.secrets.map((name) => ({ name, saved: !!(data?.secrets?.[name] ?? sources?.__secrets?.secrets?.[name]) }));
  return out;
}

/**
 * One item with its data filled in. `sources` maps a tool name to the JSON that tool returned. The result is safe to
 * hand to the panel: plain strings, numbers and arrays, never HTML. Oversized views drop trailing sections.
 */
export function resolveView(item, sources = {}) {
  if (!item) return null;
  const out = { ...item, sections: (item.sections ?? []).map((s) => resolveSection(s, sources)) };
  if (item.buttons?.length) out.buttons = item.buttons.map((b) => ({ ...b, label: resolveString(b.label, {}), description: resolveString(b.description, {}) }));
  if (JSON.stringify(out).length <= UI_LIMITS.payload) return out;
  const trimmed = { ...out, truncated: true, sections: [] };
  for (const s of out.sections) {
    const next = { ...trimmed, sections: [...trimmed.sections, s] };
    if (JSON.stringify(next).length > UI_LIMITS.payload) break;
    trimmed.sections.push(s);
  }
  return trimmed;
}
