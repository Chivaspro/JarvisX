// Plugin hosts: one long-lived Node process per plugin, started when it is first needed and stopped when it has been
// idle for a while. The process is the isolation boundary: Node's permission model gives it read access to its own
// folder and nothing else (no writes, no other programs, no workers, no network at all), a minimal environment and a
// memory cap. Everything it wants from Jarvis — secrets, storage, the network, tools, the OS, the model — is a request
// over a pipe to this sidecar, which checks the plugin's manifest before doing anything.
//
// This file is only the plumbing: spawn, framing, timeouts, crash handling and idle shutdown. What each request is
// allowed to do lives in plugins.mjs and the modules it calls.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const HOST_SCRIPT = path.join(HERE, 'plugin-host.mjs');

// A line longer than this is a broken protocol, not a result: stop reading and fail the host.
const MAX_LINE = 1_500_000;
// Requests from the plugin that the sidecar answers itself (it may ask the user first, and the user may take their time).
const HANDLER_TIMEOUT = {
  fetch: 300_000,
  'os.act': 300_000, 'os.windows': 120_000, 'os.readWindow': 120_000, 'os.screenshot': 120_000,
  'os.openApp': 120_000, 'os.openUrl': 120_000, 'os.openFile': 120_000,
  'secret.get': 300_000,
  'ai.complete': 180_000,
  'tools.call': 180_000,
  default: 30_000,
};

const now = () => Date.now();

/** A promise that rejects after `ms`, with its timer cleared and unref'd so it never holds the process open. */
function withTimeout(promise, ms, message) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
    timer.unref?.();
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

/**
 * createPluginHosts({ handler, onCrash, log }) → { call, tool, stop, stopAll, running, idle }.
 * `handler(slug, manifest, method, params)` answers a plugin's request and may throw to refuse it.
 * `onCrash(slug, message)` is called when a host dies without being asked to.
 */
