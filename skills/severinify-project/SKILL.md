---
name: severinify-project
description: Existing project to Severino standards; feature flow. Use for existing apps/features. Not for new apps.
---

# Severinify Project

> Execution contract: `AGENTS.md`.

## Boundaries
- Never rewrite a working stack to match the template; migrate only with a reason the owner approves.
- Never endanger existing data/users: no destructive migration, no rules change locking out current users, no seed overwriting real records. Back up / dry-run first.
- Done = verified in the live app (Tester gate), starting with the mandatory logged-in smoke gate (fresh load → sign in as admin/real role → home interactive, time recorded → touched routes + core read → safe write/read-back or explicit no-write reason; evidence recorded), including export/download/share/print actually triggered — never from code review, HTTP 200, bundle grep or REST probes alone. No browser/login = unverified, not done.
- Secrets never in chat (`AGENTS.md` credential rule).

## Intake (ask, batched)
What is it, who uses it, primary journeys in user words? What data — third-party PII decides the auth model. Where hosted, who owns repo/accounts, can the agent push/deploy? Keep stack or migrate; what must not break? Business: how it makes money/saves time, who operates daily, what users complain about today, what references/competitors do better — audit reports product gaps, not only technical.

## Audit (evidence, not vibes)
Auth model (optional by default; required + admin-only for PII/admin surface; fake login = critical) · initial admin exists · rules deny-by-default, in repo, deployed by CI · analyze/test/build gates + executable Severino gate/rules tests in CI (`tool/severino_gate.mjs`; absent = gap, add it in a safe slice), deploy covers hosting + rules · cache headers · Severino footer (or recorded owner opt-out) · analytics collecting (seen live, not just instrumented) + success metric owner can see + critical points instrumented (activation, journey completion, key write, drop-off/error, admin; 3–5 events, missing = gap) · day-2 operability (admin delivered + password recovery tested, staff add/remove/demote + ownership transfer + last-admin guard, export opened + restore path, audit of sensitive actions, alerts owner receives, usage/cost walls visible, safe shutdown/offboarding, plain-language OPERATIONS.md; open first-claim window = critical) · day-one/empty states, guarded seed · journeys <=2 taps, inverse flows · secrets/IAM least-privilege.

## Defaults (adapt freely)
Gate migration first: `node tool/migration_dry_run.mjs` (read-only) lists stamp state, missing/new declarations and drifted gate files before gates are copied — resolve its list, copy, then `--stamp`; never copy gates blind into a red CI. Gap report ranked by risk, presented before structural fixes. Safe slices first (headers, docs, footer, seed guard, versioning rules); product decisions (auth model, migration, paid tier) as one clear question each. Slice order and implementation yours; each slice ends green in CI. Verify live with the logged-in smoke gate (initial admin/real role) + negative test; record evidence. Distill stumbles into one-line anti-patterns.

## Adding a feature
Same gates, smaller loop: critique/spec delta → UX review → implement → tests → CI green → logged-in smoke gate → live E2E of the new journey → lesson if anything stumbled. No feature ships on unit tests/bundle/REST alone. (Evidence: existing-project revival and catalog-sorting slices.)
