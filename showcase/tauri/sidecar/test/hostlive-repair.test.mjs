// The overlay in a Live call (showcase/jarvis/host.js), in both modes: cursor bubble and notch capsule. The mic's level
// moves the bars, the words for each state are right, Listening only shows once the mic is open, her words are never
// swallowed by a listening bubble, and a reconnect or a cut-in updates the screen in place. host.js runs in a VM with
// stub agent, bubble and notch objects that record what they're asked to show. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const noop = () => {};
const el = () => new Proxy({ style: {}, setAttribute: noop, addEventListener: noop, focus: noop, blur: noop }, { get: (t, k) => (k in t ? t[k] : noop) });

// Loads host.js with a fresh set of stubs. notch: whether the capsule is on (Jarvis.notch) instead of the cursor bubble.
function loadHost({ notch = false } = {}) {
  const bubbles = [], notchCalls = [], sends = [];
  const bubble = (kind, opts) => {
    const h = {
      kind, opts, text: '', placeholder: opts?.placeholder, closed: false, busy: false, target: 0, appended: '',
      set(t) { h.text = t; return h; }, processing() { h.busy = true; return h; }, level(v) { h.target = v; return h; },
      hint(t) { h.placeholder = String(t ?? ''); return h; },
      close() { h.closed = true; }, end() { h.closed = true; }, append(t) { h.appended += t; }, focus() {},
      get open() { return !h.closed; },
    };
    bubbles.push(h); return h;
  };
  const agent = {
    visible: true, pos: { x: 0, y: 0, r: 10 }, hide: noop, setAuto: noop, show: () => false, act: noop, working: noop, hush: noop,
    typing: () => false, listen: (o) => bubble('listen', o), prompt: (o) => bubble('prompt', o), say: (_, o) => bubble('say', o),
    think: () => bubble('think'),
  };
  const window = {
    __TAURI__: { core: { invoke: (cmd, args) => { if (cmd === 'sidecar_send') sends.push(args.msg); return Promise.resolve(true); } } },
    Jarvis: { ptr: () => false, tiles: [{ creature: { agent } }] },
  };
  const ctx = {
    window, Jarvis: window.Jarvis, navigator: { platform: 'MacIntel' }, performance, Math, JSON, Promise, Set, Map, Array, Object, String, Number, RegExp, Date,
    document: { createElement: el, addEventListener: noop, body: el(), hidden: false },
    addEventListener: noop, setTimeout: noop, clearTimeout: noop, clearInterval: noop, setInterval: () => 0,
    matchMedia: () => ({ matches: false, addEventListener: noop }), requestAnimationFrame: noop, innerWidth: 1512, innerHeight: 982,
  };
  if (notch) {
    // The capsule's API (notch.js): each call is recorded so a test can say what the capsule was asked to show.
    const rec = (name) => (...a) => { notchCalls.push([name, ...a]); };
    window.Jarvis.notch = {
      enabled: true, active: false,
      listen: rec('listen'), level: rec('level'), heard: rec('heard'), think: rec('think'), status: rec('status'),
      text: rec('text'), done: rec('done'), close: rec('close'), tool: rec('tool'), say: rec('say'), fail: rec('fail'), reset: rec('reset'),
    };
  }
  vm.runInNewContext(fs.readFileSync(new URL('../../../jarvis/host.js', import.meta.url), 'utf8'), ctx);
  return { host: window.__jarvisHost, bubbles, notchCalls, sends, listens: () => bubbles.filter((b) => b.kind === 'listen') };
  // (listens() is every listening bubble built; open ones are the ones still on screen.)
}

