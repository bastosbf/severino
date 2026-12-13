---
name: flutter-firebase-setup
description: Set up a Flutter app on Firebase's free Spark plan (Auth, Firestore, Hosting) with FlutterFire, firebase.json, and local emulators. Use when starting a new app on Severino's free path.
---

# Flutter + Firebase Setup (free path)

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.
> Credentials: user generates keys themselves - give exact console steps, separate public client config (safe to commit) from secrets (never in chat/repo), name the exact Actions secret/vault entry, verify by use without seeing the value. Offer guided self-service or browser-assisted (user authenticates in browser, agent does console steps, reads only public config; secrets still never through chat/agent). Warn in the same message that asks for a secret: do not paste/upload it here, exact destination named. If one arrives anyway: do not read it, delete it, advise revoke+regenerate.

## Anti-patterns first

- Never enable Cloud Functions, Cloud Storage, phone auth, or App Hosting on the free path — they require the paid Blaze plan. If the app truly needs them, stop and tell the user before building.
- Never ask the user for passwords, tokens, or service-account keys in chat. Account creation and secret approval are guided human steps.
- Never ship with Firestore in "test mode" rules (`allow read, write: if true`). If the project already has test-mode rules, flag the risk + expiry date immediately and replace them in the first deploy, before sharing the URL. Start deny-by-default; see the `firebase-security-rules` skill.
- Never design unbounded Firestore reads (whole-collection listeners). Reads are metered; paginate and query narrowly.

## Procedure

1. Confirm scope fits Spark: Auth + Firestore + Hosting only. Check current quotas at https://firebase.google.com/pricing before quoting numbers.
2. Guide the human, batched with direct links, one ask at a time: create a Firebase project (Spark, no card) and a private GitHub repo for the app, selected in the app installation (https://github.com/settings/installations) - the integration cannot create repos. Offer browser-assisted console setup: user authenticates, agent enables Auth/Firestore, registers the web app, reads only public config.
3. Scaffold Flutter with web enabled; add `firebase_core`, `firebase_auth`, `cloud_firestore` only as needed.
4. Configure FlutterFire (`flutterfire configure --platforms=web`) so platform config is generated. No Flutter SDK? Hand-writing `lib/firebase_options.dart` from the console web config is the supported fallback (template SETUP.md step 3): keep the exact web-only shape — no android/ios blocks, no unused `show` names (unused `TargetPlatform` fails `flutter analyze`; 2026-12-13 clean-room CI failure).
5. Write `firebase.json`: Hosting public dir `build/web`, SPA rewrite to `/index.html`, cache headers for hashed assets; Firestore rules/indexes paths; emulator ports.
6. Set up emulators (Auth + Firestore + Hosting) and a seed script so development never touches production data.
7. Data model for read efficiency: one document per screen where possible, denormalize display fields, `limit()` on every query.

## Verification

- App runs against emulators; sign-up/sign-in works; a user can only read/write their own documents (rules test).
- `flutter analyze` and `flutter test` pass.
- No Blaze-only service is enabled in the Firebase console.

## Outputs

Configured repo, `firebase.json`, rules + indexes files, emulator setup, and a short `SETUP.md` listing the human steps already done and any remaining.

## Preflight (mandatory before first deploy)

Run `templates/flutter-firebase/PREFLIGHT.md` and present owner actions once via `docs/human-steps-card.md`. IAM roles, exact secret name, and workflow-file limits are verified there, not discovered through failed deploys.
