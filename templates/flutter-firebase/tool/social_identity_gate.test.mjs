// Adversarial self-tests: node --test tool/social_identity_gate.test.mjs
// Seeded with the shapes this gate exists to catch: provider button
// shipped with no linking contract, manifest claiming the contract
// with no implementation, each contract value weakened one at a time,
// and the console step claimed without a recorded human-step card.
// Also the non-triggers: a comment naming a provider and phone-auth
// credentials are not social identity.
import { test } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { checkSocialIdentity } from './social_identity_gate.mjs';

const PROVIDER_CODE = `
  Future<void> signInWithGoogle() async {
    final provider = GoogleAuthProvider();
    await FirebaseAuth.instance.signInWithPopup(provider);
  }
`;

const MANIFEST = {
  providers: ['google.com'],
  linking: 'verified-email-unique-in-scope',
  unmatchedSignUp: 'approval-queue-no-access',
  systemAccountProviderSignIn: false,
  existingLoginPreserved: true,
  linkUnlink: 'profile-with-confirmation',
  emailMismatch: 'never-assume-account',
  consoleEnablement: 'automated-verified',
};

function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), 'social-identity-gate-'));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(rel)), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}

const withManifest = (overrides = {}, extra = {}) => fixture({
  'lib/sign_in_page.dart': PROVIDER_CODE,
  '.severino/social-identity.json': JSON.stringify({ ...MANIFEST, ...overrides }),
  ...extra,
});

test('capability absent: no code, no manifest passes', () => {
  const dir = fixture({ 'lib/main.dart': 'void main() {}' });
  assert.deepEqual(checkSocialIdentity(dir), []);
});

test('comment naming a provider does not trigger the module', () => {
  const dir = fixture({
    'lib/sign_in_page.dart':
      '/// Email/password sign-in. (Google sign-in can be added later.)\nclass SignInPage {}',
  });
  assert.deepEqual(checkSocialIdentity(dir), []);
});

test('phone-auth credential does not trigger the module', () => {
  const dir = fixture({
    'lib/phone.dart':
      'await auth.signInWithCredential(PhoneAuthProvider.credential(smsCode: code));',
  });
  assert.deepEqual(checkSocialIdentity(dir), []);
});

test('provider code without manifest fails undeclared', () => {
  const dir = fixture({ 'lib/sign_in_page.dart': PROVIDER_CODE });
  const f = checkSocialIdentity(dir);
  assert.ok(f.some((x) => x.includes('social_identity_undeclared')), f.join('\n'));
});

test('manifest without provider code fails unimplemented', () => {
  const dir = fixture({
    'lib/main.dart': 'void main() {}',
    '.severino/social-identity.json': JSON.stringify(MANIFEST),
  });
  const f = checkSocialIdentity(dir);
  assert.ok(f.some((x) => x.includes('social_identity_unimplemented')), f.join('\n'));
});

test('full contract with provider code passes', () =>
  assert.deepEqual(checkSocialIdentity(withManifest()), []));

for (const [field, weak] of [
  ['providers', []],
  ['providers', ['google.com', 'google.com']],
  ['linking', 'email-match'],
  ['unmatchedSignUp', 'create-account'],
  ['systemAccountProviderSignIn', true],
  ['existingLoginPreserved', false],
  ['linkUnlink', 'automatic'],
  ['emailMismatch', 'merge-accounts'],
  ['consoleEnablement', 'assumed-done'],
]) {
  test(`weakened ${field}=${JSON.stringify(weak)} fails`, () => {
    const f = checkSocialIdentity(withManifest({ [field]: weak }));
    assert.ok(f.some((x) => x.includes(field)), f.join('\n'));
  });
}

test('prepared human step without humanStepId fails', () => {
  const f = checkSocialIdentity(withManifest({ consoleEnablement: 'prepared-human-step' }));
  assert.ok(f.some((x) => x.includes('humanStepId')), f.join('\n'));
});

test('humanStepId claimed but no recorded card fails', () => {
  const f = checkSocialIdentity(withManifest({
    consoleEnablement: 'prepared-human-step', humanStepId: 'enable-google',
  }));
  assert.ok(f.some((x) => x.includes('human-steps.json missing')), f.join('\n'));
});

test('humanStepId not among recorded steps fails', () => {
  const f = checkSocialIdentity(withManifest(
    { consoleEnablement: 'prepared-human-step', humanStepId: 'enable-google' },
    { '.severino/human-steps.json': JSON.stringify([{ id: 'other-step' }]) },
  ));
  assert.ok(f.some((x) => x.includes('not found')), f.join('\n'));
});

test('prepared human step with recorded card passes', () => {
  const dir = withManifest(
    { consoleEnablement: 'prepared-human-step', humanStepId: 'enable-google' },
    { '.severino/human-steps.json': JSON.stringify([{ id: 'enable-google' }]) },
  );
  assert.deepEqual(checkSocialIdentity(dir), []);
});

test('invalid manifest JSON fails closed', () => {
  const dir = fixture({
    'lib/sign_in_page.dart': PROVIDER_CODE,
    '.severino/social-identity.json': '{nope',
  });
  assert.ok(checkSocialIdentity(dir).some((x) => x.includes('not valid JSON')));
});
