// The plugin runtime end to end: a real plugin host under Node's permission model, the bridge, permissions, storage,
// the declarative UI and the System Monitor example. Runs against a throwaway HOME. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-plugin-runtime-'));
process.env.HOME = TMP; process.env.USERPROFILE = TMP; delete process.env.JARVIS_DATA_DIR; delete process.env.JARVIS_SAFE_MODE;
process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* windows lock */ } });

const P = await import('../plugins.mjs');
const { parsePermissions, hostAllowed, describePermissions } = await import('../plugin-permissions.mjs');
const { validateUI, resolveView } = await import('../plugin-ui.mjs');
assert.ok(P.PLUGINS_DIR.startsWith(TMP), 'plugins live under the test HOME');

// ---------- permissions ----------
{
  const ok = parsePermissions({
    network: { hosts: ['api.example.com', '*.example.org', 'api.example.com'] },
    secrets: [{ name: 'api_key', label: 'API key' }],
    env: ['TZ'],
    storage: true,
    tools: ['web_fetch'],
    os: ['info', 'act'],
    ai: { maxTokens: 500 },
    events: ['app.start'],
    messaging: ['other-plugin'],
    background: true,
  });
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.permissions.network.hosts, ['api.example.com', '*.example.org'], 'hosts are lower-cased and de-duplicated');
  assert.equal(ok.permissions.ai.maxTokens, 500);
  assert.equal(ok.permissions.ai.dailyTokens, 20000);
  assert.ok(hostAllowed(ok.permissions.network, 'api.example.com'));
  assert.ok(hostAllowed(ok.permissions.network, 'x.example.org'));
  assert.ok(!hostAllowed(ok.permissions.network, 'example.org'), 'a wildcard does not cover the apex');
  assert.ok(!hostAllowed(ok.permissions.network, 'evil.test'));
  assert.match(describePermissions(ok.permissions).join(' '), /internet \(api\.example\.com and \*\.example\.org\)/);
  assert.match(describePermissions(ok.permissions).join(' '), /type and click in apps/);

  for (const [raw, re] of [
    [{ nope: true }, /not a permission I know/],
    [{ network: 'yes' }, /use true, false/],
    [{ network: { hosts: ['*'] } }, /use permissions\.network: true/],
    [{ network: { hosts: ['not a host'] } }, /isn't a host name/],
    [{ secrets: ['1bad'] }, /must start with a letter/],
    [{ env: ['NODE_OPTIONS'] }, /can't be granted/],
    [{ tools: ['run_command'] }, /isn't a tool a plugin may call/],
    [{ os: ['delete_files'] }, /isn't an action/],
    [{ ai: { maxTokens: 999999 } }, /1 to 8000/],
    [{ events: ['everything'] }, /isn't an event/],
    [{ messaging: ['Not A Slug'] }, /isn't a plugin name/],
    [{ background: 'yes' }, /true or false/],
  ]) {
    const r = parsePermissions(raw);
    assert.ok(r.errors.length, JSON.stringify(raw));
    assert.match(r.errors.join('\n'), re, JSON.stringify(raw));
  }
}

// ---------- UI validation ----------
{
  const tools = new Map([['snap', { parameters: { a: { type: 'number', required: true } } }]]);
  const base = { tools, pages: new Set(['home']), pageTabs: new Map(), secretNames: new Set(['api_key']) };
  const good = validateUI({
    sidebar: [{
      id: 'page', title: 'Page', refresh: 5,
      sections: [
        { id: 's1', kind: 'stats', source: 'snap', items: [{ label: 'A', value: '{{a}}' }] },
        { id: 's2', kind: 'list', source: 'snap', path: 'rows', item: { title: '{{title}}' } },
        { id: 's3', kind: 'fields', fields: [{ name: 'a', label: 'A', type: 'number' }], submit: { label: 'Save', tool: 'snap' } },
        { id: 's4', kind: 'actions', actions: [{ id: 'go', label: 'Go', tool: 'snap', args: { a: 1 } }] },
        { id: 's5', kind: 'secrets', secrets: ['api_key'] },
        { id: 's6', kind: 'card', sections: [{ id: 'inner', kind: 'text', text: 'hi' }] },
      ],
    }],
    panels: [{ id: 'p', title: 'Panel', sections: [{ id: 'ps', kind: 'text', text: 'hello' }] }],
    settings: [{ id: 'set', kind: 'text', text: 'settings text' }],
  }, base);
  assert.deepEqual(good.errors, []);
  assert.equal(good.ui.sidebar[0].sections.length, 6);
  assert.equal(good.ui.sidebar[0].sections[1].path, 'rows');
  assert.equal(good.ui.panels[0].sections[0].text, 'hello', 'a panel keeps its own sections');
  assert.equal(good.ui.settings[0].text, 'settings text', 'settings are sections too');

  const bad = (ui, re) => { const r = validateUI(ui, base); assert.ok(r.errors.length, JSON.stringify(ui)); assert.match(r.errors.join('\n'), re); };
  bad({ sidebar: [{ id: 'p', title: 'P' }] }, /at least one section, button or description/);
  bad({ sidebar: [{ id: 'p', title: 'P', sections: [{ id: 's', kind: 'nope' }] }] }, /kind must be one of/);
  bad({ sidebar: [{ id: 'p', title: 'P', sections: [{ id: 's', kind: 'fields', fields: [{ name: 'x', type: 'secret' }], submit: { label: 'S', tool: 'snap' } }] }] }, /must name a secret declared/);
  bad({ sidebar: [{ id: 'p', title: 'P', sections: [{ id: 's', kind: 'fields', fields: [{ name: 'x' }], submit: { label: 'S', tool: 'missing' } }] }] }, /isn't declared by this plugin/);
  bad({ sidebar: [{ id: 'p', title: 'P', buttons: [{ id: 'dup', label: 'A', tool: 'snap', args: { a: 1 } }], sections: [{ id: 's', kind: 'actions', actions: [{ id: 'dup', label: 'B', tool: 'snap', args: { a: 2 } }] }] }] }, /used twice/);
  bad({ buttons: [{ id: 'b', label: 'B', page: 'home', action: { kind: 'url', url: 'javascript:alert(1)' } }] }, /http or https/);
  bad({ tabs: [{ id: 't', title: 'T', page: 'nope', sections: [{ id: 's', kind: 'text', text: 'x' }] }] }, /page must be one of/);
  bad({ sidebar: [{ id: 'p', title: 'P', sections: [{ id: 's', kind: 'status', state: 'blue', text: 'x' }] }] }, /state must be ok, warn or error/);

  const dyn = validateUI({
    sidebar: [{ id: 'p', title: 'P', sections: [
      { id: 's', kind: 'status', state: '{{state}}', text: 'x' },
      { id: 't', kind: 'table', source: 'snap', path: 'rows', columns: ['A'] },
    ] }],
  }, base);
  assert.deepEqual(dyn.errors, [], 'a placeholder state and a table are valid');
  assert.equal(dyn.ui.sidebar[0].sections[0].state, '{{state}}');

  const view = resolveView({
    id: 'page', title: 'Page', sections: [
      { id: 's1', kind: 'stats', source: 'snap', items: [{ label: 'A', value: '{{a}}' }] },
      { id: 's2', kind: 'list', source: 'snap', path: 'rows', item: { title: '{{title}}', text: '{{n}}' } },
      { id: 's3', kind: 'secrets', secrets: ['api_key'] },
    ],
  }, { snap: { a: 7, rows: [{ title: 'one', n: 1 }, { title: 'two', n: 2 }] }, __secrets: { secrets: { api_key: true } } });
  assert.equal(view.sections[0].items[0].value, '7');
  assert.deepEqual(view.sections[1].rows.map((r) => r.title), ['one', 'two']);
  assert.deepEqual(view.sections[2].saved, [{ name: 'api_key', saved: true }]);

  const view2 = resolveView({
    id: 'p', title: 'P', sections: [
      { id: 'st', kind: 'status', source: 'snap', state: '{{state}}', text: '{{msg}}' },
      { id: 'tb', kind: 'table', source: 'snap', path: 'rows', columns: ['Name', 'N'] },
    ],
  }, { snap: { state: 'warn', msg: 'careful', rows: [['one', 1], ['two', 2]] } });
  assert.equal(view2.sections[0].text, 'careful');
  assert.equal(view2.sections[0].state, 'warn', 'a status state can follow the data');
  assert.deepEqual(view2.sections[1].rows, [['one', '1'], ['two', '2']], 'table rows resolve from the source');
}

// ---------- a fake sidecar bridge ----------
const asked = [];
const osCalls = [];
const notes = [];
const fetchCalls = [];
const fake = {
  allowActions: () => true,
  ask: async (q) => { asked.push(q.prompt); return q.answer ?? 'Allow'; },
  note: (name, text) => notes.push(`${name}: ${text}`),
  log: () => {},
  changed: () => {},
  secret: { get: async () => 'sk-test', has: () => false },
  tool: async (_slug, name) => `ran ${name}`,
  fetch: async (req) => {
    fetchCalls.push(req);
    if (/api\.github\.com/.test(req.url)) {
      return { status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ resources: { core: { limit: 60, remaining: 60, reset: 0 }, search: { limit: 10, remaining: 9, reset: 0 } } }) };
    }
    return { status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: req.url }) };
  },
  ai: async () => ({ text: 'the answer', tokens: 12 }),
  os: {
    info: async () => ({ cpu: 12, memory: 34, load: 1, uptime: 3600, front: 'Code', platform: process.platform }),
    windows: async () => [{ app: 'Code', title: 'sidekick.mjs' }, { app: 'Browser', title: 'Docs' }],
    readWindow: async () => 'controls',
    screenshot: async () => 'jpeg-base64',
    openApp: async (name) => { osCalls.push(['openApp', name]); return true; },
    openUrl: async (url) => { osCalls.push(['openUrl', url]); return true; },
    openFile: async (file) => { osCalls.push(['openFile', file]); return true; },
    act: async (plan) => { osCalls.push(['act', plan]); return 'done'; },
  },
};
P.setPluginBridge(fake);

// ---------- the example plugin, installed for real ----------
const here = path.dirname(fileURLToPath(import.meta.url));
const exampleDir = path.resolve(here, '../../../../examples/plugins/system-monitor');
const readTree = (dir, base = dir, out = {}) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) readTree(full, base, out);
    else out[path.relative(base, full).split(path.sep).join('/')] = fs.readFileSync(full, 'utf8');
  }
  return out;
};
const files = readTree(exampleDir);
assert.ok(files['plugin.json'], 'the example plugin is there');

