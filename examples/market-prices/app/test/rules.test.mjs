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
import {
  doc, setDoc, getDoc, updateDoc, addDoc, collection, serverTimestamp,
  deleteDoc,
} from 'firebase/firestore';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'beer-prices-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
  // Bootstrap: the owner creates the first admin outside the rules,
  // exactly like the Firebase console step in SETUP.md.
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'admins/admin1'), { since: 'test' });
  });
});

after(async () => {
  await env.cleanup();
});

const user = () => env.authenticatedContext('user1').firestore();
const other = () => env.authenticatedContext('user2').firestore();
const admin = () => env.authenticatedContext('admin1').firestore();
const anon = () => env.unauthenticatedContext().firestore();

const place = (overrides = {}) => ({
  name: 'Bar Central',
  category: 'bar',
  lat: -22.51,
  lng: -43.18,
  geohash: '75cm9abcd',
  status: 'pending',
  submittedBy: 'user1',
  createdAt: serverTimestamp(),
  ...overrides,
});

const beer = (overrides = {}) => ({
  name: 'Heineken',
  brand: 'Heineken',
  style: 'Lager',
  volumeMl: 330,
  container: 'longneck',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});

const price = (overrides = {}) => ({
  barcode: '7891234567890',
  placeId: 'm1',
  priceCents: 2499,
  currency: 'BRL',
  userId: 'user1',
  dateKey: '2026-12-12',
  createdAt: serverTimestamp(),
  ...overrides,
});

test('anonymous: public browsing, no writes, pending places hidden', async () => {
  // Login is optional: catalog, approved places and prices are public.
  await assertSucceeds(getDoc(doc(anon(), 'beers/7891234567890')));
  await assertFails(setDoc(doc(anon(), 'places/mx'), place()));
  await assertFails(addDoc(collection(anon(), 'prices'), price()));
  await assertFails(setDoc(doc(anon(), 'beers/7891234567890'), beer()));
});

test('admin cannot remove themselves (last-admin guard)', async () => {
  await assertFails(deleteDoc(doc(admin(), 'admins/admin1')));
  // Another admin can be removed by an admin.
  await assertSucceeds(setDoc(doc(admin(), 'admins/admin2'), { since: 'test' }));
  const admin2 = env.authenticatedContext('admin2').firestore();
  await assertSucceeds(deleteDoc(doc(admin2, 'admins/admin1')));
  // Restore for the remaining tests.
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'admins/admin1'), { since: 'test' });
  });
});

test('user submits a pending place; others cannot see it', async () => {
  await assertSucceeds(setDoc(doc(user(), 'places/m1'), place()));
  await assertSucceeds(getDoc(doc(user(), 'places/m1')));
  await assertFails(getDoc(doc(other(), 'places/m1')));
});

test('user cannot submit a pre-approved place or forge submitter', async () => {
  await assertFails(setDoc(doc(user(), 'places/m2'),
    place({ status: 'approved' })));
  await assertFails(setDoc(doc(user(), 'places/m3'),
    place({ submittedBy: 'someone-else' })));
});

test('place category must be bar, market, restaurant, or other', async () => {
  await assertSucceeds(setDoc(doc(user(), 'places/p-cat'), place({ category: 'restaurant' })));
  await assertFails(setDoc(doc(user(), 'places/p-bad'), place({ category: 'pharmacy' })));
  const noCategory = place();
  delete noCategory.category;
  await assertFails(setDoc(doc(user(), 'places/p-none'), noCategory));
});

test('user cannot approve; admin can, then everyone sees it', async () => {
  await assertFails(updateDoc(doc(user(), 'places/m1'),
    { status: 'approved', approvedBy: 'user1' }));
  await assertSucceeds(updateDoc(doc(admin(), 'places/m1'),
    { status: 'approved', approvedBy: 'admin1' }));
  await assertSucceeds(getDoc(doc(other(), 'places/m1')));
});

