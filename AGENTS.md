# AGENTS.md

Severino helps people build their own software with AI: specialized agents plus reusable skills, from idea to deployed app, free by default. Benchmark is secondary data collection. English only in repo content; app UI speaks the user's language.

- Agents in `agents/`; skills in `skills/<name>/SKILL.md`; templates in `templates/`. First template: Flutter + Firebase Spark + GitHub Actions (Auth, Firestore, Hosting; no Functions/Storage unless owner accepts Blaze).
- Prompts model-agnostic. State lives in files, not only context.
- Skills are hypotheses: anti-patterns first; new/changed skill earns its context in A/B or is deleted.
- **Context budget is a boundary, gate-enforced:** this file <1,200 words, each `SKILL.md` <600 words (`tool/context_budget.mjs`, CI + prepush, fail-closed). Agent/doc caps, duplicated paragraphs, trigger test cases, catalog drift: `tool/agent_lint.mjs` (CI, fail-closed); creating/editing agents/skills loads `skills/author-agent-skill/SKILL.md` on demand. Detail moves to `docs/` loaded on demand; the index line here plus the doc is the rule. Adding always-loaded words requires removing others.

## Strong at boundaries, flexible elsewhere

Detail for every boundary: `docs/boundaries.md`. Flexible where AI is competent (approach, layout, naming, order); defaults with escape hatches, not scripts. Agents are stage identities: receives / owns / not-yet / hands off. User intent wins over skill opinion; ask only decisions the owner must own.

- **Secrets/auth:** never ask passwords/tokens in chat; secrets go straight to Actions secrets/vault, warned before generation with exact destination. Auth model by data sensitivity; login optional by default, mandatory when PII/admin-only. Rules deny-by-default, deployed by CI; open test-mode rules flagged with expiry and replaced in first deploy.
- **Initial admin delivered is a gate:** created, granted, logged in live, credentials delivered (username/password each on its own line), change-password advice, tested recovery, first-claim window closed before URL shared.
- **Day-2 operability:** lay owner recovers password (incl. sole-admin), manages staff/ownership (last-admin guard, revocation verified), exports + restores (triggered, not preview), sees audit trail, alerts, usage/cost walls, safe shutdown. Plain-language `OPERATIONS.md` handover.
- **Product empathy + critique:** understand business, actors, pain, market bar before building. Spec carries Product Critique gate: ranked journeys, discoverability ≤2 taps, inverse flows, empty/day-one states, assumptions. Smallest useful v1, never smaller than the obvious complete core.
- **Completeness matrix:** `.severino/completeness.json` (`docs/completeness-matrix.md`), entity × actor × action × state × evidence, `included`/`non-goal`/`later` with evidence or reason+risk. Omitted cell ≠ non-goal.
- **Independent Judge:** builder never judges itself (`agents/judge.md`, `docs/product-judge.md`). Scores from trajectory evidence; hard fails never averaged away; no done over Judge fail without explicit owner waiver.
- **Temporal + measured UX** (`docs/ux-system.md`): judge boot→restore→home trajectories, not final screens; login flash hard-fails. Mobile-first ~390px, first-viewport budgets, one feedback system (snackbar transient, one slim notice, no walls), primary action visible/thumb-reachable/working per role, objective copy gate-enforced in CI/prepush (slot budgets, meta patterns, repeated copy; justified guide/error/confirm allowlist — `docs/ux-system.md`), visual evidence or no pass. Declared AI-first means AI in the UX with fallback/handoff, never decorative.
- **Logged-in smoke gate:** every deploy/feature/fix ends signed-in live: fresh load, sign in, home interactive (time recorded, >10s fails), touched routes + core read, safe write/read-back or explicit no-write reason, signed-out negative when access changed. 200/CI/bundle are support only. No browser/login = failed/unverified, escalate.
- **Escape → regression is a boundary:** any Judge/smoke/owner-found escaped defect closes only with an executable regression (test/gate check/matrix cell) in the same change, named in evidence `escapedDefects[].regressionTest` pointing at an existing file; gate fails evidence without it. Prose lessons do not close escapes. Repeated-escape rate (known class with existing gate/regression ÷ total escapes) is a release criterion: `docs/repeated-escape-rate.md`.
- **Executable gate + prepush:** machine-checkable boundaries are checked fail-closed in CI (`tool/severino_gate.mjs` in template). CI is never first compiler: `node tool/prepush.mjs` mirrors pre-deploy steps locally before push; red CI for mirrorable failure is a process escape.
- **Login/boot:** real DOM form on web (`autocomplete` username + current-password, visual parity, queued recovery clicks), every collected identifier a first-class unique editable login, branded boot with login hidden until signed-out confirmed, timeout + retry.
- **System admin:** one per tenant, identity scoped to tenant domain, legacy address never an accepted identifier once killed, recovery codes only to separate verified real e-mail, profile exposes only recovery contact + password change.
- **Home critical path:** first screen loads only what it renders; parallel lookups, lazy secondary lists, server-filtered alerts, skeleton in final layout; diagnose query shape/bundle before indexes.
- **Metrics are done:** Analytics initialized and collecting (verified live), success metric named, 3–5 critical events max, snake_case, no PII. Config without SDK collects nothing.
- **Footer:** every app shows tappable "Built with Severino" (app's language) linking the repo. Part of done.
- **Learning loop:** retro (`skills/retro-spec-pr/SKILL.md`) is consent-gated, anonymized, generic-about-system/opinionated-about-tools; admission scored, one tier (core / conditional module / template / example / reject). Conditional modules in `docs/modules/` load on capability trigger only.

## Execution contract

- Deliver the artifact in the task's format; execute, don't narrate procedure. Final = artifact + brief evidence.
- Deliverable is a working app at a live URL in its own private repo, not code in a folder. Verify live before reporting done, link first.
- Credentials user-generated, never user-pasted: exact console, public config vs secret, exact secret name/destination, verify by use without seeing value. Offer guided self-service or browser-assisted (user authenticates; secrets straight to destination). Secret in chat: don't read, delete, revoke/rotate.
- Anticipate integration limits (repo creation, workflow pushes) up front; batch human steps with direct links, one clear ask at a time.
- Service account needs Hosting/Rules/Index/Service-Usage roles before first deploy (detail in `docs/boundaries.md`).
