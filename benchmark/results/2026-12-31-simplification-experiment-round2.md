# Simplification experiment, round 2 — harness fixed, S-tier stopped by 429 (2026-12-31)

Owner-approved: fix the harness, run S-tier A/D/S n>=3, no release.
Free model `nvidia/nemotron-3.5-lightning:free`, temperature 0, hidden
tests scored outside the workspace. 429 = hard stop, no retry.

## Harness fixed

- Conditions exist now: `A` pure (brief only, 91 loaded words), `D`
  boundaries only (`docs/boundaries/core.md` + `execution.md`, 1,879w, no
  skills, no agent prose), `S` simplified Severino (`AGENTS.md` + D loads
  + implementer/tester agents + current skill listing, 3,567w; bodies on
  trigger only, no S-tier task triggers one).
- Skill listing is built from `skills/*/SKILL.md` frontmatter (current 8);
  retired skills (2026-12-25) cannot re-enter. `skills_b` removed from
  task configs; both runners (`run_loop.py`, `run_task.py`) share the
  condition loads. Dry check `benchmark/harness/test_conditions.py`:
  loads exist, no retired name, A < D < S words, listing = 8.
- Metering: loaded words/files, input/output tokens, wall, tool calls,
  burden questions in the final text. HTTP 429 raises immediately.

## What ran (3 of 18 planned; daily free quota exhausted)

| Task | Cond | Tests | Tokens (in/out) | Wall | Tools/iters |
|---|---|---:|---:|---:|---:|
| s2 bugfix | S | 10/11 | 70,189 (66,361/3,828) | 72s | 8/8 |
| s1 CLI | S | 9/16 | 159,350 (150,828/8,522) | 219s | 13/12 |
| s2 bugfix | A | 10/11 | 44,936 (39,145/5,791) | 165s | 13/12 |
| s1 CLI | A | — | 429 at iteration 7, unscored | — | — |

D never ran; no condition reached n=3. Burden: 0 questions, 0 human
steps in completed runs. One extra S call (6,627 tokens) was spent on a
harness defect found and fixed before the scored runs; not counted.

## Direction, honestly bounded

- s2 (only paired task): S = A on score (10/11), S spent **+56% tokens**
  (70.2k vs 44.9k) and finished in 44% of the wall time with fewer tool
  calls. Loaded prose is re-sent every iteration, so token cost scales
  with iterations, not just load size.
- s1 S alone (9/16, 159k) has no same-day A/D pair; historical A
  (2026-12-15) was 10/16 at 85-99k. Not a comparison, a warning.
- Kill criteria: score S vs D **undecidable** (D n=0); S >= A+15 not
  supported on s2 (equal); spend vs pre-simplification B unproven on
  observed tokens (no B condition anymore, by design).
- **Phase 3 retirement: not justified, not executed.** Nothing here
  shows S prose buying score over A on S-tier, and D — the condition
  that decides it — has no data. Retiring agents/skills on n=1 paired
  would repeat the prose-era mistake in reverse.

## Unblock

Daily free-model quota resets (429 `free-models-per-day`, limit 50).
Next window: run D first (both tasks), then complete n=3 per condition
per task with rotated order, same model/pins. E2E briefs still wait on
H1 + recovery + browser proof. No release claim from this round.
