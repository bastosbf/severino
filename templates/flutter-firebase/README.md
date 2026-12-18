
# Template: Flutter + Firebase (free path)

Severino's first template: a working Flutter app (email sign-in + per-user notes)
deployed to Firebase Hosting by GitHub Actions, entirely inside free tiers —
private GitHub repo (2,000 free Actions minutes/month) + Firebase Spark plan
(Auth, Firestore, Hosting).

## What's inside

- `lib/` — product-shell first slice: responsive shell, light/dark theme,
  standard empty/loading/error states, auth gate, sign-in/sign-up/recovery,
  profile with export/sign-out, and a completed reference-entity journey
  (notes: search/sort/create/detail/edit/delete-confirm/undo).
  `lib/firebase_options.dart` is a web-only placeholder replaced by
  `flutterfire configure --platforms=web`, or hand-written from the console
  web config when no Flutter SDK is available (SETUP.md step 3).
- `firestore.rules` — deny-by-default, per-user isolation, write validation.
- `test/rules.test.mjs` — security rules tests (owner/stranger/anonymous/malformed).
- `test/widget_test.dart` — widget smoke test.
- `firebase.json` — Hosting (SPA rewrite, cache headers) + emulator config.
- `.github/workflows/` — preview channel per PR, live deploy on merge to `main`,
  gated on `flutter analyze` + `flutter test`.
- `SETUP.md` — the guided path from template to live URL, with human steps marked.

## Design choices worth copying

- **No backend**: client + security rules are the whole system (Spark has no
  Cloud Functions). Rules are tested like code.
- **Read-efficient**: notes query is `orderBy + limit(50)`; Firestore meters reads.
- **Completeness/Judge evidence**: copy `.severino/completeness.example.json`
  to `.severino/completeness.json` for the real spec; gate validates matrix
  cells and, in `--evidence` mode, independent Judge verdict/scores/hard
  fails/journey evidence/escaped defects. Admin/audit/data modules are
  phased plan, not claimed complete (Severino `docs/product-shell-plan.md`).
- **Secrets only in Actions secrets**; nothing sensitive in the repo.

Start with [SETUP.md](SETUP.md). Background: `docs/deploy-flutter-firebase.md`
and the skills `flutter-firebase-setup`, `firebase-security-rules`,
`deploy-flutter-firebase` in the Severino repo.
