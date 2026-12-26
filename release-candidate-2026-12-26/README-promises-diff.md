# README promises vs measured — proposed diff — DRAFT

Audit of `README.md` (2026-12-26) against what is measured on disk.
Rule applied: the README may state design intent and gate-enforced
boundaries as such; it may not state outcomes the eval has not produced.
Nothing here is applied yet — this is the proposed diff for owner review.

## Promises beyond the measured, found

1. **"one sentence in, working software out, end to end … what comes back
   is … a live URL you can open, log into, and share"** (lines 9–13).
   Measured: official score 0 in every condition of every decidable
   round; no official end-to-end win; not stranger-proven. This is the
   goal, stated as the result.
2. **"walks with you through the whole software development journey"**
   (lines 7–9) and **"'Done' means a working app at a URL, tested,
   operable on day 2 without the agent"** (lines 40–43). Measured:
   recovery end to end unproven (delivery proven 2026-12-26, reset-link
   use blocked by redaction), UI-triggered export / signed-in smoke /
   390px viewport unproven in the eval rounds, day-2 operability is a
   boundary with gates, not a demonstrated outcome.
3. **Boundary list stated as fact** (lines 17–25): "real login matched to
   your data, security rules deny-by-default deployed by CI, secrets
   never passing through chat, an initial admin account handed to you,
   analyze/test gates, metrics collecting from day one … a mandatory
   completeness matrix, and an independent product/UX Judge". These exist
   as boundaries + executable gates, but the eval record shows them
   failing or unverifiable in practice (admin unverified, home timing
   unmeasured, analytics hard fails in earlier rounds). Needs "enforced
   by gates / required before done", not present-tense guarantee.
4. **Stale skill description** (lines 118–120): "how to write a spec,
   explore a repo, debug a failure, set up Firebase, write security
   rules, deploy with GitHub Actions". Explore-repo and debug-failure
   skills were retired 2026-12-25; the 8 remaining skills are listed in
   `docs/agents-and-skills.md`. Factual drift, fix regardless of release.
5. **Status section stale** (lines 158–165): "v0.1.0 … Not yet
   stranger-proven … Skills are hypotheses until benchmark A/B data
   (n ≥ 3) says otherwise." Decidable A/B/D data now exists and says the
   opposite of paying (brief 2 B − D −7 inside cap; brief 3 +4 tie over
   cap); 9 skills were retired on that evidence; plugin is at 0.2.0;
   the three release criteria are all red. The section understates both
   progress and failure.
6. **Plugin install presented as plain fact** (lines 68–73): marketplace
   add + install commands with no caveat. Proven: local marketplace
   clone/install validation. Not proven: executing a skill end to end in
   a logged-in session, marketplace distribution. The Lite scoping in
   the same section is honest and stays.
7. **"Quickstart (5 minutes to start)"** (line 31): "to start" saves it
   literally, but beside promise 1 it reads as 5 minutes to an app.
   Rename to what it measures: minutes to clone and brief the agent.
8. **"Model-agnostic: agents and skills should work across models and
   harnesses"** (line 152): "should" is honest; keep, but note the eval
   Judge ran in the same model family as builders (declared in records),
   so cross-model performance is unmeasured.

Not flagged: free-tier walls table, footer/opt-out rule, Lite scoping,
retro/severinify descriptions, layout — consistent with disk.

## Proposed diff (apply only with owner approval)

