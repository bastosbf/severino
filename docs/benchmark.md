# Benchmark Methodology

The benchmark is **secondary** to Severino's mission (helping people build their own software). It exists to collect data over time: which models deliver best with these agents and skills, and whether each skill earns its context cost.

## Goal

Compare models on **delivering software** with the same agents, skills, harness, and budget — on three axes: **speed** (wall-clock), **efficiency** (tokens, iterations, tool calls), and **correctness** (hidden tests, acceptance criteria, review findings).

## Phase 1: free models only

Candidate sources (verify quotas at run time; free tiers change):

- **OpenRouter free models** — many `:free` variants behind one API.
- **Groq free tier** — fast inference, open-weight models.
- **Google Gemini free tier** — via AI Studio API key.
- **Local models via Ollama** — e.g. Qwen Coder, DeepSeek, Llama families; zero marginal cost, hardware-bound speed (report hardware).

Rules: pin exact model IDs and dates, fixed temperature, same system prompts, same token/time budget caps, same sandbox. Rate limits are part of the measurement — record them, do not hide them.

## Task suite (tiers)

| Tier | Example tasks | What it stresses |
|---|---|---|
| **S** | CLI tool with tests; bug fix in a seeded repo | Basic correctness, following spec |
| **M** | REST API with CRUD + auth + tests; refactor with behavior preserved | Design, multi-file coherence |
| **L** | Small full-stack app from a brief; feature across an existing codebase | Planning, long-horizon state, self-verification |

Each task ships with: brief, starter repo (or empty), **hidden tests**, acceptance checklist, and budget caps. Hidden tests are never visible to the agents.

## Conditions (ablation)

Every model runs each task under three conditions, so we measure the value of our own scaffolding:

- **A — baseline:** single agent, no skills.
- **B — skills:** single agent + core skills.
- **C — full team:** specialized agents + skills.

## Metrics (per run)

- Correctness: hidden-test pass rate, acceptance criteria met, reviewer findings by severity.
- Speed: wall-clock to "done" (or to budget exhaustion).
- Efficiency: total tokens, tool calls, iterations, human interventions (target: zero).
- Quality: lint/typecheck clean, test coverage of new code, diff size vs. task size.
- Failure mode: planning, implementation, debugging, premature "done", context loss.

Repeat each cell **n ≥ 3** and report median + spread. One run is an anecdote.

## Scoring

Primary ranking per tier: correctness first (pass rate), then efficiency (tokens per passing task), then speed. Publish raw run logs and diffs alongside the leaderboard — reproducibility over marketing.

## Threats to validity

- Free-tier rate limits distort speed; report throttling separately.
- Model versions drift; pin IDs and re-run baselines when they change.
- Task contamination: public tasks may be in training data; prefer original briefs and hidden tests.
- Harness bias: a harness tuned for one model family can handicap others; keep prompts model-agnostic.
