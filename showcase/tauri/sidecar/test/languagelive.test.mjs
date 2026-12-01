// The Live brain's prompt for the reply languages (General → Language). Needs the sidecar's packages (npm install):
// livebrain.mjs imports the agent libraries. The rules themselves are in language.test.mjs.
import assert from 'node:assert/strict';
import { createLiveBrain, LIVE_GUIDANCE } from '../livebrain.mjs';
import { replyLanguageBlock } from '../language.mjs';

// A fake socket: records what each connect was given, so the prompt each connect read can be checked.
const connects = [];
const connect = async (params) => {
  connects.push(params);
  return { close() {}, sendRealtimeInput() {}, sendToolResponse() {} };
};
// The sidecar's system() is the Classic prompt plus the reply-language rule (sidekick.mjs); the brain adds its own line.
const sidecarSystem = (langs) => `SYSTEM PROMPT${replyLanguageBlock(langs)}`;
const brainFor = async ({ langs, speechLang = 'auto' }) => {
  const reply = { value: langs };
  const brain = createLiveBrain({
    emit: () => {}, key: 'test-key', tools: [], connect,
    system: () => sidecarSystem(reply.value), speechLang, replyLang: () => reply.value,
  });
  await brain.start();
  return { brain, reply };
};
const promptOf = (i) => connects[i].config.systemInstruction;

{ // Automatic (nothing picked): the prompt reads exactly as it did before the setting existed.
  connects.length = 0;
  await brainFor({ langs: [] });
  const p = promptOf(0);
  assert.ok(p.includes(LIVE_GUIDANCE), 'the call guidance, unchanged');
  assert.match(p, /reply in the language they're speaking/i);
  assert.match(p, /if you're not sure, use English/i);
  assert.doesNotMatch(p, /answer only in/i, 'no forced rule under Automatic');
}

{ // Automatic with a recognition locale picked on the Listening page: the locale line is still added, as before.
  connects.length = 0;
  await brainFor({ langs: [], speechLang: 'ar-SA' });
  assert.match(promptOf(0), /set their language to Arabic/);
}

{ // One language (English): the forced rule is in the prompt, and the sentence that would undo it is not.
  connects.length = 0;
  await brainFor({ langs: ['en'], speechLang: 'ar-SA' });
  const p = promptOf(0);
  assert.match(p, /answer only in English, every time/);
  assert.doesNotMatch(p, /reply in the language they're speaking/i, 'the auto sentence is gone');
  assert.doesNotMatch(p, /keep that one language for the whole call/i);
  assert.doesNotMatch(p, /set their language to/i, 'the recognition locale no longer overrides the choice');
  assert.match(p, /You're in a live voice call/, 'the rest of the call guidance is kept');
  assert.doesNotMatch(p, /\n\n$/, 'no stray blank line at the end');
}

{ // Several languages: all of them named, the auto sentence gone.
  connects.length = 0;
  await brainFor({ langs: ['tl', 'ja'] });
  const p = promptOf(0);
  assert.match(p, /answer only in Filipino \(Tagalog\) or Japanese, every time/);
  assert.match(p, /the first one you picked/);
  assert.doesNotMatch(p, /reply in the language they're speaking/i);
  assert.match(p, /You're in a live voice call/);
}

{ // Each connect reads the current setting: changing it and reconnecting (with the resumption handle) applies it.
  connects.length = 0;
  const { brain, reply } = await brainFor({ langs: [] });
  assert.match(promptOf(0), /reply in the language they're speaking/i);
  connects[0].callbacks.onmessage({ sessionResumptionUpdate: { resumable: true, newHandle: 'resume-1' } });
  reply.value = ['tl'];
  brain.refresh();
  assert.equal(connects.length, 2, 'the call reconnected');
  assert.match(promptOf(1), /answer only in Filipino \(Tagalog\), every time/, 'the new connect reads the new languages');
  assert.equal(connects[1].config.sessionResumption.handle, 'resume-1', 'and resumes the same call');
  brain.stop();
}

console.log('languagelive tests passed');
