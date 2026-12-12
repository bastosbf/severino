---
name: write-tests
description: Write tests that prove acceptance criteria and catch regressions — unit, integration/widget, end-to-end, and Firestore rules tests. Use after implementing, before review, and for every bug found.
---

# Write Tests

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

## Anti-patterns first
- Never write tests that only mirror the implementation (asserting mocks were called). Assert behavior.
- Never test only the happy path: empty, invalid, unauthorized, offline, and boundary cases matter.
- Never leave a bug without a regression test that fails before the fix.
- Never make tests depend on production services; use emulators/fakes.

## Procedure
1. Map tests to acceptance checklist items first; each item gets at least one automated or scripted check.
2. Pyramid: many fast unit tests, fewer integration/widget tests, one end-to-end path per core flow.
3. Firebase: rules tests in emulator (owner/stranger/anonymous, malformed writes) for every collection.
4. For bugfix tasks, probe invalid inputs and boundary values of every public entry point, not only the reported symptom - seeded/real bugs cluster there.
5. Name tests by behavior ("stranger cannot read another user's list"), keep them deterministic and independent.

## Verification
- New tests fail on the old/buggy code and pass on the new code (spot-check by reverting mentally or actually).
- Suite runs in CI within budget; no flaky ordering dependence.

## Outputs
Tests + mapping from acceptance items to evidence.