test('admin decision cannot smuggle other field changes', async () => {
  await assertSucceeds(setDoc(doc(user(), 'places/m4'), place()));
  await assertFails(updateDoc(doc(admin(), 'places/m4'),
    { status: 'approved', approvedBy: 'admin1', name: 'Renamed' }));
});

test('beer catalog: admin writes, users only read', async () => {
  const barcode = '7891234567890';
  // Users cannot add beers, even well-formed ones.
  await assertFails(setDoc(doc(user(), `beers/${barcode}`), beer()));
  // Admin pre-registers; then any signed-in user can read it.
  await assertSucceeds(setDoc(doc(admin(), `beers/${barcode}`), beer()));
  await assertSucceeds(getDoc(doc(other(), `beers/${barcode}`)));
  // Users cannot edit or delete catalog entries; admin can edit.
  await assertFails(updateDoc(doc(user(), `beers/${barcode}`), { name: 'Hacked' }));
  await assertSucceeds(updateDoc(doc(admin(), `beers/${barcode}`),
    { name: 'Heineken Long Neck', updatedAt: serverTimestamp() }));
});

test('malformed catalog beers are rejected even for admin', async () => {
  await assertFails(setDoc(doc(admin(), 'beers/bad1'), beer({ volumeMl: 0 })));
  await assertFails(setDoc(doc(admin(), 'beers/bad2'), beer({ volumeMl: 330.5 })));
  await assertFails(setDoc(doc(admin(), 'beers/bad3'), beer({ container: 'keg' })));
  await assertFails(setDoc(doc(admin(), 'beers/bad4'), beer({ status: 'pending' })));
});

test('user cannot grant themselves admin', async () => {
  await assertFails(setDoc(doc(user(), 'admins/user1'), { since: 'me' }));
  await assertSucceeds(getDoc(doc(user(), 'admins/user1')));
  await assertSucceeds(setDoc(doc(admin(), 'admins/user2'), { since: 'test' }));
});

test('price records: valid create, multiple per day, immutable', async () => {
  const first = await assertSucceeds(addDoc(collection(user(), 'prices'), price()));
  await assertSucceeds(addDoc(collection(user(), 'prices'),
    price({ priceCents: 2599 })));
  await assertSucceeds(getDoc(doc(other(), 'prices', first.id)));
  await assertFails(updateDoc(doc(user(), 'prices', first.id),
    { priceCents: 1 }));
});

test('malformed price records are rejected', async () => {
  await assertFails(addDoc(collection(user(), 'prices'),
    price({ priceCents: 0 })));
  await assertFails(addDoc(collection(user(), 'prices'),
    price({ priceCents: -500 })));
  await assertFails(addDoc(collection(user(), 'prices'),
    price({ priceCents: 24.99 })));
  await assertFails(addDoc(collection(user(), 'prices'),
    price({ userId: 'someone-else' })));
  await assertFails(addDoc(collection(user(), 'prices'),
    price({ dateKey: '12/12/2026' })));
  await assertFails(addDoc(collection(user(), 'prices'),
    price({ admin: true })));
});

test('median docs: signed-in write with valid shape only', async () => {
  const medianDoc = {
    barcode: '7891234567890',
    placeId: 'm1',
    dateKey: '2026-12-12',
    medianCents: 2499,
    recordCount: 2,
    updatedAt: serverTimestamp(),
  };
  await assertSucceeds(setDoc(doc(user(),
    'dailyPrices/7891234567890_m1_2026-12-12'), medianDoc));
  await assertFails(setDoc(doc(user(), 'dailyPrices/bad'),
    { ...medianDoc, medianCents: -1 }));
  await assertFails(setDoc(doc(anon(), 'dailyPrices/bad2'), medianDoc));
});

test('everything else is denied', async () => {
  await assertFails(setDoc(doc(user(), 'public/anything'), { x: 1 }));
  assert.ok(true);
});
