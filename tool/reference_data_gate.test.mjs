import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkReferenceData } from './reference_data_gate.mjs';

function seedDir(data) {
  const root = mkdtempSync(join(tmpdir(), 'ref-data-'));
  mkdirSync(join(root, 'seed'));
  writeFileSync(join(root, 'seed', 'catalog.json'), JSON.stringify(data));
  return root;
}

test('bare array with no coverage declaration fails', () => {
  const root = seedDir([{ id: 1 }, { id: 2 }]);
  assert.ok(checkReferenceData(root).some((f) => f.includes('featured_only_reference_data')));
});

test('featured-only without reason fails; with reason passes', () => {
  const bad = seedDir({ coverage: { scope: 'featured-only', totalKnown: 300, collected: 40 }, items: [] });
  assert.ok(checkReferenceData(bad).length > 0);
  const good = seedDir({
    coverage: { scope: 'featured-only', totalKnown: 300, collected: 40, reason: 'source exposes featured items only; full catalog has no addressable pages' },
    items: Array.from({ length: 40 }, (_, i) => ({ id: i + 1 })),
  });
  assert.deepEqual(checkReferenceData(good), []);
});

test('full-catalog claim with partial collection fails; complete passes', () => {
  const bad = seedDir({ coverage: { scope: 'full-catalog', totalKnown: 300, collected: 40 }, items: [] });
  assert.ok(checkReferenceData(bad).some((f) => f.includes('full-catalog')));
  const good = seedDir({ coverage: { scope: 'full-catalog', totalKnown: 300, collected: 300 }, items: Array.from({ length: 300 }, (_, i) => ({ id: i + 1 })) });
  assert.deepEqual(checkReferenceData(good), []);
});

test('no seed directory passes (nothing collected, nothing claimed)', () => {
  const root = mkdtempSync(join(tmpdir(), 'ref-data-'));
  assert.deepEqual(checkReferenceData(root), []);
});

test('mutation round 2: collected diverging from items and duplicate ids fail', () => {
  const short = seedDir({ coverage: { scope: 'full-catalog', totalKnown: 3, collected: 3 }, items: [{ id: 'a' }] });
  assert.ok(checkReferenceData(short).some((f) => f.includes('items carried')));
  const dup = seedDir({ coverage: { scope: 'full-catalog', totalKnown: 3, collected: 3 }, items: [{ id: 'a' }, { id: 'a' }, { id: 'b' }] });
  assert.ok(checkReferenceData(dup).some((f) => f.includes('duplicate item id')));
  const noItems = seedDir({ coverage: { scope: 'full-catalog', totalKnown: 3, collected: 3 } });
  assert.ok(checkReferenceData(noItems).some((f) => f.includes('items must be an array')));
});