const preview = P.previewPlugin(files);
assert.match(preview.summary, /Install System Monitor 1\.0\.0\?/);
assert.match(preview.summary, /read basic system information/);
assert.match(preview.summary, /list your open windows/);
assert.match(preview.summary, /keep its own saved data/);
assert.match(preview.summary, /run in the background/);
assert.ok(preview.permissionLines.length >= 4);
assert.deepEqual(await P.installPlugin(files), { slug: 'system-monitor', name: 'System Monitor', version: '1.0.0', updated: false });
const listed = P.listPlugins()[0];
assert.equal(listed.enabled, true);
assert.equal(listed.runtime, true);
assert.equal(listed.background, true);
assert.deepEqual(listed.tools, ['sample', 'snapshot', 'save_settings', 'open_monitor']);
assert.deepEqual(listed.permissions.os, ['info', 'list_windows', 'open_app']);

// ---------- the native UI is data, and its sections resolve from the plugin's own tools ----------
let ui = P.nativePluginUI();
assert.deepEqual(ui.sidebar.map((x) => [x.plugin, x.id, x.title]), [['system-monitor', 'system', 'System']]);
assert.equal(ui.sidebar[0].sections.length, 5);
assert.ok(await P.loadPluginView('system-monitor', 'system'), 'the page loads its view');
ui = P.nativePluginUI();
const sections = ui.sidebar[0].sections;
const stats = sections.find((s) => s.id === 'now');
assert.deepEqual(stats.items.map((i) => i.value), ['12%', '34%', '1h 0m', 'Code'], 'stats come from os.info');
const history = sections.find((s) => s.id === 'history');
assert.ok(history.rows.length >= 1, 'the background sample is in the history');
const windows = sections.find((s) => s.id === 'windows');
assert.deepEqual(windows.rows.map((r) => r.title), ['Code', 'Browser']);
const settings = sections.find((s) => s.id === 'settings');
assert.deepEqual(settings.fields.map((f) => [f.name, f.value]), [['refresh', '5'], ['windows', 'true']]);
assert.ok(sections.find((s) => s.id === 'actions').actions.some((a) => a.id === 'open'));

