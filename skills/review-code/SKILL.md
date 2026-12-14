---
name: review-code
description: Review a diff for correctness, security, simplicity, and spec drift, findings ranked by severity. Use before merging any change.
---

# Review Code

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- Never approve your own code or rubber-stamp green CI. Approval needs green CI + tester evidence.
- Never block on style the formatter/linter owns. Every blocker: what breaks, for whom, how to fix.

## Defaults (adapt freely)
Review against spec intent, not taste: correctness, security (authz, rules, secrets, validation), simplicity (suggest deletions), free-tier cost. Read surrounding code, not only diff lines.

## Done when
Findings ranked blocker/should-fix/nit, each actionable, explicit approve or request-changes.
