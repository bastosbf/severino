---
name: api-design
description: Design interfaces and module boundaries contract-first — smallest surface, explicit error model. Use when creating a new API, module boundary, or data contract.
---

# API Design

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

## Anti-patterns first
- Never expose internal data structures as the contract; design for the caller.
- Never leave errors unspecified: every failure mode has a shape and a meaning.
- Never add a parameter "for flexibility" without a concrete caller.
- Never break a published contract silently; version or migrate explicitly.

## Procedure
1. List callers and their real use cases. Design from the outside in.
2. Define types/DTOs, operations, error model, auth/ownership rules, pagination and limits where relevant.
3. For Firestore-backed features: document shapes, who can read/write (rules), query patterns and their read cost.
4. Write the contract down (DESIGN.md section or interface file) before implementation; examples for the main flows.

## Verification
- A caller can implement against the contract without reading the implementation.
- Error cases are enumerated, not discovered later.

## Outputs
Contract definition + usage examples + error model.
