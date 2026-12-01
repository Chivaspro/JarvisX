// The Live voice repair (live.mjs, livecall.mjs): the microphone's level reaches the screen, Listening waits for the mic's
// first frame, a reply's on-screen moment never takes her bubble, transcripts don't double, a connection that never comes
// up fails instead of hanging, and a reconnect says so. A fake Live transport plays Gemini's side and an injected clock
// drives the timers. Run: npm test
import assert from 'node:assert/strict';
import { createLive, joinTranscript, CONNECT_MS } from '../live.mjs';
import { createLiveBrain } from '../livebrain.mjs';
import { createLiveCall, liveErrorText, micLevel, MIC_WAIT_MS, LEVEL_EVERY_MS, LEVEL_IDLE_MS } from '../livecall.mjs';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 2000) => {
  const t0 = Date.now();
  while (!fn()) { if (Date.now() - t0 > ms) throw new Error('timed out'); await tick(5); }
};

// A Gemini socket the test drives: connect() records each session; server() plays Gemini's messages.
const fakeTransport = ({ delay = 0, hang = false } = {}) => {
  const calls = [];
  const connect = async (params) => {
    if (hang) return new Promise(() => {}); // never comes up
    if (delay) await tick(delay);
    const sent = [];
    const s = {
      params, sent, closed: false,
      sendRealtimeInput: (m) => sent.push({ realtime: m }),
      sendClientContent: (m) => sent.push({ content: m }),
      sendToolResponse: (m) => sent.push({ tool: m }),
      close() { s.closed = true; },
      server: (msg) => params.callbacks.onmessage(msg),
      drop: (e) => params.callbacks.onclose(e),
    };
    calls.push(s);
    return s;
  };
  return { connect, calls };
};

// 16 kHz mono 16-bit PCM frames, 10 ms each, at a constant amplitude (0..1 of full scale): its RMS is that amplitude.
const frame = (amp, ms = 10) => {
  const n = 16 * ms, b = Buffer.alloc(n * 2), v = Math.round(amp * 32767);
  for (let i = 0; i < n; i++) b.writeInt16LE(v, i * 2);
  return b.toString('base64');
};

// A live call over the fake socket, with an injected clock. Everything the screen would get is in uis.
const liveCall = ({ hang = false, answer = null, delay = 0 } = {}) => {
  const t = fakeTransport({ hang, delay });
  const clock = { t: 1_000_000 };
  const uis = [], sends = [], asks = [];
  const call = createLiveCall({
    makeBrain: async (emit) => createLiveBrain({ emit, connect: t.connect, key: 'k', tools: [], system: () => 'You are Jarvis.' }),
    ui: (m) => uis.push(m), send: (m) => sends.push(m),
    ask: async (opts) => { asks.push(opts); return answer; }, toClassic: () => {},
    now: () => clock.t,
  });
  const levels = () => uis.filter((m) => m.kind === 'live' && m.level != null).map((m) => m.level);
  const heards = () => uis.filter((m) => m.kind === 'live' && m.heard != null).map((m) => m.heard);
  // Opens the call and lets its mic open: the session is listening and the first frame has come in.
  const openListening = async () => {
    const opening = call.toggle();
    await until(() => t.calls.length === 1 || asks.length === 1 || uis.some((m) => m.state === 'closed'));
    await opening;
    if (t.calls.length === 1) { t.calls[0].server({ serverContent: {} }); call.pcm(frame(0.001)); }
    return t.calls[0];
  };
  return { t, call, uis, sends, asks, clock, levels, heards, openListening };
};

{ // Loudness on the mic meter's scale: silence 0, loud 1, and quieter sound lower (the same scale as Classic's meter).
  assert.equal(micLevel(0), 0);
  assert.equal(micLevel(0.0001), 0, 'below the scale floor is silence');
  assert.equal(micLevel(1), 1, 'full scale is the top of the scale');
  assert.ok(Math.abs(micLevel(10 ** (-35 / 20)) - 0.5) < 1e-9, '-35 dBFS is halfway: (-35 + 55) / 40');
  assert.ok(micLevel(0.01) < micLevel(0.1) && micLevel(0.1) < micLevel(0.5), 'louder reads higher');
}

