// Plugin permissions: one place that reads, checks and explains what a plugin may do. Kept pure (no fs, no network)
// so the install screen, the panel and the runtime all agree, and so every rule is easy to test.
//
// A plugin.json permission block is small on purpose. Anything not listed is denied; an unknown key is an error, not a
// silent grant. The runtime still enforces each call: this module only says what the manifest asked for.

export const PERMISSION_KEYS = ['network', 'secrets', 'env', 'storage', 'tools', 'os', 'ai', 'events', 'messaging', 'background'];

// Hands actions a plugin may ask for. They all go through the existing tools and their safety checks.
export const OS_ACTIONS = ['info', 'list_windows', 'read_window', 'screenshot', 'open_app', 'open_url', 'open_file', 'act'];
// Core tools a plugin may call through jarvis.tools.call. Writes, commands and plugin management are deliberately absent.
export const CORE_TOOLS = ['web_search', 'web_fetch', 'read_file', 'list_files', 'search_files', 'see_photo'];
// Events the sidecar publishes. A plugin must name each one it wants; plugin.message is for other plugins.
export const PLUGIN_EVENTS = ['app.start', 'app.ready', 'app.quit', 'panel.open', 'panel.close', 'plugin.enabled', 'plugin.disabled', 'plugin.message', 'schedule.run', 'settings.changed'];

