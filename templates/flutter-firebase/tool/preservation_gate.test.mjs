import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePreservation } from './preservation_gate.mjs';

const good = () => ({
  operations: [{
    id: 'live-deploy',
    kind: 'deploy',
    expected: [
      { name: 'API_BINDING', kind: 'binding', source: 'owner' },
      { name: 'admin-login', kind: 'credential', source: 'owner' },
      { name: 'measurementId', kind: 'config', source: 'system' },
    ],
    preserved: ['API_BINDING', 'admin-login'],
    deletesCredentials: false,
    rotatesCredentials: false,
    postCheck: {
      checkedAt: '2026-12-28T12:00:00Z',
      result: 'pass',
      missing: [],
      loginSmoke: { result: 'pass' },
    },
  }],
});

test('declared, preserved, post-checked overwrite passes', () => {
  assert.deepEqual(validatePreservation(good()), []);
});

test('seeded: deploy drops a binding — postCheck missing fails', () => {
  const p = good();
  p.operations[0].postCheck.missing = ['API_BINDING'];
  const f = validatePreservation(p);
  assert.ok(f.some((m) => m.includes('overwrite_drops_binding')), f.join('\n'));
});

test('seeded: owner binding expected but not preserved fails', () => {
  const p = good();
  p.operations[0].preserved = ['admin-login'];
  const f = validatePreservation(p);
  assert.ok(f.some((m) => m.includes('overwrite_drops_binding')), f.join('\n'));
});

test('seeded: reset deletes or rotates a credential fails', () => {
  for (const key of ['deletesCredentials', 'rotatesCredentials']) {
    const p = good();
    p.operations[0].kind = 'reset';
    p.operations[0][key] = true;
    const f = validatePreservation(p);
    assert.ok(f.some((m) => m.includes('seed_deletes_credential')), f.join('\n'));
  }
});

test('undeclared overwrite and unrun post-check fail closed', () => {
  assert.ok(validatePreservation({ operations: [] }).length > 0);
  assert.ok(validatePreservation(undefined).length > 0);
  const p = good();
  delete p.operations[0].postCheck;
  assert.ok(validatePreservation(p).length > 0);
  const q = good();
  q.operations[0].expected = [];
  assert.ok(validatePreservation(q).length > 0);
});

test('login smoke: required with credential, declared reason without', () => {
  const p = good();
  p.operations[0].postCheck.loginSmoke = { result: 'not_applicable', reason: 'no credential in this operation at all' };
  assert.ok(validatePreservation(p).some((m) => m.includes('seed_deletes_credential')));
  const q = good();
  q.operations[0].expected = q.operations[0].expected.filter((e) => e.kind !== 'credential');
  q.operations[0].preserved = ['API_BINDING'];
  q.operations[0].postCheck.loginSmoke = { result: 'not_applicable' };
  assert.ok(validatePreservation(q).length > 0);
  q.operations[0].postCheck.loginSmoke = { result: 'not_applicable', reason: 'static-only deploy, no auth surface touched' };
  assert.deepEqual(validatePreservation(q), []);
});
