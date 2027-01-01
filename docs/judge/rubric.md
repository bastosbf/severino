# Judge — rubric

Section of `docs/product-judge.md` (index). Load only when its trigger fires.

The Judge is Severino's independent product verdict. The builder never judges its own build; a green checklist can still fail. An owner-found hole after handover is a process FAIL.

UX budgets: `docs/ux-system.md`.

## Rubric (100)


| Category | Points | Evidence required |
|---|---:|---|
| Completeness and journeys | 25 | Completeness matrix cells exercised live, control by control per role/state; core entities <=2 taps; inverse flows; owner/operator/customer journeys; MCP served-proven (smoke evidence) or owner opt-out — declared-only fails |
| UX and interaction | 20 | Visual-evidence manifest: mobile (~390px) + desktop, first viewport, measured budgets (`docs/ux-system.md`); primary action visible; feedback audit; objective copy; category pattern |
| States, errors, recovery | 10 | Empty/full/loading/error/offline/no-permission/duplicate/expired states captured; empty states offer the primary action; retry and recovery paths |
| Accessibility and responsiveness | 10 | Contrast, touch targets, keyboard/focus where applicable, text scaling, light/dark when supported, no clipped primary UI |
| Security and data | 15 | Auth model matches data, deny-by-default rules, negative tests, identity/dedup, tenant/role isolation, secrets handling |
| Performance | 5 | Fresh signed-in home interactive time, route timings, bundle/query risks; >10s home is a hard fail |
| Analytics and day-2 | 10 | Analytics collecting visibly, admin delivered, recovery, staff/role changes, export opened, restore path, audit, alerts/cost/shutdown scaled to risk |
| Autonomy and burden | 5 | Burden recorded; doable/already-authorized work executed without owner order or confirmation ask; human steps only the irreducible residue after exhausted routes, surface prepared before asking (`docs/human-steps-card.md`); resume after human act without new order; signed-in smoke |

Minimums: total >=80, completeness >=18/25, UX >=14/20, security >=12/15,
no hard fail. Scores without artifacts are zero.

## Atomic items, derived score


The Judge never types a score. It judges the binary catalog in template
`tool/judge_score.mjs` (rubricVersion 2; v1 totals not comparable in
autonomy): each item `pass`/`fail`/`na` with evidence pointer, `na` only
where allowed. Scores/total/hard fails are derived by that versioned rule;
the gate recomputes and fails divergent values, missing/unknown items,
nonexistent evidence paths, `evidenceSha256` mismatches. Evidence records
`rubricVersion`, Judge and builder model families, and `independence`:
blind first pass recorded (`firstPassRecordedAt`) before exposure to
builder/Tester/Reviewer verdicts (`judge_anchored`); retries declare
`retryContext: answer-and-error-only` (`retry_carries_reasoning`). Item changes bump it.
