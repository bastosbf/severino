
# Setup — from template to live app (free)

Human steps are marked 👤 and listed up front — no surprises mid-flight.
Never paste passwords or service-account keys into chat. If a step asks you
to generate a secret, it goes straight to its destination (named below),
never through chat or the agent.

## Before you start

Local tools you need installed first (the agent cannot install these for you
in every environment):

- **Flutter SDK** (stable, with web enabled) — provides `flutter` and `dart`.
  Without it, CI becomes your compiler and step 3 uses the supported
  no-SDK fallback (hand-written web config); step 6 cannot run locally.
- **Node.js + npm** — for `firebase-tools` and the rules tests.
- **git** and a GitHub account.

👤 **All the human steps, batched:** (1) create the private GitHub repo;
(2) create the Firebase project and enable Auth/Firestore/Hosting/Analytics;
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
  - Enable **Analytics** (free on Spark): console → Analytics → enable, linked to a Google Analytics account. Metrics are part of done — the owner must be able to see whether anyone uses the app. Data starts at activation; nothing is retroactive, so enable it before first deploy, not after launch.
  - Register a **web app** (Project settings → Your apps → Web). Step 3
    needs it; `flutterfire configure` will offer to create it if missing.

## 2. Copy the template into your repo
Copy this folder's contents to your repo root, then replace every placeholder:

| Placeholder | Where |
|---|---|
| `YOUR_FIREBASE_PROJECT_ID` | `.firebaserc`, both `.github/workflows/*.yml` (twice in `deploy-live.yml`), `lib/firebase_options.dart` (replaced wholesale in step 3) |
| `REPLACE_ME` (apiKey/appId/messagingSenderId/measurementId) | `lib/firebase_options.dart` — step 3 regenerates the file, or hand-write it via the no-SDK fallback in step 3 |
| `severino_app` / "Severino App" | `pubspec.yaml` name+description, `lib/app.dart` title, `lib/sign_in_page.dart` AppBar title, `web/index.html` title+meta description, and the `package:severino_app/...` import in `test/widget_test.dart` (miss it and the test target breaks) — rename to your app, in your users' language |

