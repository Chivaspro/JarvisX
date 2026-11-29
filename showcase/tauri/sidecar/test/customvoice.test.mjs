import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { voiceIdFrom } from '../fish.mjs';

const ID = '14129c3e320149449d6bada6862f7338';
// A voice ID, its fish.audio link, or nothing; anything else is refused.
assert.equal(voiceIdFrom(ID), ID);
assert.equal(voiceIdFrom(`  ${ID.toUpperCase()}  `), ID, 'case and spaces do not matter');
assert.equal(voiceIdFrom(`https://fish.audio/m/${ID}`), ID);
assert.equal(voiceIdFrom(`https://fish.audio/m/${ID}/`), ID);
assert.equal(voiceIdFrom(`fish.audio/m/${ID}?ref=1`), ID);
assert.equal(voiceIdFrom(''), '');
assert.equal(voiceIdFrom(null), '');
for (const bad of ['hello', ID.slice(1), `${ID}0`, 'https://example.com/m/' + ID, 'g'.repeat(32)]) assert.equal(voiceIdFrom(bad), null, bad);

// The sidecar uses it for the voice, and the user's instructions reach the prompt.
const side = readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
assert.ok(side.includes(`customVoice: '${ID}'`), 'the custom voice is the default');
assert.match(side, /const lookVoice = \(\) => ownVoice\(\) \|\|/, 'a custom voice replaces the look\'s');
assert.match(side, /stablePrompt\(\)\) \+ instructionsBlock\(\)/, 'instructions follow the built-in prompt');
assert.match(side, /m\.type === 'panel_fishvoice'/);
assert.match(side, /m\.type === 'panel_instructions'/);
console.log('custom voice and instructions ok');
