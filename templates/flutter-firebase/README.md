
# Template: Flutter + Firebase (free path)

Severino's first template: a working Flutter app (email sign-in + per-user notes)
deployed to Firebase Hosting by GitHub Actions, entirely inside free tiers —
private GitHub repo (2,000 free Actions minutes/month) + Firebase Spark plan
(Auth, Firestore, Hosting).

## What's inside

- `lib/` — product-shell first slice: responsive shell, light/dark theme,
  standard empty/loading/error states, auth gate, sign-in/sign-up/recovery,
  profile with change-password/export/sign-out, and a completed
  reference-entity journey (notes: search/sort/create/detail/edit/
  delete-confirm/undo). Detail is addressable by stable ID:
  `/notes/<id>` (`lib/deep_link.dart`, path URLs, hosting rewrite)
  resolves the document by ID through sign-in and reload; a missing
  ID renders an honest not-found state. The gate fails apps with no
  ID route, a route that ignores its ID, or no not-found state.
- Accounts/admin (`lib/membership.dart`, `lib/admin_page.dart`): invite-only
  membership with `admin`/`member` roles, one-time first-admin claim,
  invite by email with verified-email join, role changes, revoke/restore
  access, immutable audit log, and admin JSON export. Admin destination
  renders only for admins; rules enforce it server-side.
  `lib/firebase_options.dart` is a web-only placeholder replaced by
  `flutterfire configure --platforms=web`, or hand-written from the console
  web config when no Flutter SDK is available (SETUP.md step 3).
- `firestore.rules` — deny-by-default; membership/role model, last-admin
  guard (no self-demote/self-revoke), audited admin actions, per-user
  isolation, write validation.
- `test/rules.test.mjs` — security rules tests (claim window, invite join,
  member escalation, revoked access, last-admin guard, audit immutability,
  owner/stranger/anonymous/malformed notes).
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
  fails/journey evidence/escaped defects.
- **Honest limits**: no backend on Spark, so there are no custom claims —
  roles are Firestore docs the rules check on every request. Admin export
  excludes other members' notes (admins cannot read them; each member
  exports their own). Restore-from-backup and hard deletion are console
  operations, not in-app features. The first-admin claim window must be
  closed before the URL is shared (SETUP.md step 5).
- **Secrets only in Actions secrets**; nothing sensitive in the repo.

Start with [SETUP.md](SETUP.md). Background: `docs/deploy-flutter-firebase.md`
and the skills `flutter-firebase-setup`, `firebase-security-rules`,
`deploy-flutter-firebase` in the Severino repo.
