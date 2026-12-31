# Harness (v1)

Minimal runner for S-tier tasks against any OpenAI-compatible endpoint
(OpenRouter, Groq, Gemini's OpenAI-compatible endpoint, local Ollama).

```bash
export BENCH_API_KEY=...            # provider key (never commit it)
python3 run_task.py \
  --task ../tasks/s2-bugfix-inventory \
  --model <exact-model-id> \
  --base-url https://openrouter.ai/api/v1 \
  --condition A \
  --hidden-tests /path/outside/repo/test_hidden.py
```

What it does:
1. Builds the prompt from the task brief (+ starter code; condition loads
   below).
2. Calls the model once (temperature 0), timing wall-clock and reading token
   usage from the response.
3. Extracts the returned code file, runs public tests and (if provided)
   hidden tests in a temp dir.
4. Appends one row to `../results/runs.csv`.

Single-shot is a deliberate v1 limitation: it measures the model+skills, not
an agentic loop. The loop harness is the next iteration.

## Harness v2 (agentic loop)

`run_loop.py` gives the model real tools (list/read/write files, run public
tests) in a temp workspace and scores with hidden tests afterwards. It
authenticates to OpenRouter through the Muse custom-connector surrogate
credential, so it runs in this environment rather than anywhere with a raw
key. Native tool calling, with a ```tool JSON-block fallback.

```bash
python3 run_loop.py --task ../tasks/s2-bugfix-inventory \
  --model nvidia/nemotron-3.5-lightning:free --condition S \
  --hidden-tests /path/outside/repo/test_hidden.py
```

Conditions (simplification experiment, 2026-12-31): `A` pure agent (brief
only); `D` boundaries only (`docs/boundaries/core.md` + `execution.md`, no
skills, no agent prose); `S` simplified Severino (AGENTS.md + D loads +
implementer/tester agents + current skill listing, bodies on trigger only).
The listing is built from `skills/*/SKILL.md` frontmatter, so retired skills
cannot re-enter. Runs meter loaded words and input/output tokens; HTTP 429
is a hard stop, never retried. Dry check: `python3 test_conditions.py`.
