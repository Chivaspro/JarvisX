// The System Monitor's long-lived part: a sample every minute while Jarvis runs, and one when Jarvis starts.
// `ctx.jarvis` is the only way out: this file cannot read files, start programs or open a connection.
import { run as sample } from './tools/sample.mjs';

export async function start(ctx) {
  // A minute apart, even when the sidebar page is closed. background.every is gated by permissions.background.
  await ctx.jarvis.background.every(60, async () => { await sample({}, ctx); });
  await sample({}, ctx).catch(() => {});
}

export async function onEvent(name, data, ctx) {
  if (name === 'app.start') await sample({}, ctx).catch(() => {});
}
