import { settingsOf, summaryOf } from '../lib/limits.mjs';

/** The sidebar page's data: the latest limits, or a friendly empty state before the first check. */
export async function run(_args, ctx) {
  const settings = await settingsOf(ctx);
  const last = (await ctx.jarvis.storage.get('last')) ?? null;
  const { state, summary } = summaryOf(last);
  const limit = Number(last?.limit) || 0;
  const remaining = Number(last?.remaining) || 0;
  const rows = (Array.isArray(last?.resources) ? last.resources : []).map((r) => [
    String(r?.name ?? '').slice(0, 24),
    String(Number(r?.remaining) || 0),
    String(Number(r?.limit) || 0),
  ]);
  return {
    state,
    summary,
    limit: last ? String(limit) : '—',
    remaining: last ? String(remaining) : '—',
    used: last ? String(Math.max(0, limit - remaining)) : '—',
    rows,
    sendToken: String(settings.sendToken),
  };
}