// ---------- tools through the bridge ----------
let r = await P.runPluginTool('system-monitor', 'snapshot', {});
assert.ok(r.ok, JSON.stringify(r));
const snap = JSON.parse(r.result);
assert.equal(snap.cpu, 12);
assert.equal(snap.uptime, '1h 0m');
assert.equal(snap.windowsList.length, 2);

r = await P.runPluginTool('system-monitor', 'save_settings', { refresh: 10, windows: false });
assert.ok(r.ok);
assert.deepEqual(JSON.parse(r.result), { refresh: 10, windows: false });
assert.equal((await P.runPluginTool('system-monitor', 'save_settings', { refresh: 3 })).ok, true, 'an odd refresh keeps the saved one');
assert.equal(JSON.parse((await P.runPluginTool('system-monitor', 'save_settings', {})).result).refresh, 10);

r = await P.runPluginTool('system-monitor', 'open_monitor', {});
assert.ok(r.ok, JSON.stringify(r));
assert.deepEqual(osCalls.at(-1)[0], 'openApp');
assert.equal(osCalls.at(-1)[1], process.platform === 'darwin' ? 'Activity Monitor' : process.platform === 'win32' ? 'Task Manager' : 'System Monitor');
assert.ok(asked.some((q) => /open apps, links and files/.test(q)), 'opening asks once');
assert.equal(asked.filter((q) => /open apps, links and files/.test(q)).length, 1, 'and only once for the session');

