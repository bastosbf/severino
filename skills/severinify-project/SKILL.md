---
name: severinify-project
description: Take an existing project and bring it up to Severino standards — intake questions, audit, ranked gap report, safe fix slices, live verification. Also the flow for adding features to a Severino project. Use when the user brings an existing app/repo instead of a new idea, or asks for a new feature on a Severino app.
---

# Severinify Project

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

## Anti-patterns first
- Never rewrite a working stack to match the template. Severinify standards, not technology; migrate only with a stated reason the owner approves.
- Never endanger existing data or users: no destructive migration, no rules change that locks out current users, no seed overwriting real records. Back up / dry-run first.
- Never call it done from code review. Done = verified in the live app (Tester gate), including export/download/share/print actions actually triggered.
- Never ask for secrets in chat. Human steps follow the credential rule in `AGENTS.md` (guided or browser-assisted, user authenticates).

## Intake (ask, batched, before auditing)
1. What is it, who uses it, what are the primary journeys in the user's words?
2. What data does it hold — any personal data (PII) of third parties? This decides the auth model.
3. Where is it hosted, who owns the repo/accounts, can the agent push and deploy?
4. Keep the current stack, or is migration on the table? What must not break?

## Audit checklist (evidence, not vibes)
- **Auth model**: login optional by default (public read, account for writes/personal/admin); login required + admin-only when the app is PII/admin surface. Fake login (button without credentials) is a critical finding.
- **Initial admin** exists, is granted admin, credentials handed to owner.
- **Rules** deny-by-default, versioned in repo, deployed by CI — not console-only, not test mode.
- **CI gates**: analyze/lint + tests + build before deploy; deploy covers hosting *and* rules/indexes.
- **Cache headers**: entry bundle/index `no-cache`; only hashed assets immutable.
- **Footer**: "Built with Severino" (app language) on home/about, tappable.
- **Day-one state**: empty states designed, seed guarded (never blocks startup, never overwrites real data).
- **UX journeys**: core entities reachable in <=2 taps from home, inverse flows present, states designed (UX Designer review).
- **Secrets**: only in Actions secrets/vault; deploy service account has exactly the IAM roles it needs.

## Procedure
1. Explore the repo (`explore-repo`); check the live app as a user would. Record baseline: does it load, log in, read/write?
2. Gap report ranked by risk (security/data loss first, then broken journeys, then polish), each gap with evidence and the standard it violates. Present before fixing anything structural.
3. Fix in safe slices: safe fixes first (headers, docs, footer, seed guard, versioning rules); product decisions (auth model, migration, paid tier) asked as one clear question each. Each slice ends green in CI.
4. Verify live with the initial admin: primary journeys, negative test (logged-out/non-admin denied where required), export/download actions triggered. Only then report done, live URL first.
5. Distill every stumble into a one-line anti-pattern in the owning skill/agent — that is how Severino learns.

## Adding a feature to a Severino project
Same gates, smaller loop: critique/spec delta (journey in user words, discoverability <=2 taps, inverse flow) → UX review → implement (`implement-feature`) → tests (`write-tests`) → CI gates green → Tester live E2E of the new journey → lesson distillation if anything stumbled. No feature ships on unit tests alone.

## Outputs
Gap report (ranked, evidence) + fix slices landed + live verification evidence. (2026-12-13/14 evidence: CondoHub revival — fake login, rules outside CI, no gates/admin; BeerMeUp catalog sorting shipped through this feature loop.)