{ // Cursor bubble: the call's start (Starting, then Connecting) is one bubble that changes its words in place.
  const { host, bubbles, listens } = loadHost();
  host({ kind: 'live', state: 'initializing', hint: 'Live · Starting…' });
  assert.equal(listens().length, 1, 'the bubble shows at once, when the shortcut is pressed');
  assert.equal(listens()[0].placeholder, 'Live · Starting…');
  host({ kind: 'live', state: 'connecting', hint: 'Live · Connecting…' });
  assert.equal(listens().length, 1, 'connecting updates the same bubble, it does not rebuild it');
  assert.equal(listens()[0].placeholder, 'Live · Connecting…');
  assert.equal(listens()[0].closed, false);
  // Listening (the mic is open) is a fresh bubble with the listening words, as before.
  host({ kind: 'live', state: 'listening', hint: 'Live · Listening… tap ⌃+⌥ to hang up' });
  assert.equal(listens().length, 2, 'the listening bubble is new: nothing before it said Listening');
  assert.equal(listens()[1].placeholder, 'Live · Listening… tap ⌃+⌥ to hang up');
  assert.equal(listens()[0].closed, true, 'the starting bubble gives way to it');
}

{ // Level: the mic's level moves the listening bars (cursor) at once, and goes to zero when the mic goes quiet.
  const { host, listens } = loadHost();
  host({ kind: 'live', state: 'initializing', hint: 'Live · Starting…' });
  host({ kind: 'live', state: 'listening', hint: 'Live · Listening…' });
  host({ kind: 'live', level: 0.8 });
  assert.equal(listens().at(-1).target, 0.8, 'the bars follow the mic');
  host({ kind: 'live', level: 0 });
  assert.equal(listens().at(-1).target, 0, 'silence: back to idle');
}

{ // Reconnecting: the words change in the open bubble (the mic is still open), and Listening comes back in place.
  const { host, listens } = loadHost();
  host({ kind: 'live', state: 'initializing', hint: 'Live · Starting…' });
  host({ kind: 'live', state: 'listening', hint: 'Live · Listening…' });
  const bubble = listens().at(-1);
  host({ kind: 'live', heard: 'stop' }); // a finished turn's words are still on the bubble
  host({ kind: 'live', state: 'reconnecting', hint: 'Live · Reconnecting…' });
  assert.equal(bubble.text, '', 'the words give way to the status');
  assert.equal(bubble.placeholder, 'Live · Reconnecting…', 'says it is reconnecting');
  assert.equal(listens().length, 2, 'no new bubble for a reconnect (only the first, from the start)');
  host({ kind: 'live', state: 'listening', hint: 'Live · Listening…' });
  assert.equal(bubble.placeholder, 'Live · Listening…', 'and Listening again once it is back');
  assert.equal(listens().length, 2);
}

{ // A cut-in: the bubble listens to them again, with the listening words.
  const { host, listens } = loadHost();
  host({ kind: 'live', state: 'initializing', hint: 'Live · Starting…' });
  host({ kind: 'live', state: 'listening', hint: 'Live · Listening…' });
  host({ kind: 'live', turn: true }); // her reply takes the bubble
  assert.equal(listens().at(-1).closed, true);
  host({ kind: 'live', state: 'interrupted', hint: 'Live · Listening…' });
  assert.equal(listens().filter((b) => !b.closed).length, 1, 'exactly one bubble is on screen');
  assert.equal(listens().at(-1).placeholder, 'Live · Listening…');
  assert.equal(listens().at(-1).closed, false, 'open: they are talking to it now');
}

{ // Her words are never swallowed in a Live call: a listening bubble gives way to her reply instead of dropping it.
  const { host, bubbles } = loadHost();
  host({ kind: 'live', state: 'initializing', hint: 'Live · Starting…' });
  host({ kind: 'live', state: 'listening', hint: 'Live · Listening…' });
  host({ kind: 'agent', e: { type: 'start' } });
  host({ kind: 'agent', e: { type: 'text', text: 'It is noon.' } });
  const say = bubbles.filter((b) => b.kind === 'say');
  assert.equal(say.length, 1, 'her reply has its own bubble');
  assert.equal(say[0].appended, 'It is noon.', 'her words reach the screen, none swallowed');
  assert.equal(bubbles.filter((b) => b.kind === 'listen').every((b) => b.closed || b.kind !== 'listen'), true);
}

