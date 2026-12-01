// The languages Jarvis answers in (General → Language). The setting is a list: [] is Automatic (answer in the language
// they speak, as before); one language means answer only in it; several mean answer in whichever of them they speak,
// and in the first one picked when they speak another. Kept free of imports so the rules can be tested on their own.
//
// The catalogue is the set Gemini Live 3.x hears and speaks (Google's Live API languages list, Nov 2026); the panel's
// dropdown is built from it, sent in the state, so the two can't drift apart. `classic` says whether the on-device
// speech model used by Classic voice on Windows and Linux (NVIDIA Parakeet TDT 0.6B v3) hears the language: it covers
// 25 European languages, so Classic can't hear the rest and the General page says so.

// [code, name, classic]
export const LANGUAGES = [
  ['en', 'English', true],
  ['tl', 'Filipino (Tagalog)', false],
  ['ceb', 'Cebuano', false],
  ['zh', 'Chinese (Mandarin)', false],
  ['es', 'Spanish', true],
  ['fr', 'French', true],
  ['de', 'German', true],
  ['it', 'Italian', true],
  ['pt', 'Portuguese', true],
  ['nl', 'Dutch', true],
  ['pl', 'Polish', true],
  ['ro', 'Romanian', true],
  ['uk', 'Ukrainian', true],
  ['ru', 'Russian', true],
  ['ja', 'Japanese', false],
  ['ko', 'Korean', false],
  ['id', 'Indonesian', false],
  ['ms', 'Malay', false],
  ['jv', 'Javanese', false],
  ['vi', 'Vietnamese', false],
  ['th', 'Thai', false],
  ['hi', 'Hindi', false],
  ['bn', 'Bengali', false],
  ['ta', 'Tamil', false],
  ['te', 'Telugu', false],
  ['ar', 'Arabic', false],
  ['tr', 'Turkish', false],
];
export const LANG_CODES = LANGUAGES.map(([code]) => code);
export const LANG_CATALOG = LANGUAGES.map(([code, name, classic]) => ({ code, name, classic }));
const BY_CODE = new Map(LANG_CATALOG.map((l) => [l.code, l]));

export const languageName = (code) => BY_CODE.get(code)?.name ?? String(code);

/** Known codes only, each once, in the order picked. Anything else is dropped. */
export function normalizeLangs(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const c of list) if (BY_CODE.has(c) && !out.includes(c)) out.push(c);
  return out;
}

/**
 * The chosen languages from config. The list is `replyLangs`. Earlier builds kept one value, `replyLang` ('en', 'tl'
 * or 'auto'), which still loads as a one-language list.
 */
export function replyLangsOf(config) {
  if (Array.isArray(config?.replyLangs)) return normalizeLangs(config.replyLangs);
  if (config?.replyLang && config.replyLang !== 'auto') return normalizeLangs([config.replyLang]);
  return [];
}

/** True when a language is chosen (not Automatic). */
export const hasReplyLangs = (list) => normalizeLangs(list).length > 0;

const joinOr = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`);

/**
 * The prompt paragraph for the chosen languages ('' for Automatic, which keeps the prompt as it was). Begins with a
 * blank line so it joins the prompt cleanly. It replaces the "reply in the language they're speaking" line for Live.
 */
export function replyLanguageBlock(list) {
  const picked = normalizeLangs(list);
  if (!picked.length) return '';
  const names = picked.map(languageName);
  const first = names[0];
  const rule = picked.length === 1
    ? `Language: answer only in ${first}, every time. If they talk to you in another language (Taglish and mixes included), understand them fully, then answer in ${first}. Never switch to any other language, even for one word, unless they explicitly ask you to translate something or to speak it.`
    : `Language: answer only in ${joinOr(names)}, every time. If they speak one of those, answer in that same language, and understand every language they speak. If they speak another language, answer in ${first}, the first one you picked. Never answer in any other language, even for one word, unless they explicitly ask you to translate something or to speak it.`;
  const tagalog = picked.includes('tl')
    ? ' When you answer in Tagalog, write natural, everyday Tagalog; keep an English word only where Filipinos naturally use it in Tagalog speech (like "okay", "app" or "phone").'
    : '';
  return `\n\n${rule}${tagalog}`;
}

/** What a reply says back to the user ("Replies are now in English or Tagalog only."). */
export function replyLangSaid(list) {
  const picked = normalizeLangs(list);
  if (!picked.length) return 'in the language you speak';
  return `in ${joinOr(picked.map(languageName))} only`;
}

/** The chosen languages Classic voice can't hear, by name, in the order picked. */
export function classicMisses(list) {
  return normalizeLangs(list).filter((c) => BY_CODE.get(c)?.classic === false).map(languageName);
}
