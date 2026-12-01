// The reply languages (General → Language): the catalogue, the list setting and its migration, the prompt rules, the
// wording back to the user, what Classic can't hear, and the Live socket's refresh and the call's hook. Dependency-free
// on purpose; the Live brain's prompt is in languagelive.test.mjs.
import assert from 'node:assert/strict';
import {
  LANG_CATALOG, LANG_CODES, classicMisses, hasReplyLangs, languageName, normalizeLangs, replyLangSaid, replyLangsOf, replyLanguageBlock,
} from '../language.mjs';
import { createLive } from '../live.mjs';
import { createLiveCall } from '../livecall.mjs';

{ // The catalogue: unique codes, names, and what Classic can hear (its 25 European languages only).
  assert.equal(new Set(LANG_CODES).size, LANG_CODES.length, 'no duplicate codes');
  assert.ok(LANG_CODES.length >= 25, 'a useful set of languages');
  for (const c of ['en', 'tl', 'ceb', 'zh', 'ja', 'ar']) assert.ok(LANG_CODES.includes(c), `${c} is offered`);
  assert.equal(LANG_CATALOG.find((l) => l.code === 'en').classic, true);
  assert.equal(LANG_CATALOG.find((l) => l.code === 'es').classic, true);
  assert.equal(LANG_CATALOG.find((l) => l.code === 'tl').classic, false, 'Classic has no Tagalog');
  assert.equal(LANG_CATALOG.find((l) => l.code === 'ja').classic, false, 'Classic has no Japanese');
  assert.equal(languageName('tl'), 'Filipino (Tagalog)');
  assert.equal(languageName('nope'), 'nope');
}

{ // The list: known codes only, each once, in the order picked.
  assert.deepEqual(normalizeLangs(['ja', 'en', 'ja', 'zz', null]), ['ja', 'en']);
  assert.deepEqual(normalizeLangs('en'), [], 'not a list: nothing');
  assert.equal(hasReplyLangs([]), false, 'nothing picked is Automatic');
  assert.equal(hasReplyLangs(['tl']), true);
}

{ // Config: the list wins; the one-value setting of earlier builds still loads; a fresh install is Automatic.
  assert.deepEqual(replyLangsOf({ replyLangs: ['ja', 'en'] }), ['ja', 'en']);
  assert.deepEqual(replyLangsOf({ replyLangs: ['en'], replyLang: 'tl' }), ['en'], 'the list is what counts once it exists');
  assert.deepEqual(replyLangsOf({ replyLang: 'tl' }), ['tl'], 'earlier build: Tagalog only');
  assert.deepEqual(replyLangsOf({ replyLang: 'en' }), ['en']);
  assert.deepEqual(replyLangsOf({ replyLang: 'auto' }), [], 'earlier build: Automatic');
  assert.deepEqual(replyLangsOf({}), []);
  assert.deepEqual(replyLangsOf(undefined), []);
}

{ // Automatic adds nothing to the prompt, so it reads exactly as it did before.
  assert.equal(replyLanguageBlock([]), '');
  assert.equal(replyLanguageBlock(undefined), '');
}

