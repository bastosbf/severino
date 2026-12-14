---
name: explore-repo
description: Map an unfamiliar codebase before changing it — structure, entry points, build/test commands, conventions. Use when entering a repo or a new area of one.
---

# Explore Repo

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- Don't edit before you can build and test; if you can't run it, you can't verify changes.
- Never read the whole repo into context. Map first, read only what the task touches.
- Observe this repo's conventions; don't import another project's.

## Defaults (adapt freely)
Skim structure, README/AGENTS, manifests; find entry points and build/test/lint commands; run tests once for a baseline. Leave a short repo brief (build/test, where things live, gotchas) where state lives.

## Done when
Build/test commands actually ran, baseline recorded, you can name the files a typical change touches.
