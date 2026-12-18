// Gate self-tests: node --test tool/severino_gate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const gate = join(dirname(fileURLToPath(import.meta.url)), 'severino_gate.mjs');

function fixture(overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'severino-gate-'));
  const files = {
    'lib/firebase_options.dart': "measurementId: 'G-ABC123XYZ', projectId: 'real-app'",
    'lib/main.dart': 'FirebaseAnalytics.instance.logAppOpen(); /* Built with Severino */',
    'firestore.rules': 'allow read: if request.auth != null;',
    'test/rules.test.mjs': 'await assertFails(getDoc(ref));',
    ...overrides,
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

test('clean app passes', () => assert.equal(run(fixture()).code, 0));

test('placeholder measurementId fails', () => {
  const r = run(fixture({ 'lib/firebase_options.dart': "measurementId: 'REPLACE_ME'" }));
  assert.equal(r.code, 1);
  assert.match(r.out, /placeholder|measurementId/);
});

test('missing measurementId fails even without placeholder', () => {
  const r = run(fixture({ 'lib/firebase_options.dart': "projectId: 'real-app'" }));
  assert.equal(r.code, 1);
  assert.match(r.out, /measurementId absent/);
});

test('secret fails without leaking the value', () => {
  const fake = 'ghp_' + 'A'.repeat(36);
  const r = run(fixture({ 'lib/leak.dart': `const t = '${fake}';` }));
  assert.equal(r.code, 1);
  assert.match(r.out, /secret-scan github-token/);
  assert.ok(!r.out.includes(fake), 'gate must never print the secret value');
});

test('open rules fail', () => {
  const r = run(fixture({ 'firestore.rules': 'allow read, write: if true;' }));
  assert.equal(r.code, 1);
  assert.match(r.out, /open/);
});

test('evidence required mode fails when absent, passes when valid', () => {
  assert.equal(run(fixture(), ['--evidence']).code, 1);
  const ev = JSON.stringify({
    adminDelivered: true,
    analyticsCollecting: true,
    smoke: {
      result: 'pass', url: 'https://app.web.app', commit: 'abc123',
      timestamp: new Date().toISOString(), role: 'admin', homeInteractiveMs: 2400,
    },
    judge: {
      verdict: 'pass', total: 86,
      scores: { completeness: 21, ux: 16, securityData: 13 },
      hardFails: [],
      journeys: [{ role: 'admin', viewport: '390x844', evidence: 'evidence/judge/admin.png' }],
      escapedDefects: [],
    },
  });
  assert.equal(run(fixture({ '.severino/evidence.json': ev }), ['--evidence']).code, 0);
});

test('evidence with password field fails', () => {
  const ev = JSON.stringify({ adminDelivered: true, analyticsCollecting: true, password: 'x',
    smoke: { result: 'pass', url: 'u', commit: 'c', timestamp: new Date().toISOString(), role: 'admin', homeInteractiveMs: 1 } });
  const r = run(fixture({ '.severino/evidence.json': ev }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /never carries credentials/);
});


test('completeness matrix validates cells', () => {
  const good = JSON.stringify({ version: 1, cells: [
    { entity: 'item', actor: 'member', action: 'create', states: ['empty', 'invalid'],
      status: 'included', evidence: 'live journey create + read-back' },
    { entity: 'item', actor: 'visitor', action: 'delete', states: ['no-permission'],
      status: 'non-goal', reason: 'visitors never mutate data' },
  ]});
  assert.equal(run(fixture({ '.severino/completeness.json': good }), ['--completeness']).code, 0);
  const bad = JSON.stringify({ version: 1, cells: [
    { entity: 'item', actor: 'member', action: 'export', states: ['empty'], status: 'later' },
  ]});
  const r = run(fixture({ '.severino/completeness.json': bad }), ['--completeness']);
  assert.equal(r.code, 1);
  assert.match(r.out, /later cell needs reason and risk/);
});

test('judge fail blocks evidence mode', () => {
  const ev = JSON.stringify({
    adminDelivered: true, analyticsCollecting: true,
    smoke: { result: 'pass', url: 'u', commit: 'c', timestamp: new Date().toISOString(),
      role: 'admin', homeInteractiveMs: 1 },
    judge: { verdict: 'fail', total: 72, scores: { completeness: 16, ux: 13, securityData: 13 },
      hardFails: ['analytics_not_collecting'], journeys: [], escapedDefects: [] },
  });
  const r = run(fixture({ '.severino/evidence.json': ev }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /judge\.verdict/);
});
