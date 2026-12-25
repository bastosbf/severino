#!/usr/bin/env node
// Media narration gate — executable regression for
// spliced_voice_generated_media (escape ledger, 2026-12-24):
// generated narration spliced two voices to fake one word, and the
// subjective artifact shipped without an isolated audition.
//
// A narration manifest declares, per segment, the voice that spoke it
// and that the owner auditioned it in isolation before it was applied:
//   { "artifact": "demo.mp4", "multiVoice": false,
//     "segments": [ { "id": "s1", "text": "...", "voiceId": "ava",
//                     "auditionApproved": true } ] }
// Rules, fail-closed:
//   - every segment names a voiceId and auditionApproved === true
//     (subjective choice is auditioned isolated, then applied);
//   - unless multiVoice is explicitly true, all segments share one
//     voiceId — splicing voices to fake a word/scene fails;
//   - a segment flagged "spliced": true always fails: re-record the
//     whole segment in one voice instead of stitching.
//
// Usage: node tool/media_gate.mjs <manifest.json>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function checkNarrationManifest(manifest) {
  const failures = [];
  const segments = manifest?.segments;
  if (!Array.isArray(segments) || segments.length === 0)
    return ['media spliced_voice_generated_media: manifest has no segments — narration is undeclared'];
  const voices = new Set();
  for (const [i, s] of segments.entries()) {
    const id = s.id ?? `segment ${i + 1}`;
    if (!s.voiceId)
      failures.push(`media spliced_voice_generated_media ${id}: no voiceId declared`);
    else voices.add(s.voiceId);
    if (s.auditionApproved !== true)
      failures.push(`media spliced_voice_generated_media ${id}: auditionApproved is not true — audition the voice isolated before applying it`);
    if (s.spliced === true)
      failures.push(`media spliced_voice_generated_media ${id}: segment is spliced — re-record it whole in one voice, never stitch`);
  }
  if (manifest.multiVoice !== true && voices.size > 1)
    failures.push(`media spliced_voice_generated_media: ${voices.size} voices (${[...voices].join(', ')}) in one artifact without multiVoice declared — one voice, no splice`);
  return failures;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = process.argv[2];
  if (!path) { console.error('usage: node tool/media_gate.mjs <manifest.json>'); process.exit(2); }
  const failures = checkNarrationManifest(JSON.parse(readFileSync(path, 'utf8')));
  for (const f of failures) console.error(f);
  if (failures.length) process.exit(1);
  console.log('media gate: PASS');
}
