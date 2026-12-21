---
name: ship-pr
description: Prepare and land a pull request cleanly — scoped diff, evidence, descriptive summary, preview link. Use when a change is ready for review and merge.
---

# Ship PR

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- No unrelated changes bundled; no PR opened on red CI hoping review fixes it.
- No push without the CI mirror green on the final tree: `node tool/prepush.mjs` (discovers workflows, runs pre-deploy steps locally, fail-closed) then `--check` after any later edit. CI red on a mirrorable step = process escaped defect, not bad luck.
- Never merge your own PR without the agreed review. Summary explains why + how verified, not just the diff.
- Credentials and deliverable rules: `AGENTS.md` (secrets never in chat; done = live URL verified). Anticipate integration limits (no repo creation, no `.github/workflows/*` push) before promising a pipeline.

## Defaults (adapt freely)
Rebase, self-review once as the Reviewer, PR description with acceptance items, evidence, preview URL, risks/rollback. Commit tidiness is yours.

## Done when
CI green, preview works, diff contains only what the summary claims.
