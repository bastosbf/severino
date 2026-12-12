# Severino

**Severino is our friend who knows how to do everything and is always there to help with whatever we need.**

Severino is a set of AI **agents** and reusable **skills** that helps people build their own software with AI — from idea to a deployed app, ideally for free.

## The idea

Most people do not need a code snippet. They need a friend who can take an idea, ask the right questions, design something simple, build it, test it, review it, and put it online. Severino packages that friend as:

- **Agents** — specialized roles (orchestrator, spec, architect, UX designer, implementer, tester, reviewer, deploy) that collaborate like a small software team.
- **Skills** — procedural `SKILL.md` modules agents load on demand: how to write a spec, explore a repo, debug a failure, set up Firebase, write security rules, deploy with GitHub Actions.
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
- **Model-agnostic**: agents and skills should work across models and harnesses.

## Status

Early design. See [docs/agents-and-skills.md](docs/agents-and-skills.md) for the catalog and [docs/benchmark.md](docs/benchmark.md) for how we will collect comparison data (free models first).
