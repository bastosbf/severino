# Severino

**Severino is our "faz tudo" — the friend who knows how to do
everything, is always there to help, and now helps you build software.**

Severino is an **opinionated** set of AI **agents** and reusable
**skills** built to walk with you through the **whole software
development journey** — idea, product critique, spec, design, build,
test, review, deploy. The goal is simple: **one sentence in, working
software out, end to end** — "make me an app that does X, online, with
login, free" — a live URL you can open, log into, and share, not code in
a folder. That goal is not yet a measured result: in the pre-registered
end-to-end eval, no condition has scored an official win yet (hard fails,
largely items unverifiable without a browser), and boundaries + gates +
Judge without skills currently match or beat the full system on derived
score. The records are in `benchmark/results/e2e/`; the status section
below states exactly what is and is not proven.

Opinionated does not mean rigid. Severino holds strong opinions only at
the boundaries where failure is costly or you can't be expected to judge.
These are requirements the gates and the Judge enforce before anything
is called done — not guarantees that every run already achieves them; the
escape ledger (`benchmark/escapes.json`) records where they were missed:
real login matched to your data, security rules deny-by-default deployed
by CI, secrets never passing through chat, an initial admin account
handed to you, analyze/test gates, metrics collecting from day one so you can see
whether anyone uses it, day-2 operability for a lay owner (password
recovery, staff turnover, export/backup, audit, alerts, cost walls,
safe shutdown), a mandatory completeness matrix, and an independent
product/UX Judge who can fail a green checklist before anyone says "done". Everywhere an AI is already
competent — how to implement, how to organize, how much to plan — it
gives defaults and gets out of the way. Your intent wins over its
opinions; it only asks the product decisions that are yours to make.

Honest about the edges, too: free means the free tier, with its walls
stated up front (below), and a few steps are yours alone — authenticate,
create your repo/project, paste the deploy secret straight into its
destination. Severino batches those, links them directly, and counts
them as part of the cost, because your time is part of the product.

## Quickstart (clone and brief your agent)

You need: a GitHub account, a Google account, and an AI coding agent
(any harness that can read files and run tools).

1. **Clone Severino** and point your agent at it:
   `git clone https://github.com/bastosbf/severino`
2. **Tell your agent:** "Read `AGENTS.md` in severino, then build me
   <your app idea>. Follow the Severino flow."
3. **Answer the spec questions.** The Spec agent turns your idea into a
   spec and acceptance criteria before any code; the UX Designer owns how
   it looks; you approve the shape, not the code.
4. **Do the human steps — one card, up front.** Your app lives in *your*
   private GitHub repo and *your* free Firebase project, so a few steps
   are yours alone: create the repo, create the Firebase project, put the
   deploy secret straight into GitHub Actions (never in chat). The agent
   presents them batched with direct links — see
   [docs/human-steps-card.md](docs/human-steps-card.md) — and offers a
   browser-assisted route where you authenticate and it clicks.
5. **Get the live URL.** CI builds and deploys; the Tester is required to
   exercise every acceptance criterion in the live app with an initial
   admin account (credentials handed to you — change the password), and
   the Judge can fail "done" over unverified smoke, recovery, or export.
   That bar is gate-enforced; the eval record shows it still catching
   real defects, which is the point — and also why no release criterion
   below is green yet.

Built something and Severino missed a hole you had to point out? Run the
retro: `skills/retro-spec-pr/SKILL.md` turns the lesson into an
anonymized, consent-gated, spec-only proposal back to Severino — direct
commit if you maintain the repo, spec-only PR otherwise — evidence,
cause, proposed change, and the eval that would prove it helped.

Already have an app? Tell your agent: "Severinify <repo> following
`skills/severinify-project/SKILL.md`" — intake questions, an audit
against Severino standards (auth model, rules in CI, gates, footer,
analytics, live E2E), a gap report ranked by risk, then safe fix slices. New
features on a Severino app follow the same loop at smaller scale.

### Claude Code plugin — Severino Lite (skills-only)

Severino Lite also installs as a Claude Code plugin — only the 8 skills, generated
from `skills/` by `tool/build_plugin.mjs` (never hand-edited;
`npm run plugin:check` fails on drift). Installed users only receive an
update when the plugin version changes, so the check also fails closed
when packaged skills change without a `PLUGIN_VERSION` bump above the
release recorded in `tool/plugin_release.json` — the build itself
refuses to bless new content under an old version. **Lite means skills
only: no agents, no executable gates, no template, no hooks, no MCP
server in this package** — it does not deliver the full Severino system.

```text
/plugin marketplace add bastosbf/severino
/plugin install severino@severino
```

Skills then trigger by description or explicitly, e.g.
`/severino:write-spec`. The full contract stays in `AGENTS.md`; the
plugin is the portable skills layer (Severino Lite), not the full
Severino system; for agents, gates, and the template, clone the repo.
Install from a local clone is validated; executing a skill end to end
in a logged-in session is not yet proven.

No agent handy? The template also works by hand:
[templates/flutter-firebase/SETUP.md](templates/flutter-firebase/SETUP.md),
with [PREFLIGHT.md](templates/flutter-firebase/PREFLIGHT.md) before your
first deploy.

### Free-tier walls (stated up front, not discovered later)