export function createPluginHosts({
  handler,
  onCrash = () => {},
  log = () => {},
  idleMs = 5 * 60_000,
  startupMs = 20_000,
  memoryMb = 128,
  nodePath = process.execPath,
  hostScript = HOST_SCRIPT,
} = {}) {
  const hosts = new Map(); // slug → host
  let sweeper = null;

  function write(host, msg) {
    if (!host.alive || !host.child.stdin.writable) return false;
    try {
      host.child.stdin.write(`${JSON.stringify(msg)}\n`);
      return true;
    } catch {
      return false;
    }
  }

  function fail(host, error) {
    if (!host.alive) return;
    host.alive = false;
    clearTimeout(host.startTimer);
    // A host that never became ready fails its startup at once, not after the whole startup window.
    host.readyReject?.(error);
    for (const [, p] of host.pending) { clearTimeout(p.timer); p.reject(error); }
    host.pending.clear();
    hosts.delete(host.slug);
    try { host.child.kill('SIGKILL'); } catch { /* already gone */ }
  }

  function settle(host, msg) {
    const p = host.pending.get(msg.id);
    if (!p) return;
    host.pending.delete(msg.id);
    clearTimeout(p.timer);
    if (msg.ok) p.resolve(msg.result ?? null);
    else p.reject(new Error(String(msg.error ?? 'The plugin call failed.').slice(0, 500)));
  }

  async function fromPlugin(host, msg) {
    const method = String(msg.method ?? '');
    let result;
    try {
      if (typeof handler !== 'function') throw new Error('Jarvis is not ready for plugins yet.');
      const timeout = HANDLER_TIMEOUT[method] ?? HANDLER_TIMEOUT[method.split('.')[0]] ?? HANDLER_TIMEOUT.default;
      result = await withTimeout(Promise.resolve(handler(host.slug, host.manifest, method, msg.params ?? {})), timeout, `${method} took too long.`);
    } catch (e) {
      write(host, { id: msg.id, ok: false, error: String(e?.message ?? e).slice(0, 500) });
      return;
    }
    write(host, { id: msg.id, ok: true, result: result === undefined ? null : result });
  }

  function onLine(host, line) {
    if (!line) return;
    let msg;
    try { msg = JSON.parse(line); } catch { log('plugin_protocol', { slug: host.slug, line: line.slice(0, 120) }); return; }
    if (msg.ready === true) {
      clearTimeout(host.startTimer);
      host.readyResolve?.();
      return;
    }
    if (msg.fatal) {
      host.fatal = String(msg.fatal).slice(0, 300);
      // A broken start() should fail now, not after the startup timeout.
      host.readyReject?.(new Error(host.fatal));
      return;
    }
    if (msg.id != null && msg.method) { fromPlugin(host, msg); return; }
    if (msg.id != null && ('ok' in msg)) { settle(host, msg); return; }
  }

  function start(slug, spec) {
    const existing = hosts.get(slug);
    if (existing?.alive) return existing;
    const dir = path.resolve(spec.dir);
    const entry = spec.entry ? path.resolve(dir, spec.entry) : '';
    if (entry && !entry.startsWith(dir + path.sep)) throw new Error('That entry is outside its plugin.');
    const toolEntries = {};
    for (const [name, rel] of Object.entries(spec.tools ?? {})) {
      const full = path.resolve(dir, rel);
      if (full.startsWith(dir + path.sep)) toolEntries[name] = full;
    }
    const args = [
      '--permission',
      `--allow-fs-read=${dir}`,
      `--allow-fs-read=${path.resolve(hostScript)}`,
      `--max-old-space-size=${memoryMb}`,
      '--no-warnings',
      path.resolve(hostScript),
      entry,
      JSON.stringify(toolEntries),
      JSON.stringify({ slug, name: spec.manifest?.name ?? slug, version: spec.manifest?.version ?? '' }),
    ];
    const child = spawn(nodePath, args, {
      cwd: dir,
      // A scrubbed environment: the plugin can only read what permissions.env names, through the bridge.
      env: {
        PATH: '', HOME: dir, USERPROFILE: dir, TMPDIR: dir, TMP: dir, TEMP: dir,
        ...(process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot ?? '', WINDIR: process.env.WINDIR ?? '' } : {}),
        JARVIS_PLUGIN: slug, JARVIS_HOST: '1',
      },
      stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const host = {
      slug, child, manifest: spec.manifest, dir, alive: true, stopping: false,
      buffer: '', out: '', err: '', nextId: 1, pending: new Map(), lastUsed: now(),
      keepAlive: !!spec.manifest?.permissions?.background, fatal: '',
      ready: null, readyResolve: null, readyReject: null, startTimer: null,
    };
    host.ready = new Promise((resolve, reject) => { host.readyResolve = resolve; host.readyReject = reject; });
    // ensure() attaches its own handler; this only keeps a rejection from becoming unhandled if startup is abandoned early.
    host.ready.catch(() => {});
    hosts.set(slug, host);
    host.startTimer = setTimeout(() => {
      host.fatal = 'The plugin did not start in time.';
      fail(host, new Error('The plugin did not start in time.'));
    }, startupMs);

    child.stdio[3].setEncoding('utf8');
    child.stdio[3].on('data', (chunk) => {
      host.buffer += chunk;
      if (host.buffer.length > MAX_LINE && !host.buffer.includes('\n')) {
        fail(host, new Error('The plugin sent a message that was too big.'));
        return;
      }
      let at;
      while ((at = host.buffer.indexOf('\n')) >= 0) {
        const line = host.buffer.slice(0, at).trim();
        host.buffer = host.buffer.slice(at + 1);
        onLine(host, line);
      }
    });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (d) => { if (host.out.length < 4000) host.out += d; });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (d) => { if (host.err.length < 4000) host.err += d; });
    child.stdin.on('error', () => {});
    child.on('error', (e) => {
      host.fatal = String(e?.message ?? e);
      fail(host, new Error(`Couldn't start the plugin: ${host.fatal}`));
    });
    child.on('close', (code) => {
      const wasAlive = host.alive;
      host.alive = false;
      clearTimeout(host.startTimer);
      if (hosts.get(slug) === host) hosts.delete(slug);
      const hadPending = host.pending.size > 0;
      for (const [, p] of host.pending) { clearTimeout(p.timer); p.reject(new Error('The plugin stopped.')); }
      host.pending.clear();
      if (!wasAlive || host.stopping) return;
      const why = host.fatal || (host.err.trim() ? host.err.trim().split('\n').at(-1) : `exit ${code}`);
      log('plugin_host_exit', { slug, code, why: String(why).slice(0, 200) });
      // A call that was waiting counts its own failure; a crash with nothing waiting (background work) is counted here.
      if (!hadPending) onCrash(slug, String(why).slice(0, 300));
    });
    return host;
  }

  function request(host, method, params, timeoutMs) {
    return new Promise((resolve, reject) => {
      if (!host.alive) return reject(new Error('The plugin is not running.'));
      const id = host.nextId++;
      const timer = setTimeout(() => {
        host.pending.delete(id);
        reject(new Error(`${method} took longer than ${Math.round(timeoutMs / 1000)} seconds.`));
        // A tool that blew its time limit may still be running: the host is no use any more.
        if (method === 'tool') fail(host, new Error(`${method} took too long.`));
      }, timeoutMs);
      host.pending.set(id, { resolve, reject, timer });
      host.lastUsed = now();
      if (!write(host, { id, method, params })) {
        clearTimeout(timer);
        host.pending.delete(id);
        reject(new Error('The plugin is not running.'));
      }
    });
  }

  async function ensure(slug, spec) {
    let host = hosts.get(slug);
    if (!host?.alive) host = start(slug, spec);
    if (spec.manifest?.permissions?.background) host.keepAlive = true;
    if (host.fatal) throw new Error(host.fatal);
    await withTimeout(host.ready, startupMs, 'The plugin did not start in time.');
    if (!host.alive) throw new Error('The plugin stopped while starting.');
    return host;
  }

  return {
    /** Starts the host if needed, then runs one exported tool in it. */
    async tool(slug, spec, name, args, { timeoutMs = 30_000 } = {}) {
      const host = await ensure(slug, spec);
      return request(host, 'tool', { name, args }, timeoutMs);
    },
    /** Starts the host if needed, then calls a method the plugin's runtime entry exports (event, ui, …). */
    async call(slug, spec, method, params, { timeoutMs = 30_000 } = {}) {
      const host = await ensure(slug, spec);
      return request(host, method, params, timeoutMs);
    },
    /** Sends a notification to a running host; false when it isn't running (events never start a host). */
    notify(slug, method, params) {
      const host = hosts.get(slug);
      if (!host?.alive) return false;
      return write(host, { method, params, notification: true });
    },
    stop(slug) {
      const host = hosts.get(slug);
      if (!host) return Promise.resolve(false);
      host.stopping = true;
      hosts.delete(slug);
      clearTimeout(host.startTimer);
      for (const [, p] of host.pending) { clearTimeout(p.timer); p.reject(new Error('The plugin was stopped.')); }
      host.pending.clear();
      // Ask the plugin to run stop(ctx) and exit on its own, so it can still use the bridge while it does; a plugin that
      // lingers is killed. Either way the host is gone within a moment.
      const closed = new Promise((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(true); } };
        host.child.once('close', finish);
        const t = setTimeout(() => { try { host.child.kill('SIGKILL'); } catch { /* already gone */ } finish(); }, 2000);
        t.unref?.();
      });
      try {
        if (host.child.stdin.writable) host.child.stdin.write(`${JSON.stringify({ method: 'stop' })}\n`);
      } catch { /* it may already be gone */ }
      return closed;
    },
    stopAll() { for (const slug of [...hosts.keys()]) this.stop(slug); },
    running: () => [...hosts.keys()],
    /** Stops hosts nobody has used for a while, unless they asked to run in the background. */
    sweep() {
      for (const [slug, host] of hosts) {
        if (host.keepAlive) continue;
        if (host.pending.size) continue;
        if (now() - host.lastUsed < idleMs) continue;
        log('plugin_idle_stop', { slug, idleMs });
        this.stop(slug);
      }
    },
    startSweeper() {
      if (sweeper) return;
      sweeper = setInterval(() => this.sweep(), 30_000);
      sweeper.unref?.();
    },
    stopSweeper() { if (sweeper) clearInterval(sweeper); sweeper = null; },
  };
}
