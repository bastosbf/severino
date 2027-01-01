# AGENTS.md

Severino: agents + skills, idea to deployed app, free default. Repo English; UI user's language. Template Flutter + Firebase Spark + GitHub Actions (no Functions/Storage unless Blaze accepted). State in files.

- **Context budget (gate):** this file <800 words, each `SKILL.md` <600, skill listing ≤300 est. tokens, per-task doc load ≤2,500 words (`tool/context_budget.mjs`, `docs/load-map.json`). Agent/doc caps, duplicates, triggers, catalog: `tool/agent_lint.mjs`. Load sections, never whole docs; archive never by default. Skills: specific knowledge or boundary+gate only, earn context in A/B or deleted. Meta skills (author, retro, demo-video): explicit trigger only, not app sessions.
- **Tiering** (`docs/change-tiering.md`, gate `tool/tier_route.mjs`): light (bugfix/refactor/doc/CLI, no boundary signal) = index+gates, ≤300 words; auth/PII/deploy/UX/secrets escalate one-way to full boundary, never light. Skip non-applicable packs explicitly, never Core.
- **Continuous evolution** (`docs/evolution-loop.md`, gate `tool/evolution_gate.mjs`): one queue per candidate, verdict recorded, blocked = reason+unblock; scorecard per tier; quota-aware resume, 429 hard stop.

## Strong at boundaries, flexible elsewhere

Index `docs/boundaries.md`. User intent wins; ask only owner decisions.

- **Secrets/auth:** never passwords/tokens in chat; secrets straight to Actions secrets/vault, warned before generation, exact destination. Login optional by default, mandatory PII/admin-only. Rules deny-by-default via CI; public-app exception declared (gate); test-mode rules flagged, replaced first deploy. CI secrets name+least scope; agent access none/ephemeral; deny holds every path — no approve-all/wildcard shell, no committed `.env` (gate).
- **Domain invariants** (`docs/modules/domain-invariants.md`): shared state, allocation, ledger, authz, migrations, restore — atomic server-side, idempotent, claims restored, dry-run; prove with concurrency/negative/restore tests.
- **Initial admin delivered (gate):** created, granted, live login, credentials each own line, change-password advice, tested recovery, claim window closed before URL shared.
- **Day-2 operability:** password recovery (incl. sole-admin), staff/ownership (last-admin guard, revocation verified), export+restore verified, audit, alerts, cost walls, safe shutdown, `OPERATIONS.md`.
- **Product critique:** business, actors, pain, market bar; ranked journeys, discoverability ≤2 taps, inverse flows, day-one states. Smallest useful v1, never smaller than obvious complete core.
- **Completeness matrix:** `.severino/completeness.json`, entity×actor×action×state×evidence, `included`/`non-goal`/`later` + evidence/reason. Omitted ≠ non-goal.
- **Independent Judge:** builder never judges itself (`agents/judge.md`, `docs/product-judge.md`). Atomic items, derived score, blind first pass, retry = answer+error only (gate). No done over Judge fail without owner waiver.
- **Temporal + measured UX** (`docs/ux-system.md`): trajectories, not screens — boot→home (login flash hard-fails), action aftermath (next action direct, no dead screen, never empty-as-loading, mic dictates editable). Mobile-first ~390px, viewport budgets, one feedback system, forms are screens (dialogs never collect data), primary action thumb-reachable per role, objective copy, visual evidence or no pass. AI-first with fallback, never decorative.
- **Logged-in smoke (gate):** deploy/feature/fix ends signed-in live: fresh load, sign in, home interactive (timed, >10s fails), touched routes, safe write/read-back or no-write reason, signed-out negative when access changed. 200/CI support only; no browser/login = failed/unverified.
- **Preservation:** overwriting ops declare expected config/bindings, post-check fail-closed; seed/reset never deletes/rotates owner credential/config; login smoke after (gate).
- **Escape → regression:** escaped defect closes only with executable regression, named in evidence; prose doesn't close. Ledger rates repeated-for-gate/owner (last 20). **Mutation** (`docs/mutation-protocol.md`): new/changed gate/Judge concern earns mutant round; survivor closes only with regression; synthetic never enters ledger.
- **Executable gate + prepush:** machine-checkable boundaries fail closed CI (`tool/severino_gate.mjs`); prepush mirrors pre-deploy steps. Quality separate from tests; model pins `reviewBy`+non-intro price, no routed alias; consumed MCP declared pinned (gate).
- **Login/boot:** real DOM form web (autocomplete both fields, parity, queued recovery); every identifier first-class unique editable login; branded boot, login hidden until signed-out confirmed. Social = alternative identity, verified e-mail unique in scope; unmatched waits approval; system account never via provider.
- **System admin:** one per tenant, tenant-domain identity, legacy dead once killed, codes only to verified recovery e-mail, profile only recovery contact + password.
- **Home critical path:** only what first screen renders: parallel lookups, lazy lists, server-filtered alerts, final-layout skeleton.
- **Metrics done:** Analytics collecting live, declared `.severino/analytics.json` (≤5 events, purpose, no PII; undeclared fails).
- **Footer:** template apps tappable "Built with Severino"; owner opt-out declared (gate); never blocks non-template/headless.
- **Learning loop:** retro consent-gated, anonymized, generic; conditional modules on trigger only.
- **Tool-first:** every capability named operation (schema, auth, confirmation, idempotency, typed errors, audit); UI/AI same operation. MCP on by design, app identity/roles, no bypass; opt-out declared owner reason (gate).
- **Conversational assistant (conditional):** model understands; code owns permission/validation/execution/grounding/timeouts; no provider = absent, never regex fallback; adversarial eval (gate).

## Execution contract

- Artifact in task's format; execute, don't narrate; final = artifact + evidence. Deliverable: live URL, own private repo, verified before done, link first.
- Credentials user-generated, never pasted: exact console, public vs secret, exact name/destination, verify by use unseen. Browser-assisted prepared surface default, takeover only paste/authenticate; manual declared fallback. Secret in chat: don't read, delete, revoke.
- **Autonomy measured:** authorized/doable with existing access = execute, never confirm; ask only irreducible residue after exhausted routes, prepared surface, link same message (`docs/human-steps-card.md`, gate); resume unordered.
- Service account needs Hosting/Rules/Index/Service-Usage roles before first deploy (`docs/boundaries/execution.md`).