| Wall | Limit | What happens when you hit it |
|---|---|---|
| Firebase Spark plan | Auth + Firestore + Hosting + Analytics only; **no Cloud Functions, no Cloud Storage** (paid Blaze) | Server-side features need a redesign (client-side) or an explicit, owner-approved upgrade |
| Firestore quotas | 50k reads/day, 20k writes/day, 1 GiB storage | App pauses serving until quota resets (midnight Pacific) |
| GitHub Actions (private repo) | 2,000 minutes/month on the free plan | CI stops until the month resets; keep jobs lean and cached |
| Free AI models (benchmark/agents) | Provider rate limits (e.g. ~50 requests/day on some free tiers) | Runs stall mid-task; budget work against quota |

Free is real for personal and community apps. If your app outgrows a wall,
that is a decision made explicitly at spec time — nothing silently starts
costing money.

## The idea

Most people do not need a code snippet. They need a friend who can take an idea, ask the right questions, design something simple, build it, test it, review it, and put it online. Severino packages that friend as:

- **Agents** — specialized roles (orchestrator, spec, architect, UX designer, implementer, tester, reviewer, judge, deploy) that collaborate like a small software team.
- **Skills** — 8 specific-knowledge / boundary `SKILL.md` modules agents load on demand: write a spec, severinify an existing project, retro a lesson back, author an agent/skill, demo video, set up Firebase, write security rules, deploy with GitHub Actions. Generic procedural skills (plan, implement, explore, review, debug, ship, api-design, security-review, write-tests) were retired 2026-12-25 after a pre-registered eval showed they did not pay their context cost.
- **Templates** — opinionated, free-tier-friendly starting points. First target: **Flutter + Firebase + GitHub Actions**, so an app can be built by CI and deployed to Firebase Hosting at no cost.

## The free path (first template)

```
Idea ──▶ Severino agents + skills ──▶ Flutter app in a GitHub repo
                                            │
                              GitHub Actions builds Flutter Web
                                            ▼
                              Firebase Hosting (free Spark plan)
                              + Firebase Auth + Cloud Firestore
```

Design constraints for the free path:

- Stay inside the Firebase **Spark** plan: Auth, Firestore, and Hosting. No Cloud Functions, no Cloud Storage (both require the paid Blaze plan as of 2026) — design features to not need them, or flag the upgrade explicitly.
- Private GitHub repo for your app (your code stays yours). Note: GitHub's free plan includes 2,000 Actions minutes/month for private repos - plenty for this flow, but not unlimited.
- Secrets only in GitHub Actions secrets; security rules deny by default.

See [docs/deploy-flutter-firebase.md](docs/deploy-flutter-firebase.md).

## Layout

```
agents/       Role definitions for the agent team
skills/       Reusable SKILL.md modules
templates/    Starter projects agents can scaffold (Flutter + Firebase first)
benchmark/    Model comparison data (secondary: it exists so we learn, over time,
              which models deliver best with these agents and skills)
docs/         Architecture, catalog, and methodology
```

## Principles

- **Help first, benchmark second.** The benchmark exists to generate data so Severino gets better — it is not the product.
- **State lives in the repo**, not in the context window: spec, design, progress, checklist, commits.
- **Skills are hypotheses**: a skill must earn its context cost. Anti-pattern rules ("never do X") before examples.
- **Free by default, honest about limits**: if a feature needs a paid tier, say so before building it.
- **Model-agnostic**: agents and skills should work across models and harnesses. The eval Judge ran in the same model family as the builders (declared in the records), so cross-model performance is unmeasured.

## Status

v0.2.0 (2026-12-26) — released by explicit owner revocation of the
release bar, with all three pre-registered criteria red. The failures,
exactly as measured:

1. **Skills pay their context cost — FAIL.** Lean run brief 2: B − D −7
   inside the 6,000-word context cap; brief 3 B − D +4 and evolution
   B − D +16, both over cap. Nine generic procedural skills were retired
   2026-12-25 on that evidence.
2. **End-to-end eval win ≥2 of 3 briefs with no hard fail — FAIL.**
   Official 0 in every decidable round, 0 of 3 briefs won, n < 3;
   replicas ready, not run.
3. **Repeated escapes ≤20% with zero repeated hard-fail — FAIL.**
   Repeated-for-gate 45.0% (9/20), repeated-for-owner 45.0% (9/20),
   2 repeated hard-fails over the last 20 escapes.

The owner revoked the bar for this release only, on 2026-12-26, knowing
none of the three criteria passes; the bar stays in force for the next
release unless revoked again the same way. Not stranger-proven: no
clean-room run with fresh accounts following only these docs has
completed. See [docs/agents-and-skills.md](docs/agents-and-skills.md)
for the catalog and [docs/benchmark.md](docs/benchmark.md) for the
methodology, and `CHANGELOG.md` for the full 0.2.0 record.

Apps scaffolded from a Severino template carry a small "Built with Severino" footer linking back here by default - free to use; an explicit owner opt-out recorded in `.severino/footer-opt-out.json` is the only exception, and it never blocks non-template, existing, internal, client, or headless projects.

## License

MIT — free to use, copy, and build on. See [LICENSE](LICENSE).
Contributions: [CONTRIBUTING.md](CONTRIBUTING.md).
