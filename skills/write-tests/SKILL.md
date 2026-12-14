---
name: write-tests
description: Write tests that prove acceptance criteria and catch regressions — unit, integration/widget, end-to-end, and Firestore rules tests. Use after implementing, before review, and for every bug found.
---

# Write Tests

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- Assert behavior, never mirror the implementation (mock-call assertions).
- Provided tests are not the contract: every explicit brief clause (invariants, strict formats, invalid-input, persistence) needs its own probe — a clause with no test is unimplemented until proven.
- Every bug gets a regression test that fails before the fix. No production services in tests; emulators/fakes.

## Defaults (adapt freely)
Map tests to acceptance items; pyramid shape, naming, and framework choices yours. Probe invalid/boundary inputs of public entry points on every task — defects cluster there. Firebase: rules tests (owner/stranger/anonymous, malformed writes) per collection.

## Done when
New tests fail on old code, pass on new; suite deterministic, runs in CI within budget.
