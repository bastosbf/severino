// Seed the beers/ catalog from beers.json using the Firebase Admin SDK.
// Admin/owner only: this bypasses security rules with a service account,
// so run it locally, never in CI with public logs, and never commit the key.
//
//   npm install firebase-admin        (one-time, not an app dependency)
//   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
//     node seed/seed_beers.mjs [--dry-run]
//
// Refuses to run while any REPLACE_WITH_EAN_* placeholder key remains.
import { readFileSync } from 'node:fs';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const dryRun = process.argv.includes('--dry-run');
const { beers } = JSON.parse(readFileSync(new URL('./beers.json', import.meta.url), 'utf8'));
const entries = Object.entries(beers);
const placeholders = entries.filter(([barcode]) => barcode.startsWith('REPLACE_WITH_EAN'));
if (placeholders.length > 0) {
  console.error(`Refusing to seed: ${placeholders.length} placeholder barcode(s) left.`);
  console.error('Replace each REPLACE_WITH_EAN_* key in beers.json with the real EAN');
  console.error('from that exact package, verified by scanning it. See seed/README.md.');
  process.exit(1);
}
for (const [barcode, beer] of entries) {
  if (!/^\d{8,14}$/.test(barcode)) {
    console.error(`Refusing to seed: "${barcode}" does not look like an EAN barcode.`);
    process.exit(1);
  }
  console.log(`${dryRun ? '[dry-run] ' : ''}beers/${barcode}  ${beer.name} ${beer.volumeMl}ml ${beer.container}`);
}
if (dryRun) process.exit(0);

initializeApp({ credential: applicationDefault() });
const db = getFirestore();
const batch = db.batch();
for (const [barcode, beer] of entries) {
  batch.set(db.collection('beers').doc(barcode), {
    ...beer,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
}
await batch.commit();
console.log(`Seeded ${entries.length} beers.`);
