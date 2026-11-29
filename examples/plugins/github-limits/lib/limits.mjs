// Shared by the GitHub Limits plugin's tools and its background check. Nothing here opens a connection: the one call
// that does goes through ctx.jarvis.fetch, which the sidecar allows only for the hosts in plugin.json (api.github.com).
export async function settingsOf(ctx) {
  const raw = (await ctx.jarvis.storage.get('settings')) ?? {};
  return { sendToken: raw.sendToken === true };
}

/** The status dot and line for the sidebar: ok, warn (running low) or error (none left). */
export function summaryOf(last) {
  if (!last) return { state: 'warn', summary: 'Not checked yet. Press Check now.' };
  const remaining = Number(last.remaining) || 0, limit = Number(last.limit) || 0;
  const when = last.at ? new Date(last.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'just now';
  const state = remaining <= 0 ? 'error' : remaining < Math.max(1, limit * 0.2) ? 'warn' : 'ok';
  return { state, summary: `${remaining} of ${limit} requests left, checked at ${when}.` };
}