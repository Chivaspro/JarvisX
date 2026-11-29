import { sample, settingsOf, uptimeWords } from '../lib/stats.mjs';

/** Everything the sidebar page shows, in one plain object. */
export async function run(_args, ctx) {
  const settings = await settingsOf(ctx);
  const now = await sample(ctx);
  const history = (await ctx.jarvis.storage.get('history')) ?? [];
  let windows = [];
  if (settings.windows) {
    try {
      windows = await ctx.jarvis.os.windows();
    } catch {
      windows = [];
    }
  }
  return {
    cpu: now.cpu,
    memory: now.memory,
    load: now.load,
    uptime: uptimeWords(now.uptime),
    front: now.front || '—',
    refresh: String(settings.refresh),
    windows: String(settings.windows),
    history: (Array.isArray(history) ? history : []).slice(-10).map((s) => ({
      time: new Date(Number(s.at) || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      cpu: Number(s.cpu) || 0,
      memory: Number(s.memory) || 0,
      load: Number(s.load) || 0,
    })),
    windowsList: windows.slice(0, 12).map((w) => ({ app: String(w.app ?? '').slice(0, 40), title: String(w.title ?? '').slice(0, 80) })),
  };
}
