---
name: implement-feature
description: Implement one task/feature in a small verified increment — code, test, commit, update progress. Use for every implementation task.
---

# Implement Feature

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- One task, one verifiable increment. Never edit tests/criteria to make code pass — escalate wrong criteria.
- Never commit secrets, debug output, or commented-out code. Search before creating; don't duplicate.
- Green provided tests alone aren't done while brief clauses remain unprobed; once every clause has a passing probe, stop — extra probing burns budget.

## Defaults (adapt freely)
Smallest slice satisfying the item, repo conventions, your choice of approach/layout/naming/libraries within the stack. Run analyze/lint + relevant tests while iterating; before commit/push run the full CI mirror (`node tool/prepush.mjs`) on the final tree — partial local checks are iteration, the mirror is the gate. Commit descriptively (why), update progress/checklist with evidence.

## Done when
Acceptance item demonstrably passes, repo builds clean, diff has no unrelated changes.
