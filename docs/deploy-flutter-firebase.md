# The Free Deploy Path: Flutter + Firebase + GitHub Actions

Goal: a person with an idea ends up with a **live app URL**, paying nothing, with deploys happening automatically on every merge to `main`.

## Why this stack

- **Flutter** — one codebase for web (deployable today) and mobile (later, same code).
- **Firebase Spark (free, no credit card)** — Authentication, Cloud Firestore, and Hosting cover most small apps. Quotas are enforced by stopping service, not by billing, so there are no surprise charges on Spark.
- **GitHub Actions** — builds Flutter Web and deploys to Firebase Hosting on merge, with preview channels per pull request. Private repos include 2,000 free minutes/month on GitHub's free plan; public repos are unlimited.

## What "free" actually includes (verify before promising)

As of late 2026, Spark includes roughly: Firestore 1 GiB storage, 50k reads/day, 20k writes/day; Hosting 10 GB storage, ~360 MB transfer/day; Auth up to 50k monthly active users. **Not on Spark:** Cloud Functions, Cloud Storage, phone auth, App Hosting — these require the Blaze (pay-as-you-go) plan.

Design rules that follow:

1. No server-side code: business logic in the client + Firestore security rules as the enforcement layer.
2. No file uploads: if the app needs images/files, flag Blaze or an alternative before building.
3. Read-efficient data model: Firestore bills per document read; paginate, denormalize for screens, avoid unbounded listeners.
4. If the idea cannot fit Spark, Severino says so up front and offers a reduced scope or the Blaze path with budget alerts.

Always confirm current quotas at https://firebase.google.com/pricing before quoting numbers to a user.

## Pipeline

```
push to main ──▶ GitHub Actions
                   ├─ flutter pub get
                   ├─ flutter analyze && flutter test
                   ├─ flutter build web --release
                   └─ deploy build/web ──▶ Firebase Hosting (live channel)

pull request ──▶ same build ──▶ Firebase Hosting preview channel (expiring URL)
```

Authentication from CI uses a Firebase service account stored as a GitHub Actions secret (`FIREBASE_SERVICE_ACCOUNT`), created by `firebase init hosting:github`. The workflow template lives in `templates/flutter-firebase/.github/workflows/`.

## Skills that teach this

- `skills/flutter-firebase-setup` — create/link the Firebase project, FlutterFire config, `firebase.json`, emulators for local dev.
- `skills/firebase-security-rules` — deny-by-default Firestore rules, per-user data isolation, rules tests.
- `skills/deploy-flutter-firebase` — GitHub Actions workflows for preview + live, secrets, verification of the deployed URL.

## Human steps Severino cannot do alone

Creating the Firebase project and the GitHub repo, and approving secrets, require the person's own accounts. Severino's job is to make those steps few, explicit, and guided — never to ask for passwords or tokens in chat.
