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
} from 'firebase/firestore';

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'market-prices-test',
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

const shopper = () => env.authenticatedContext('shopper1').firestore();
const other = () => env.authenticatedContext('shopper2').firestore();
const admin = () => env.authenticatedContext('admin1').firestore();
const anon = () => env.unauthenticatedContext().firestore();

const market = (overrides = {}) => ({
  name: 'Mercado Central',
  lat: -22.51,
  lng: -43.18,
  geohash: '75cm9abcd',
  status: 'pending',
  submittedBy: 'shopper1',
  createdAt: serverTimestamp(),
  ...overrides,
});

const product = (overrides = {}) => ({
  name: 'Rice 5kg',
  brand: 'Acme',
  status: 'pending',
  submittedBy: 'shopper1',
  createdAt: serverTimestamp(),
  ...overrides,
});

const price = (overrides = {}) => ({
  barcode: '7891234567890',
  marketId: 'm1',
  priceCents: 2499,
  currency: 'BRL',
  userId: 'shopper1',
  dateKey: '2026-12-12',
  createdAt: serverTimestamp(),
  ...overrides,
});

test('anonymous access is denied everywhere', async () => {
  await assertFails(getDoc(doc(anon(), 'markets/m1')));
  await assertFails(setDoc(doc(anon(), 'markets/mx'), market()));
  await assertFails(addDoc(collection(anon(), 'prices'), price()));
});

test('shopper submits a pending market; others cannot see it', async () => {
  await assertSucceeds(setDoc(doc(shopper(), 'markets/m1'), market()));
  await assertSucceeds(getDoc(doc(shopper(), 'markets/m1')));
  await assertFails(getDoc(doc(other(), 'markets/m1')));
});

test('shopper cannot submit a pre-approved market or forge submitter', async () => {
  await assertFails(setDoc(doc(shopper(), 'markets/m2'),
    market({ status: 'approved' })));
  await assertFails(setDoc(doc(shopper(), 'markets/m3'),
    market({ submittedBy: 'someone-else' })));
});

test('shopper cannot approve; admin can, then everyone sees it', async () => {
  await assertFails(updateDoc(doc(shopper(), 'markets/m1'),
    { status: 'approved', approvedBy: 'shopper1' }));
  await assertSucceeds(updateDoc(doc(admin(), 'markets/m1'),
    { status: 'approved', approvedBy: 'admin1' }));
  await assertSucceeds(getDoc(doc(other(), 'markets/m1')));
});

test('admin decision cannot smuggle other field changes', async () => {
  await assertSucceeds(setDoc(doc(shopper(), 'markets/m4'), market()));
  await assertFails(updateDoc(doc(admin(), 'markets/m4'),
    { status: 'approved', approvedBy: 'admin1', name: 'Renamed' }));
});

test('product submission pending until admin approval', async () => {
  const barcode = '7891234567890';
  await assertSucceeds(setDoc(doc(shopper(), `products/${barcode}`), product()));
  await assertFails(getDoc(doc(other(), `products/${barcode}`)));
  await assertFails(updateDoc(doc(shopper(), `products/${barcode}`),
    { status: 'approved', approvedBy: 'shopper1' }));
  await assertSucceeds(updateDoc(doc(admin(), `products/${barcode}`),
    { status: 'approved', approvedBy: 'admin1' }));
  await assertSucceeds(getDoc(doc(other(), `products/${barcode}`)));
});

test('shopper cannot grant themselves admin', async () => {
  await assertFails(setDoc(doc(shopper(), 'admins/shopper1'), { since: 'me' }));
  await assertSucceeds(getDoc(doc(shopper(), 'admins/shopper1')));
  await assertSucceeds(setDoc(doc(admin(), 'admins/shopper2'), { since: 'test' }));
});

test('price records: valid create, multiple per day, immutable', async () => {
  const first = await assertSucceeds(addDoc(collection(shopper(), 'prices'), price()));
  await assertSucceeds(addDoc(collection(shopper(), 'prices'),
    price({ priceCents: 2599 })));
  await assertSucceeds(getDoc(doc(other(), 'prices', first.id)));
  await assertFails(updateDoc(doc(shopper(), 'prices', first.id),
    { priceCents: 1 }));
});

test('malformed price records are rejected', async () => {
  await assertFails(addDoc(collection(shopper(), 'prices'),
    price({ priceCents: 0 })));
  await assertFails(addDoc(collection(shopper(), 'prices'),
    price({ priceCents: -500 })));
  await assertFails(addDoc(collection(shopper(), 'prices'),
    price({ priceCents: 24.99 })));
  await assertFails(addDoc(collection(shopper(), 'prices'),
    price({ userId: 'someone-else' })));
  await assertFails(addDoc(collection(shopper(), 'prices'),
    price({ dateKey: '12/12/2026' })));
  await assertFails(addDoc(collection(shopper(), 'prices'),
    price({ admin: true })));
});

test('median docs: signed-in write with valid shape only', async () => {
  const medianDoc = {
    barcode: '7891234567890',
    marketId: 'm1',
    dateKey: '2026-12-12',
    medianCents: 2499,
    recordCount: 2,
    updatedAt: serverTimestamp(),
  };
  await assertSucceeds(setDoc(doc(shopper(),
    'dailyPrices/7891234567890_m1_2026-12-12'), medianDoc));
  await assertFails(setDoc(doc(shopper(), 'dailyPrices/bad'),
    { ...medianDoc, medianCents: -1 }));
  await assertFails(setDoc(doc(anon(), 'dailyPrices/bad2'), medianDoc));
});

test('everything else is denied', async () => {
  await assertFails(setDoc(doc(shopper(), 'public/anything'), { x: 1 }));
  assert.ok(true);
});
