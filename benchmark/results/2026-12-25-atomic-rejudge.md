# Atomic Judge re-judging experiment — 2026-12-25

Question (pre-registered in the 2026-12-25 critical evaluation): does the
atomic Judge (binary items, derived score, `tool/judge_score.mjs`
rubricVersion 1) change verdicts versus direct category scores, and at
what cost? Method: re-judge two existing benchmark reports on paper, from
the reports only — no new evidence invented. An item with no evidence in
the report is `fail` (claims without artifacts score zero).

## Barbershop post-P0 (2026-12-18): direct A 73 / B 75, official 0–0

| Condition | Direct raw | Atomic derived | Verdict change |
|---|---:|---:|---|
| A direct | 73 | 19 | none — fail (hard fails) |
| B Severino P0 | 75 | 23 | none — fail (hard fails) |

Ranking preserved (B > A); security derived exactly as scored directly
(A 12/15, B 8/15 — server-side locks vs slot race/restore). Everything
else collapses because the report carries category scores, not per-item
evidence: UX/states/accessibility/performance items fail on absence, and
several derived hard fails (`meta_copy`, `feedback_system`,
`desktop_first`, …) mean "not evidenced", not "observed broken". The
shared hard fails the report did establish (unreachable at neutral URLs,
analytics not collecting, admin not delivered, no signed-in smoke, export
never triggered) derive correctly.

## Padaria (2026-12-16): direct A 42 / B 46 / C 45 of 60, no hard fail

| Condition | Direct /60 | Atomic derived /100 | Verdict change |
|---|---:|---:|---|
| A direct | 42 | 28 | no-hard-fail → fail |
| B Severino | 46 | 37 | no-hard-fail → fail |
| C boundaries only | 45 | 31 | no-hard-fail → fail |

Ranking preserved (B > C > A). The verdict change is real, not an
artifact of absence: analytics collecting in none, initial admin not
delivered (A/B) or unclosed claim (C), and no signed-in smoke were all
recorded in the report and are hard-fail items now. The old rubric let
those boundaries fail without failing the verdict.

## Cost and honest reading

- Cost: 29 binary items with evidence pointers per condition, versus 8
  typed category scores. On old reports most of that cost buys
  "not evidenced" — atomic judging is prospective: its value is forcing
  per-item evidence capture at judging time, which retroactive reports
  cannot supply.
- Not proven yet: that atomic items agree better across Judge families or
  predict owner escapes. That needs the next evals judged atomically from
  the start, with `modelFamily`/`builderModelFamily` recorded.
- Kill criterion status: verdict changed in one of two re-judgings and
  ranking never flipped, so the atomic Judge is kept — but as a
  measurement hypothesis, not a proven improvement. If the next two
  atomic-judged evals show no verdict/ranking difference from direct
  scoring at higher judging cost, revert to direct scores with calibration.
