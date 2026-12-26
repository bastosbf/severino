// node --test tool/recovery_proof.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRecoveryProof, validateRecoveryEvidence,
  sendPasswordReset, maskEmail } from './recovery_proof.mjs';

const tool = join(dirname(fileURLToPath(import.meta.url)), 'recovery_proof.mjs');
const proof = (over = {}) => ({
  version: 1, method: 'agent-inbox', accountRole: 'owner',
  ownerEmailMasked: 'a***@example.com',
  firebaseProjectId: 'example-project-id',
  accountCreatedAt: '2026-01-01T10:00:00Z',
  resetRequestedAt: '2026-01-01T10:05:00Z', resetSendHttpStatus: 200,
  inboxMessageReceivedAt: '2026-01-01T10:05:40Z',
  inboxSenderDomain: 'firebaseapp.com',
  resetLinkUsedAt: '2026-01-01T10:06:10Z',
  passwordChangedAt: '2026-01-01T10:06:30Z',
  signInWithNewPasswordAt: '2026-01-01T10:07:00Z', signInHttpStatus: 200,
  oldPasswordRejectedAt: '2026-01-01T10:07:30Z',
  performedBy: 'agent', humanStepsUsed: 0, ...over,
});

test('complete ordered chain passes', () => {
  assert.deepEqual(validateRecoveryProof(proof()), []);
  assert.deepEqual(validateRecoveryEvidence({ recoveryProof: proof() }), []);
});

test('send-200 alone is not proof (the original failure)', () => {
  const failures = validateRecoveryProof(
    { version: 1, resetSendHttpStatus: 200 });
  assert.ok(failures.length >= 5, failures.join('\n'));
  assert.match(failures.join('\n'), /inboxMessageReceivedAt/);
  assert.match(failures.join('\n'), /signInWithNewPasswordAt/);
});

test('console/Admin-SDK method and throwaway account fail', () => {
  assert.match(validateRecoveryProof(proof({ method: 'console' })).join('\n'),
    /method must be/);
  assert.match(validateRecoveryProof(proof({ accountRole: 'test-user' }))
    .join('\n'), /accountRole/);
});

test('out-of-order and stale timestamps fail', () => {
  assert.match(validateRecoveryProof(proof({
    inboxMessageReceivedAt: '2026-01-01T10:04:00Z' })).join('\n'),
    /before resetRequestedAt/);
  assert.match(validateRecoveryProof(proof({
    inboxMessageReceivedAt: '2026-01-01T10:40:00Z',
    resetLinkUsedAt: '2026-01-01T10:41:00Z',
    passwordChangedAt: '2026-01-01T10:41:30Z',
    signInWithNewPasswordAt: '2026-01-01T10:42:00Z',
    oldPasswordRejectedAt: '2026-01-01T10:42:30Z' })).join('\n'), />30min/);
});

test('secret material and unmasked email fail', () => {
  assert.match(validateRecoveryProof(proof({
    resetLink: 'https://example.com/?mode=resetPassword&oobCode=x' }))
    .join('\n'), /secret-bearing|reset link/);
  assert.match(validateRecoveryProof(proof({ note: '[credential:abc]' }))
    .join('\n'), /secret material/);
  assert.match(validateRecoveryProof(proof({
    ownerEmailMasked: 'someone@example.com' })).join('\n'), /masked/);
});

test('owner-performed proof must count human steps', () => {
  assert.match(validateRecoveryProof(proof({ performedBy: 'owner' }))
    .join('\n'), /burden fraud/);
  assert.deepEqual(validateRecoveryProof(proof(
    { performedBy: 'owner', humanStepsUsed: 1 })), []);
});

test('record claiming verified without proof fails; with proof passes', () => {
  const bare = { conditions: { B: { adminDeliveredRecoveryVerified: true } } };
  assert.match(validateRecoveryEvidence(bare).join('\n'), /no recoveryProof/);
  const full = { conditions: { B: {
    adminDeliveredRecoveryVerified: true, recoveryProof: proof() } } };
  assert.deepEqual(validateRecoveryEvidence(full), []);
  const honest = { conditions: { B: { adminDeliveredRecoveryVerified: false } } };
  assert.deepEqual(validateRecoveryEvidence(honest), []);
});

test('sendPasswordReset posts PASSWORD_RESET and returns no secret', async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url, init };
    return { status: 200 };
  };
  const out = await sendPasswordReset({
    email: 'agent@example.com', apiKey: 'public-key', fetchImpl,
    now: () => new Date('2026-01-01T10:05:00Z') });
  assert.match(seen.url, /identitytoolkit\.googleapis\.com\/v1\/accounts:sendOobCode/);
  assert.deepEqual(JSON.parse(seen.init.body),
    { requestType: 'PASSWORD_RESET', email: 'agent@example.com' });
  assert.deepEqual(out, { resetRequestedAt: '2026-01-01T10:05:00.000Z',
    resetSendHttpStatus: 200, ownerEmailMasked: 'a***@example.com' });
  assert.equal(maskEmail('agent@example.com'), 'a***@example.com');
});

test('CLI --validate gates a file; --send-reset refuses without the flag', () => {
  const dir = mkdtempSync(join(tmpdir(), 'severino-recovery-'));
  const good = join(dir, 'good.json');
  writeFileSync(good, JSON.stringify({ recoveryProof: proof() }));
  assert.match(execFileSync('node', [tool, '--validate', good],
    { encoding: 'utf8' }), /PASS/);
  const bad = join(dir, 'bad.json');
  writeFileSync(bad, JSON.stringify({ resetSendHttpStatus: 200 }));
  assert.throws(() => execFileSync('node', [tool, '--validate', bad],
    { encoding: 'utf8' }), /FAIL/);
  // No explicit flag: refuses before any network call.
  try {
    execFileSync('node', [tool, '--send-reset', '--email',
      'agent@example.com', '--api-key', 'public-key'], { encoding: 'utf8' });
    assert.fail('must refuse');
  } catch (e) {
    assert.equal(e.status, 2);
    assert.match(`${e.stdout ?? ''}${e.stderr ?? ''}`, /refusing/);
  }
});
