/** Opens the computer's own system monitor. Needs permissions.os: ["open_app"] and the user's yes. */
export async function run(_args, ctx) {
  const app = process.platform === 'darwin' ? 'Activity Monitor' : process.platform === 'win32' ? 'Task Manager' : 'System Monitor';
  await ctx.jarvis.os.openApp(app);
  return `Opened ${app}.`;
}
