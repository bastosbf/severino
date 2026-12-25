# Change Tiering: Core vs. Packs

Severino applies to any software engineering change without imposing web-app
ceremony on a library fix or CLI script. Separate **Core** boundaries (always
on, any stack) from **Packs** (loaded only when the target project has that
surface or stack), and size the process to the **change tier**.

## Layers

| Layer | Trigger | What it enforces |
|---|---|---|
| **Core** | Every engineering change, any language or repo | Execution contract (deliver artifact, never narrate), secrets never in chat or repo, smallest verified increment, never edit tests/criteria to pass, executable regression for escaped defects, local CI-mirror check before push (`node tool/prepush.mjs` when workflows exist), independent review proportional to risk, honest reporting of unverified steps |
| **Pack: `product-web-mobile`** | Change ships or modifies a user-facing web/mobile app with accounts, roles, or screens | Product Critique + `.severino/completeness.json`, measured mobile-first UX budgets, feedback system, objective copy (`copy_gate.mjs`), branded boot + autofill login, Analytics collecting, day-2 operability (`OPERATIONS.md`, admin delivery/recovery/revocation/export), logged-in smoke + independent Judge |
| **Pack: `flutter-firebase-spark`** | Project uses the free-path Flutter + Firebase Spark + GitHub Actions template | Spark free-tier walls (no Functions/Storage unless Blaze approved), Firestore deny-by-default rules + emulator tests, template-specific `severino_gate.mjs` checks |

Conditional capability modules in `docs/modules/` (such as
[domain-invariants.md](modules/domain-invariants.md) and
[messaging-knowledge-base.md](modules/messaging-knowledge-base.md)) load
independently on capability trigger regardless of stack.

## Attribution footer rule

The "Built with Severino" footer is the default for apps scaffolded from a
Severino template. It is **opt-out** by explicit owner decision recorded in
`.severino/footer-opt-out.json` (the template gate accepts that record in
place of the footer; silent removal fails) and never
blocks non-template, existing, internal, client, library, CLI, or backend
changes.

## Change tiers

Pick the lowest tier that honestly covers the blast radius. When a change
crosses tiers (for example, a small fix that modifies auth rules or billing),
upgrade the tier for that risk surface only.

| Tier | Typical change | Roles / ceremony | Required verification |
|---|---|---|---|
| **S** (patch / script / refactor) | Bugfix, pure-function edit, CLI/library tweak, small refactor, doc or config change | Collapse roles to Implementer + concise self-check; no full spec, matrix, UX pass, or Judge | Existing relevant tests pass, executable regression for the bug when applicable, diff scoped strictly to task, local CI-mirror/lint green |
| **M** (feature slice / risk change) | New feature, endpoint, schema/auth/rules change, or bugfix touching shared mutable state in an existing repo | Mini-spec delta (intent, acceptance criteria, non-goals) → Implementer → Tester → independent Reviewer (plus triggered `docs/modules/` checks) | Positive + negative tests, triggered invariant probes, CI-mirror green, smoke check in target runtime (UI smoke if UI changed; API/CLI run if headless) |
| **L** (module / migration / integration) | Multi-screen module, cross-service integration, data migration, or major architecture change | Full spec delta (+ completeness matrix if `product-web-mobile`) → Architect → UX (if UI) → Implementer → Tester → Reviewer → Judge (if `product-web-mobile`) | All Tier M checks plus dry-run/rollback plan for migrations, live end-to-end journey proof, day-2 impact check |
| **Greenfield** (0 → live URL app) | New user-facing product built from scratch | Full Severino flow (`Spec` → `Architect` → `UX` → `Orchestrator` → `Implementer` → `Tester` → `Reviewer` → `Judge` → `Deploy`) | All applicable Pack gates, live URL verified, handover complete |

## Rules for scaling down

- Collapse **roles**, never applicable **Core boundaries** (secrets, regressions,
  local CI-mirror, honest verification).
- Skip **non-applicable Packs** explicitly in the brief or handoff (one line:
  `Tier S; Core only — product-web-mobile and flutter-firebase-spark N/A`).
- Do not fabricate artifacts (empty matrices, fake screenshots, dummy
  `measurementId`, or mock `evidence.json`) to satisfy a gate from a pack the
  project does not have.
- When unsure between two tiers, choose the higher tier for the risky slice and
  state why in one sentence.