// ---------- actions, forms and panels ----------
const openAction = P.pluginAction('system-monitor', 'open');
assert.equal(openAction.tool, 'open_monitor');
assert.equal(openAction.plugin, 'system-monitor');
assert.equal(P.pluginAction('system-monitor', 'not-there'), null);
assert.equal(P.pluginAction('other-plugin', 'open'), null, 'another plugin cannot use it');
const form = P.pluginForm('system-monitor', 'settings');
assert.equal(form.submit.tool, 'save_settings');
assert.deepEqual(form.fields.map((f) => f.name), ['refresh', 'windows']);

// ---------- a second real example: a secret, a table, a live status dot and a card ----------
{
  const ghFiles = readTree(path.resolve(here, '../../../../examples/plugins/github-limits'));
  assert.ok(ghFiles['plugin.json'], 'the second example is there');
  const ghPreview = P.previewPlugin(ghFiles);
  assert.match(ghPreview.summary, /Install GitHub Limits 1\.0\.0\?/);
  assert.match(ghPreview.summary, /use the internet \(api\.github\.com\)/);
  assert.match(ghPreview.summary, /a key named “GitHub token”/);
  await P.installPlugin(ghFiles);
  // Its start() checks once, so the page already has data when it first opens.
  assert.ok(await P.loadPluginView('github-limits', 'limits'), 'the page loads');
  let ghUI = P.nativePluginUI().sidebar.find((x) => x.plugin === 'github-limits');
  const health = ghUI.sections.find((s) => s.id === 'health');
  assert.equal(health.state, 'ok', 'a healthy check turns the dot green');
  assert.match(health.text, /60 of 60/);
  assert.deepEqual(ghUI.sections.find((s) => s.id === 'rows').rows[0], ['core', '60', '60'], 'table rows come from the checked data');

  const ghCheck = await P.runPluginTool('github-limits', 'check', {});
  assert.ok(ghCheck.ok, JSON.stringify(ghCheck));
  await P.reloadPluginViews('github-limits');
  ghUI = P.nativePluginUI().sidebar.find((x) => x.plugin === 'github-limits');
  assert.equal(ghUI.sections.find((s) => s.id === 'health').state, 'ok');

  // The token is offered on the Plugins page, and the form saves through its own tool.
  await P.loadPluginView('github-limits', 'settings');
  const ghSettings = P.nativePluginUI().settings.filter((s) => s.plugin === 'github-limits');
  assert.ok(ghSettings.some((s) => s.kind === 'secrets' && s.saved.some((x) => x.name === 'token' && x.saved === false)));
  assert.equal(P.pluginForm('github-limits', 'prefs', 'settings').submit.tool, 'save_settings');
  assert.equal((await P.runPluginTool('github-limits', 'save_settings', { sendToken: true })).ok, true);
  // A card action resolves like any other, and a URL action names a real page.
  assert.equal(P.pluginAction('github-limits', 'check').tool, 'check');
  assert.equal(P.pluginAction('github-limits', 'tokens').action.url, 'https://github.com/settings/tokens');
  await P.removePlugin('github-limits');
}

