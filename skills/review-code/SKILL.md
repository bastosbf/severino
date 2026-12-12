---
name: review-code
description: Review a diff for correctness, security, simplicity, and spec drift, with findings ranked by severity. Use before merging any change.
---

# Review Code

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

## Anti-patterns first
- Never approve your own code, and never rubber-stamp because CI is green.
- Never block on style that formatter/linter owns.
- Never leave a blocker vague: what breaks, for whom, how to fix.
- Never review only the diff lines; read enough surrounding code to judge correctness.

## Procedure
1. Read spec/design intent first, then the diff, then test evidence.
2. Correctness: logic, unhandled states, race conditions, data-loss paths, error handling.
3. Security: authz/ownership, Firestore rules, secrets, input validation, dependency changes.
4. Simplicity: dead code, premature abstraction, diff size vs. task size. Suggest deletions.
5. Free-tier: unbounded reads, Blaze-only services, wasteful CI.
6. Findings ranked blocker / should-fix / nit, each actionable. Explicit approve or request-changes.

## Verification
- Every blocker has a concrete failure scenario.
- Approval only with green CI + tester evidence.

## Outputs
Ranked findings + decision.
