// The viewport's tools, run for real: what each one sends to the page (the message the page's viewport.js handles),
// the checks on a local file, and the errors the model is told about. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createTools } from '../tools.mjs';

const noop = async () => {};
function tools() {
  const msgs = [];
  const { tools: list } = createTools({ allowActions: false, ui: (m) => msgs.push(m), ask: async () => false, openUrl: noop, onCommitments: noop, showList: noop, fmtWhen: String, commitmentsText: () => '', userName: 'Test' });
  return { msgs, get: (name) => list.find((t) => t.name === name) };
}

// A web video, a web picture and the webcam: the message says what to show, and the page does the rest.
{
  const msgs = [];
  const { tools: list } = createTools({ allowActions: false, ui: (m) => msgs.push(m), ask: async () => false, openUrl: noop, onCommitments: noop, showList: noop, fmtWhen: String, commitmentsText: () => '', userName: 'Test', cameraId: () => 'camera-device-123' });
  const get = (name) => list.find((t) => t.name === name);
  const v = get('show_viewport');
  await v.execute({ kind: 'video', source: 'https://example.com/clip.mp4', title: 'A clip' });
  assert.deepEqual(msgs.at(-1), { kind: 'viewport', action: 'show', media: 'video', title: 'A clip', url: 'https://example.com/clip.mp4' });
  await v.execute({ kind: 'image', source: 'https://example.com/pic.png' });
  assert.equal(msgs.at(-1).media, 'image');
  assert.equal(msgs.at(-1).title, '');
  const said = await v.execute({ kind: 'webcam' });
  assert.deepEqual(msgs.at(-1), { kind: 'viewport', action: 'show', media: 'webcam', title: '', deviceId: 'camera-device-123' }, 'the webcam uses the selected camera');
  assert.match(said, /webcam is on screen/);
}

// A title is kept to 60 characters.
{
  const { msgs, get } = tools();
  await get('show_viewport').execute({ kind: 'video', source: 'https://example.com/a.mp4', title: 'x'.repeat(90) });
  assert.equal(msgs.at(-1).title.length, 60);
}

// A video or picture needs something to show.
{
  const { get } = tools();
  await assert.rejects(get('show_viewport').execute({ kind: 'video' }), /Say what to show/);
}

// Local files: the read check applies, the kind must match, and the bytes travel with the message.
const dir = await fs.mkdtemp(path.join(os.homedir(), 'vp-test-'));
try {
  const { msgs, get } = tools();
  const v = get('show_viewport');
  const png = path.join(dir, 'pic.png');
  const bytes = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  await fs.writeFile(png, bytes);
  await v.execute({ kind: 'image', source: png });
  const sent = msgs.at(-1);
  assert.equal(sent.mediaType, 'image/png');
  assert.equal(Buffer.from(sent.data, 'base64').toString('hex'), bytes.toString('hex'), 'the picture arrives intact');
  assert.equal(sent.url, undefined, 'a local file is sent as data, not as a link');

  const txt = path.join(dir, 'notes.txt');
  await fs.writeFile(txt, 'hello');
  const before = msgs.length;
  await assert.rejects(v.execute({ kind: 'video', source: txt }), /isn't a video file/);
  await assert.rejects(v.execute({ kind: 'image', source: txt }), /isn't a image file/);
  assert.equal(msgs.length, before, 'nothing is sent for a refused file');

  // Videos are capped at 25 MB, pictures at 10 MB; a bigger one is refused before anything is sent.
  const big = path.join(dir, 'big.mp4');
  await fs.writeFile(big, Buffer.alloc(0));
  await fs.truncate(big, 26e6);
  const sentBefore = msgs.length;
  await assert.rejects(v.execute({ kind: 'video', source: big }), /too big/);
  assert.equal(msgs.length, sentBefore);
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}

// A secret (an SSH key) is never read, even by this tool.
{
  const { msgs, get } = tools();
  await assert.rejects(get('show_viewport').execute({ kind: 'image', source: '~/.ssh/id_rsa' }), /Blocked|safety/i);
  assert.equal(msgs.length, 0);
}

// Pause, resume, toggle and close: each one message the page acts on.
{
  const { msgs, get } = tools();
  await get('control_viewport').execute({ action: 'pause' });
  await get('control_viewport').execute({ action: 'resume' });
  await get('control_viewport').execute({ action: 'toggle' });
  await get('close_viewport').execute({});
  assert.deepEqual(msgs, [
    { kind: 'viewport', action: 'pause' }, { kind: 'viewport', action: 'resume' },
    { kind: 'viewport', action: 'toggle' }, { kind: 'viewport', action: 'close' },
  ]);
  const schema = get('control_viewport').parameters;
  assert.equal(schema.safeParse({ action: 'stop' }).success, false, 'only pause, resume or toggle');
  assert.equal(schema.safeParse({ action: 'pause' }).success, true);
}
console.log('viewport tool tests: passed');
