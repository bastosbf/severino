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
1. Builds the prompt from the task brief (+ starter code; + skills for
   condition B; condition C multi-agent is not in v1 of the harness).
2. Calls the model once (temperature 0), timing wall-clock and reading token
   usage from the response.
3. Extracts the returned code file, runs public tests and (if provided)
   hidden tests in a temp dir.
4. Appends one row to `../results/runs.csv`.

Single-shot is a deliberate v1 limitation: it measures the model+skills, not
an agentic loop. The loop harness is the next iteration.
