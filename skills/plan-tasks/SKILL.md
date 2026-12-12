---
name: plan-tasks
description: Decompose an approved spec/design into ordered, independently verifiable tasks, one feature per iteration. Use after spec and design, and when re-planning after a blocker.
---

# Plan Tasks

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

## Anti-patterns first
- Never create a task whose done-state cannot be verified (tests, preview URL, checklist item).
- Never plan the whole project in fine detail up front; detail the next few tasks, keep the rest coarse.
- Never sequence dependent work in parallel to look fast; merge conflicts and rework cost more.
- Never leave state only in chat: plan lives in `progress.md` / checklist.

## Procedure
1. Read spec, design, checklist, git log. Identify the thinnest end-to-end slice that proves the core flow (walking skeleton) and schedule it first.
2. Order tasks by dependency and risk: riskiest unknown early, polish last.
3. Each task: title, acceptance item(s) it satisfies, files/areas touched, verification step, owner agent.
4. Update `progress.md` with plan + current status; keep exactly one task in progress per agent.

## Verification
- First task can start immediately without further decisions.
- Every acceptance item maps to at least one task.

## Outputs
Ordered task list in `progress.md`, checklist mapping updated.
