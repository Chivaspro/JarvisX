// Shared by the System Monitor's tools and its background loop. Nothing here touches the network or the file system:
// every reading comes from jarvis.os.info() and every setting lives in the plugin's own storage.
const HISTORY = 10;

export function percent(used, total) {
  if (!total) return 0;
  return Math.round((used / total) * 100);
}

export function uptimeWords(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const d = Math.floor(s / 86_400), h = Math.floor((s % 86_400) / 3_600), m = Math.floor((s % 3_600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}

/** One sample: { at, cpu, memory, load, uptime, front }. */
export async function sample(ctx) {
  const info = await ctx.jarvis.os.info();
  return {
    at: Date.now(),
    cpu: Number(info.cpu) || 0,
    memory: Number(info.memory) || 0,
    load: Number(info.load) || 0,
    uptime: Number(info.uptime) || 0,
    front: String(info.front ?? '').slice(0, 60),
  };
}

export async function addSample(ctx, value) {
  const history = (await ctx.jarvis.storage.get('history')) ?? [];
  const next = [...(Array.isArray(history) ? history : []), value].slice(-HISTORY);
  await ctx.jarvis.storage.set('history', next);
  return next;
}

export async function settingsOf(ctx) {
  const raw = (await ctx.jarvis.storage.get('settings')) ?? {};
  const refresh = [5, 10, 30].includes(Number(raw.refresh)) ? Number(raw.refresh) : 5;
  return { refresh, windows: raw.windows !== false };
}
