// node --test tool/escape_ledger.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeRates, validateLedger } from './escape_ledger.mjs';

const tool = join(dirname(fileURLToPath(import.meta.url)), 'escape_ledger.mjs');
const entry = (i, over = {}) => ({
  id: `esc-${i}`, date: `2026-12-${String(i).padStart(2, '0')}`,
  escapeClass: 'meta_copy', severity: 'high', foundBy: 'owner',
  priorGate: null, ownerNamedBefore: false,
  repeatedForGate: false, repeatedForOwner: false,
  regressionTest: 'regression.test.mjs', status: 'closed', ...over,
});
function fixture(entries) {
  const dir = mkdtempSync(join(tmpdir(), 'severino-ledger-'));
  mkdirSync(join(dir, 'benchmark'), { recursive: true });
  writeFileSync(join(dir, 'regression.test.mjs'), '// regression');
  writeFileSync(join(dir, 'benchmark/escapes.json'),
    JSON.stringify({ version: 1, window: 20, entries }));
  return dir;
}
function run(dir) {
  try { return { code: 0, out: execFileSync('node', [tool, '--root', dir], { encoding: 'utf8' }) }; }
  catch (e) { return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }; }
}

test('two rates diverge: owner-named without gate counts only for owner', () => {
  const entries = Array.from({ length: 10 }, (_, i) => entry(i + 1));
  entries[0] = entry(1, { ownerNamedBefore: true, repeatedForOwner: true });
  entries[1] = entry(2, { priorGate: 'copy_gate', repeatedForGate: true,
    ownerNamedBefore: true, repeatedForOwner: true });
  const r = computeRates(entries);
  assert.equal(r.n, 10);
  assert.equal(r.repeatedForGate.rate, 0.1);
  assert.equal(r.repeatedForOwner.rate, 0.2);
  assert.equal(r.releaseCriterion, 'pass');
});

test('n<10 is insufficient data, never a pass', () => {
  const r = computeRates([entry(1), entry(2)]);
  assert.equal(r.insufficientData, true);
  assert.equal(r.releaseCriterion, 'insufficient-data');
});

test('window is the last 20 escapes', () => {
  const entries = Array.from({ length: 25 }, (_, i) => entry(i + 1));
  entries[0] = entry(1, { priorGate: 'g', repeatedForGate: true });
  assert.equal(computeRates(entries).repeatedForGate.count, 0);
});

test('unclassified escape and ghost regression fail closed', () => {
  const bad = fixture([entry(1, { escapeClass: '' }),
    entry(2, { regressionTest: 'nope.test.mjs' })]);
  const r = run(bad);
  assert.equal(r.code, 1);
  assert.match(r.out, /escapeClass slug/);
  assert.match(r.out, /escape_without_regression/);
});

test('inconsistent repeated flags fail closed', () => {
  const dir = fixture([entry(1, { repeatedForGate: true })]);
  const ledger = JSON.parse(
    Buffer.from(JSON.stringify({ version: 1, entries: [entry(1, { repeatedForGate: true })] })));
  assert.ok(validateLedger(ledger, dir).some((f) => /inconsistent/.test(f)));
  assert.equal(run(dir).code, 1);
});

test('valid ledger passes and prints both rates', () => {
  const r = run(fixture(Array.from({ length: 10 }, (_, i) => entry(i + 1))));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /repeated-for-gate/);
  assert.match(r.out, /repeated-for-owner/);
});

test('burden classes are known slugs; invented burden slug fails', () => {
  const ok = fixture([entry(1, { escapeClass: 'owner_ordered_doable_steps' }),
    entry(2, { escapeClass: 'human_step_surface_not_prepared' }),
    entry(3, { escapeClass: 'waiting_for_order' })]);
  assert.equal(run(ok).code, 0);
  const bad = fixture([entry(1, { escapeClass: 'burden_annoying' })]);
  const r = run(bad);
  assert.equal(r.code, 1);
  assert.match(r.out, /unknown burden class/);
});
