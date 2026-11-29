// One plugin's long-lived process. Started by plugins.mjs under Node's permission model: it can read its own folder
// and nothing else, cannot write, start programs, use workers or open a network connection. Its only way out is the
// bridge: a request over fd 3 (answers come back on stdin) that the sidecar checks against the plugin's permissions.
//
// Nothing here trusts the plugin. The sidecar decides every secret, host, tool and OS action; this file only carries
// the request and the answer.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const entryPath = process.argv[2];
let toolEntries = {};
try { toolEntries = JSON.parse(process.argv[3] || '{}'); } catch { toolEntries = {}; }
let meta = {};
try { meta = JSON.parse(process.argv[4] || '{}'); } catch { meta = {}; }
const slug = String(meta.slug ?? process.env.JARVIS_PLUGIN ?? '');

let nextId = 1;
const pending = new Map();
let dead = false;
let mod = null;
const timers = new Set();

function send(msg) {
  const line = `${JSON.stringify(msg)}\n`;
  for (let i = 0; i < 40; i++) {
    try { fs.writeSync(3, line); return true; }
    catch (e) {
      if (e?.code === 'EAGAIN') { const until = Date.now() + 2; while (Date.now() < until) { /* pipe full: wait a moment */ } continue; }
      return false;
    }
  }
  return false;
}

function request(method, params) {
  if (dead) return Promise.reject(new Error('Jarvis is not available.'));
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    if (!send({ id, method, params })) { pending.delete(id); reject(new Error('Jarvis is not available.')); }
  });
}

const str = (v, n) => String(v ?? '').slice(0, n);

// ---------- what a plugin can reach ----------
const jarvis = Object.freeze({
  version: 2,
  plugin: Object.freeze({ slug, name: String(meta.name ?? slug), version: String(meta.version ?? '') }),
  log: (message) => request('log', { message: str(message, 4000) }).then(() => true, () => false),
  note: (text) => request('note', { text: str(text, 400) }).then(() => true, () => false),
  secret: (name) => request('secret.get', { name: str(name, 40) }),
  secretSaved: (name) => request('secret.has', { name: str(name, 40) }),
  env: (name) => request('env.get', { name: str(name, 64) }),
  storage: Object.freeze({
    get: (key) => request('storage.get', { key: str(key, 60) }),
    set: (key, value) => request('storage.set', { key: str(key, 60), value }),
    delete: (key) => request('storage.delete', { key: str(key, 60) }),
    list: () => request('storage.list', {}),
  }),
  fetch: async (url, options = {}) => {
    const r = await request('fetch', {
      url: str(url, 2000),
      method: str(options.method ?? 'GET', 8).toUpperCase(),
      headers: options.headers ?? {},
      body: typeof options.body === 'string' ? str(options.body, 200_000) : undefined,
    });
    return {
      status: r.status,
      ok: r.status >= 200 && r.status < 300,
      headers: r.headers ?? {},
      text: r.body ?? '',
      json: () => JSON.parse(r.body ?? 'null'),
    };
  },
  tools: Object.freeze({
    call: (name, args) => request('tools.call', { name: str(name, 40), args: args ?? {} }),
    list: () => request('tools.list', {}),
  }),
  os: Object.freeze({
    info: () => request('os.info', {}),
    windows: () => request('os.windows', {}),
    readWindow: (target) => request('os.readWindow', { target: str(target ?? 'front', 80) }),
    screenshot: (target) => request('os.screenshot', { target: str(target ?? 'front', 80) }),
    openApp: (name) => request('os.openApp', { name: str(name, 80) }),
    openUrl: (url) => request('os.openUrl', { url: str(url, 2000) }),
    openFile: (file) => request('os.openFile', { path: str(file, 1000) }),
    act: (plan) => request('os.act', { target: str(plan?.target ?? 'front', 80), steps: Array.isArray(plan?.steps) ? plan.steps.slice(0, 40) : [] }),
  }),
  ai: Object.freeze({
    complete: (prompt, options = {}) => request('ai.complete', { prompt: str(prompt, 20_000), system: str(options.system ?? '', 4000), maxTokens: Number(options.maxTokens) || 0 }),
  }),
  plugins: Object.freeze({
    send: (to, type, data) => request('plugins.send', { to: str(to, 40), type: str(type, 60), data }),
  }),
  ui: Object.freeze({
    refresh: () => request('ui.refresh', {}).then(() => true, () => false),
    note: (text) => request('note', { text: str(text, 400) }).then(() => true, () => false),
  }),
  background: Object.freeze({
    every: async (seconds, fn) => {
      const s = Number(seconds);
      if (!Number.isFinite(s) || s < 1 || s > 86_400) throw new Error('every needs a number of seconds from 1 to 86400.');
      if (typeof fn !== 'function') throw new Error('every needs a function.');
      await request('background.allow', { seconds: s });
      const t = setInterval(() => { Promise.resolve().then(fn).catch((e) => console.error(`[background] ${e?.message ?? e}`)); }, s * 1000);
      timers.add(t);
      return { stop: () => { clearInterval(t); timers.delete(t); } };
    },
    after: async (seconds, fn) => {
      const s = Number(seconds);
      if (!Number.isFinite(s) || s < 1 || s > 86_400) throw new Error('after needs a number of seconds from 1 to 86400.');
      if (typeof fn !== 'function') throw new Error('after needs a function.');
      await request('background.allow', { seconds: s });
      const t = setTimeout(() => { timers.delete(t); Promise.resolve().then(fn).catch((e) => console.error(`[background] ${e?.message ?? e}`)); }, s * 1000);
      timers.add(t);
      return { cancel: () => { clearTimeout(t); timers.delete(t); } };
    },
  }),
});

