import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DECLARATIONS, GATE_VERSION, dryRun, stampFailures, writeStamp,
} from './migration_dry_run.mjs';

const here = dirname(fileURLToPath(import.meta.url));

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'severino-migration-'));
  mkdirSync(join(root, 'tool'), { recursive: true });
  mkdirSync(join(root, 'lib'), { recursive: true });
  writeFileSync(join(root, 'tool', 'some_gate.mjs'), '// gate v1\n');
  writeFileSync(join(root, 'lib', 'main.dart'), 'void main() {}\n');
  return root;
}
const toolDir = (root) => join(root, 'tool');
const status = (report, file) =>
  report.declarations.find((d) => d.file === file).status;

test('legacy app: absent stamp passes enforcement, dry-run lists gaps', () => {
  const root = fixture();
  assert.deepEqual(stampFailures(root, toolDir(root)), []);
  const report = dryRun(root, toolDir(root));
  assert.equal(report.stamp.state, 'absent');
  assert.equal(status(report, 'operations.json'), 'missing-required');
  assert.equal(status(report, 'analytics.json'), 'absent-ok');
  assert.ok(report.actionNeeded.some((d) => d.file === 'operations.json'));
});

test('trigger in code without declaration = missing-conditional', () => {
  const root = fixture();
  writeFileSync(join(root, 'lib', 'main.dart'),
    'FirebaseAnalytics.instance.logEvent(name: "x");\n');
  const report = dryRun(root, toolDir(root));
  assert.equal(status(report, 'analytics.json'), 'missing-conditional');
});

test('dry-run writes nothing', () => {
  const root = fixture();
  const before = readdirSync(root).sort();
  dryRun(root, toolDir(root));
  assert.deepEqual(readdirSync(root).sort(), before);
});

test('stamp then clean; drifted gate file and stale version fail closed', () => {
  const root = fixture();
  const stamp = writeStamp(root, toolDir(root), '2027-01-01');
  assert.equal(stamp.gateVersion, GATE_VERSION);
  assert.deepEqual(stampFailures(root, toolDir(root)), []);
  assert.equal(dryRun(root, toolDir(root)).stamp.current, true);

  // Mutant: local gate edit after stamping (partial copy / hand patch).
  writeFileSync(join(root, 'tool', 'some_gate.mjs'), '// gate v1 patched\n');
  assert.ok(stampFailures(root, toolDir(root))
    .some((f) => f.includes('gate_file_drifted')));
  assert.deepEqual(dryRun(root, toolDir(root)).gateFiles.drifted, ['some_gate.mjs']);

});

test('missing stamped gate file fails; invalid stamp fails; invalid declaration reported', () => {
  const root = fixture();
  writeStamp(root, toolDir(root), '2027-01-01');
  mkdirSync(join(root, '.severino'), { recursive: true });
  writeFileSync(join(root, '.severino', 'operations.json'), '{nope');
  assert.equal(status(dryRun(root, toolDir(root)), 'operations.json'),
    'present-invalid');

  const stampPath = join(root, '.severino', 'gate-version.json');
  const stamp = JSON.parse(readFileSync(stampPath, 'utf8'));
  stamp.files['ghost_gate.mjs'] = 'deadbeef';
  writeFileSync(stampPath, JSON.stringify(stamp));
  assert.ok(stampFailures(root, toolDir(root))
    .some((f) => f.includes('gate_file_missing')));

  stamp.gateVersion = '2020-01-01.1';
  writeFileSync(stampPath, JSON.stringify(stamp));
  assert.ok(stampFailures(root, toolDir(root))
    .some((f) => f.includes('gate_stamp_stale')));

  writeFileSync(stampPath, 'not json');
  assert.ok(stampFailures(root, toolDir(root))
    .some((f) => f.includes('gate_stamp_invalid')));
});

test('every .severino file a gate reads is in DECLARATIONS (anti-drift)', () => {
  const known = new Set(DECLARATIONS.map((d) => d.file));
  for (const name of readdirSync(here).filter((n) => n.endsWith('.mjs'))) {
    const src = readFileSync(join(here, name), 'utf8');
    for (const m of src.matchAll(/\.severino\/([a-z-]+\.json)/g))
      assert.ok(known.has(m[1]),
        `${name} reads .severino/${m[1]} but migration_dry_run DECLARATIONS ` +
        `does not list it — a new declaration must enter the migration report`);
  }
});

test('template ships a current, undrifted stamp', () => {
  const templateRoot = join(here, '..');
  assert.deepEqual(stampFailures(templateRoot, here), [],
    'template stamp stale/drifted — run migration dry-run on the template, then --stamp');
});
