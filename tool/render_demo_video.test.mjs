import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildNarrationManifest, renderDemoVideo } from './render_demo_video.mjs';

const seg = (id, voiceId, extra = {}) =>
  ({ id, text: 'line', voiceId, auditionApproved: true, ...extra });

test('manifest generation never invents audition approval', () => {
  const manifest = buildNarrationManifest({
    artifact: 'demo.mp4',
    segments: [{ text: 'hello', voiceId: 'ava' }, seg('s2', 'ava')],
  });
  assert.equal(manifest.segments[0].id, 's1');
  assert.equal(manifest.segments[0].auditionApproved, false);
  assert.equal(manifest.segments[1].auditionApproved, true);
  assert.equal(manifest.multiVoice, false);
});

test('unauditioned or spliced narration never reaches the render command', () => {
  const dir = mkdtempSync(join(tmpdir(), 'render-demo-'));
  const marker = join(dir, 'rendered.txt');
  const renderCmd = `node -e "require('fs').writeFileSync('${marker}','x')"`;
  for (const manifest of [
    { segments: [{ id: 's1', text: 'line', voiceId: 'ava' }] },
    { segments: [seg('s1', 'ava', { spliced: true })] },
    { segments: [seg('s1', 'ava'), seg('s2', 'other-voice')] },
  ]) {
    const r = renderDemoVideo({ manifest, renderCmd });
    assert.equal(r.status, 1);
    assert.equal(r.rendered, false);
    assert.ok(r.failures.some((f) => f.includes('spliced_voice_generated_media')));
    assert.equal(existsSync(marker), false, 'render command must not run');
  }
});

test('auditioned single voice renders; render exit code propagates', () => {
  const dir = mkdtempSync(join(tmpdir(), 'render-demo-'));
  const marker = join(dir, 'rendered.txt');
  const manifest = { artifact: 'demo.mp4', segments: [seg('s1', 'ava'), seg('s2', 'ava')] };
  const ok = renderDemoVideo({
    manifest,
    renderCmd: `node -e "require('fs').writeFileSync('${marker}','x')"`,
  });
  assert.equal(ok.status, 0);
  assert.equal(ok.rendered, true);
  assert.equal(existsSync(marker), true);
  const failing = renderDemoVideo({ manifest, renderCmd: 'node -e "process.exit(3)"' });
  assert.equal(failing.status, 3);
});

test('CLI: script generates manifest, gate blocks render until auditioned', () => {
  const cli = join(dirname(fileURLToPath(import.meta.url)), 'render_demo_video.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'render-demo-'));
  const marker = join(dir, 'rendered.txt');
  const scriptPath = join(dir, 'script.json');
  const renderCmd = `node -e "require('fs').writeFileSync('${marker}','x')"`;
  const runCli = () => {
    try {
      const out = execFileSync('node',
        [cli, '--script', scriptPath, '--render', renderCmd], { encoding: 'utf8' });
      return { code: 0, out };
    } catch (e) { return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }; }
  };

  writeFileSync(scriptPath, JSON.stringify({
    artifact: 'demo.mp4',
    segments: [{ id: 's1', text: 'hello', voiceId: 'ava' }],
  }));
  const blocked = runCli();
  assert.equal(blocked.code, 1);
  assert.match(blocked.out, /auditionApproved is not true/);
  assert.match(blocked.out, /render not run/);
  assert.equal(existsSync(marker), false);
  const generated = JSON.parse(
    readFileSync(join(dir, 'narration-manifest.json'), 'utf8'));
  assert.equal(generated.segments[0].auditionApproved, false);

  writeFileSync(scriptPath, JSON.stringify({
    artifact: 'demo.mp4',
    segments: [seg('s1', 'ava')],
  }));
  const allowed = runCli();
  assert.equal(allowed.code, 0, allowed.out);
  assert.equal(existsSync(marker), true);
});
