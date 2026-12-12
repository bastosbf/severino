---
name: implement-feature
description: Implement one task/feature in a small verified increment — read spec and design, code, test, commit, update progress. Use for every implementation task.
---

# Implement Feature

## Anti-patterns first
- Never one-shot multiple features in one change. One task, one verifiable increment.
- Never edit tests or acceptance criteria to make code pass; escalate wrong criteria instead.
- Never duplicate existing code: search before creating.
- Never commit secrets, debug output, or commented-out code.
- Never claim done without running verification.

## Procedure
1. Read the task, relevant spec/design sections, and checklist items. Explore touched files.
2. If a test can express the acceptance item, write or locate it first.
3. Implement the smallest slice that satisfies the item, following repo conventions.
4. Run formatter/linter/analyze and relevant tests; fix root causes.
5. Commit descriptively (why, not only what), update `progress.md` and checklist status with evidence.
6. Hand off: what changed, evidence, what remains, risks.

## Verification
- Acceptance item demonstrably passes (test output or manual check described).
- Repo builds clean; no unrelated changes in the diff.

## Outputs
Committed increment + updated progress/checklist + handoff note.
