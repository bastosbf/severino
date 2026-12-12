
# Setup — from template to live app (free)

Human steps are marked 👤. Everything else Severino (or you) can automate.
Never paste passwords or service-account keys into chat.

## 1. 👤 Create the accounts/projects
- GitHub account + a **private** repo for your app (your code stays yours; the free plan's 2,000 Actions minutes/month cover this flow).
- Firebase project on the **Spark** plan (free, no credit card): https://console.firebase.google.com
  - Enable **Authentication → Email/Password**.
  - Create **Cloud Firestore** (production mode — rules in this template deny by default).
  - Enable **Hosting**.

## 2. Copy the template into your repo
Copy this folder's contents to your repo root, then replace `YOUR_FIREBASE_PROJECT_ID`
in `.firebaserc` and both workflow files.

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
`FIREBASE_SERVICE_ACCOUNT` GitHub Actions secret. Keep the workflows from this
template (they add analyze + test gates and the Flutter build).

## 5. Deploy rules + first release
```bash
firebase deploy --only firestore:rules,firestore:indexes
git push origin main   # Actions builds Flutter Web and deploys Hosting
```
Your app is live at `https://YOUR_FIREBASE_PROJECT_ID.web.app`.

## 6. Local development with emulators
```bash
firebase emulators:start          # Auth + Firestore + Hosting locally
npm install && npm run test:rules # security rules tests
flutter run -d chrome             # or point the app at emulators in code
```

## Free-tier guardrails
- Spark quotas stop service when exceeded — they never bill you. Check current
  limits at https://firebase.google.com/pricing.
- No Cloud Functions / Cloud Storage / phone auth on Spark (Blaze-only).
  If your idea needs them, decide explicitly before building.
- Firestore reads are metered per document: paginate (`limit()`), avoid
  whole-collection listeners.