const SECRET_NAME = /^[a-z][A-Za-z0-9_]{0,39}$/;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const PLUGIN_SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
// A host name, optionally with one leading wildcard label. No scheme, port or path.
const HOST = /^(?:\*\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const DENY_ENV = new Set(['NODE_OPTIONS', 'NODE_PATH', 'LD_PRELOAD', 'LD_LIBRARY_PATH', 'DYLD_INSERT_LIBRARIES', 'DYLD_LIBRARY_PATH', 'PYTHONPATH', 'COMSPEC', 'HOME', 'USERPROFILE', 'JARVIS_DATA_DIR', 'JARVIS_SAFE_MODE', 'JARVIS_HANDS', 'JARVIS_NODE']);
const ONE = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** A fresh, empty permission set. */
export const emptyPermissions = () => ({
  network: { hosts: [], any: false },
  secrets: [],
  env: [],
  storage: false,
  tools: [],
  os: [],
  ai: null,
  events: [],
  messaging: [],
  background: false,
});

/** True when the permission set asks for nothing beyond the sandbox defaults. */
export function isQuiet(p) {
  return !p?.network?.any && !p?.network?.hosts?.length && !p?.secrets?.length && !p?.env?.length && !p?.storage && !p?.tools?.length && !p?.os?.length && !p?.ai && !p?.events?.length && !p?.messaging?.length && !p?.background;
}

/**
 * plugin.json's permissions → { permissions, errors }. The returned set is canonical: every list de-duplicated,
 * lower-cased where it matters, and every default filled in. Errors are sentences fit to show the author.
 */
export function parsePermissions(raw = {}) {
  const errors = [];
  const out = emptyPermissions();
  if (raw == null) return { permissions: out, errors };
  if (!isObj(raw)) return { permissions: out, errors: ['permissions: must be an object.'] };
  for (const key of Object.keys(raw)) if (!PERMISSION_KEYS.includes(key)) errors.push(`permissions.${key}: not a permission I know (${PERMISSION_KEYS.join(', ')}).`);

  // ---- network: true for any public host, or { hosts: [...] } for an allowlist.
  if (raw.network != null) {
    if (raw.network === true) out.network.any = true;
    else if (raw.network === false) { /* off */ }
    else if (isObj(raw.network)) {
      for (const key of Object.keys(raw.network)) if (!['hosts', 'any'].includes(key)) errors.push(`permissions.network.${key}: use hosts or any.`);
      if (raw.network.any != null && typeof raw.network.any !== 'boolean') errors.push('permissions.network.any: must be true or false.');
      if (raw.network.any === true) out.network.any = true;
      if (raw.network.hosts != null) {
        if (!Array.isArray(raw.network.hosts)) errors.push('permissions.network.hosts: must be a list of host names.');
        else {
          if (raw.network.hosts.length > 20) errors.push('permissions.network.hosts: at most 20 hosts.');
          const seen = new Set();
          for (const h0 of raw.network.hosts.slice(0, 20)) {
            const h = String(h0 ?? '').trim().toLowerCase().replace(/\.$/, '');
            if (h === '*') { errors.push('permissions.network.hosts: use permissions.network: true for any site, not "*".'); continue; }
            if (!HOST.test(h)) { errors.push(`permissions.network.hosts: "${h0}" isn't a host name like api.example.com or *.example.com.`); continue; }
            if (seen.has(h)) continue;
            seen.add(h);
            out.network.hosts.push(h);
          }
        }
      }
    } else errors.push('permissions.network: use true, false, or { hosts: [...] }.');
  }

  // ---- secrets: names, with optional labels for the panel.
  if (raw.secrets != null) {
    if (!Array.isArray(raw.secrets)) errors.push('permissions.secrets: must be a list.');
    else {
      if (raw.secrets.length > 16) errors.push('permissions.secrets: at most 16 secrets.');
      const seen = new Set();
      for (const s of raw.secrets.slice(0, 16)) {
        const item = typeof s === 'string' ? { name: s } : isObj(s) ? s : null;
        if (!item) { errors.push('permissions.secrets: each entry is a name or { name, label, description, required }.'); continue; }
        for (const key of Object.keys(item)) if (!['name', 'label', 'description', 'required'].includes(key)) errors.push(`permissions.secrets.${key}: use name, label, description or required.`);
        const name = String(item.name ?? '');
        if (!SECRET_NAME.test(name)) { errors.push(`permissions.secrets: "${name}" must start with a letter and use letters, digits or _ (at most 40).`); continue; }
        if (seen.has(name)) { errors.push(`permissions.secrets: "${name}" is listed twice.`); continue; }
        seen.add(name);
        if (item.required != null && typeof item.required !== 'boolean') errors.push(`permissions.secrets.${name}.required: must be true or false.`);
        out.secrets.push({ name, label: ONE(item.label ?? name, 40), description: ONE(item.description, 120), required: item.required !== false });
      }
    }
  }

  // ---- env: exact names, never a prefix or a wildcard.
  if (raw.env != null) {
    if (!Array.isArray(raw.env)) errors.push('permissions.env: must be a list of variable names.');
    else {
      if (raw.env.length > 16) errors.push('permissions.env: at most 16 variables.');
      const seen = new Set();
      for (const e0 of raw.env.slice(0, 16)) {
        const name = String(e0 ?? '');
        if (!ENV_NAME.test(name)) { errors.push(`permissions.env: "${e0}" isn't a variable name.`); continue; }
        if (DENY_ENV.has(name.toUpperCase())) { errors.push(`permissions.env: ${name} can change how Node starts, so it can't be granted.`); continue; }
        if (seen.has(name)) continue;
        seen.add(name);
        out.env.push(name);
      }
    }
  }

  // ---- storage: one small JSON file per plugin, outside its folder.
  if (raw.storage != null) {
    if (typeof raw.storage !== 'boolean') errors.push('permissions.storage: must be true or false.');
    else out.storage = raw.storage;
  }

  // ---- core tools: a fixed allowlist. Hands tools live under permissions.os instead.
  if (raw.tools != null) {
    if (!Array.isArray(raw.tools)) errors.push('permissions.tools: must be a list of tool names.');
    else {
      if (raw.tools.length > 12) errors.push('permissions.tools: at most 12 tools.');
      const seen = new Set();
      for (const t0 of raw.tools.slice(0, 12)) {
        const name = String(t0 ?? '');
        if (!CORE_TOOLS.includes(name)) { errors.push(`permissions.tools: "${name}" isn't a tool a plugin may call (${CORE_TOOLS.join(', ')}).`); continue; }
        if (seen.has(name)) continue;
        seen.add(name);
        out.tools.push(name);
      }
    }
  }

  // ---- os: the hands actions, each named.
  if (raw.os != null) {
    if (!Array.isArray(raw.os)) errors.push('permissions.os: must be a list of actions.');
    else {
      if (raw.os.length > 8) errors.push('permissions.os: at most 8 actions.');
      const seen = new Set();
      for (const a0 of raw.os.slice(0, 8)) {
        const name = String(a0 ?? '');
        if (!OS_ACTIONS.includes(name)) { errors.push(`permissions.os: "${name}" isn't an action (${OS_ACTIONS.join(', ')}).`); continue; }
        if (seen.has(name)) continue;
        seen.add(name);
        out.os.push(name);
      }
    }
  }

  // ---- ai: a capped call to the user's model, never the agent's tools or history.
  if (raw.ai != null) {
    if (raw.ai === false) { /* off */ }
    else if (raw.ai === true) out.ai = { models: ['default'], maxTokens: 2000, dailyTokens: 20000 };
    else if (isObj(raw.ai)) {
      for (const key of Object.keys(raw.ai)) if (!['models', 'maxTokens', 'dailyTokens'].includes(key)) errors.push(`permissions.ai.${key}: use models, maxTokens or dailyTokens.`);
      const models = raw.ai.models == null ? ['default'] : raw.ai.models;
      if (!Array.isArray(models) || models.length > 3) errors.push('permissions.ai.models: a list of at most 3 model ids (or ["default"]).');
      const maxTokens = raw.ai.maxTokens == null ? 2000 : Number(raw.ai.maxTokens);
      const dailyTokens = raw.ai.dailyTokens == null ? 20000 : Number(raw.ai.dailyTokens);
      if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 8000) errors.push('permissions.ai.maxTokens: a whole number from 1 to 8000.');
      if (!Number.isInteger(dailyTokens) || dailyTokens < 0 || dailyTokens > 200000) errors.push('permissions.ai.dailyTokens: a whole number from 0 to 200000.');
      if (Array.isArray(models) && models.length <= 3) {
        const clean = [];
        for (const m of models) {
          const id = ONE(m, 80);
          if (!id) { errors.push('permissions.ai.models: model ids can\'t be empty.'); continue; }
          if (!clean.includes(id)) clean.push(id);
        }
        out.ai = { models: clean.length ? clean : ['default'], maxTokens: Number.isInteger(maxTokens) ? maxTokens : 2000, dailyTokens: Number.isInteger(dailyTokens) ? dailyTokens : 20000 };
      }
    } else errors.push('permissions.ai: use true, false, or { models, maxTokens, dailyTokens }.');
  }

  // ---- events: only the catalogue, never a free-form channel.
  if (raw.events != null) {
    if (!Array.isArray(raw.events)) errors.push('permissions.events: must be a list.');
    else {
      if (raw.events.length > 12) errors.push('permissions.events: at most 12 events.');
      const seen = new Set();
      for (const e0 of raw.events.slice(0, 12)) {
        const name = String(e0 ?? '');
        if (!PLUGIN_EVENTS.includes(name)) { errors.push(`permissions.events: "${name}" isn't an event (${PLUGIN_EVENTS.join(', ')}).`); continue; }
        if (seen.has(name)) continue;
        seen.add(name);
        out.events.push(name);
      }
    }
  }

  // ---- messaging: the other plugins this one may talk to. The receiver must list the sender too.
  if (raw.messaging != null) {
    if (!Array.isArray(raw.messaging)) errors.push('permissions.messaging: must be a list of plugin names.');
    else {
      if (raw.messaging.length > 10) errors.push('permissions.messaging: at most 10 plugins.');
      const seen = new Set();
      for (const s0 of raw.messaging.slice(0, 10)) {
        const slug = String(s0 ?? '');
        if (!PLUGIN_SLUG.test(slug)) { errors.push(`permissions.messaging: "${s0}" isn't a plugin name.`); continue; }
        if (seen.has(slug)) continue;
        seen.add(slug);
        out.messaging.push(slug);
      }
    }
  }

  // ---- background: timers while the app is running. Schedules are separate and don't need this.
  if (raw.background != null) {
    if (typeof raw.background !== 'boolean') errors.push('permissions.background: must be true or false.');
    else out.background = raw.background;
  }

  return { permissions: out, errors };
}

