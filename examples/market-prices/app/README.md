# Market Prices app (MVP)

Community supermarket price comparison, built from Severino's
`templates/flutter-firebase`: Flutter Web + Firebase Auth + Firestore +
Hosting, entirely on free tiers (GitHub public repo + Firebase Spark).

Spec and architecture live one level up: [../SPEC.md](../SPEC.md),
[../ARCHITECTURE.md](../ARCHITECTURE.md), acceptance checklist in
[../acceptance.json](../acceptance.json).

## What's inside

- `lib/geo.dart` — geohash encode, radius query bounds, haversine (pure Dart).
- `lib/stats.dart` — daily median in integer cents, date keys, price parsing.
- `lib/services.dart` — all Firestore access, bounded queries only.
- `lib/screens/` — home (GPS nearby markets, radius, manual search, submit
  market), market (barcode scan + manual entry), product (prices across
  markets, daily-median chart, record price, submit product), admin queue.
- `firestore.rules` — deny by default; pending submissions, admin-only
  approval, immutable validated price records.
- `test/geo_stats_test.dart` — unit tests for the pure-Dart helpers.
- `test/rules.test.mjs` — emulator rules tests (anonymous / shopper / admin).
- `.github/workflows/` — preview per PR, live on merge, gated on
  analyze + test (active when this folder is a repo root).

## Status

MVP code complete, **not deployed**. It needs a Firebase project, the first
admin bootstrapped in the console, and a first CI run to verify compilation
(no Flutter SDK in the environment where this was written). See
[SETUP.md](SETUP.md).