{ // Classic keeps its own rule: while the user's listening bubble is open, her text isn't drawn over it.
  const { host, bubbles } = loadHost();
  host({ kind: 'voice', type: 'state', state: 'listening', wave: false });
  host({ kind: 'agent', e: { type: 'start' } });
  host({ kind: 'agent', e: { type: 'text', text: 'Hi.' } });
  assert.equal(bubbles.filter((b) => b.kind === 'say').length, 0, 'Classic: the listening bubble is not interrupted by text');
}

{ // Notch: Starting and Connecting are statuses (never Listening); Listening only once the mic is open; the mic's level
  // goes to the capsule; a reconnect and a cut-in are shown too.
  const { host, notchCalls } = loadHost({ notch: true });
  host({ kind: 'live', state: 'initializing', hint: 'Live · Starting…' });
  host({ kind: 'live', state: 'connecting', hint: 'Live · Connecting…' });
  assert.deepEqual(notchCalls, [['status', 'Starting'], ['status', 'Connecting']], 'the capsule says Starting, then Connecting');
  assert.ok(!notchCalls.some(([n]) => n === 'listen'), 'never Listening before the mic is open');
  host({ kind: 'live', state: 'listening', hint: 'Live · Listening…' });
  assert.deepEqual(notchCalls.at(-1), ['listen'], 'Listening once the mic is open');
  host({ kind: 'live', level: 0.6 });
  assert.deepEqual(notchCalls.at(-1), ['level', 0.6], 'the capsule wave follows the mic');
  host({ kind: 'live', state: 'reconnecting', hint: 'Live · Reconnecting…' });
  assert.deepEqual(notchCalls.at(-1), ['status', 'Reconnecting']);
  host({ kind: 'live', state: 'interrupted', hint: 'Live · Listening…' });
  assert.deepEqual(notchCalls.at(-1), ['listen'], 'a cut-in listens again');
}

{ // Cursor bubble, no call: the Live states don't open a bubble of their own (closed clears it), and Classic is unchanged.
  const { host, listens } = loadHost();
  host({ kind: 'live', state: 'initializing', hint: 'Live · Starting…' });
  host({ kind: 'live', state: 'closed' });
  assert.equal(listens().every((b) => b.closed), true, 'hanging up closes the bubble');
}

{ // Their words during her reply never take her bubble: they're held, then dropped when the reply ends. The sidecar sends
  // them again after the reply only when they're still talking (a cut-in), and those show.
  const { host, bubbles } = loadHost();
  host({ kind: 'live', state: 'initializing', hint: 'Live · Starting…' });
  host({ kind: 'live', state: 'listening', hint: 'Live · Listening…' });
  host({ kind: 'live', turn: true });
  host({ kind: 'agent', e: { type: 'start' } });
  host({ kind: 'agent', e: { type: 'text', text: 'It is ' } });
  host({ kind: 'live', heard: 'Sure' });
  host({ kind: 'agent', e: { type: 'text', text: 'noon.' } });
  const say = bubbles.filter((b) => b.kind === 'say');
  assert.equal(say.length, 1, 'one reply bubble');
  assert.equal(say[0].appended, 'It is noon.', 'her whole answer, none lost to the echo');
  assert.equal(bubbles.filter((b) => b.kind === 'listen' && !b.closed).length, 0, 'no listening bubble over her reply');
  host({ kind: 'agent', e: { type: 'done' } });
  assert.equal(bubbles.filter((b) => b.kind === 'listen' && !b.closed).length, 0, 'the echo is not shown after her reply');
  host({ kind: 'live', heard: 'stop' });
  assert.equal(bubbles.filter((b) => b.kind === 'listen' && !b.closed).at(-1).text, 'stop', 'their words after the reply show');
}

console.log('host live repair tests passed');
