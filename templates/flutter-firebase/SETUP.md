
# Setup — from template to live app (free)

Human steps are marked 👤 and listed up front — no surprises mid-flight.
Never paste passwords or service-account keys into chat. If a step asks you
to generate a secret, it goes straight to its destination (named below),
never through chat or the agent.

## Before you start

Local tools you need installed first (the agent cannot install these for you
in every environment):

- **Flutter SDK** (stable, with web enabled) — provides `flutter` and `dart`.
  Without it, steps 3 and 6 cannot run locally and CI becomes your compiler.
- **Node.js + npm** — for `firebase-tools` and the rules tests.
- **git** and a GitHub account.

👤 **All the human steps, batched:** (1) create the private GitHub repo;
(2) create the Firebase project and enable Auth/Firestore/Hosting;
(3) register a **web app** in the Firebase project; (4) `firebase login`
in your terminal (your password/2FA, entered by you); (5) approve the
service-account secret creation in step 4. Everything else is automatable.
If your agent offers a browser-assisted route, you authenticate in the
browser and the agent clicks through the console steps — secrets still
never pass through chat.

## 1. 👤 Create the accounts/projects
- GitHub account + a **private** repo for your app (your code stays yours; the free plan's 2,000 Actions minutes/month cover this flow).
  - If an AI integration will push for you, select the new repo in the app
    installation (https://github.com/settings/installations) — integrations
    typically cannot create repos, and some cannot push
    `.github/workflows/*` files (403); those may need to be created via the
    GitHub web editor after you authenticate. Plan for this now, not later.
- Firebase project on the **Spark** plan (free, no credit card): https://console.firebase.google.com
  - Enable **Authentication → Email/Password**.
  - Create **Cloud Firestore** in **production mode** (rules in this template
    deny by default). If you picked test mode, its open rules are a live
    risk with an expiry date — step 5 replaces them; do that before sharing
    the URL.
  - Enable **Hosting**.
  - Register a **web app** (Project settings → Your apps → Web). Step 3
    needs it; `flutterfire configure` will offer to create it if missing.

## 2. Copy the template into your repo
Copy this folder's contents to your repo root, then replace every placeholder:

| Placeholder | Where |
|---|---|
| `YOUR_FIREBASE_PROJECT_ID` | `.firebaserc`, both `.github/workflows/*.yml`, `lib/firebase_options.dart` (replaced wholesale in step 3) |
| `REPLACE_ME` (apiKey/appId/messagingSenderId) | `lib/firebase_options.dart` — do not hand-edit; step 3 regenerates the file |
| `severino_app` / "Severino App" | `pubspec.yaml` name+description, `lib/app.dart` title, `web/index.html` title+meta description — rename to your app, in your users' language |

## 3. Configure FlutterFire
```bash
dart pub global activate flutterfire_cli
flutterfire configure --project=YOUR_FIREBASE_PROJECT_ID --platforms=web
flutter pub get
```
Web-only is deliberate: this template ships no `android/`/`ios/` folders.
Selecting mobile platforms requires running `flutter create` scaffolding
first. The generated `lib/firebase_options.dart` contains **public client
config** (apiKey, projectId) — safe to commit. It is not a secret.

## 4. 👤 Wire CI deploy (one command, guided)
```bash
npm install -g firebase-tools
firebase login
firebase init hosting:github
```
Read its prompts carefully — two gotchas:
- It creates the Actions secret under a project-specific name
  (`FIREBASE_SERVICE_ACCOUNT_<PROJECT_ID>`), while this template's
  workflows read `FIREBASE_SERVICE_ACCOUNT`. Rename/copy the secret in
  GitHub (Settings → Secrets and variables → Actions) or edit the two
  workflow files to match — otherwise CI fails with an empty credential.
- It offers to write its own workflow files. Keep this template's workflows
  (they add analyze + test gates and the Flutter build); decline or delete
  the generated duplicates.

Alternative path (what Severino's Deploy agent does): create/reuse a service
account, grant it **Firebase Hosting Admin, Firebase Rules Admin, Cloud
Datastore Index Admin, and Service Usage Consumer** in IAM *before* the
first deploy (the default `firebase-adminsdk` account cannot deploy Hosting
and fails with 403s discovered one at a time), generate its JSON key, and
paste it **directly** into the `FIREBASE_SERVICE_ACCOUNT` Actions secret.
Do not paste or upload that JSON in chat — if you do, revoke the key and
generate a fresh one.

## 5. Preflight, then first release
Run [PREFLIGHT.md](PREFLIGHT.md) end to end first — repo selected in the
installation, secret named exactly `FIREBASE_SERVICE_ACCOUNT`, all four IAM
roles granted, Auth enabled, Firestore not in test mode, web app
registered, zero placeholders left. Then:
```bash
git push origin main   # Actions: analyze + test + build, deploy Hosting
                       # AND Firestore rules/indexes (live workflow)
```
The live workflow deploys rules/indexes too; the preview workflow deploys
Hosting only. A rules change has shipped only when the live run's
"Deploy Firestore rules and indexes" step is green.

Your app is live at `https://YOUR_FIREBASE_PROJECT_ID.web.app`. Verify it
like a user: open the URL, create an account, sign in, add a note. If your
app has an admin role, create the initial admin account now and hand the
credentials to the owner — never hand over a locked app.

## 6. Local development with emulators
Needs Node.js (firebase-tools) and a JDK (Firestore emulator runs on Java).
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
- Private-repo Actions minutes are metered (2,000/month free); keep jobs
  lean and cached.

Attribution: keep the `SeverinoFooter` ("Built with Severino", translated to your app's language) on the home/about screen, linking to https://github.com/bastosbf/severino. It ships in the template (`lib/severino_footer.dart`); do not remove it when renaming/rebranding the app.