{ // Transcript pieces: deltas join on; a whole-text snapshot replaces what's there; nothing is doubled.
  assert.equal(joinTranscript('', 'Open the '), 'Open the ');
  assert.equal(joinTranscript('Open the ', 'repo.'), 'Open the repo.', 'a delta joins on');
  assert.equal(joinTranscript('Open the', 'Open the repo.'), 'Open the repo.', 'a snapshot replaces, no doubling');
  assert.equal(joinTranscript('Open the repo.', 'Open the repo.'), 'Open the repo.', 'a repeated snapshot adds nothing');
  assert.equal(joinTranscript('Hi', ''), 'Hi', 'an empty piece changes nothing');
  assert.equal(joinTranscript('Hi', undefined), 'Hi');
}

await (async () => { // Connecting never hangs: a connection that doesn't come up in time fails as a network error,
  // and a session that comes up after the timeout is closed, not left open.
  const t = fakeTransport({ delay: 80 });
  const out = [];
  const live = createLive({ connect: t.connect, emit: (e) => out.push(e), key: 'k', model: 'm', voice: 'v', systemInstruction: '', connectTimeoutMs: 20 });
  await live.start();
  const err = out.find((e) => e.type === 'error');
  assert.ok(err, 'the call fails instead of staying on Connecting');
  assert.equal(err.reason, 'network');
  assert.match(err.message, /Timed out/);
  assert.equal(live.state, 'closed');
  await tick(120); // the late session comes up now
  assert.equal(t.calls.length, 1);
  assert.equal(t.calls[0].closed, true, 'the late session is closed at once');
  assert.ok(CONNECT_MS >= 5000, 'the production timeout is a real connection timeout');
})();

await (async () => { // A connection that comes up in time is not failed by the timeout.
  const t = fakeTransport({ delay: 5 });
  const out = [];
  const live = createLive({ connect: t.connect, emit: (e) => out.push(e), key: 'k', model: 'm', voice: 'v', systemInstruction: '', connectTimeoutMs: 500 });
  await live.start();
  await tick(600);
  assert.equal(out.some((e) => e.type === 'error'), false);
  assert.equal(live.state, 'listening');
  live.stop();
})();

await (async () => { // A reconnect is a state of its own (Reconnecting), then Listening again once it's back.
  const t = fakeTransport();
  const out = [];
  const live = createLive({ connect: t.connect, emit: (e) => out.push(e), key: 'k', model: 'm', voice: 'v', systemInstruction: '' });
  await live.start();
  t.calls[0].server({ sessionResumptionUpdate: { newHandle: 'h1', resumable: true } });
  t.calls[0].drop(1000, '');
  await tick(5);
  const states = out.filter((e) => e.type === 'state').map((e) => e.state);
  assert.deepEqual(states, ['connecting', 'listening', 'reconnecting', 'listening']);
  live.stop();
})();

{ // Listening waits for the mic: the call shows Starting, then Connecting, and nothing is Listening until a frame comes in.
  const c = liveCall();
  const opening = c.call.toggle();
  assert.ok(c.uis.some((m) => m.kind === 'live' && m.state === 'initializing' && m.hint === 'Live · Starting…'), 'Initializing at once');
  await opening;
  await until(() => c.t.calls.length === 1);
  assert.ok(c.uis.some((m) => m.kind === 'live' && m.state === 'connecting' && m.hint === 'Live · Connecting…'));
  c.t.calls[0].server({ serverContent: {} });
  assert.equal(c.uis.some((m) => m.state === 'listening'), false, 'session up, mic not yet');
  assert.deepEqual(c.sends.filter((m) => m.type === 'live_capture'), [{ type: 'live_capture', on: true }], 'the mic is asked for');
  c.call.pcm(frame(0.001));
  const listening = c.uis.find((m) => m.state === 'listening');
  assert.ok(listening, 'Listening once the mic sends its first frame');
  assert.equal(listening.hint, "Live · Listening…", "no hang-up hint: the words end at Listening");
  c.call.hangUp('tap');
}

