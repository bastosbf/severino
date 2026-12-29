// Public-app exception mutants: each defect below is a plausible
// one-line change from the clean declared public app; every one must
// fail, the clean app must pass. Synthetic mutants never enter the
// escape ledger (docs/mutation-protocol.md).
import { test } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { checkPublicApp } from './public_app_gate.mjs';

const DECL = {
  publicApp: true, login: 'optional', adminModel: 'simple',
  anonymousWrite: false, decidedBy: 'owner', date: '2026-12-29',
  reason: 'Public catalog; account only for contributing and admin.',
  publicCollections: [{
    name: 'items', fields: ['name', 'price'], personalData: false,
    justification: 'Catalog data published for everyone, no personal data.',
  }],
};
const RULES = [
  'service cloud.firestore {',
  '  match /databases/{database}/documents {',
  '    function isAdmin() {',
  '      return request.auth != null &&',
  '        exists(/databases/$(database)/documents/admins/$(request.auth.uid));',
  '    }',
  '    match /items/{id} {',
  '      allow get, list: if true;',
  '      allow create, update: if isAdmin() &&',
  "        request.resource.data.keys().hasOnly(['name', 'price']);",
  '      allow delete: if isAdmin();',
  '    }',
  '    match /reports/{id} {',
  '      allow create: if request.auth != null &&',
  "        request.resource.data.keys().hasOnly(['reason']);",
  '      allow read, update, delete: if isAdmin();',
  '    }',
  '    match /admins/{uid} {',
  '      allow get: if isAdmin();',
  '      allow create: if isAdmin() ||',
  '        !exists(/databases/$(database)/documents/setup/bootstrap);',
  '      allow update, delete: if isAdmin() && uid != request.auth.uid;',
  '    }',
  '    match /setup/bootstrap {',
  '      allow get: if request.auth != null;',
  '      allow create: if !exists(/databases/$(database)/documents/setup/bootstrap);',
  '    }',
  '  }',
  '}',
].join('\n');
const RULES_TEST = [
  'await assertFails(getDoc(ref));',
  "test('anonymous cannot write items', () => {});",
  "test('member cannot become admin', () => {});",
  "test('last admin cannot remove themselves', () => {});",
].join('\n');

function fixture({ decl = DECL, rules = RULES, rulesTest = RULES_TEST,
    extra = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'severino-public-app-'));
  const files = { 'firestore.rules': rules, 'test/rules.test.mjs': rulesTest,
    ...extra };
  if (decl !== null)
    files['.severino/public-app.json'] = JSON.stringify(decl);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}
const check = (opts) => checkPublicApp(fixture(opts));
const failsWith = (opts, re) => {
  const r = check(opts);
  assert.ok(r.failures.some((f) => re.test(f)),
    `expected ${re} in: ${r.failures.join(' | ') || '(no failures)'}`);
};

test('clean declared public app passes and applies', () => {
  const r = check({});
  assert.deepEqual(r.failures, []);
  assert.equal(r.applies, true);
});

test('no declaration: exception does not apply (full model judges)', () => {
  const r = check({ decl: null });
  assert.equal(r.applies, false);
  assert.deepEqual(r.failures, []);
});

test('mutant: public read on undeclared collection fails', () =>
  failsWith({ rules: RULES.replace(
    'allow read, update, delete: if isAdmin();',
    'allow read: if true;\n      allow update, delete: if isAdmin();') },
    /public_read_undeclared/));

test('mutant: public write fails', () =>
  failsWith({ rules: RULES.replace('allow delete: if isAdmin();',
    'allow create, delete: if true;') }, /public_write/));

test('mutant: anonymous write without auth fails', () =>
  failsWith({ rules: RULES.replace(
    'allow create: if request.auth != null &&',
    'allow create: if') }, /anonymous_write/));

test('mutant: signed-in unvalidated write into public collection fails', () =>
  failsWith({ rules: RULES.replace(
    /allow create, update: if isAdmin\(\) &&\n\s+request\.resource\.data\.keys\(\)\.hasOnly\(\['name', 'price'\]\);/,
    'allow create, update: if request.auth != null;') },
    /public_write_unvalidated/));

test('mutant: reopenable admin claim fails', () =>
  failsWith({ rules: RULES.replace(
    ['allow create: if isAdmin() ||',
     '        !exists(/databases/$(database)/documents/setup/bootstrap);'].join('\n'),
    'allow create: if request.auth != null;') }, /admin_claim_open/));

test('mutant: last-admin guard removed fails', () =>
  failsWith({ rules: RULES.replace(
    'allow update, delete: if isAdmin() && uid != request.auth.uid;',
    'allow update, delete: if isAdmin();') }, /last_admin_guard_missing/));

test('mutant: role self-escalation via users doc fails', () =>
  failsWith({ rules: RULES.replace('    match /reports/{id} {',
    ['    match /users/{uid} {',
     '      allow update: if request.auth.uid == uid &&',
     "        request.resource.data.role == 'admin';",
     '    }',
     '    match /reports/{id} {'].join('\n')) },
    /privilege_escalation/));

test('mutant: declaration without fields/justification fails', () => {
  const decl = structuredClone(DECL);
  delete decl.publicCollections[0].fields;
  delete decl.publicCollections[0].justification;
  const r = check({ decl });
  assert.equal(r.applies, false);
  assert.ok(r.failures.some((f) => /public_collection_unjustified/.test(f)));
});

test('mutant: personal field declared public fails', () => {
  const decl = structuredClone(DECL);
  decl.publicCollections[0].fields = ['name', 'email'];
  failsWith({ decl }, /public_collection_personal_field/);
});

test('mutant: personalData not explicitly false fails', () => {
  const decl = structuredClone(DECL);
  decl.publicCollections[0].personalData = true;
  failsWith({ decl }, /public_collection_unjustified/);
});

test('mutant: anonymousWrite declared true fails', () => {
  const decl = { ...structuredClone(DECL), anonymousWrite: true };
  failsWith({ decl }, /public_write/);
});

test('mutant: declared collection absent from rules fails (drift)', () => {
  const decl = structuredClone(DECL);
  decl.publicCollections.push({ name: 'offers', fields: ['price'],
    personalData: false,
    justification: 'Published offers for everyone, no personal data.' });
  failsWith({ decl }, /drift/);
});

test('mutant: declared public but rules grant no public read fails', () =>
  failsWith({ rules: RULES.replace('allow get, list: if true;',
    'allow get, list: if request.auth != null;') }, /drift/));

test('mutant: rules tests without negative cases fail', () =>
  failsWith({ rulesTest: 'await assertFails(getDoc(ref));' },
    /rules tests lack/));

test('validated signed-in contribution to public collection passes', () => {
  const r = check({ rules: RULES.replace(
    /allow create, update: if isAdmin\(\) &&/,
    'allow create, update: if request.auth != null &&') });
  assert.deepEqual(r.failures, []);
});
