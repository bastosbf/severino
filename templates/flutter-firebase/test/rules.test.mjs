// Firestore security rules tests. Run with: npm run test:rules
// (starts the Firestore + Auth emulators, then runs these tests)
import { readFileSync } from 'node:fs';
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc, setDoc, getDoc, deleteDoc, updateDoc, writeBatch, serverTimestamp,
} from 'firebase/firestore';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'severino-template-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

after(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

const note = (text = 'hello') => ({ text, createdAt: serverTimestamp() });
const as = (uid, email = `${uid}@example.com`, verified = true) =>
  env.authenticatedContext(uid, { email, email_verified: verified }).firestore();

const membership = (email, role = 'member', status = 'active') => ({
  role, status, email,
  createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  updatedBy: 'seed', lastAuditId: 'seed',
});

async function seed(docs) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [path, data] of Object.entries(docs)) {
      await setDoc(doc(db, path), data);
    }
  });
}

// Claimed app with one admin (alice) and one member (bob).
const seedClaimed = (extra = {}) => seed({
  'setup/bootstrap': { claimedBy: 'alice', claimedAt: serverTimestamp() },
  'memberships/alice': membership('alice@example.com', 'admin'),
  'memberships/bob': membership('bob@example.com', 'member'),
  ...extra,
});

// Admin change + audit entry in one batch, as lib/membership.dart writes it.
function auditedBatch(db, actorUid, action, target, apply) {
  const batch = writeBatch(db);
  const auditRef = doc(db, 'auditLogs', `a-${Math.random().toString(36).slice(2)}`);
  batch.set(auditRef, {
    actorUid, action, target, createdAt: serverTimestamp(),
  });
  apply(batch, auditRef.id);
  return batch.commit();
}

const changeMember = (db, actorUid, targetUid, action, change) =>
  auditedBatch(db, actorUid, action, targetUid, (batch, auditId) => {
    batch.update(doc(db, 'memberships', targetUid), {
      ...change, updatedAt: serverTimestamp(), updatedBy: actorUid,
      lastAuditId: auditId,
    });
  });

// --- Notes: own data, active members only --------------------------------

test('member can create, read, edit and delete their own note', async () => {
  await seedClaimed();
  const bob = as('bob');
  const ref = doc(bob, 'users/bob/notes/n1');
  await assertSucceeds(setDoc(ref, note()));
  await assertSucceeds(getDoc(ref));
  await assertSucceeds(setDoc(ref, note('v2')));
  await assertSucceeds(deleteDoc(ref));
});

test('stranger and admin cannot read or write another member\'s notes', async () => {
  await seedClaimed({
    'memberships/carol': membership('carol@example.com', 'member'),
  });
  const bob = as('bob');
  await assertSucceeds(setDoc(doc(bob, 'users/bob/notes/n2'), note()));
  await assertFails(getDoc(doc(as('carol'), 'users/bob/notes/n2')));
  await assertFails(setDoc(doc(as('carol'), 'users/bob/notes/n3'), note()));
  // Admin manages roles, not other people's data.
  await assertFails(getDoc(doc(as('alice'), 'users/bob/notes/n2')));
});

test('anonymous and account-without-membership access is denied', async () => {
  await seedClaimed();
  const anon = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(anon, 'users/bob/notes/n1')));
  await assertFails(setDoc(doc(anon, 'users/bob/notes/nx'), note()));
  // Sign-up alone grants nothing.
  const dave = as('dave');
  await assertFails(setDoc(doc(dave, 'users/dave/notes/n1'), note()));
  await assertFails(getDoc(doc(dave, 'memberships/bob')));
});

test('malformed notes are rejected', async () => {
  await seedClaimed();
  const bob = as('bob');
  await assertFails(setDoc(doc(bob, 'users/bob/notes/bad1'), { text: '' }));
  await assertFails(setDoc(doc(bob, 'users/bob/notes/bad2'),
    { text: 'x'.repeat(2001), createdAt: serverTimestamp() }));
  await assertFails(setDoc(doc(bob, 'users/bob/notes/bad3'),
    { text: 'ok', createdAt: serverTimestamp(), admin: true }));
});

