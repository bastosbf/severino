---
name: debug-failure
description: Debug systematically — reproduce, isolate, hypothesize, fix root cause, add regression test. Use for any test, build, or runtime failure.
---

# Debug Failure

## Anti-patterns first
- Never change code randomly until it passes ("shotgun debugging"); each change tests a hypothesis.
- Never fix the symptom where it surfaces if the cause is upstream.
- Never declare fixed without re-running the original reproduction.
- Never spend unbounded time: after two genuine failed hypotheses, report findings and escalate.

## Procedure
1. Reproduce reliably; capture exact error, inputs, environment. If you cannot reproduce, say so and gather data instead of guessing.
2. Isolate: smallest input/code path that still fails; bisect recent changes (`git log`/diff) when it used to work.
3. Form one hypothesis, predict what evidence would confirm/refute it, check.
4. Fix root cause minimally; add a regression test; run the surrounding suite for collateral damage.

## Verification
- Original reproduction now passes; regression test exists; related tests still green.

## Outputs
Root cause in one paragraph, fix, regression test, evidence.
