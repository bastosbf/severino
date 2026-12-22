---
name: api-design
description: Design interfaces and module boundaries contract-first — smallest surface, explicit error model. Use when creating a new API, module boundary, or data contract.
---

# API Design

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- Never expose internal structures as the contract; design for the caller.
- Every failure mode has a shape and meaning; never break a published contract silently.
- No parameter "for flexibility" without a concrete caller.

## Defaults (adapt freely)
Design outside-in from real callers; write the contract down before implementing when others depend on it. For Firestore: document shapes, who can read/write, query patterns and read cost. Shape, naming, and file layout are your call.

## Done when
A caller can implement against the contract without reading the implementation; error cases enumerated, not discovered later.
