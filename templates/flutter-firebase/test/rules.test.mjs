
// Firestore security rules tests. Run with: npm run test:rules
// (starts the Firestore + Auth emulators, then runs these tests)
import { readFileSync } from 'node:fs';
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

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

const note = (text = 'hello') => ({ text, createdAt: serverTimestamp() });

test('owner can create, read and delete their own note', async () => {
  const alice = env.authenticatedContext('alice').firestore();
  const ref = doc(alice, 'users/alice/notes/n1');
  await assertSucceeds(setDoc(ref, note()));
  await assertSucceeds(getDoc(ref));
  await assertSucceeds(deleteDoc(ref));
});

test('stranger cannot read or write another user\'s notes', async () => {
  const alice = env.authenticatedContext('alice').firestore();
  const bob = env.authenticatedContext('bob').firestore();
  const ref = doc(alice, 'users/alice/notes/n2');
  await assertSucceeds(setDoc(ref, note()));
  await assertFails(getDoc(doc(bob, 'users/alice/notes/n2')));
  await assertFails(setDoc(doc(bob, 'users/alice/notes/n3'), note()));
});

test('anonymous access is denied', async () => {
  const anon = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(anon, 'users/alice/notes/n1')));
  await assertFails(setDoc(doc(anon, 'users/alice/notes/nx'), note()));
});

test('malformed notes are rejected', async () => {
  const alice = env.authenticatedContext('alice').firestore();
  await assertFails(setDoc(doc(alice, 'users/alice/notes/bad1'), { text: '' }));
  await assertFails(setDoc(doc(alice, 'users/alice/notes/bad2'), { text: 'x'.repeat(2001), createdAt: serverTimestamp() }));
  await assertFails(setDoc(doc(alice, 'users/alice/notes/bad3'), { text: 'ok', createdAt: serverTimestamp(), admin: true }));
});

test('owner can edit own note; stranger cannot', async () => {
  const alice = env.authenticatedContext('alice').firestore();
  const bob = env.authenticatedContext('bob').firestore();
  const ref = doc(alice, 'users/alice/notes/n4');
  await assertSucceeds(setDoc(ref, note('v1')));
  await assertSucceeds(setDoc(ref, note('v2')));
  await assertFails(setDoc(doc(bob, 'users/alice/notes/n4'), note('hijack')));
});

test('everything outside users/{uid}/notes is denied', async () => {
  const alice = env.authenticatedContext('alice').firestore();
  await assertFails(setDoc(doc(alice, 'public/anything'), note()));
  assert.ok(true);
});