test('revoked member cannot read own notes or re-join alone', async () => {
  await seedClaimed({
    'users/bob/notes/n1': { text: 'hi', createdAt: serverTimestamp() },
  });
  const alice = as('alice');
  await assertSucceeds(changeMember(alice, 'alice', 'bob',
    'member_revoked', { status: 'revoked' }));
  const bob = as('bob');
  await assertFails(getDoc(doc(bob, 'users/bob/notes/n1')));
  await assertFails(setDoc(doc(bob, 'users/bob/notes/n2'), note()));
  // Still sees own revoked membership (revoked screen), cannot flip it back.
  await assertSucceeds(getDoc(doc(bob, 'memberships/bob')));
  await assertFails(changeMember(bob, 'bob', 'bob',
    'member_reactivated', { status: 'active' }));
  // Admin restores access; notes readable again.
  await assertSucceeds(changeMember(alice, 'alice', 'bob',
    'member_reactivated', { status: 'active' }));
  await assertSucceeds(getDoc(doc(bob, 'users/bob/notes/n1')));
});

// --- Bootstrap claim -------------------------------------------------------

function claimBatch(db, uid, email) {
  const batch = writeBatch(db);
  const auditRef = doc(db, 'auditLogs', `claim-${uid}`);
  batch.set(auditRef, {
    actorUid: uid, action: 'admin_claimed', target: uid,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'setup/bootstrap'),
    { claimedBy: uid, claimedAt: serverTimestamp() });
  batch.set(doc(db, 'memberships', uid), {
    ...membership(email, 'admin'), updatedBy: uid, lastAuditId: auditRef.id,
  });
  return batch.commit();
}

test('first signed-in user claims admin once; window then closes', async () => {
  const alice = as('alice');
  await assertSucceeds(claimBatch(alice, 'alice', 'alice@example.com'));
  await assertSucceeds(setDoc(doc(alice, 'users/alice/notes/n1'), note()));
  // Second claim by a stranger fails: setup exists, membership exists not.
  const mallory = as('mallory');
  await assertFails(claimBatch(mallory, 'mallory', 'mallory@example.com'));
  await assertFails(setDoc(doc(mallory, 'users/mallory/notes/n1'), note()));
});

test('self-made membership without claim or invite is denied', async () => {
  await seedClaimed();
  const mallory = as('mallory');
  await assertFails(setDoc(doc(mallory, 'memberships/mallory'),
    membership('mallory@example.com', 'admin')));
  await assertFails(setDoc(doc(mallory, 'memberships/mallory'),
    membership('mallory@example.com', 'member')));
});

// --- Invites ---------------------------------------------------------------

const inviteDoc = (email, role = 'member', status = 'pending') => ({
  email, role, status,
  createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  invitedBy: 'alice', lastAuditId: 'seed',
});

function joinBatch(db, uid, email, role) {
  const batch = writeBatch(db);
  const auditRef = doc(db, 'auditLogs', `join-${uid}`);
  batch.set(auditRef, {
    actorUid: uid, action: 'member_joined', target: uid,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'memberships', uid), {
    ...membership(email, role), updatedBy: uid, lastAuditId: auditRef.id,
  });
  batch.update(doc(db, 'invites', email), {
    status: 'accepted', updatedAt: serverTimestamp(),
    lastAuditId: auditRef.id,
  });
  return batch.commit();
}

test('admin invites; verified invitee joins with the invited role', async () => {
  await seedClaimed();
  const alice = as('alice');
  await assertSucceeds(auditedBatch(alice, 'alice', 'invite_created',
    'carol@example.com', (batch, auditId) => {
      batch.set(doc(alice, 'invites/carol@example.com'),
        { ...inviteDoc('carol@example.com'), lastAuditId: auditId });
    }));
  const carol = as('carol');
  await assertSucceeds(joinBatch(carol, 'carol', 'carol@example.com', 'member'));
  await assertSucceeds(setDoc(doc(carol, 'users/carol/notes/n1'), note()));
  // Accepted invite cannot be reused by another account.
  const mallory = as('mallory', 'carol@example.com');
  await assertFails(joinBatch(mallory, 'mallory', 'carol@example.com', 'member'));
});

