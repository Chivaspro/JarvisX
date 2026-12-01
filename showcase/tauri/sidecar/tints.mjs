// The colours Jarvis can take: Appearance → Color, and the set_color tool ("turn red", "switch to serious mode").
// The page draws them (jarvis/tints.js has the five shades of each). Pure: no I/O, so the sidecar and its tests share it.
export const DEFAULT_TINT = 'teal';
export const TINTS = [['teal', 'Teal'], ['red', 'Red'], ['blue', 'Blue'], ['amber', 'Amber'], ['violet', 'Violet'], ['green', 'Green'], ['white', 'White']];
// A mode that has a colour of its own: "switch to serious mode" turns it red.
export const TINT_MODES = { serious: 'red' };
// The colour id for a name ("red", "Red", "switch to serious mode", "make yourself blue"), or null when it's none of them.
export function resolveTint(word) {
  let w = String(word ?? '').trim().toLowerCase();
  w = w.replace(/^please\s+/, '').replace(/^(switch|go|turn|change|set|make)\s+(yourself\s+)?(to\s+)?/, '');
  w = w.replace(/^(to|the|a)\s+/, '').replace(/\s+mode$/, '').replace(/[.!]+$/, '').trim();
  if (TINTS.some(([id]) => id === w)) return w;
  return Object.hasOwn(TINT_MODES, w) ? TINT_MODES[w] : null;
}
