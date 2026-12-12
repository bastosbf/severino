---
name: write-spec
description: Turn a vague idea into SPEC.md plus a JSON acceptance checklist — problem, users, core flows, non-goals, constraints. Use at project start or for a new feature.
---

# Write Spec

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

## Anti-patterns first
- Never write unverifiable criteria ("fast", "intuitive"). Every criterion is observable behavior or has a measurable proxy.
- Never smuggle implementation into criteria ("uses Firestore"). Criteria describe what the user can do.
- Never hide cost: anything needing a paid tier is flagged in the spec, with a free alternative or reduced scope.
- Never spec the whole dream. v1 is the smallest thing that solves the core problem; the rest is explicit non-goals / later.

## Procedure
1. Clarify with at most a few questions: who is it for, the one core flow, what success looks like. State assumptions for everything else.
2. Write `SPEC.md`: problem, users, core flows (happy + key unhappy paths), non-goals, constraints (free tier, platforms, data sensitivity).
3. Write the acceptance checklist as JSON: `[{"id": "AC-1", "criterion": "...", "status": "failing"}]` — all start failing; only verified work flips them.
4. Read the spec back to the user in plain language; get approval or explicit delegation.

## Verification
- Every checklist item can be tested by a person or an automated test.
- A reader who was not in the conversation understands what v1 is and is not.

## Outputs
`SPEC.md` + acceptance checklist JSON.
