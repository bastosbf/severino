import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkNarrationManifest } from './media_gate.mjs';

const seg = (id, voiceId, extra = {}) =>
  ({ id, text: 'line', voiceId, auditionApproved: true, ...extra });

test('two voices spliced into one artifact fails', () => {
  const failures = checkNarrationManifest({
    artifact: 'demo.mp4',
    segments: [seg('s1', 'ava'), seg('s2', 'other-voice')],
  });
  assert.ok(failures.some((f) => f.includes('spliced_voice_generated_media')));
});

test('spliced segment fails even in one declared voice', () => {
  const failures = checkNarrationManifest({
    segments: [seg('s1', 'ava', { spliced: true })],
  });
  assert.ok(failures.length > 0);
});

test('unauditioned voice fails; auditioned single voice passes', () => {
  const bad = checkNarrationManifest({
    segments: [{ id: 's1', text: 'line', voiceId: 'ava' }],
  });
  assert.ok(bad.some((f) => f.includes('auditionApproved')));
  const good = checkNarrationManifest({
    artifact: 'demo.mp4',
    segments: [seg('s1', 'ava'), seg('s2', 'ava')],
  });
  assert.deepEqual(good, []);
});

test('declared multi-voice with auditions passes', () => {
  const good = checkNarrationManifest({
    multiVoice: true,
    segments: [seg('s1', 'ava'), seg('s2', 'ben')],
  });
  assert.deepEqual(good, []);
});
