import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Gates that run both in this repo and inside scaffolded app repos are
// copied into the template byte-identical. Drift between the copies
// means CI in an app enforces a different rule than the one tested
// here — fail instead of discovering it in a delivery.
const here = dirname(fileURLToPath(import.meta.url));
const SYNCED = [
  'reference_data_gate.mjs',
  'reference_data_gate.test.mjs',
  'collect_reference_data.mjs',
  'collect_reference_data.test.mjs',
];

test('template copies of shared gates are byte-identical to root tool/', () => {
  for (const name of SYNCED) {
    const rootCopy = readFileSync(join(here, name), 'utf8');
    const templateCopy = readFileSync(
      join(here, '..', 'templates/flutter-firebase/tool', name), 'utf8');
    assert.equal(templateCopy, rootCopy,
      `${name}: template copy drifted from tool/ — copy the canonical file over`);
  }
});
