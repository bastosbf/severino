---
name: ship-pr
description: Prepare and land a pull request cleanly — scoped diff, evidence, descriptive summary, preview link. Use when a change is ready for review and merge.
---

# Ship PR

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.
> Credentials: user generates keys themselves - give exact console steps, separate public client config (safe to commit) from secrets (never in chat/repo), name the exact Actions secret/vault entry, verify by use without seeing the value. Offer guided self-service or browser-assisted (user authenticates in browser, agent does console steps, reads only public config; secrets still never through chat/agent). Warn in the same message that asks for a secret: do not paste/upload it here, exact destination named. If one arrives anyway: do not read it, delete it, advise revoke+regenerate.

## Anti-patterns first
- Never bundle unrelated changes into one PR.
- Never open a PR with red CI or failing tests and hope review fixes it.
- Never write a summary that only restates the diff; explain why and how it was verified.
- Never merge your own PR without the team's agreed review (Reviewer agent or human).
- Never discover integration limits mid-flight: repo creation and `.github/workflows/*` pushes may be blocked (403); plan the user-creates-repo + browser-assisted workflow route before promising a pipeline.

## Procedure
1. Rebase/merge main, resolve conflicts, re-run analyze + tests.
2. Self-review the diff once as if you were the Reviewer; remove leftovers.
3. PR description: problem, change, acceptance items covered, verification evidence (tests, preview URL), risks/rollback.
4. Link preview deployment; respond to findings with fixes or reasoned disagreement; keep commits tidy.

## Verification
- CI green, preview URL works, checklist items evidenced.
- Diff contains only what the summary claims.

## Outputs
Mergeable PR with evidence and preview link.

## Deliverable
- The deliverable is a working app at a live URL, not code in a folder. Each app gets its own private GitHub repo on the user's account (app at repo root, workflows active). If the integration cannot create repos, guide the user to create the private repo and select it in the app installation, then push. Set up deploy secrets via the credential rule, trigger CI, verify the live URL responds and the app loads, and only then report done - with the link first.
