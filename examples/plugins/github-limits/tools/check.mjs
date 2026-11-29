import { settingsOf } from '../lib/limits.mjs';

/** Reads GitHub's rate limits. network permission covers api.github.com; the token is optional and read only if saved. */
export async function run(_args, ctx) {
  const settings = await settingsOf(ctx);
  let token = null;
  if (settings.sendToken && (await ctx.jarvis.secretSaved('token'))) {
    // A refused key is not a broken plugin: the public check still runs.
    try { token = await ctx.jarvis.secret('token'); } catch { token = null; }
  }
  const res = await ctx.jarvis.fetch('https://api.github.com/rate_limit', {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}.`);
  const data = res.json();
  const core = data?.resources?.core ?? {};
  const resources = Object.entries(data?.resources ?? {}).slice(0, 6).map(([name, r]) => ({
    name,
    remaining: Number(r?.remaining) || 0,
    limit: Number(r?.limit) || 0,
  }));
  await ctx.jarvis.storage.set('last', {
    at: Date.now(),
    limit: Number(core.limit) || 0,
    remaining: Number(core.remaining) || 0,
    resources,
  });
  return { ok: true };
}