import { addSample, sample } from '../lib/stats.mjs';

/** Takes one sample now and keeps the last ten. */
export async function run(_args, ctx) {
  const value = await sample(ctx);
  const history = await addSample(ctx, value);
  return { sample: value, kept: history.length };
}
