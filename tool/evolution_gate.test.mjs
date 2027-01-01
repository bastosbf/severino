import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateQueue, validateScorecard } from './evolution_gate.mjs';

const ok = { id: 'x', source: 'briefing', state: 'candidate', ownerStep: 'agent', nextAction: 'validate' };
test('honest queue passes', () => assert.deepEqual(validateQueue({ items: [ok] }), []));
test('mutant: rejected without reason fails', () => {
  const f = validateQueue({ items: [{ ...ok, state: 'rejected' }] });
  assert.ok(f.some((x) => x.includes('dies silently')));
});
test('mutant: blocked without unblock act fails', () => {
  const f = validateQueue({ items: [{ ...ok, state: 'blocked', reason: 'quota' }] });
  assert.ok(f.some((x) => x.includes('unblock')));
});
test('mutant: awaiting-owner without lot fails', () => {
  const f = validateQueue({ items: [{ ...ok, state: 'awaiting-owner', evidence: 'record.md' }] });
  assert.ok(f.some((x) => x.includes('without lot')));
});
test('mutant: gated without evidence fails', () => {
  const f = validateQueue({ items: [{ ...ok, state: 'gated' }] });
  assert.ok(f.some((x) => x.includes('without evidence')));
});
test('scorecard: blended tier and unregistered component fail', () => {
  const f = validateScorecard({ tiers: { light: {} }, metrics: {}, components: [{ name: 'skills' }], cadence: {} });
  assert.equal(f.length, 3);
});
