---
name: explore-repo
description: Map an unfamiliar codebase before changing it — structure, entry points, build/test commands, conventions. Use when entering a repo or a new area of one.
---

# Explore Repo

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

## Anti-patterns first
- Never start editing before you can build and test. If you cannot run it, you cannot verify changes.
- Never read the whole repo into context. Map first, then read only what the task touches.
- Never assume conventions from other projects; observe this repo's.

## Procedure
1. List top-level structure; read README, AGENTS.md/CONTRIBUTING, and package manifests.
2. Find entry points, build/run/test/lint commands. Run the test suite once to establish a green (or known-red) baseline.
3. Identify architecture seams: modules, data flow, external services, generated code (do not edit).
4. Note conventions: naming, error handling, state management, commit style.
5. Write a short repo brief (max ~40 lines) into `progress.md` or the task notes: how to build/test, where things live, gotchas.

## Verification
- Build and test commands actually ran; baseline result recorded.
- You can name the files a typical change touches without searching again.

## Outputs
Repo brief + verified command list.