{ // One language: a hard rule, and it doesn't let "reply in the language they're speaking" back in.
  const block = replyLanguageBlock(['en']);
  assert.match(block, /^\n\n/, 'begins with a blank line');
  assert.match(block, /answer only in English, every time/);
  assert.match(block, /Never switch to any other language/);
  assert.match(block, /understand them fully/);
  assert.match(block, /explicitly ask you to translate/, 'one explicit request is allowed');
  assert.doesNotMatch(block, /language they're speaking/i);
  assert.doesNotMatch(block, /natural, everyday Tagalog/, 'no Tagalog guidance for English');
}

{ // Tagalog: Filipino, with the everyday-Tagalog guidance.
  const block = replyLanguageBlock(['tl']);
  assert.match(block, /answer only in Filipino \(Tagalog\), every time/);
  assert.match(block, /natural, everyday Tagalog/);
  assert.match(block, /Never switch to any other language/);
  assert.doesNotMatch(block, /language they're speaking/i);
}

{ // Several: whichever they speak, and the first one picked when they speak another; never an unpicked language.
  const block = replyLanguageBlock(['tl', 'en', 'ja']);
  assert.match(block, /answer only in Filipino \(Tagalog\), English or Japanese, every time/);
  assert.match(block, /If they speak one of those, answer in that same language/);
  assert.match(block, /answer in Filipino \(Tagalog\), the first one you picked/, 'the first pick is the fallback');
  assert.match(block, /natural, everyday Tagalog/, 'Tagalog guidance applies when Tagalog is one of them');
  assert.doesNotMatch(block, /language they're speaking/i);
  // Order is the order picked: the first one changes the fallback.
  assert.match(replyLanguageBlock(['ja', 'en']), /answer in Japanese, the first one you picked/);
  assert.doesNotMatch(replyLanguageBlock(['ja', 'en']), /natural, everyday Tagalog/);
}

{ // What a reply says back to the user.
  assert.equal(replyLangSaid([]), 'in the language you speak');
  assert.equal(replyLangSaid(['en']), 'in English only');
  assert.equal(replyLangSaid(['tl', 'en']), 'in Filipino (Tagalog) or English only');
  assert.equal(replyLangSaid(['tl', 'en', 'ja']), 'in Filipino (Tagalog), English or Japanese only');
}

{ // What Classic voice can't hear, in the order picked.
  assert.deepEqual(classicMisses(['en', 'tl', 'es', 'ja']), ['Filipino (Tagalog)', 'Japanese']);
  assert.deepEqual(classicMisses(['en', 'de']), []);
  assert.deepEqual(classicMisses([]), []);
}

// --- The Live socket: a changed prompt reconnects the call, with the resumption handle, so it goes on. ---
const socketHarness = (prompt) => {
  const connects = [], sessions = [];
  const connect = async (params) => {
    const session = { closed: 0, close() { session.closed++; }, sendRealtimeInput() {}, sendToolResponse() {} };
    connects.push(params); sessions.push({ session, cb: params.callbacks });
    return session;
  };
  const emitted = [];
  const live = createLive({ emit: (e) => emitted.push(e), key: 'test-key', systemInstruction: () => prompt.value, connect });
  return { live, connects, sessions, emitted };
};
const flush = () => new Promise((r) => setTimeout(r, 0));

{ // Listening: refresh reconnects at once, resuming with the handle, and the new prompt is the one read.
  const prompt = { value: 'OLD PROMPT' };
  const h = socketHarness(prompt);
  await h.live.start();
  h.sessions[0].cb.onmessage({ sessionResumptionUpdate: { resumable: true, newHandle: 'HANDLE-1' } });
  assert.equal(h.live.state, 'listening');
  prompt.value = 'NEW PROMPT';
  h.live.refresh();
  assert.equal(h.connects.length, 2, 'reconnected at once while listening');
  assert.equal(h.connects[1].config.systemInstruction, 'NEW PROMPT', 'the new prompt is read on connect');
  assert.equal(h.connects[1].config.sessionResumption.handle, 'HANDLE-1', 'resumes the same call');
  assert.equal(h.sessions[0].session.closed, 1, 'the old socket is closed');
  h.live.stop();
}

{ // Mid-turn (she's speaking): the reconnect waits until her turn ends, so a tool answer still goes out on this socket.
  const prompt = { value: 'OLD' };
  const h = socketHarness(prompt);
  await h.live.start();
  h.sessions[0].cb.onmessage({ sessionResumptionUpdate: { resumable: true, newHandle: 'H' } });
  h.sessions[0].cb.onmessage({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'AAAA' } }] } } });
  assert.equal(h.live.state, 'speaking');
  prompt.value = 'NEW';
  h.live.refresh();
  await flush();
  assert.equal(h.connects.length, 1, 'no reconnect while she is still talking');
  h.sessions[0].cb.onmessage({ serverContent: { turnComplete: true } });
  await flush();
  assert.equal(h.connects.length, 2, 'reconnects once her turn has ended');
  assert.equal(h.connects[1].config.systemInstruction, 'NEW');
  h.live.stop();
}

{ // No handle yet: nothing to resume, so refresh does nothing and the prompt applies from the next call.
  const prompt = { value: 'OLD' };
  const h = socketHarness(prompt);
  await h.live.start();
  prompt.value = 'NEW';
  h.live.refresh();
  await flush();
  assert.equal(h.connects.length, 1, 'no handle: no reconnect');
  h.live.stop();
}

{ // Refresh after the call has ended is ignored (no socket is opened behind a hang-up).
  const prompt = { value: 'OLD' };
  const h = socketHarness(prompt);
  await h.live.start();
  h.sessions[0].cb.onmessage({ sessionResumptionUpdate: { resumable: true, newHandle: 'H' } });
  h.live.stop();
  h.live.refresh();
  await flush();
  assert.equal(h.connects.length, 1, 'stopped: no reconnect');
}

// --- The call: languageChanged() reaches the open call's brain, and does nothing when no call is open. ---
{
  const brains = [];
  const makeBrain = async () => {
    const b = { started: 0, refreshed: 0, start: async () => { b.started++; }, stop() {}, pushAudio() {}, refresh() { b.refreshed++; }, quiet: () => true, news() {}, pushImage() {}, get state() { return 'listening'; } };
    brains.push(b); return b;
  };
  const call = createLiveCall({ makeBrain, ui: () => {}, send: () => {}, ask: async () => false, toClassic: () => {}, now: () => Date.now() });
  call.languageChanged(); // no call open: nothing happens, nothing throws
  await call.toggle();
  await flush();
  assert.equal(brains.length, 1);
  call.languageChanged();
  assert.equal(brains[0].refreshed, 1, 'the open call is asked to take the new prompt');
  await call.toggle(); // hang up
}

console.log('language tests passed');
