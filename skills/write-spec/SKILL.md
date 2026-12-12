---
name: write-spec
description: Critique the idea first (journeys, discoverability, inverse flows, day-one), then turn it into SPEC.md plus a JSON acceptance checklist — problem, users, product critique, core flows, non-goals, constraints. Use at project start or for a new feature.
---

# Write Spec

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

## Anti-patterns first
- Never write unverifiable criteria ("fast", "intuitive"). Every criterion is observable behavior or has a measurable proxy.
- Never smuggle implementation into criteria ("uses Firestore"). Criteria describe what the user can do.
- Never hide cost: anything needing a paid tier is flagged in the spec, with a free alternative or reduced scope.
- Never spec the whole dream. v1 is the smallest thing that solves the core problem; the rest is explicit non-goals / later.
- Never spec only the flow the brief named. Briefs describe how data gets in; users come to see the main thing. If "where do I see X?" needs a prerequisite (pick a place, scan, finish setup), the spec fails - add the direct browse path. (BeerMeUp, 2026-12-12: no catalog browsing until the owner asked.)

## Procedure
1. **Product Critique gate (before writing the spec proper).** Answer these yourself first; only survivors become owner questions:
   - Primary journeys in the user's words, ranked ("where do I see the beers, which market is cheapest, and the chart?").
   - Discoverability: every core entity reachable in <=2 taps from home, no prerequisites. Fail = add the direct path.
   - Inverse flows: for each A -> B, do users expect B -> A? Spec it or reject it with a reason.
   - Day-one: zero-data first screen, empty states, seeded-data plan.
   - Assumptions challenged and listed with owners (owner decision / agent inference / untested guess).
2. Clarify with at most a few questions: who is it for, the one core flow, what success looks like. State assumptions for everything else.
3. Write `SPEC.md`: problem, users, **product critique** (gate results), core flows (happy + key unhappy paths), non-goals, constraints (free tier, platforms, data sensitivity).
4. Write the acceptance checklist as JSON: `[{"id": "AC-1", "criterion": "...", "status": "failing"}]` — all start failing; only verified work flips them. Every primary journey gets a criterion phrased as the user would phrase it.
5. Read the spec back to the user in plain language, critique findings first; get approval or explicit delegation. No Architect/Implementer until the gate passes.

## Verification
- Every checklist item can be tested by a person or an automated test.
- A reader who was not in the conversation understands what v1 is and is not.
- A new user can reach the main thing in <=2 taps from home with no prerequisites, and every primary journey has a checklist criterion.

## Outputs
`SPEC.md` + acceptance checklist JSON.
