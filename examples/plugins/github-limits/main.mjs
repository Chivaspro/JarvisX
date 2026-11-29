// The GitHub Limits plugin's long-lived part: a check every ten minutes while Jarvis runs, and one when it starts.
// The network call is ctx.jarvis.fetch, so only api.github.com is reachable; no socket is opened here.
import { run as check } from './tools/check.mjs';

export async function start(ctx) {
  // background.every is gated by permissions.background; the schedule in plugin.json also runs the tool.
  await ctx.jarvis.background.every(600, async () => { await check({}, ctx); });
  await check({}, ctx).catch(() => {});
}

export async function onEvent(name, data, ctx) {
  if (name === 'app.start') await check({}, ctx).catch(() => {});
}