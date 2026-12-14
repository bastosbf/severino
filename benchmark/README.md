
# Benchmark

Secondary to Severino's mission: this exists to collect data over time on which
models deliver best with Severino's agents and skills, and whether each skill
earns its context cost. Methodology: `docs/benchmark.md`.

## Layout

```
tasks/     Task suite (brief + acceptance checklist + starter code if any)
e2e/       End-to-end eval: Severino vs. asking directly (see e2e/README.md)
results/   Run records and leaderboard (raw logs linked, not just scores)
```

Two questions, both must pass before a release recommendation: this
suite asks whether skills pay their context cost on code tasks;
[`e2e/`](e2e/README.md) asks whether a layperson ends up with a better
app than asking a capable agent directly.

## Rules of the suite

- **Hidden tests are not in this public repo.** Each task defines acceptance
  criteria publicly; the verifier tests that grade correctness are held out
  and only run by the harness after the agent finishes. If an agent can read
  the grader, the benchmark measures reading, not delivering.
- Same harness, prompts, budgets, and temperature for every model. Pin exact
  model IDs and run dates; free tiers drift.
- Conditions per model: **A** single agent no skills, **B** single agent +
  skills, **C** full Severino team + skills.
- n >= 3 runs per cell; report median and spread.
- Phase 1: free models only (OpenRouter free, Groq, Gemini free tier, local
  Ollama). Record rate-limit throttling separately from model speed.

## Tasks

| ID | Tier | Task | Stresses |
|---|---|---|---|
| [s1-cli-expense-tracker](tasks/s1-cli-expense-tracker/) | S | CLI expense tracker (Python) | Spec following, basic correctness |
| [s2-bugfix-inventory](tasks/s2-bugfix-inventory/) | S | Fix seeded bugs in existing code | Debugging, not breaking what works |
| [m1-flutter-notes-app](tasks/m1-flutter-notes-app/) | M | Notes app on the free template | Multi-file coherence, rules, deploy |
| [m2-flutter-expense-app](tasks/m2-flutter-expense-app/) | M | Expense app with categories + monthly budget | Data modeling, aggregation, read efficiency |
| [l1-community-board](tasks/l1-community-board/) | L | Public board + per-user data, free tier | Long horizon, security model, state |
| [l2-notes-sharing-feature](tasks/l2-notes-sharing-feature/) | L | Add sharing to the template app | Working in an existing codebase |

## Scoring (per run)

Correctness first (hidden-test pass rate, acceptance items met), then
efficiency (tokens, tool calls, iterations, human interventions), then speed
(wall-clock). Record every run in `results/runs.csv`; publish diffs and logs.
