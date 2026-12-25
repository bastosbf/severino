// Pre-push gate self-tests: node --test tool/prepush.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const gate = join(dirname(fileURLToPath(import.meta.url)), 'prepush.mjs');

function fixture(workflow, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'severino-prepush-'));
  const files = {
    '.github/workflows/deploy-live.yml': workflow,
    'lib/main.dart': 'void main() {}',
    ...extra,
  };
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

function run(dir, extra = []) {
  try {
    const out = execFileSync('node', [gate, '--root', dir, ...extra], { encoding: 'utf8' });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` };
  }
}

const WF = `
name: Deploy
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Analyze
        run: echo analyze-ok
      - run: |
          echo test-ok
          echo build-ok
      - name: Deploy
        env:
          KEY: \${{ secrets.DEPLOY_KEY }}
        run: |
          printf '%s' "$KEY" > /tmp/key.json
          firebase deploy --only hosting
`;

test('discovers and runs pre-deploy steps, skips secret/deploy', () => {
  const r = run(fixture(WF));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /analyze-ok/);
  assert.match(r.out, /SKIP.*Deploy/);
  assert.match(r.out, /prepush PASS: 2 CI steps/);
});

test('failing step stops the gate (CI error caught locally)', () => {
  const r = run(fixture(WF.replace('echo analyze-ok', 'echo boom; exit 3')));
  assert.equal(r.code, 1);
  assert.match(r.out, /prepush FAIL at "Analyze"/);
  assert.doesNotMatch(r.out, /== echo test-ok ==/);
});

test('missing local tool fails closed, never skips', () => {
  const r = run(fixture(WF.replace('echo analyze-ok', 'severino-no-such-tool-xyz --version')));
  assert.equal(r.code, 1);
  assert.match(r.out, /prepush FAIL/);
});

test('post-deploy live verification is skipped, not mirrored', () => {
  const wf = WF + `      - name: Verify live deploy
        env:
          EXPECT_SHA: \${{ github.sha }}
        run: node tool/verify_live_deploy.mjs --url https://x.web.app/version.json --expect "$EXPECT_SHA"
`;
  const r = run(fixture(wf));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /SKIP.*Verify live deploy/);
});

test('unresolvable expression fails instead of silent skip', () => {
  const r = run(fixture(WF.replace('echo analyze-ok', 'echo ${{ matrix.os }}')));
  assert.equal(r.code, 1);
  assert.match(r.out, /cannot be mirrored/);
});

test('no workflow = fail, push would be unverified', () => {
  const dir = mkdtempSync(join(tmpdir(), 'severino-prepush-'));
  const r = run(dir);
  assert.equal(r.code, 1);
  assert.match(r.out, /nothing to mirror/);
});

test('evidence binds the tree: edit after green invalidates', () => {
  const dir = fixture(WF);
  assert.equal(run(dir).code, 0);
  assert.equal(run(dir, ['--check']).code, 0);
  appendFileSync(join(dir, 'lib/main.dart'), '\n// edited after green\n');
  const r = run(dir, ['--check']);
  assert.equal(r.code, 1);
  assert.match(r.out, /tree changed after the green run/);
});

test('duplicate commands across workflows run once', () => {
  const dir = fixture(WF, { '.github/workflows/deploy-preview.yml': WF });
  const r = run(dir, ['--dry-run']);
  assert.equal(r.code, 0, r.out);
  assert.equal((r.out.match(/RUN /g) ?? []).length, 2);
});
