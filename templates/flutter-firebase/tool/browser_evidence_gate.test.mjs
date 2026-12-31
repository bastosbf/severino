// node --test tool/browser_evidence_gate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import {
  validateBrowserProof, requiredBrowserProof, BROWSER_PROOF_SECTIONS,
  checkClassicScriptModules,
} from './browser_evidence_gate.mjs';

const sha = (s) => createHash('sha256').update(s).digest('hex');
const EXPORT = 'id,name\n1,alpha\n';
const now = Date.now();
const fresh = new Date(now - 3600_000).toISOString();

function root() {
  const dir = mkdtempSync(join(tmpdir(), 'browser-proof-'));
  const files = {
    'evidence/export.csv': EXPORT,
    'evidence/viewport-390.png': 'png-390',
    'evidence/boot.png': 'png-boot',
    'evidence/boot-signed-out.png': 'png-boot-signed-out',
    'evidence/login.png': 'png-login',
    'evidence/home.png': 'png-home',
    'evidence/state-selected.png': 'png-selected',
    'evidence/state-error.png': 'png-error',
    'evidence/state-loading.png': 'png-loading',
    'evidence/state-success.png': 'png-success',
    'evidence/state-double-tap.png': 'png-double-tap',
    'evidence/state-field-empty.png': 'png-field-empty',
    'evidence/state-field-filled.png': 'png-field-filled',
    'evidence/state-post-action.png': 'png-post-action',
  };
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

const good = () => ({
  bootSignedOut: {
    url: 'https://app.example.web.app', errorOverlay: false,
    navigationVisible: true,
    screenshotPath: 'evidence/boot-signed-out.png',
    sha256: sha('png-boot-signed-out'), measuredAt: fresh,
  },
  smokeSignedIn: {
    url: 'https://app.example.web.app', accountRole: 'owner',
    homeInteractiveMs: 2400, measuredAt: fresh,
  },
  exportTriggered: {
    fileName: 'evidence/export.csv', bytes: Buffer.byteLength(EXPORT),
    sha256: sha(EXPORT), measuredAt: fresh,
  },
  viewport390: {
    width: 390, height: 844, screenshotPath: 'evidence/viewport-390.png',
    sha256: sha('png-390'), measuredAt: fresh,
  },
  stateCaptures: {
    width: 390, measuredAt: fresh,
    states: {
      selected: { screenshotPath: 'evidence/state-selected.png', sha256: sha('png-selected') },
      error: { screenshotPath: 'evidence/state-error.png', sha256: sha('png-error') },
      loading: { screenshotPath: 'evidence/state-loading.png', sha256: sha('png-loading') },
      success: { screenshotPath: 'evidence/state-success.png', sha256: sha('png-success') },
      doubleTap: { screenshotPath: 'evidence/state-double-tap.png', sha256: sha('png-double-tap') },
      fieldEmpty: { screenshotPath: 'evidence/state-field-empty.png', sha256: sha('png-field-empty') },
      fieldFilled: { screenshotPath: 'evidence/state-field-filled.png', sha256: sha('png-field-filled') },
      postAction: { screenshotPath: 'evidence/state-post-action.png', sha256: sha('png-post-action') },
    },
  },
  trajectory: {
    measuredAt: fresh,
    steps: [
      { name: 'boot', durationMs: 800, screenshotPath: 'evidence/boot.png', sha256: sha('png-boot') },
      { name: 'login', durationMs: 1500, screenshotPath: 'evidence/login.png', sha256: sha('png-login') },
      { name: 'home', durationMs: 2400, screenshotPath: 'evidence/home.png', sha256: sha('png-home') },
    ],
  },
});
const all = new Set(BROWSER_PROOF_SECTIONS);
const check = (proof, opts = {}) =>
  validateBrowserProof(proof, { root: root(), required: all, now, ...opts });

test('complete fresh browser proof passes', () => {
  assert.deepEqual(check(good()), []);
});

test('declared pass without evidence fails; nothing required + absent passes', () => {
  assert.ok(check(undefined).every((f) => /browser_proof_missing/.test(f)));
  assert.equal(check(undefined).length, 6);
  assert.deepEqual(
    validateBrowserProof(undefined, { root: root(), required: new Set(), now }), []);
  const partial = good(); delete partial.exportTriggered;
  assert.ok(check(partial).some((f) => /exportTriggered missing/.test(f)));
  // export honestly na: not required, absent section passes.
  const req = requiredBrowserProof([
    { id: 'export_triggered', result: 'na' },
    { id: 'smoke_signed_in', result: 'pass' },
    { id: 'home_interactive_measured', result: 'pass' },
    { id: 'first_viewport_budget', result: 'pass' },
  ]);
  assert.deepEqual([...req].sort(),
    ['bootSignedOut', 'smokeSignedIn', 'stateCaptures', 'trajectory', 'viewport390']);
  assert.deepEqual(validateBrowserProof(partial,
    { root: root(), required: req, now }), []);
});

test('wrong hash, missing file, wrong bytes, escaping path fail', () => {
  let p = good(); p.exportTriggered.sha256 = sha('other');
  assert.ok(check(p).some((f) => /sha256 mismatch/.test(f)));
  p = good(); p.viewport390.screenshotPath = 'evidence/ghost.png';
  assert.ok(check(p).some((f) => /does not exist/.test(f)));
  p = good(); p.exportTriggered.bytes = 1;
  assert.ok(check(p).some((f) => /bytes 1 != actual/.test(f)));
  p = good(); p.trajectory.steps[0].screenshotPath = '../outside.png';
  assert.ok(check(p).some((f) => /escapes the repo root/.test(f)));
  p = good(); delete p.exportTriggered.sha256;
  assert.ok(check(p).some((f) => /sha256 missing\/malformed/.test(f)));
});

test('slow or unmeasured home fails', () => {
  let p = good(); p.smokeSignedIn.homeInteractiveMs = 10_001;
  assert.ok(check(p).some((f) => /home_too_slow/.test(f)));
  p = good(); delete p.smokeSignedIn.homeInteractiveMs;
  assert.ok(check(p).some((f) => /home unmeasured/.test(f)));
  p = good(); p.smokeSignedIn.url = 'http://app.example.web.app';
  assert.ok(check(p).some((f) => /live https URL/.test(f)));
  p = good(); p.smokeSignedIn.accountRole = '';
  assert.ok(check(p).some((f) => /accountRole missing/.test(f)));
});

test('wrong viewport width fails', () => {
  const p = good(); p.viewport390.width = 1440;
  assert.ok(check(p).some((f) => /width 1440 !== 390/.test(f)));
});

test('stale, future, and undated proof fail; age window configurable', () => {
  const old = new Date(now - 8 * 24 * 3600_000).toISOString();
  let p = good(); p.smokeSignedIn.measuredAt = old;
  assert.ok(check(p).some((f) => /older than 7 days/.test(f)));
  assert.deepEqual(check(p, { maxAgeDays: 30 }), []);
  assert.deepEqual(check(p, { maxAgeDays: 0 }), []);
  p = good(); p.exportTriggered.measuredAt = new Date(now + 3600_000).toISOString();
  assert.ok(check(p).some((f) => /in the future/.test(f)));
  p = good(); delete p.trajectory.measuredAt;
  assert.ok(check(p).some((f) => /measuredAt missing\/invalid/.test(f)));
});

test('trajectory must be boot, login, home with timings and screenshots', () => {
  let p = good(); p.trajectory.steps = p.trajectory.steps.slice(1);
  assert.ok(check(p).some((f) => /exactly boot, login, home/.test(f)));
  p = good(); [p.trajectory.steps[0], p.trajectory.steps[1]] =
    [p.trajectory.steps[1], p.trajectory.steps[0]];
  assert.ok(check(p).some((f) => /exactly boot, login, home/.test(f)));
  p = good(); delete p.trajectory.steps[2].durationMs;
  assert.ok(check(p).some((f) => /steps\.home: durationMs/.test(f)));
  p = good(); p.trajectory.steps[1].sha256 = sha('swapped');
  assert.ok(check(p).some((f) => /steps\.login.*sha256 mismatch/.test(f)));
});

test('unknown section (typo) fails even when nothing is required', () => {
  const p = good(); p.smokeSignedin = p.smokeSignedIn; delete p.smokeSignedIn;
  assert.ok(check(p).some((f) => /unknown section/.test(f)));
  assert.ok(validateBrowserProof({ exportTriggerd: {} },
    { root: root(), required: new Set(), now })
    .some((f) => /unknown section/.test(f)));
});

test('signed-out boot: overlay or missing navigation is a hard fail', () => {
  let p = good(); p.bootSignedOut.errorOverlay = true;
  assert.ok(check(p).some((f) => /boot_error_overlay/.test(f)));
  p = good(); p.bootSignedOut.navigationVisible = false;
  assert.ok(check(p).some((f) => /boot_error_overlay/.test(f)));
  // Derived pass on a boot-gated item without boot proof fails closed:
  // an app scored from code reading cannot pass core journeys unopened.
  const req = requiredBrowserProof([
    { id: 'core_journeys_live', result: 'pass' },
    { id: 'primary_action_visible_works', result: 'pass' },
  ]);
  assert.deepEqual([...req], ['bootSignedOut']);
  assert.ok(validateBrowserProof(undefined,
    { root: root(), required: req, now })
    .some((f) => /bootSignedOut missing/.test(f)));
});

test('declared observation can stand in for a boot screenshot, sourced and hashed', () => {
  const dir = root();
  writeFileSync(join(dir, 'evidence/boot-observation.md'),
    'observed clean boot, no screenshot captured\n');
  const p = good();
  p.bootSignedOut = {
    url: 'https://app.example.web.app', errorOverlay: false,
    navigationVisible: true,
    observationPath: 'evidence/boot-observation.md',
    sha256: sha('observed clean boot, no screenshot captured\n'),
    source: 'parent agent live-browser proof 2026-12-26',
    measuredAt: fresh,
  };
  assert.deepEqual(validateBrowserProof(p,
    { root: dir, required: new Set(['bootSignedOut']), now }), []);
  // Anonymous or unhashed declared proof fails closed.
  delete p.bootSignedOut.source;
  assert.ok(validateBrowserProof(p, { root: dir, now })
    .some((f) => /named source/.test(f)));
  p.bootSignedOut.source = 'x'; p.bootSignedOut.sha256 = sha('other');
  assert.ok(validateBrowserProof(p, { root: dir, now })
    .some((f) => /sha256 mismatch/.test(f)));
});

test('classic script loading ES-module config fails the boot check', () => {
  const dir = root();
  writeFileSync(join(dir, 'index.html'),
    '<script src="firebase-config.js"></script><script src="app.js"></script>');
  writeFileSync(join(dir, 'firebase-config.js'),
    'export const firebaseConfig = {};\n');
  writeFileSync(join(dir, 'app.js'), 'window.x = 1;\n');
  assert.ok(checkClassicScriptModules(dir)
    .some((f) => /boot_error_overlay/.test(f)));
  // Fixed artifact: config lands on window, classic load parses.
  writeFileSync(join(dir, 'firebase-config.js'),
    'window.firebaseConfig = {};\n');
  assert.deepEqual(checkClassicScriptModules(dir), []);
  // Module scripts may import/export freely.
  writeFileSync(join(dir, 'index.html'),
    '<script type="module" src="app.js"></script>');
  writeFileSync(join(dir, 'app.js'),
    "import { firebaseConfig } from './firebase-config.js';\n");
  assert.deepEqual(checkClassicScriptModules(dir), []);
});

test('mutation round 2: missing flutter_bootstrap.js (build-generated) passes, other missing classic script fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'browser-proof-'));
  mkdirSync(join(dir, 'web'), { recursive: true });
  writeFileSync(join(dir, 'web/index.html'),
    '<script src="flutter_bootstrap.js" async></script>');
  assert.deepEqual(checkClassicScriptModules(dir, 'web/index.html'), []);
  writeFileSync(join(dir, 'web/index.html'),
    '<script src="config.js"></script>');
  assert.ok(checkClassicScriptModules(dir, 'web/index.html')
    .some((f) => f.includes('boot_error_overlay')));
});


test('feedback/loading pass requires per-state captures at 390px', () => {
  const req = requiredBrowserProof([
    { id: 'feedback_system', result: 'pass' },
    { id: 'loading_error_retry', result: 'pass' },
  ]);
  assert.deepEqual([...req], ['stateCaptures']);
  const missing = good(); delete missing.stateCaptures.states.error;
  assert.ok(check(missing).some((f) => /state_evidence_missing/.test(f)));
  const noPost = good(); delete noPost.stateCaptures.states.postAction;
  assert.ok(check(noPost).some((f) => /postAction/.test(f)),
    'post-action trajectory capture is required, not inferred');
  const wide = good(); wide.stateCaptures.width = 1280;
  assert.ok(check(wide).some((f) => /state_evidence_missing/.test(f)));
});
