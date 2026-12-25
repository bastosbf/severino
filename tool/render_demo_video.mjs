#!/usr/bin/env node
// Demo-video render entry point — the generation/validation point for
// the narration manifest that tool/media_gate.mjs checks. Before this,
// the gate only bit if whoever rendered remembered to write a manifest
// and run it; now rendering goes through here and an unauditioned,
// spliced, or undeclared-multi-voice narration never reaches the
// renderer (fail-closed, render command not spawned).
//
// Two ways in:
//   --script <file>    generate the manifest from the script first
//                      (auditionApproved defaults false — never invented;
//                      the owner auditions isolated, then flips it),
//                      write it to --out-manifest (default
//                      narration-manifest.json next to the script),
//                      validate, and only then render.
//   --manifest <file>  validate an existing manifest, then render.
// Without --render this is a pre-render check only (exit 0/1).
// The render command itself is caller-specific (ffmpeg, Remotion,
// whatever the project uses) and runs via shell, inheriting stdio;
// its exit code is propagated.
//
// Script/manifest shape: { "artifact": "demo.mp4", "multiVoice": false,
//   "segments": [ { "id": "s1", "text": "...", "voiceId": "ava",
//                   "auditionApproved": true } ] }
//
// Usage: node tool/render_demo_video.mjs (--script <file> | --manifest <file>)
//          [--out-manifest <file>] [--render '<command>']
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkNarrationManifest } from './media_gate.mjs';

export function buildNarrationManifest(script) {
  const segments = Array.isArray(script?.segments) ? script.segments : [];
  return {
    artifact: script?.artifact ?? null,
    multiVoice: script?.multiVoice === true,
    segments: segments.map((s, i) => ({
      id: s?.id ?? `s${i + 1}`,
      text: s?.text ?? '',
      voiceId: s?.voiceId ?? null,
      // Audition approval is the owner's subjective call, recorded —
      // generation never defaults it to true.
      auditionApproved: s?.auditionApproved === true,
      ...(s?.spliced === true ? { spliced: true } : {}),
    })),
  };
}

export function renderDemoVideo({ manifest, renderCmd }) {
  const failures = checkNarrationManifest(manifest);
  if (failures.length) return { failures, rendered: false, status: 1 };
  if (!renderCmd) return { failures: [], rendered: false, status: 0 };
  const r = spawnSync(renderCmd, { shell: true, stdio: 'inherit' });
  return { failures: [], rendered: true, status: r.status ?? 1 };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (flag) => {
    const i = process.argv.indexOf(flag);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  const scriptPath = arg('--script');
  const manifestPath = arg('--manifest');
  const renderCmd = arg('--render');
  if (!scriptPath && !manifestPath) {
    console.error("usage: node tool/render_demo_video.mjs (--script <file> | --manifest <file>) [--out-manifest <file>] [--render '<command>']");
    process.exit(2);
  }
  const inputPath = scriptPath ?? manifestPath;
  if (!existsSync(inputPath)) {
    console.error(`render: '${inputPath}' does not exist`);
    process.exit(2);
  }
  let input;
  try { input = JSON.parse(readFileSync(inputPath, 'utf8')); }
  catch { console.error(`render: '${inputPath}' is not valid JSON`); process.exit(2); }

  let manifest = input;
  if (scriptPath) {
    manifest = buildNarrationManifest(input);
    const outPath = arg('--out-manifest') ??
      join(dirname(scriptPath), 'narration-manifest.json');
    writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n');
    console.log(`render: narration manifest generated at ${outPath}`);
  }
  const { failures, rendered, status } = renderDemoVideo({ manifest, renderCmd });
  for (const f of failures) console.error(f);
  if (failures.length) {
    console.error('render: FAIL — media gate rejected the narration manifest; render not run');
    process.exit(1);
  }
  console.log(rendered
    ? `render: media gate PASS, render command exited ${status}`
    : 'render: media gate PASS (no --render command; pre-render check only)');
  process.exit(status);
}