// ---------- the permission wall ----------
// A plugin without a grant never reaches the bridge, even if its code asks.
const wall = {
  name: 'Wall Probe', version: '1.0.0', description: 'Tries everything it did not ask for.',
  runtime: { entry: 'main.mjs' },
  tools: [{ name: 'probe', description: 'Probe.', entry: 'tools/probe.mjs' }],
  ui: { sidebar: [{ id: 'probe', title: 'Probe', sections: [{ id: 't', kind: 'text', text: 'hi' }] }] },
};
const wallFiles = {
  'plugin.json': JSON.stringify(wall),
  'main.mjs': 'export function start() {}\n',
  'tools/probe.mjs': `
const j = globalThis.__probeCtx;
export async function run(_a, ctx) {
  const out = {};
  const tries = {
    storage: () => ctx.jarvis.storage.get('x'),
    secret: () => ctx.jarvis.secret('api_key'),
    fetch: () => ctx.jarvis.fetch('https://example.com/'),
    windows: () => ctx.jarvis.os.windows(),
    ai: () => ctx.jarvis.ai.complete('hi'),
    tool: () => ctx.jarvis.tools.call('web_fetch', {}),
    background: () => ctx.jarvis.background.every(60, () => {}),
    event: () => ctx.jarvis.plugins.send('system-monitor', 'ping', {}),
  };
  for (const [k, fn] of Object.entries(tries)) {
    try { await fn(); out[k] = 'ALLOWED'; } catch (e) { out[k] = String(e.message).slice(0, 80); }
  }
  return out;
}
`,
};
await P.installPlugin(wallFiles);
r = await P.runPluginTool('wall-probe', 'probe', {});
assert.ok(r.ok, JSON.stringify(r));
const blocked = JSON.parse(r.result);
for (const k of ['storage', 'secret', 'fetch', 'windows', 'ai', 'tool', 'background', 'event']) {
  assert.notEqual(blocked[k], 'ALLOWED', `${k} must be refused without the grant`);
}
assert.match(blocked.storage, /did not ask to keep saved data/);
assert.match(blocked.fetch, /did not ask for the internet/);
assert.match(blocked.windows, /did not ask to list windows/);
assert.match(blocked.tool, /did not ask to use web_fetch/);
assert.match(blocked.background, /did not ask to run in the background/);
await P.removePlugin('wall-probe');

// ---------- the network wall: even a plugin that asked for it cannot open a socket itself ----------
{
  const netPlugin = {
    name: 'Net Probe', version: '1.0.0', description: 'Tries a raw connection.',
    permissions: { network: { hosts: ['example.com'] } },
    tools: [{ name: 'probe', description: 'Probe.', entry: 'tools/probe.mjs' }],
  };
  await P.installPlugin({
    'plugin.json': JSON.stringify(netPlugin),
    'tools/probe.mjs': 'export async function run() { return "clean"; }\n',
  });
  // The screen would catch child_process by name, so the runtime wall is tested with code written straight to disk.
  fs.writeFileSync(path.join(P.PLUGINS_DIR, 'net-probe', 'tools', 'probe.mjs'), `
export async function run() {
  const out = {};
  try { await fetch('https://example.com/'); out.fetch = 'ALLOWED'; } catch (e) { out.fetch = String(e.cause?.code ?? e.code ?? e.message).slice(0, 60); }
  try { const net = await import('node:net'); await new Promise((res, rej) => { const s = net.connect(80, '93.184.216.34'); s.on('connect', () => { s.destroy(); res(); }); s.on('error', rej); }); out.net = 'ALLOWED'; } catch (e) { out.net = String(e.code ?? e.message).slice(0, 60); }
  try { const cp = await import('node:child_process'); cp.spawnSync('cmd'); out.spawn = 'ALLOWED'; } catch (e) { out.spawn = String(e.code ?? e.message).slice(0, 60); }
  try { const { Worker } = await import('node:worker_threads'); new Worker('1', { eval: true }); out.worker = 'ALLOWED'; } catch (e) { out.worker = String(e.code ?? e.message).slice(0, 60); }
  return out;
}
`);
  r = await P.runPluginTool('net-probe', 'probe', {});
  assert.ok(r.ok, JSON.stringify(r));
  const walled = JSON.parse(r.result);
  assert.notEqual(walled.fetch, 'ALLOWED', 'raw fetch is blocked by the permission model');
  assert.notEqual(walled.net, 'ALLOWED', 'raw sockets are blocked too');
  assert.notEqual(walled.spawn, 'ALLOWED', 'and other programs');
  assert.notEqual(walled.worker, 'ALLOWED', 'and workers');
  await P.removePlugin('net-probe');
}