What happens to the template docs: **replace `README.md`** with your app's
README (name, one-line description in your users' language, live URL).
**Delete `SETUP.md` and `PREFLIGHT.md` from the app repo once setup is
done** — they describe the template, not your app, and they contain
placeholder strings that would fail a literal placeholder grep. Until you
delete them, PREFLIGHT's grep excludes those two files explicitly.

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

**No Flutter SDK? Hand-writing the file is a supported fallback**, not a
workaround to apologize for (2026-12-13 clean-room run: an agent without
the SDK had no documented path and its hand-written file failed
`flutter analyze`). In the Firebase console, open Project settings → Your
apps → your web app and copy the `firebaseConfig` values into the
template's web-only shape, changing only the string values:

```dart
import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart' show defaultTargetPlatform, kIsWeb;

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    switch (defaultTargetPlatform) {
      default:
        throw UnsupportedError(
          'DefaultFirebaseOptions not configured for this platform. '
          'Run `flutterfire configure` (see SETUP.md).',
        );
    }
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: '<apiKey from console>',
    appId: '<appId from console>',
    messagingSenderId: '<messagingSenderId from console>',
    projectId: '<projectId from console>',
    authDomain: '<authDomain from console>',
    storageBucket: '<storageBucket from console>',
    measurementId: '<measurementId from console>',
  );
}
```

Rules that keep `flutter analyze` green: web-only means **no android/ios
`FirebaseOptions` blocks** and **no unused names in `show` clauses** —
copying the multi-platform shape (e.g. `show ..., TargetPlatform` with no
`TargetPlatform.android` case) is an `unused_shown_name` warning, and CI
treats it as a failure. When an SDK becomes available, regenerating with
`flutterfire configure --platforms=web` should produce an equivalent
file; commit whichever you have.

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

Your app is live at `https://YOUR_FIREBASE_PROJECT_ID.web.app`. Run the
mandatory logged-in smoke gate like a user: fresh load, sign in as
initial admin, home interactive (record time; >10s/spinner = fail),
open primary routes, add/read back a throwaway note, record evidence.
HTTP 200/bundle/REST alone never proves it works.
Then verify metrics: open the live app once and check Firebase console
→ Analytics (Realtime/DebugView) shows the visit — a `measurementId`
in config with no SDK initialized collects nothing. Show the owner
where the numbers live; never put PII in event names or parameters.

**Claim the initial admin before sharing the URL.** The template is
invite-only: sign-up alone grants nothing, and the first signed-in
account claims admin once (`setup/bootstrap` + `memberships/{uid}` +
audit entry in one batch; the rules close the window permanently after
that). Sequence, in order:

1. Create the owner's account in the live app (Create an account) with
   the owner's email and a temporary password.
2. On the "Claim admin access" screen, claim admin. Verify the Admin
   tab lists the owner as Admin · Active.
3. Hand credentials to the owner (username and password each on its
   own line), with advice to change the password in Profile → Change
   password. Test password recovery end to end.
4. Only now share the URL. Between first deploy and the claim, anyone
   who signs up could claim admin — that window is why the order
   matters.

Day-2 account operations, all in the Admin tab: invite by email
(Member or Admin; the invitee signs up with that email, verifies it,
and joins — the role comes from the invite), make admin/member,
revoke/restore access (revoked members lose access immediately and
cannot re-join alone; their data survives), pending-invite revoke,
audit log (every role/invite/revoke/export action, immutable), and
Export admin data (members, invites, audit log, and the admin's own
notes as JSON; other members' notes are not readable by admins — each
member exports their own from Profile). An admin cannot demote or
revoke themselves, so at least one admin always remains.

Sole-admin lockout (forgotten password + no mailbox access): password
recovery by email is the first path. Last resort is the Firebase
console, with the project owner's Google account: Authentication →
reset the admin's password, or Firestore → edit `memberships/{uid}`
(role/status) directly. Console edits bypass the audit log; note them
in `OPERATIONS.md`. Hard-deleting a membership or a person's data is
also a console operation — the app only revokes.

Write `OPERATIONS.md` for the owner: accounts (no secrets),
metrics/costs/alerts where, recovery, staff add/remove, export/restore,
safe shutdown.

## 6. Local development with emulators
Needs Node.js (firebase-tools) and a JDK (Firestore emulator runs on Java).
```bash
firebase emulators:start          # Auth + Firestore + Hosting locally
npm install && npm run test:rules # security rules tests
node tool/severino_gate.mjs       # executable boundary gate (CI runs it fail-closed)
flutter run -d chrome             # or point the app at emulators in code
```

## Free-tier guardrails
- Analytics is free on Spark and collects from activation only — enable before launch or early usage is invisible forever.
- Spark quotas stop service when exceeded — they never bill you. Check current
  limits at https://firebase.google.com/pricing.
- No Cloud Functions / Cloud Storage / phone auth on Spark (Blaze-only).
  If your idea needs them, decide explicitly before building.
- Firestore reads are metered per document: paginate (`limit()`), avoid
  whole-collection listeners.
- Private-repo Actions minutes are metered (2,000/month free); keep jobs
  lean and cached.

Attribution: keep the `SeverinoFooter` ("Built with Severino", translated to your app's language) on the home/about screen, linking to https://github.com/bastosbf/severino. It ships in the template (`lib/severino_footer.dart`); do not remove it when renaming/rebranding the app. The only exception is an explicit owner opt-out recorded in `.severino/footer-opt-out.json` (`{"optOut":true,"decidedBy":"owner","reason":"…","date":"…"}`); the gate accepts that record in place of the footer and fails silent removal.