{ // The level: frames reach the screen at most once per 50 ms window; a window's message is its peak.
  const c = liveCall();
  await c.openListening();
  const base = c.levels().length;
  c.clock.t += LEVEL_EVERY_MS;
  c.call.pcm(frame(0.3)); c.call.pcm(frame(0.2)); c.call.pcm(frame(0.25)); // three frames in one instant
  assert.equal(c.levels().length - base, 1, 'one level message for that instant, not one per frame');
  assert.ok(c.levels().at(-1) > 0.9, `0.3 RMS is about -10 dBFS, the top of the scale: ${c.levels().at(-1)}`);
  // The 0.2 and 0.25 frames came after that message, so they are the next window's loud peak (the window's peak, not its
  // last frame): that window reads loud even though the frame that closes it is quiet.
  c.clock.t += LEVEL_EVERY_MS;
  c.call.pcm(frame(0.001));
  assert.equal(c.levels().length - base, 2, 'the next window sends its own level');
  assert.equal(c.levels().at(-1), 1, 'it carries the loud frames that arrived in it');
  c.clock.t += LEVEL_EVERY_MS;
  c.call.pcm(frame(0.001));
  assert.equal(c.levels().length - base, 3, 'a quiet window sends again');
  assert.equal(c.levels().at(-1), 0, 'a window of quiet frames reads at the bottom of the scale');
  c.call.hangUp('tap');
}

await (async () => { // Silence: once the mic has sent nothing for a moment, the level goes back to zero (idle), not stuck loud.
  const c = liveCall();
  await c.openListening();
  c.clock.t += LEVEL_EVERY_MS;
  c.call.pcm(frame(0.5));
  assert.ok(c.levels().at(-1) > 0.5);
  c.clock.t += LEVEL_IDLE_MS + 100;
  await tick(180); // the mic watch checks every 100 ms
  assert.equal(c.levels().at(-1), 0, 'idle: zero once no frames came for a moment');
  c.call.hangUp('tap');
})();

await (async () => { // A mic that sends nothing after it was asked for has failed: the call says so and offers Classic.
  const c = liveCall({ answer: null });
  const opening = c.call.toggle();
  await until(() => c.t.calls.length === 1);
  await opening;
  c.t.calls[0].server({ serverContent: {} }); // listening, so the mic is asked for; no frames come
  assert.ok(c.sends.some((m) => m.type === 'live_capture' && m.on === true));
  c.clock.t += MIC_WAIT_MS + 100;
  await until(() => c.asks.length === 1);
  assert.equal(c.asks[0].placeholder, liveErrorText('mic'));
  assert.deepEqual(c.asks[0].choices, ['Switch to Classic', 'Not now']);
  assert.equal(c.call.open, false);
})();

{ // Her reply is on screen: their words are held (a transcript of her own voice must not take her bubble), and they
  // show when the reply is cut off while they are still talking.
  const c = liveCall();
  await c.openListening();
  const s = c.t.calls[0];
  s.server({ serverContent: { inputTranscription: { text: 'Hello there' } } });
  assert.deepEqual(c.heards(), ['Hello there'], 'shown as they speak, before her reply');
  s.server({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'AAAA' } }] }, outputTranscription: { text: 'Sure, one moment.' } } });
  const beforeEcho = c.uis.length;
  s.server({ serverContent: { inputTranscription: { text: ' wait' } } });
  assert.equal(c.uis.slice(beforeEcho).filter((m) => m.heard != null).length, 0, 'held while she answers');
  s.server({ serverContent: { interrupted: true } });
  const after = c.uis.slice(beforeEcho);
  const doneAt = after.findIndex((m) => m.kind === 'agent' && m.e.type === 'done');
  const heardAt = after.findIndex((m) => m.kind === 'live' && m.heard != null);
  assert.ok(doneAt >= 0 && heardAt > doneAt, 'her reply ends first, then their held words show');
  assert.equal(after[heardAt].heard, 'Hello there wait', 'the held words are the whole of what they said');
  const interruptedAt = after.findIndex((m) => m.kind === 'live' && m.state === 'interrupted');
  assert.ok(interruptedAt > doneAt, 'the bubble listens again after the cut-in');
  c.call.hangUp('tap');
}