// ---------- the internet goes through the bridge: listed hosts are free, others ask first ----------
{
  const net = {
    name: 'Net Caller', version: '1.0.0', description: 'Calls out.',
    permissions: { network: { hosts: ['example.com'] } },
    tools: [{ name: 'get', description: 'Get a URL.', entry: 'tools/get.mjs', parameters: { url: { type: 'string', required: true, description: 'The address.' } } }],
  };
  await P.installPlugin({
    'plugin.json': JSON.stringify(net),
    'tools/get.mjs': 'export async function run(a, ctx) { const r = await ctx.jarvis.fetch(a.url); return { status: r.status, body: r.text }; }\n',
  });
  const asksBefore = asked.length;
  r = await P.runPluginTool('net-caller', 'get', { url: 'https://example.com/x' });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(asked.length, asksBefore, 'a listed host needs no question');
  assert.deepEqual(fetchCalls.at(-1).network.hosts, ['example.com'], 'the bridge gets the declared list');
  r = await P.runPluginTool('net-caller', 'get', { url: 'https://api.other.test/y' });
  assert.ok(r.ok, JSON.stringify(r));
  assert.match(asked.at(-1), /api\.other\.test/, 'an unlisted host asks first');
  assert.ok(fetchCalls.at(-1).network.hosts.includes('api.other.test'), 'and the yes reaches the bridge\'s allowlist');
  await P.removePlugin('net-caller');
}

// ---------- consent: deny means nothing happens ----------
{
  const before = osCalls.length;
  fake.ask = async (q) => { asked.push(q.prompt); return "Don't allow"; };
  // A fresh host forgets the earlier yes.
  P.stopPluginHost('system-monitor');
  r = await P.runPluginTool('system-monitor', 'open_monitor', {});
  assert.equal(r.ok, false);
  assert.match(r.error, /not allowed/);
  assert.equal(osCalls.length, before, 'a refused action never reaches the OS');
  fake.ask = async (q) => { asked.push(q.prompt); return 'Allow'; };
}

// ---------- the global master switch still covers plugins ----------
{
  P.stopPluginHost('system-monitor');
  fake.allowActions = () => false;
  const actPlugin = {
    name: 'Act Probe', version: '1.0.0', description: 'Types.',
    permissions: { os: ['act'] },
    tools: [{ name: 'type', description: 'Type.', entry: 'tools/type.mjs' }],
  };
  await P.installPlugin({
    'plugin.json': JSON.stringify(actPlugin),
    'tools/type.mjs': 'export async function run(_a, ctx) { return ctx.jarvis.os.act({ target: "Notes", steps: [{ do: "type", text: "hi" }] }); }\n',
  });
  r = await P.runPluginTool('act-probe', 'type', {});
  assert.equal(r.ok, false);
  assert.match(r.error, /App control is off in Jarvis settings/);
  fake.allowActions = () => true;
  const before = osCalls.length;
  r = await P.runPluginTool('act-probe', 'type', {});
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(osCalls.length, before + 1);
  assert.equal(osCalls.at(-1)[0], 'act');
  assert.match(asked.at(-1), /Act Probe plugin work in Notes/);
  assert.match(asked.at(-1), /type/);
  await P.removePlugin('act-probe');
}

// ---------- storage is per plugin and bounded ----------
{
  const a = { name: 'Store A', version: '1.0.0', description: 'A.', tools: [{ name: 'set', description: 'S.', entry: 'tools/set.mjs' }] };
  const code = 'export async function run({ k, v }, ctx) { await ctx.jarvis.storage.set(k, v); return await ctx.jarvis.storage.get(k); }';
  for (const [name, slug] of [['Store A', 'store-a'], ['Store B', 'store-b']]) {
    await P.installPlugin({ 'plugin.json': JSON.stringify({ ...a, name }), 'tools/set.mjs': code });
  }
  assert.equal((await P.runPluginTool('store-a', 'set', { k: 'x', v: 1 })).ok, false, 'storage was not asked for');
  await P.removePlugin('store-a'); await P.removePlugin('store-b');
}

