import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectReferenceData } from './collect_reference_data.mjs';
import { checkReferenceData } from './reference_data_gate.mjs';

const items = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));
const root = () => mkdtempSync(join(tmpdir(), 'collect-ref-'));

test('full collection writes coverage manifest the gate accepts', () => {
  const dir = root();
  const { failures, written } = collectReferenceData(
    { datasets: [{ name: 'catalog', scope: 'full-catalog', totalKnown: 3, items: items(3) }] },
    dir);
  assert.deepEqual(failures, []);
  assert.deepEqual(written, ['seed/catalog.json']);
  const data = JSON.parse(readFileSync(join(dir, 'seed/catalog.json'), 'utf8'));
  assert.deepEqual(data.coverage, { scope: 'full-catalog', totalKnown: 3, collected: 3 });
  assert.deepEqual(checkReferenceData(dir), []);
});

test('partial collection declared full-catalog fails and writes nothing', () => {
  const dir = root();
  const { failures, written } = collectReferenceData(
    { datasets: [{ name: 'catalog', scope: 'full-catalog', totalKnown: 300, items: items(40) }] },
    dir);
  assert.ok(failures.some((f) => f.includes('featured_only_reference_data')));
  assert.deepEqual(written, []);
  assert.equal(existsSync(join(dir, 'seed/catalog.json')), false);
});

test('featured-only without reason fails; with reason writes and passes', () => {
  const bad = collectReferenceData(
    { datasets: [{ name: 'highlights', scope: 'featured-only', totalKnown: 300, items: items(40) }] },
    root());
  assert.ok(bad.failures.some((f) => f.includes('featured-only coverage needs a reason')));
  assert.deepEqual(bad.written, []);

  const dir = root();
  const good = collectReferenceData(
    { datasets: [{ name: 'highlights', scope: 'featured-only', totalKnown: 300,
      reason: 'source exposes featured items only; full catalog has no addressable pages',
      items: items(40) }] },
    dir);
  assert.deepEqual(good.failures, []);
  assert.deepEqual(checkReferenceData(dir), []);
});

test('declared collected diverging from items fails (derived, not typed)', () => {
  const { failures, written } = collectReferenceData(
    { datasets: [{ name: 'catalog', scope: 'full-catalog', totalKnown: 300,
      collected: 300, items: items(40) }] },
    root());
  assert.ok(failures.some((f) => f.includes('collected is derived')));
  assert.deepEqual(written, []);
});

test('one bad dataset blocks the whole batch; bad names cannot escape seed/', () => {
  const dir = root();
  const { failures, written } = collectReferenceData(
    { datasets: [
      { name: 'catalog', scope: 'full-catalog', totalKnown: 2, items: items(2) },
      { name: '../escape', scope: 'full-catalog', totalKnown: 1, items: items(1) },
    ] },
    dir);
  assert.ok(failures.length > 0);
  assert.deepEqual(written, []);
  assert.equal(existsSync(join(dir, 'seed/catalog.json')), false);
});

test('CLI: seeded partial-as-full sources exit 1, honest sources exit 0', () => {
  const cli = join(dirname(fileURLToPath(import.meta.url)), 'collect_reference_data.mjs');
  const dir = root();
  const runCli = (sources) => {
    const path = join(dir, 'sources.json');
    writeFileSync(path, JSON.stringify(sources));
    try {
      const out = execFileSync('node', [cli, '--sources', path, '--root', dir], { encoding: 'utf8' });
      return { code: 0, out };
    } catch (e) { return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }; }
  };
  const bad = runCli({ datasets: [{ name: 'catalog', scope: 'full-catalog', totalKnown: 300, items: items(40) }] });
  assert.equal(bad.code, 1);
  assert.match(bad.out, /featured_only_reference_data/);
  const good = runCli({ datasets: [{ name: 'catalog', scope: 'full-catalog', totalKnown: 2, items: items(2) }] });
  assert.equal(good.code, 0, good.out);
  assert.match(good.out, /collect: PASS/);
});
