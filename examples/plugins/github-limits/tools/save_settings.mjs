import { settingsOf } from '../lib/limits.mjs';

/** Saves the form. The token itself is saved from the Plugins page, never through a form. */
export async function run(args, ctx) {
  const current = await settingsOf(ctx);
  const sendToken = args?.sendToken == null ? current.sendToken : args.sendToken === true || args.sendToken === 'true';
  const next = { sendToken };
  await ctx.jarvis.storage.set('settings', next);
  return next;
}