```diff
--- a/README.md
+++ b/README.md
@@
 Severino is an **opinionated** set of AI **agents** and reusable
-**skills** that walks with you through the **whole software development
-journey** — idea, product critique, spec, design, build, test, review,
-deploy. The promise is simple: **one sentence in, working software out,
-end to end** — "make me an app that does X, online, with login, free" —
-and what comes back is not code in a folder but a live URL you can open,
-log into, and share.
+**skills** built to walk with you through the **whole software
+development journey** — idea, product critique, spec, design, build,
+test, review, deploy. The goal is simple: **one sentence in, working
+software out, end to end** — "make me an app that does X, online, with
+login, free" — a live URL you can open, log into, and share, not code in
+a folder. That goal is not yet a measured result: in the pre-registered
+end-to-end eval, no condition has scored an official win yet (hard fails,
+largely items unverifiable without a browser), and boundaries + gates +
+Judge without skills currently match or beat the full system on derived
+score. The records are in `benchmark/results/e2e/`; the status section
+below states exactly what is and is not proven.
@@
-## Quickstart (5 minutes to start)
+## Quickstart (clone and brief your agent)
@@
-5. **Get the live URL.** CI builds and deploys; the Tester exercises every
-   acceptance criterion in the live app with an initial admin account
-   (credentials handed to you — change the password). "Done" means a
-   working app at a URL, tested, operable on day 2 without the agent,
-   not code in a folder.
+5. **Get the live URL.** CI builds and deploys; the Tester is required to
+   exercise every acceptance criterion in the live app with an initial
+   admin account (credentials handed to you — change the password), and
+   the Judge can fail "done" over unverified smoke, recovery, or export.
+   That bar is gate-enforced; the eval record shows it still catching
+   real defects, which is the point — and also why no release criterion
+   below is green yet.
@@
 Skills then trigger by description or explicitly, e.g.
 `/severino:write-spec`. The full contract stays in `AGENTS.md`; the
 plugin is the portable skills layer (Severino Lite), not the full
-Severino system; for agents, gates, and the template, clone the repo.
+Severino system; for agents, gates, and the template, clone the repo.
+Install from a local clone is validated; executing a skill end to end
+in a logged-in session is not yet proven.
@@
-- **Skills** — procedural `SKILL.md` modules agents load on demand: how to write a spec, explore a repo, debug a failure, set up Firebase, write security rules, deploy with GitHub Actions.
+- **Skills** — 8 specific-knowledge / boundary `SKILL.md` modules agents load on demand: write a spec, severinify an existing project, retro a lesson back, author an agent/skill, demo video, set up Firebase, write security rules, deploy with GitHub Actions. Generic procedural skills (plan, implement, explore, review, debug, ship, api-design, security-review, write-tests) were retired 2026-12-25 after a pre-registered eval showed they did not pay their context cost.
@@
 ## Status
 
-v0.1.0 — first end-to-end proof shipped 2026-12-12 (idea to live,
-tested app in one day; see the honest critiques in
-`docs/flow-critique-2026-12-12.md` and `docs/clean-room-2026-12-12.md`). Not yet stranger-proven: a clean-room run
-with fresh accounts, following only these docs, is the next gate. Skills
-are hypotheses until benchmark A/B data (n ≥ 3) says otherwise. See
-[docs/agents-and-skills.md](docs/agents-and-skills.md) for the catalog and
-[docs/benchmark.md](docs/benchmark.md) for the methodology.
+No release since v0.1.0 (2026-12-12, first end-to-end proof; see
+`docs/flow-critique-2026-12-12.md` and `docs/clean-room-2026-12-12.md`).
+Everything since is unreleased, including 9 agents, 8 skills, the
+Severino Lite plugin at 0.2.0, and the executable gates. Release waits
+on three pre-registered criteria, all currently red (2026-12-26):
+(1) skills pay their context cost — failing: lean run B − D −7 inside
+the context cap, earlier runs tied or won only over cap, and 9 generic
+skills were retired on that evidence; (2) end-to-end eval win ≥2 of 3
+briefs with no hard fail — failing: official 0 in every decidable
+round, replicas not yet run; (3) repeated escapes ≤20% with zero
+repeated hard-fail — failing: 45.0% repeated-for-gate (9/20), 45.0%
+repeated-for-owner (9/20), 2 repeated hard-fails. Not stranger-proven:
+no clean-room run with fresh accounts following only these docs has
+completed. See [docs/agents-and-skills.md](docs/agents-and-skills.md)
+for the catalog and [docs/benchmark.md](docs/benchmark.md) for the
+methodology.
```

Boundary-list paragraph (lines 17–25): keep the list, change the frame
from present-tense fact to enforced requirement — proposed opening:
"Severino holds strong opinions only at the boundaries where failure is
costly … These are requirements the gates and the Judge enforce before
anything is called done — real login matched to your data, … — not
guarantees that every run already achieves them; the escape ledger
(`benchmark/escapes.json`) records where they were missed."
