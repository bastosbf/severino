# Procedural-skill retirement — 2026-12-25

Executed under the pre-registered amendment in
`benchmark/e2e/PREREGISTRATION-2026-12-26-28.md` (procedural-skill
retirement, registered before the decidable runs). Trigger fired in a
decidable run: B 91 vs D 87, B − D = +4, inside the pre-registered
margin (≤ 5 = tie for decision purposes), at +12,902 loaded-context
words against the 6,000 cap. D is boundaries + template + gates +
completeness matrix + Judge, without procedural skills. The skills did
not pay for their context; there is no prose-defense round. Reversal
requires a new pre-registered experiment, registered before it runs.

## Retired (9) — generic procedure a competent agent already knows

| Skill | Words | Why it does not pay | Boundary/gate that already carries the checkable part |
|---|---:|---|---|
| plan-tasks | 138 | Decompose/order/verify is default agent behavior | State-in-files + execution contract (`AGENTS.md`) |
| implement-feature | 179 | Small increment, run tests, commit descriptively | Never edit tests to pass + CI-mirror prepush (`AGENTS.md`, template `tool/prepush.mjs`) |
| explore-repo | 155 | Map before editing is default behavior | Context budget gate (`tool/context_budget.mjs`) |
| review-code | 130 | Correctness/security/simplicity checklist is generic | Independent Judge, builder never judges itself (`agents/judge.md`, `docs/product-judge.md`) |
| debug-failure | 165 | Reproduce/isolate/hypothesize is generic | Escape → executable regression boundary + ledger (`tool/escape_ledger.mjs`) |
| ship-pr | 201 | Scoped diff + evidence summary is generic | Prepush mirror + deploy-claim live proof (`tool/verify_live_deploy.mjs` in template) |
| api-design | 155 | Contract-first/smallest surface is generic | Domain-invariants module where state is shared (`docs/modules/domain-invariants.md`) |
| security-review | 144 | Generic threat checklist; specific part is rules/auth | Secret-scan, deny-by-default rules + `assertFails` rules tests, data-safety gate (template `tool/severino_gate.mjs`); `firebase-security-rules` skill stays |
| write-tests | 268 | Test-writing procedure is generic | Logged-in smoke + evidence gate, rules tests in CI, escape → regression (template gate); coverage prose was never machine-checked and is not converted into a coverage-number gate — behavior probes per brief clause remain a boundary in `AGENTS.md` |

No new gate was invented for this retirement: every machine-checkable
boundary inside the retired prose already had an executable home, which
is exactly why the prose was redundant. Inventing a gate to justify a
deletion would repeat the failure this record closes.

## Kept (8) — specific knowledge or boundary, not generic procedure

| Skill | Words | Why it stays |
|---|---:|---|
| write-spec | 461 → slimmed | Product Critique gate + completeness matrix are Severino boundaries, not generic spec procedure; slimmed to boundary + matrix in this change |
| severinify-project | 511 | Intake/audit/fix-slice loop against Severino standards is system-specific |
| retro-spec-pr | 488 | Consent-gated anonymized learning loop is system-specific |
| author-agent-skill | 484 | Authoring contract for this repo's agents/skills + lint gates |
| demo-video | 430 | Specific production pipeline and honesty rules |
| deploy-flutter-firebase | 403 | Free-tier deploy walls and live-proof specifics |
| flutter-firebase-setup | 308 | Spark quotas, console steps, template wiring |
| firebase-security-rules | 202 | Deny-by-default rule shapes + emulator test contract |

Boundaries, template, gates, completeness matrix, and Judge were never
procedural skills and are untouched by this retirement. A future skill
must be specific knowledge or a boundary with an executable gate, and
still earns its context in A/B or is deleted.
