# Trigger eval

Do the right skills fire on the right requests, and do the descriptions
pay for the context they occupy in every session? This eval answers the
first half directly and prices the second; whether a fired skill then
improves the work is measured by `benchmark/` and `benchmark/e2e/`.

## Files

- `cases.json` — versioned case set: per skill, prompts that must fire
  it (`should`) and nearest-neighbor prompts that must not
  (`near-miss`, each naming the skill that must win, or `null` when no
  skill should fire). Prompts are generic request shapes and never name
  a skill slug. `eval/trigger-cases.json` remains the smaller lint gate
  enforced by `tool/agent_lint.mjs`; this set must not contradict it.
- `run_trigger_eval.mjs` — the harness (structural + model modes).

## Run

Structural (offline, deterministic, no key — part of `npm run check`):

```sh
npm run eval:trigger
```

Validates coverage, duplicates, stale entries, descriptions with a
trigger clause, near-miss winners, lint-gate consistency, and reports
the listing-token cost. It measures the test set, never a model.

Model (opt-in, spends tokens, never in `check`):

```sh
TRIGGER_EVAL_MODEL=<pinned-model-id> TRIGGER_EVAL_API_KEY=<key> \
  npm run eval:trigger:model -- --arm both --out eval/trigger/results/<date>-<model>.json
```

Any OpenAI-compatible endpoint (`TRIGGER_EVAL_BASE_URL` overrides;
`OPENAI_API_KEY` / `OPENROUTER_API_KEY` are accepted fallbacks). The key
comes from the environment only. Without model + key the run exits 2
saying what is missing and produces no score.

Arms: **on** = name + description listing, as a harness injects it;
**off** = names only, descriptions withheld, isolating what the
descriptions buy. A true no-skills arm can only answer "none" (recall 0,
false positives 0 by construction), so it is reported analytically.
Scoring is single-label first-pick: the one skill that should fire
first, or `none`. Real harnesses may load several skills; first-pick
discrimination is where descriptions earn or waste their context.

Protocol for a decision-grade run: full case set, both arms,
temperature 0 (harness-enforced), pinned model ID + date recorded in
the `--out` file, and at least two independent runs (repeat or second
model) before any pruning decision. Per-skill denominators are small
(4 own `should` cases plus neighbor wins), so thresholds below trigger
review, not verdicts.

## Pre-registered pruning criteria

Registered before the first model run, so the numbers cannot be fitted
to a preferred outcome. No skill is pruned without data; trigger data
alone never prunes either — it must agree with the outcome evals.

A skill enters **review** (description rewrite first, then re-run) when
a full on-arm run shows any of:

- recall < 0.75 — it does not fire when it should;
- precision < 0.75, or ≥ 2 false positives — it fires when it should not;
- F1 < 0.75.

A skill becomes a **prune/merge candidate** when all of:

- F1 ≤ 0.50 in two independent pinned runs, after one description
  rewrite attempt; and
- no compensating gain where outcomes are measured: removing it does
  not worsen `benchmark/` (skills vs no-skills conditions) or
  `benchmark/e2e/` scores.

Merge beats delete when confusion is bidirectional with one neighbor
(each steals ≥ 2 of the other's cases): the boundary, not the skill,
is what failed.

The listing as a whole must pay its context:

- on-arm accuracy must beat off-arm (names only) by ≥ 10 percentage
  points; below that, descriptions are not earning their tokens —
  shrink or sharpen them before adding any skill;
- listing budget ratchet: name + description listing ≤ 950 estimated
  tokens total and ≤ 90 per description (chars/4 estimate, reported by
  structural mode). Growth past the ratchet needs measured accuracy
  gain in the same change, not a promise.

Fix order is cheapest first: rewrite the description, re-run; merge
into the confusing neighbor; delete last. Every step re-runs this eval
and records the result next to the change.
