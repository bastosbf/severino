# Setup — Beer Prices from MVP to live app (free)

Human steps are marked 👤. Everything else Severino (or you) can automate.
Never paste passwords or service-account keys into chat.

## 1. 👤 Create the accounts/projects
- GitHub account + a **public** repo for the app (public = free Actions minutes).
- Firebase project on the **Spark** plan (free, no credit card):
  https://console.firebase.google.com
  - Enable **Authentication → Email/Password**.
  - Create **Cloud Firestore** (production mode — the rules here deny by default).
  - Enable **Hosting**.

## 2. Copy the app into your repo
Copy this folder's contents to your repo root, then replace
`YOUR_FIREBASE_PROJECT_ID` in `.firebaserc` and both workflow files.

## 3. Configure FlutterFire
```bash
dart pub global activate flutterfire_cli
flutterfire configure   # generates lib/firebase_options.dart for real
flutter pub get
```

## 4. 👤 Wire CI deploy (one command, guided)
```bash
npm install -g firebase-tools
firebase login
firebase init hosting:github
```
This creates a least-privilege service account and stores it as the
`FIREBASE_SERVICE_ACCOUNT` GitHub Actions secret. Keep the workflows from
this folder (they add analyze + test gates and the Flutter build).
The first CI run is also the first real compile check of this MVP.

## 5. Deploy rules and indexes, then first release
```bash
firebase deploy --only firestore:rules,firestore:indexes
git push origin main   # Actions builds Flutter Web and deploys Hosting
```
Your app is live at `https://YOUR_FIREBASE_PROJECT_ID.web.app`.
Camera scanning and GPS need HTTPS, which Hosting provides.

## 6. 👤 Bootstrap the first admin
Admins are uids with a document in the `admins` collection, and only admins
can add admins — so the first one is created by hand:
1. Open the app, create your account, and copy your user UID from
   Firebase console → Authentication.
2. Firebase console → Firestore → create collection `admins`, document id =
   your UID, any field (for example `since: "2026-12-12"`).
3. Reload the app: the admin icon appears in the top bar.

## 7. 👤 Seed the beer catalog
Beers are pre-registered by admins only; users cannot add them. Fill real
EAN barcodes into `seed/beers.json` (placeholders must be replaced — see
[seed/README.md](seed/README.md)), then load it via the admin screen, the
seed script, or the Firebase console. Verify by scanning one seeded beer:
it should open the beer page, not the "not in catalog" state.

## 8. Local development with emulators
```bash
firebase emulators:start          # Auth + Firestore + Hosting locally
npm install && npm run test:rules # security rules tests
flutter test                      # geo/stats unit tests
flutter run -d chrome
```

## Free-tier guardrails
- Spark quotas stop service when exceeded — they never bill you. Check
  current limits at https://firebase.google.com/pricing.
- No Cloud Functions / Cloud Storage / phone auth on Spark (Blaze-only):
  no photos in v1, and the daily median is computed on the client
  (documented trade-off in ../ARCHITECTURE.md).
- Firestore reads are metered per document: every query here is bounded
  with `limit()`, and charts read denormalized daily medians, not raw prices.