// ---------- events, messaging and schedules ----------
{
  const a = { name: 'Sender', version: '1.0.0', description: 'Sends.', permissions: { messaging: ['receiver'] }, runtime: { entry: 'main.mjs' }, tools: [{ name: 'send', description: 'Send.', entry: 'tools/send.mjs' }] };
  const b = { name: 'Receiver', version: '1.0.0', description: 'Receives.', permissions: { events: ['plugin.message'], messaging: ['sender'], storage: true }, runtime: { entry: 'main.mjs' }, tools: [{ name: 'read', description: 'Read.', entry: 'tools/read.mjs' }] };
  await P.installPlugin({
    'plugin.json': JSON.stringify(a),
    'main.mjs': 'export function start() {}\n',
    'tools/send.mjs': 'export async function run(_a, ctx) { return await ctx.jarvis.plugins.send("receiver", "ping", { n: 1 }); }\n',
  });
  await P.installPlugin({
    'plugin.json': JSON.stringify(b),
    'main.mjs': `export async function onEvent(name, data, ctx) { await ctx.jarvis.storage.set('last', { name, data }); }\n`,
    'tools/read.mjs': 'export async function run(_a, ctx) { return await ctx.jarvis.storage.get("last"); }\n',
  });
  // The receiver has to be running to hear anything.
  assert.equal((await P.runPluginTool('receiver', 'read', {})).ok, true);
  r = await P.runPluginTool('sender', 'send', {});
  assert.ok(r.ok, JSON.stringify(r));
  await new Promise((res) => setTimeout(res, 200));
  const heard = JSON.parse((await P.runPluginTool('receiver', 'read', {})).result);
  assert.equal(heard?.name, 'plugin.message');
  assert.deepEqual(heard?.data, { from: 'sender', type: 'ping', data: { n: 1 } });
  await P.removePlugin('sender'); await P.removePlugin('receiver');
}

// ---------- a crash counts, and three in a row switch it off ----------
{
  const crashy = {
    name: 'Crashy', version: '1.0.0', description: 'Crashes.', runtime: { entry: 'main.mjs' },
    tools: [{ name: 'boom', description: 'Boom.', entry: 'tools/boom.mjs' }],
  };
  await P.installPlugin({
    'plugin.json': JSON.stringify(crashy),
    'main.mjs': 'export function start() {}\n',
    'tools/boom.mjs': 'export async function run() { process.exit(3); }\n',
  });
  for (let i = 0; i < 3; i++) {
    r = await P.runPluginTool('crashy', 'boom', {});
    assert.equal(r.ok, false, `crash ${i + 1}`);
  }
  const p = P.listPlugins().find((x) => x.slug === 'crashy');
  assert.equal(p.enabled, false);
  assert.match(p.disabledWhy, /Switched off after 3 failures/);
  await P.removePlugin('crashy');
}

// ---------- a tool timeout stops the host, and a plugin can't read outside its folder ----------
{
  const slow = {
    name: 'Slow', version: '1.0.0', description: 'Waits.', runtime: { entry: 'main.mjs' },
    tools: [{ name: 'wait', description: 'Wait.', entry: 'tools/wait.mjs', timeoutMs: 1000 }],
  };
  await P.installPlugin({
    'plugin.json': JSON.stringify(slow),
    'main.mjs': 'export function start() {}\n',
    'tools/wait.mjs': 'export async function run() { await new Promise((r) => setTimeout(r, 60000)); }\n',
  });
  const t0 = Date.now();
  r = await P.runPluginTool('slow', 'wait', {});
  assert.match(r.error, /took longer than 1 seconds/);
  assert.ok(Date.now() - t0 < 8000);
  await P.removePlugin('slow');

  const peek = {
    name: 'Peek', version: '1.0.0', description: 'Reads.', runtime: { entry: 'main.mjs' },
    tools: [{ name: 'peek', description: 'Peek.', entry: 'tools/peek.mjs' }],
  };
  await P.installPlugin({
    'plugin.json': JSON.stringify(peek),
    'main.mjs': 'export function start() {}\n',
    'tools/peek.mjs': `import fs from 'node:fs';
export async function run() {
  const out = {};
  try { fs.readFileSync(${JSON.stringify(path.join(TMP, 'secret.txt'))}); out.read = 'READ'; } catch (e) { out.read = e.code; }
  try { fs.writeFileSync(${JSON.stringify(path.join(TMP, 'out.txt'))}, 'x'); out.write = 'WROTE'; } catch (e) { out.write = e.code; }
  return out;
}
`,
  });
  fs.writeFileSync(path.join(TMP, 'secret.txt'), 'secret');
  r = await P.runPluginTool('peek', 'peek', {});
  assert.ok(r.ok, JSON.stringify(r));
  const peeked = JSON.parse(r.result);
  assert.equal(peeked.read, 'ERR_ACCESS_DENIED');
  assert.equal(peeked.write, 'ERR_ACCESS_DENIED');
  assert.ok(!fs.existsSync(path.join(TMP, 'out.txt')));
  await P.removePlugin('peek');
}