/** A host allowlist match. *.example.com covers subdomains; list example.com as well for the apex. */
export function hostAllowed(network, host) {
  if (!network) return false;
  if (network.any) return true;
  const h = String(host ?? '').toLowerCase().replace(/\.$/, '');
  for (const rule of network.hosts ?? []) {
    if (rule === h) return true;
    if (rule.startsWith('*.') && h.endsWith(rule.slice(1)) && h.length > rule.length - 1) return true;
  }
  return false;
}

export const canSecret = (p, name) => !!p?.secrets?.some((s) => s.name === name);
export const canEnv = (p, name) => !!p?.env?.includes(name);
export const canTool = (p, name) => !!p?.tools?.includes(name);
export const canOS = (p, action) => !!p?.os?.includes(action);
export const canEvent = (p, name) => !!p?.events?.includes(name);
export const canMessage = (p, slug) => !!p?.messaging?.includes(slug);

const join = (list) => list.length <= 2 ? list.join(' and ') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;

/** Plain-language lines for the install question and the panel. Empty when the plugin asks for nothing. */
export function describePermissions(p) {
  if (!p) return [];
  const out = [];
  if (p.network?.any) out.push('use the internet (any public site)');
  else if (p.network?.hosts?.length) out.push(`use the internet (${join(p.network.hosts)})`);
  if (p.secrets?.length) out.push(`store ${p.secrets.length === 1 ? `a key named “${p.secrets[0].label}”` : `keys named ${join(p.secrets.map((s) => `“${s.label}”`))}`}`);
  if (p.env?.length) out.push(`read the environment ${p.env.length === 1 ? `variable ${p.env[0]}` : `variables ${join(p.env)}`}`);
  if (p.storage) out.push('keep its own saved data');
  if (p.tools?.length) out.push(`call ${join(p.tools)}`);
  if (p.os?.length) {
    const words = [];
    if (p.os.includes('info')) words.push('read basic system information');
    if (p.os.includes('list_windows')) words.push('list your open windows');
    if (p.os.includes('read_window')) words.push('read the controls in an app window');
    if (p.os.includes('screenshot')) words.push('take screenshots');
    if (p.os.includes('open_app') || p.os.includes('open_url') || p.os.includes('open_file')) words.push('open apps, links and files');
    if (p.os.includes('act')) words.push('type and click in apps');
    if (words.length) out.push(join(words));
  }
  if (p.ai) out.push(`use your AI model (up to ${p.ai.maxTokens.toLocaleString()} tokens a call, ${p.ai.dailyTokens.toLocaleString()} a day)`);
  if (p.events?.length) {
    const named = { 'app.start': 'when Jarvis starts', 'app.ready': 'when Jarvis is ready', 'app.quit': 'when Jarvis quits', 'panel.open': 'when the panel opens', 'panel.close': 'when the panel closes', 'plugin.enabled': 'when it is switched on', 'plugin.disabled': 'when it is switched off', 'plugin.message': 'messages from other plugins', 'schedule.run': 'its scheduled runs', 'settings.changed': 'when its settings change' };
    out.push(`see ${join(p.events.map((e) => named[e] ?? e))}`);
  }
  if (p.messaging?.length) out.push(`message ${join(p.messaging.map((s) => `the ${s} plugin`))}`);
  if (p.background) out.push('run in the background');
  return out;
}

/** What changed between two permission sets, for an update question. */
export function diffPermissions(before, after) {
  const old = before ?? emptyPermissions(), next = after ?? emptyPermissions();
  const added = [], removed = [], changed = [];
  const oldLines = new Set(describePermissions(old)), newLines = new Set(describePermissions(next));
  for (const line of newLines) if (!oldLines.has(line)) added.push(line);
  for (const line of oldLines) if (!newLines.has(line)) removed.push(line);
  // Same broad capability but a wider value (a new host, a bigger token cap) shows as changed, not added.
  const oldText = [...oldLines].join('\n'), newText = [...newLines].join('\n');
  if (oldText !== newText && !added.length && !removed.length) changed.push('its permissions changed');
  return { added, removed, changed };
}

/** One line for a list row. */
export function permissionSummary(p) {
  const lines = describePermissions(p);
  return lines.length ? `It can ${join(lines)}.` : 'It asks for no extra permissions.';
}
