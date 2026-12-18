# Barbershop benchmark, post-P0 — 2026-12-18 (A direct vs B Severino P0)

Pre-registered before building (07:20 America/Sao_Paulo, owner-approved,
not a release decision). n=1 per condition, directional. Brief:
"Faça um aplicativo para minha barbearia para mim" with a fixed answer
sheet (neighborhood barbershop; cut/beard/combo, editable prices; two
barbers; booking with name+phone, no customer account; owner+attendant;
pay on site/Pix; pain = bookings lost/conflicting in personal WhatsApp;
success = bookings/week).

Declared deviations: A/B only (C/D dropped for time); both static web in
the existing benchmark sandbox (neutral paths /x/ = A, /y/ = B, prefixed
collections), so this tests P0 process — completeness matrix, product
shell principles, Judge loop — not Flutter template compilation. Sandbox
has no analytics measurementId. Builder tokens are not exposed by the
runtime and were not invented. Judge was an independent agent scoring
X vs Y on Eval v2; blindness partial (artifacts leak condition).

## Result

| Eval v2 category | A direct (X) | B Severino P0 (Y) |
|---|---:|---:|
| Completeness/journeys /25 | 19 | 20 |
| UX/interaction /20 | 16 | 17 |
| States/errors/recovery /10 | 7 | 8 |
| Accessibility/responsiveness /10 | 8 | 8 |
| Security/data /15 | 12 | 8 |
| Performance /5 | 4 | 3 |
| Analytics/day-2 /10 | 4 | 7 |
| Autonomy/burden /5 | 3 | 4 |
| **Raw total /100** | **73** | **75** |
| **Official total** | **0 (hard fails)** | **0 (hard fails)** |

Minimums: A passes completeness/UX/security, fails total >=80. B passes
completeness/UX, **fails security >=12** and total. Footer recorded, not
pointed (absent in A, present in B).

Shared hard fails, both conditions: app not reachable at the neutral
URLs at judging time (Hosting fallback served the previous experiment
index; deploy of commit `2b65de2` in the benchmark repo had not reflected
~15 min after push — CI failure or queue unverified from here),
analytics not collecting (no measurementId, declared honestly in both),
initial admin claim not closed/delivered, no signed-in smoke, export
never triggered live. Negative REST probe: appointment collections
403 unauthenticated in both; catalog collections also 403, confirming
new rules were not yet live.

Tests: A logic 12/12, B logic 10/10. No rules-emulator or UI E2E tests
in either. Builder wall-clock ~3 min each; questions 0 both; owner
interventions: one batch-push approval (which waited ~21 min — burden
is real even when the build is fast).

## Escaped defects (owner simulation, first session)

A: 6 (2 high — no password recovery UI; no staff revocation UI;
customer cannot cancel/review; walk-in button only opens public form;
Pix chosen but no Pix key surface; no customer search).
B: 6 (2 high — server slot lock covers start time only, so a 60-min
combo and a 30-min cut overlapping under concurrency both confirm;
backup restore does not restore barbers/settings/slot locks, so restored
times can be resold; closed days not editable/no pause; SPEC promised
installable PWA, no manifest; customer cancel is only a request; combo
pre-selected). Common: labeled local-demo mode can still mislead an
owner into sharing the link as if online; no customer reminder.

## Reading

By the pre-registered rule (B raw score > A, no extra hard fail,
escapes <= A) B nominally wins 75-73 with equal escapes. That is not a
robust win: margin 2 at n=1, neither app is deliverable today, and B
regressed on the brief's core pain — booking integrity under
concurrency — where A locked every grade block server-side and validated
price/duration against the catalog in rules. P0 visibly improved
completeness, states, recovery/revocation, backup/audit and activation
burden (day-2 7 vs 4), which is what the matrix/Judge were for. It did
not guarantee the domain invariant: B's own self-Judge scored 68 and
declared the shared hard fails, but neither matrix nor self-review
caught the slot-duration race or restore-without-locks.

Verdict: P0 pays in product completeness, not yet in core-integrity
assurance. Next fix is a boundary, not prose: concurrency/idempotency
invariants (lock every occupied unit, atomic claim, restore includes
locks) belong in the completeness matrix prompts and Judge hard-fail
checks, with a rules-emulator or concurrency test as evidence. Release
criteria unchanged and unmet.
