# Beer Prices app (MVP)

Community beer price comparison anywhere beer is sold (bar, market, restaurant, other), built from Severino's
`templates/flutter-firebase`: Flutter Web + Firebase Auth + Firestore +
Hosting, entirely on free tiers (GitHub public repo + Firebase Spark).

Spec and architecture live one level up: [../SPEC.md](../SPEC.md),
[../ARCHITECTURE.md](../ARCHITECTURE.md), acceptance checklist in
[../acceptance.json](../acceptance.json).

## What's inside

- `lib/geo.dart` — geohash encode, radius query bounds, haversine (pure Dart).
- `lib/stats.dart` — daily median in integer cents, date keys, price parsing.
- `lib/services.dart` — all Firestore access, bounded queries only.
- `lib/screens/` — home (GPS nearby places, radius, manual search, submit
  place), place (barcode scan + manual entry), beer (prices across
  places, daily-median chart, record price, not-in-catalog state), admin (place approvals + beer catalog).
- `firestore.rules` — deny by default; pending place submissions with category validation, admin-only
  approval and beer catalog writes, immutable validated price records.
- `test/geo_stats_test.dart` — unit tests for the pure-Dart helpers.
- `seed/` — starter beer catalog (placeholder EANs to fill in) + loader.
- `test/rules.test.mjs` — emulator rules tests (anonymous / user / admin).
- `.github/workflows/` — preview per PR, live on merge, gated on
  analyze + test (active when this folder is a repo root).

## Status

MVP code complete, **not deployed**. It needs a Firebase project, the first
admin bootstrapped in the console, the beer catalog seeded
(see [seed/README.md](seed/README.md)), and a first CI run to verify compilation
(no Flutter SDK in the environment where this was written). See
[SETUP.md](SETUP.md).
