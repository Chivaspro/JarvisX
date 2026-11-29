import { settingsOf } from '../lib/stats.mjs';

/** Saves the form's values, keeping the ones that were not sent. */
export async function run(args, ctx) {
  const current = await settingsOf(ctx);
  const refresh = [5, 10, 30].includes(Number(args?.refresh)) ? Number(args.refresh) : current.refresh;
  const windows = args?.windows == null ? current.windows : args.windows === true || args.windows === 'true';
  const next = { refresh, windows };
  await ctx.jarvis.storage.set('settings', next);
  return next;
}
