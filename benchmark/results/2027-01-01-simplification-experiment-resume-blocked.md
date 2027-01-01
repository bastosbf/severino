# Simplification experiment, resume attempt — blocked before first call (2027-01-01)

Continuation of `2026-12-31-simplification-experiment-round2.md`, same
pre-registered protocol, no protocol change: free model
`nvidia/nemotron-3.5-lightning:free`, temperature 0, conditions A/D/S as
in `benchmark/harness/run_loop.py`, hidden tests scored outside the
workspace, 429 = hard stop with no retry and no model/provider switch.

## Planned order (D first, rotated)

Missing to reach n=3 per condition per task: 15 runs (round 2 completed
s2-S, s1-S, s2-A at run index 101; s1-A was unscored after a 429).

1. D s2, D s1, A s1 (completing replicate 1)
2. D s2, S s1, A s2, D s1, S s2, A s1 (replicate 2, rotated)
3. S s2, A s1, D s2, S s1, A s2, D s1 (replicate 3, rotated)

Run indices 201-215 in execution order. Dry check
`benchmark/harness/test_conditions.py` passed before starting
(2 tests OK: loads exist, no retired skill, A < D < S words, listing = 8).

## What happened

Zero runs completed. The first model call (run 201, D, s2 bugfix) was
refused before reaching the provider: HTTP 403
`proactivity_read_only_preparation` / `policy_denied` on
`POST /api/v1/chat/completions` — the execution environment of this
attempt does not permit the outbound model call. This is not a 429 and
not quota evidence: no tokens were spent, no run directory or
`runs.csv` row was created, and per the hard-stop rule no retry, model
switch, or alternate route was attempted.

## Standing evidence (unchanged from round 2)

| Task | Cond | n scored | Tests | Tokens (in/out) | Wall | Tools/iters |
|---|---|---:|---:|---:|---:|---:|
| s2 bugfix | S | 1 | 10/11 | 70,189 (66,361/3,828) | 72s | 8/8 |
| s2 bugfix | A | 1 | 10/11 | 44,936 (39,145/5,791) | 165s | 13/12 |
| s1 CLI | S | 1 | 9/16 | 159,350 (150,828/8,522) | 219s | 13/12 |
| s1 CLI | A | 0 | — (429 in round 2) | — | — | — |
| s1/s2 | D | 0 | — | — | — | — |

## Verdict

- Kill criteria (S >= D-3 and >= A+15 derived; spend vs
  pre-simplification): **undecidable**. D still has n=0; the only paired
  task (s2, n=1) has S = A on score with S spending +56% tokens in 44%
  of the wall time. No score is claimed for any incomplete condition.
- **Phase 3 retirement (agents/skills): not justified, not executed.**
  The deciding condition has no data.
- Next decidable step: re-run this exact order (201-215) from an
  execution context permitted to call the pinned free model, stopping
  hard on the first 429. Note the free quota (50 calls/day in round 2)
  versus ~8-13 iterations per run: n=3 per cell likely spans more than
  one quota window, so each window should continue the same rotated
  order rather than restarting it.

Publication: none. Local record only, awaiting owner approval.
