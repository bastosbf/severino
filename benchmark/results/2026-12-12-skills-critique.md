# Skills critique - 2026-12-12 (from first S2 benchmark run)

Evidence: `2026-12-12-s2-report.md`. Condition A (no skills): Nemotron Ultra
11/11, Lightning 10/11. Condition B (debug-failure + implement-feature +
write-tests, single-shot, no tools): Ultra timeout, Lightning 0/11 - it
narrated the debug procedure in prose ("Let me start by running the existing
tests...") with simulated shell blocks and never returned the fixed file.
Notably, the B response had correctly identified two seeded bugs in prose:
the knowledge was there, the delivery contract failed.

## Failure modes

1. **Procedure narration / role-play.** Skills are numbered imperative
   procedures ("Reproduce reliably...", "Run formatter/linter...") with no
   instruction about what the final answer must contain. A model without
   tools fills the gap by performing the steps in text, including fake tool
   calls. Nothing in any skill said "do not narrate".
2. **Tool assumptions, unstated.** debug-failure assumes a shell and git;
   implement-feature assumes commits, progress.md, a repo; write-tests
   assumes CI/emulators. No skill says what to do when those tools are
   absent, so absence becomes simulation instead of silent reasoning.
3. **Output contract ambiguity / conflict.** Each skill ends with an
   "Outputs" section (root cause paragraph, committed increment, handoff
   note, tests + mapping). The harness asked for exactly one code block.
   Three skills = three competing output contracts, none subordinate to the
   task's. The model followed the skills' genre (a debugging report) over
   the task's format.
4. **Context cost without payoff measurement.** Three skills added ~540
   words (~800 prompt tokens: 966 -> 1,793 in the Lightning runs) and total
   tokens rose 7,473 -> 8,350 while correctness fell to zero. On the Ultra,
   B timed out - consistent with (not proof of) longer prompts hurting on
   congested free tiers. Skills must earn this cost; currently they spend it
   on procedure the model mostly already knows for S-tier tasks.
5. **Agents have the same disease.** Agent files define Mission/Procedure/
   Outputs/Handoff with working agreements about files and commits, but no
   execution contract either. In a no-tools setting an agent definition is
   an even stronger invitation to role-play the role instead of delivering.
6. **Harness v1 measured the wrong thing for B.** Single-shot with no tools
   tests skill-as-prompt-text, not skill-as-procedure. That is still useful
   evidence (skills will be pasted into tool-less contexts), but the fair
   test of the design intent is an agentic loop with real tools.

## Fixes applied (this change)

- **Execution contract** added to `AGENTS.md`, a one-line version at the top
  of every `skills/*/SKILL.md`, and a bullet in every agent's working
  agreements: deliver the task's artifact in the task's format (task format
  wins over Outputs); execute steps, never narrate/simulate them; no tool =
  reason silently and still deliver, state only real blockers; final answer
  = artifact + brief evidence.
- Skills kept short; no procedure rewrites beyond the contract line, so the
  next A/B isolates the contract's effect.
- **Credential rule** (owner requirement, part of the execution contract):
  skills/agents teach the user to generate required keys themselves -
  exact console steps, public client config vs secrets, exact secret name
  and destination (Actions secrets / secure vault), verify by use without
  seeing the value, never paste secrets in chat. Added to `AGENTS.md`,
  flutter-firebase-setup, deploy-flutter-firebase, ship-pr, Deploy and
  Orchestrator agents.
- **Harness v2** (`benchmark/harness/run_loop.py`): agentic loop with real
  tools (list/read/write files, run public tests) in a temp workspace,
  hidden tests scored only afterwards by the harness. This tests skills in
  the environment they were written for.

## Loop results (harness v2, Lightning, S2, n=1 per cell)

Native tool calling worked; no text-protocol fallback needed.

| Run | Cond | Tests | Wall | Tokens | Tools | Outcome |
|---|---|---|---|---|---|---|
| loop-1 | A | 8/11 | 69s | 29,964 | 12 | Hit 12-iteration cap; never wrote the fix (looped run_tests) |
| loop-1 | B | 8/11 | 73s | 47,114 | 13 | Hit cap; never wrote the fix (looped run_tests) |
| loop-2 | A | 10/11 | 71s | 42,442 | 13 | Fix written; hit cap before final summary |
| loop-2 | B | 10/11 | 69s | 57,065 | 13 | Fix written; hit cap before final summary |
| loop-3 | B | - | - | - | 0 | HTTP 429: free-models-per-day quota (50/day) exhausted |

Iteration 1 diagnosis: the model wanted ad-hoc reproduction checks, the
harness only offered run_tests (public suite, already green), so both
conditions repeated it hoping for new information - debug-failure's
"reproduce first" made B loop at least as hard as A. Fixes: harness gained
`run_python`, flat-filename write mapping, and a budget/no-repeat rule in
the system prompt (both conditions); debug-failure gained "reproduction is
one check, not a loop".

Iteration 2: B >= A on correctness (10/11 = 10/11) and B delivered the
artifact - the v1 failure mode (0/11 narration) is gone in the loop. But:
B cost +35% tokens for the same result, both conditions burned all 12
iterations on post-fix probing and never sent a final summary, and both
missed the same hidden edge (negative initial quantity). Skills have not
yet earned their context cost on this task; they stopped being harmful.

Iteration 3 changes (untested - quota exhausted): implement-feature
"once verification passes, stop"; write-tests "probe invalid inputs and
boundaries of every public entry point". Rerun B (and A for fairness) when
quota resets.

Verdict vs success bar: B >= A and artifact delivered - met in loop-2.
B > A or catching the missed edge - not achieved. n=1 per cell, directional
only; S2 also has little headroom (A already 10/11). Next evidence should
come from n>=3 and a harder task (S1/M-tier), plus the loop-3 rerun.

## Remaining hypotheses

- If B still trails A in the loop, the procedure content itself (not just
  format) is costing more than it helps at S tier; try anti-patterns-only
  skills (drop Procedure) as condition B2.
- n=1 is directional only. Any keep/drop decision needs n>=3 and a task
  where A is not already near ceiling (S1 or M-tier), otherwise there is
  no headroom for skills to show value.