test('invitee cannot escalate role, join unverified, or join revoked invite', async () => {
  await seedClaimed({
    'invites/carol@example.com': inviteDoc('carol@example.com', 'member'),
    'invites/dave@example.com': inviteDoc('dave@example.com', 'member', 'revoked'),
  });
  // Invite says member; claiming admin fails.
  await assertFails(joinBatch(as('carol'), 'carol', 'carol@example.com', 'admin'));
  // Unverified email cannot accept an invite.
  await assertFails(joinBatch(as('carol', 'carol@example.com', false),
    'carol', 'carol@example.com', 'member'));
  // Revoked invite grants nothing.
  await assertFails(joinBatch(as('dave'), 'dave', 'dave@example.com', 'member'));
  // Member cannot create invites.
  const bob = as('bob');
  await assertFails(auditedBatch(bob, 'bob', 'invite_created',
    'eve@example.com', (batch, auditId) => {
      batch.set(doc(bob, 'invites/eve@example.com'),
        { ...inviteDoc('eve@example.com'), invitedBy: 'bob', lastAuditId: auditId });
    }));
});

// --- Roles, last-admin guard, audit ----------------------------------------

test('member cannot become admin or change anyone\'s role', async () => {
  await seedClaimed();
  const bob = as('bob');
  await assertFails(changeMember(bob, 'bob', 'bob', 'role_changed',
    { role: 'admin' }));
  await assertFails(changeMember(bob, 'bob', 'alice', 'role_changed',
    { role: 'member' }));
  await assertFails(updateDoc(doc(bob, 'memberships/bob'), { role: 'admin' }));
});

test('last admin is protected: no self-demote, self-revoke, or delete', async () => {
  await seedClaimed();
  const alice = as('alice');
  await assertFails(changeMember(alice, 'alice', 'alice', 'role_changed',
    { role: 'member' }));
  await assertFails(changeMember(alice, 'alice', 'alice', 'member_revoked',
    { status: 'revoked' }));
  await assertFails(deleteDoc(doc(alice, 'memberships/alice')));
  // Promoting bob then demoting him works; alice remains admin throughout.
  await assertSucceeds(changeMember(alice, 'alice', 'bob', 'role_changed',
    { role: 'admin' }));
  await assertSucceeds(changeMember(alice, 'alice', 'bob', 'role_changed',
    { role: 'member' }));
});

test('role change without matching audit entry does not commit', async () => {
  await seedClaimed();
  const alice = as('alice');
  // No audit doc at all.
  await assertFails(updateDoc(doc(alice, 'memberships/bob'), {
    role: 'admin', updatedAt: serverTimestamp(), updatedBy: 'alice',
    lastAuditId: 'missing',
  }));
  // Audit entry naming a different action.
  await assertFails(changeMember(alice, 'alice', 'bob', 'member_revoked',
    { role: 'admin' }));
});

test('audit log is admin-read-only and immutable', async () => {
  await seedClaimed({
    'auditLogs/seed1': {
      actorUid: 'alice', action: 'role_changed', target: 'bob',
      createdAt: serverTimestamp(),
    },
  });
  await assertSucceeds(getDoc(doc(as('alice'), 'auditLogs/seed1')));
  await assertFails(getDoc(doc(as('bob'), 'auditLogs/seed1')));
  await assertFails(updateDoc(doc(as('alice'), 'auditLogs/seed1'),
    { action: 'data_exported' }));
  await assertFails(deleteDoc(doc(as('alice'), 'auditLogs/seed1')));
  // Member cannot forge an audit entry; admin export is auditable.
  await assertFails(setDoc(doc(as('bob'), 'auditLogs/forged'), {
    actorUid: 'bob', action: 'role_changed', target: 'bob',
    createdAt: serverTimestamp(),
  }));
  await assertSucceeds(setDoc(doc(as('alice'), 'auditLogs/export1'), {
    actorUid: 'alice', action: 'data_exported', target: 'alice',
    createdAt: serverTimestamp(),
  }));
});

test('everything outside the account model is denied', async () => {
  await seedClaimed();
  const alice = as('alice');
  await assertFails(setDoc(doc(alice, 'public/anything'), note()));
  await assertFails(setDoc(doc(alice, 'setup/other'),
    { claimedBy: 'alice', claimedAt: serverTimestamp() }));
  assert.ok(true);
});