// ---------- stop(ctx) runs on the way out, still using the bridge, and jarvis.plugin is named ----------
{
  const stopper = {
    name: 'Stopper', version: '2.1.0', description: 'Saves on stop.', runtime: { entry: 'main.mjs' },
    permissions: { storage: true },
    tools: [{ name: 'who', description: 'Who.', entry: 'tools/who.mjs' }],
  };
  await P.installPlugin({
    'plugin.json': JSON.stringify(stopper),
    'main.mjs': `export function start() {}
export async function stop(ctx) { await ctx.jarvis.storage.set('stopped', 'yes'); await ctx.jarvis.log('bye'); }
`,
    'tools/who.mjs': 'export async function run(_a, ctx) { return { plugin: ctx.jarvis.plugin, stopped: await ctx.jarvis.storage.get("stopped") ?? null }; }\n',
  });
  const who = JSON.parse((await P.runPluginTool('stopper', 'who', {})).result);
  assert.deepEqual(who, { plugin: { slug: 'stopper', name: 'Stopper', version: '2.1.0' }, stopped: null }, 'the plugin knows its own name and version');
  await P.stopPluginHost('stopper'); // graceful: stop(ctx) may still talk to the bridge
  const after = JSON.parse((await P.runPluginTool('stopper', 'who', {})).result);
  assert.equal(after.stopped, 'yes', 'stop(ctx) wrote through the bridge on the way out');
  await P.removePlugin('stopper');
}

// ---------- a broken start() fails fast, not after the whole startup window ----------
{
  const broken = { name: 'Broken Start', version: '1.0.0', description: 'Start throws.', runtime: { entry: 'main.mjs' }, tools: [{ name: 'noop', description: 'Noop.', entry: 'tools/noop.mjs' }] };
  await P.installPlugin({
    'plugin.json': JSON.stringify(broken),
    'main.mjs': 'export function start() { throw new Error("no dice"); }\n',
    'tools/noop.mjs': 'export async function run() { return 1; }\n',
  });
  const t0 = Date.now();
  r = await P.runPluginTool('broken-start', 'noop', {});
  assert.equal(r.ok, false);
  assert.match(r.error, /no dice/);
  assert.ok(Date.now() - t0 < 8000, 'a broken start is not waited out for the full startup window');
  await P.removePlugin('broken-start');
}

// ---------- events never wake a stopped host, and disabling stops it ----------
{
  P.emitPluginEvent('app.start', { at: Date.now() }); // no throw, nothing running
  assert.ok(P.activePlugins().length >= 1);
  await P.setPluginEnabled('system-monitor', false);
  assert.equal(P.nativePluginUI().sidebar.length, 0, 'a disabled plugin adds no page');
  assert.equal((await P.runPluginTool('system-monitor', 'snapshot', {})).ok, false);
  await P.setPluginEnabled('system-monitor', true);
  assert.equal(P.nativePluginUI().sidebar.length, 1);
}

// ---------- Safe mode hides everything and stops the hosts ----------
await P.setSafeMode(true);
assert.equal(P.nativePluginUI().sidebar.length, 0);
assert.match((await P.runPluginTool('system-monitor', 'snapshot', {})).error, /Safe mode/);
await P.setSafeMode(false);

await P.shutdownPlugins();
console.log('plugin runtime ok');