{ // An echo of her own voice (heard while she answers, then her reply completes with no cut-in): nothing of it is shown.
  const c = liveCall();
  await c.openListening();
  const s = c.t.calls[0];
  s.server({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'AAAA' } }] }, outputTranscription: { text: 'Sure.' } } });
  assert.ok(c.uis.some((m) => m.kind === 'agent' && m.e.type === 'start'), 'her reply is on screen');
  const at = c.uis.length;
  s.server({ serverContent: { inputTranscription: { text: 'Sure.' } } });
  s.server({ serverContent: { turnComplete: true } });
  assert.equal(c.uis.slice(at).some((m) => m.kind === 'live' && m.heard != null), false, 'the echo never takes the bubble');
  assert.ok(c.uis.slice(at).some((m) => m.kind === 'agent' && m.e.type === 'done'), 'her reply still ends');
  c.call.hangUp('tap');
}

{ // Transcript snapshots: a whole-text piece shows once, as the full words, not doubled.
  const c = liveCall();
  await c.openListening();
  const s = c.t.calls[0];
  s.server({ serverContent: { inputTranscription: { text: 'Open the' } } });
  s.server({ serverContent: { inputTranscription: { text: 'Open the repo.' } } });
  assert.deepEqual(c.heards(), ['Open the', 'Open the repo.']);
  c.call.hangUp('tap');
}

{ // A reconnect shows Reconnecting, and the mic stays as it was (no second Starting).
  const c = liveCall();
  await c.openListening();
  const s = c.t.calls[0];
  s.server({ sessionResumptionUpdate: { newHandle: 'h9', resumable: true } });
  s.drop({ code: 1000, reason: '' });
  await tick(5);
  assert.ok(c.uis.some((m) => m.kind === 'live' && m.state === 'reconnecting' && m.hint === 'Live · Reconnecting…'));
  assert.equal(c.uis.filter((m) => m.state === 'closed').length, 0, 'a reconnect is not a hang-up');
  c.call.hangUp('tap');
}

{ // Hanging up stops the mic watch and the level: no level goes out after the call ends.
  const c = liveCall();
  await c.openListening();
  c.call.pcm(frame(0.4));
  c.call.hangUp('tap');
  const n = c.uis.length;
  c.call.pcm(frame(0.4));
  c.clock.t += 5000;
  await tick(150);
  assert.equal(c.uis.slice(n).filter((m) => m.level != null).length, 0, 'nothing reaches the screen after hang-up');
  assert.equal(c.asks.length, 0, 'no mic failure is reported after a clean hang-up');
}

await (async () => { // A mic that was flowing and then stops (unplugged, taken away) fails the call with the Classic offer; it
  // doesn't sit on Listening over nothing.
  const c = liveCall();
  await c.openListening();
  c.call.pcm(frame(0.3));
  c.clock.t += MIC_WAIT_MS + 100;
  await until(() => c.asks.length === 1);
  assert.equal(c.asks[0].placeholder, liveErrorText('mic'));
  assert.equal(c.call.open, false);
})();

await (async () => { // A mic switched in Settings during a call: the mic is reopened on the new one, and the call listens
  // again once the new mic's first frame arrives (not before).
  const c = liveCall();
  await c.openListening();
  const sent = c.sends.length;
  assert.equal(c.call.remic(), true, 'an open call moves to the new mic');
  assert.deepEqual(c.sends.slice(sent), [{ type: 'live_capture', on: false }, { type: 'live_capture', on: true }], 'the mic is closed, then reopened');
  const listenings = c.uis.filter((m) => m.state === 'listening').length;
  c.clock.t += LEVEL_EVERY_MS;
  c.call.pcm(frame(0.2));
  assert.ok(c.uis.filter((m) => m.state === 'listening').length > listenings, 'listening again on the new mic\'s first frame');
  c.call.hangUp('tap');
  assert.equal(c.call.remic(), false, 'with no call open, nothing moves');
})();

console.log('live repair tests passed');
