---
name: flutter-firebase-setup
description: Set up Flutter on Firebase Spark (Auth, Firestore, Hosting, Analytics). Use when starting a new free-path app.
---

# Flutter + Firebase Setup (free path)

> Execution contract: `AGENTS.md`.

## Boundaries
- Spark only: Auth, Firestore, Hosting, Analytics (free). Metrics are part of done: Analytics enabled in console + SDK initialized + screen views from day one; data is not retroactive. No PII in events. Cloud Functions/Storage/phone auth/App Hosting need paid Blaze — stop and tell the user before building on them.
- Secrets never in chat/repo; credential rule in `AGENTS.md` (guided or browser-assisted, user authenticates, warn before the key exists).
- Never ship Firestore test-mode rules; flag risk + expiry and replace in the first deploy, before sharing the URL. Deny-by-default (`firebase-security-rules`).
- No unbounded Firestore reads; paginate, `limit()` every query.
- Day-2 from setup, not after launch: password recovery enabled/tested, initial admin created + login verified + delivered, first-claim window closed before sharing URL, Analytics collecting seen in console (measurementId + SDK + event; instrumented ≠ collecting).
- Preflight before first deploy: `templates/flutter-firebase/PREFLIGHT.md` + human steps once via `docs/human-steps-card.md`.

## Defaults (adapt freely)
Scaffold Flutter web, add Firebase packages as needed, FlutterFire configure — or hand-write web-only `firebase_options.dart` from console config when no SDK (template SETUP.md; no android/ios blocks, no unused `show` names — analyze fails). `firebase.json`: `build/web`, SPA rewrite, cache headers (entry no-cache, hashed assets immutable), rules/indexes paths. Emulators + seed so dev never touches production.

## Done when
Sign-in works, user reaches only their own documents (rules test), analyze + test pass, no Blaze-only service enabled, Analytics collecting (verification visit/event visible in console) and owner shown where to see it; admin delivered and recoverable.
