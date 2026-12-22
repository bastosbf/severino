---
name: debug-failure
description: Debug systematically — reproduce, isolate, hypothesize, fix root cause, add regression test. Use for any test, build, or runtime failure.
---

# Debug Failure

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- Each change tests a hypothesis; no shotgun debugging, no fixing the symptom upstream of the cause.
- Never declare fixed without re-running the original reproduction.
- After two genuine failed hypotheses, report findings and escalate — don't burn unbounded budget.
- Tests pass but inspection shows the bug: write the regression test and fix it; never repeat an identical check hoping for a different result.

## Defaults (adapt freely)
Reproduce, isolate to the smallest failing path, predict what evidence confirms/refutes, fix minimally, run the surrounding suite. Order and tools are yours.

## Done when
Original reproduction passes, regression test exists, related tests green. Report root cause in one paragraph.
