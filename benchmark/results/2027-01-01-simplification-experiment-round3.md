# Simplification experiment, round 3 — order 201-215 resumed, stopped by 429 at 205 (2027-01-01)

Owner-approved: run order 201-215 now, no release. Same pre-registered
protocol as rounds 1-2 and the blocked resume record: free model
`nvidia/nemotron-3.5-lightning:free`, temperature 0, conditions A/D/S,
hidden tests scored outside the workspace, D first rotated, 429 = hard
stop, no retry, no model/provider switch, order never restarts between
quota windows.

## What ran (4 scored, 1 unscored, of 15 planned)

| Run | Task | Cond | Tests | Tokens (in/out) | Wall | Tools/iters | Loaded w |
|---|---|---|---:|---:|---:|---:|---:|
| 201 | s2 bugfix | D | 10/11 | 81,307 (75,665/5,642) | 79s | 13/12 | 1,926 |
| 202 | s1 CLI | D | 7/16 | 121,325 (108,946/12,379) | 160s | 13/12 | 1,926 |
| 203 | s1 CLI | A | 9/16 | 84,597 (75,037/9,560) | 137s | 12/12 | 91 |
| 204 | s2 bugfix | D | 10/11 | 78,607 (72,486/6,121) | 101s | 13/12 | 1,926 |
| 205 | s1 CLI | S | — | 429 at iteration 4, unscored | — | — | — |

429 `free-models-per-day`, limit 50, remaining 0. Hard stop: no retry,
runs 206-215 not attempted. Burden: 0 questions, 0 human steps in scored
runs. Replicate 1 is now complete (every cell n>=1); D s2 has n=2.

Protocol drift, declared: two approved lots landed on main during this
round (briefing validation, progressive disclosure). D loaded words moved
1,879 -> 1,926 before run 201, and the harness gained `accessed_words`
metering mid-round (absent in 201, present from 202: 479/1,242/274).
Condition definitions did not change; metering only. Scores stay
comparable, loaded-word figures are as-run.

## Standing cells (rounds 2+3)

| Task | Cond | n | Tests | Tokens |
|---|---|---:|---|---:|
| s2 | A | 1 | 10/11 | 44,936 |
| s2 | D | 2 | 10/11, 10/11 | 81,307 / 78,607 |
| s2 | S | 1 | 10/11 | 70,189 |
| s1 | A | 1 | 9/16 | 84,597 |
| s1 | D | 1 | 7/16 | 121,325 |
| s1 | S | 1 | 9/16 | 159,350 |

## Direction, honestly bounded

- D finally has data, and it does not dominate: s2 D = A = S on score
  spending +78% tokens vs A; s1 D scored 2 tests below A and S spending
  +43% vs A. Boundary prose alone bought no score on S-tier either.
- S vs A: equal score on both tasks, +56% (s2) and +88% (s1) tokens.
  S >= A+15 derived is not supported on S-tier.
- S vs D: S >= D on score both tasks (equal s2, +2 s1); token direction
  mixed (S cheaper s2, +31% s1). The extra S prose is not obviously
  dead weight against D, and not obviously paying against A.
- Kill criteria: still **undecidable** — no cell at n=3, S s1 replicate
  unscored. **Phase 3 retirement: not justified, not executed.** D >= S
  (the retirement trigger) is contradicted on s1 at n=1, not established.
- Next window continues at run 205 (S s1) in the same rotated order
  205-215, hard stop on first 429. E2E briefs still wait on H1 +
  recovery + browser proof.