const ctx = Object.freeze({
  jarvis,
  plugin: jarvis.plugin,
  log: (m) => jarvis.log(m),
  note: (t) => jarvis.note(t),
});

// ---------- running the plugin ----------
async function load(file) {
  return import(pathToFileURL(file).href);
}

async function reply(id, work) {
  let out;
  try { out = await work(); }
  catch (e) {
    send({ id, ok: false, error: String(e?.message ?? e).slice(0, 500) });
    return;
  }
  try {
    const text = JSON.stringify(out === undefined ? null : out);
    if (text.length > 1_200_000) { send({ id, ok: false, error: 'The result is too big (over 1.2 MB).' }); return; }
    send({ id, ok: true, result: JSON.parse(text) });
  } catch {
    send({ id, ok: false, error: 'The result is not plain data Jarvis can read.' });
  }
}

async function runTool(msg) {
  const name = String(msg.params?.name ?? '');
  const file = toolEntries[name];
  if (!file) { send({ id: msg.id, ok: false, error: `There is no tool called ${name}.` }); return; }
  await reply(msg.id, async () => {
    const m = await load(file);
    const fn = typeof m.run === 'function' ? m.run : m.default;
    if (typeof fn !== 'function') throw new Error(`${name} must export a run(args, ctx) function.`);
    return fn(msg.params?.args ?? {}, ctx);
  });
}

async function runEvent(msg) {
  if (!mod) return;
  const name = String(msg.params?.name ?? '');
  const data = msg.params?.data ?? {};
  try {
    if (typeof mod.onEvent === 'function') await mod.onEvent(name, data, ctx);
    if (typeof mod[`on${name.replace(/(^|[-_.])(\w)/g, (_, __, c) => c.toUpperCase())}`] === 'function') {
      await mod[`on${name.replace(/(^|[-_.])(\w)/g, (_, __, c) => c.toUpperCase())}`](data, ctx);
    }
  } catch (e) { console.error(`[event ${name}] ${e?.message ?? e}`); }
  if (msg.id != null) send({ id: msg.id, ok: true, result: null });
}

async function runUi(msg) {
  if (!mod) { send({ id: msg.id, ok: false, error: 'No runtime entry is loaded.' }); return; }
  await reply(msg.id, async () => (typeof mod.ui === 'function' ? mod.ui(ctx) : null));
}

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  for (const t of timers) { clearInterval(t); clearTimeout(t); }
  timers.clear();
  try {
    // stop(ctx) may still use the bridge (a last log line, saving where it got to): give it a moment, then end.
    if (typeof mod?.stop === 'function') {
      await Promise.race([Promise.resolve().then(() => mod.stop(ctx)), new Promise((r) => setTimeout(r, 1500))]);
    }
  } catch (e) { console.error(`[stop] ${e?.message ?? e}`); }
  dead = true;
  process.exit(0);
}

function onMessage(line) {
  if (!line) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  if (msg.id != null && ('ok' in msg)) {
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.ok) p.resolve(msg.result ?? null);
    else p.reject(new Error(String(msg.error ?? 'That was refused.').slice(0, 500)));
    return;
  }
  // While stopping, answers to stop(ctx)'s own requests still arrive above; nothing new starts.
  if (stopping) return;
  if (msg.method === 'tool') { runTool(msg); return; }
  if (msg.method === 'event') { runEvent(msg); return; }
  if (msg.method === 'ui') { runUi(msg); return; }
  if (msg.method === 'stop') { shutdown(); return; }
}

process.stdin.setEncoding('utf8');
let buffer = '';
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  let at;
  while ((at = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, at).trim();
    buffer = buffer.slice(at + 1);
    onMessage(line);
  }
});
process.stdin.on('end', () => shutdown());

process.on('uncaughtException', (e) => console.error(`[uncaught] ${e?.stack ?? e}`));
process.on('unhandledRejection', (e) => console.error(`[unhandled] ${e?.stack ?? e}`));

// ---------- start ----------
try {
  if (entryPath) {
    mod = await load(entryPath);
    if (typeof mod.start === 'function') await mod.start(ctx);
  }
  send({ ready: true });
} catch (e) {
  send({ fatal: String(e?.message ?? e).slice(0, 300) });
  process.exit(1);
}
