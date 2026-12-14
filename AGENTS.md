# AGENTS.md

Severino helps people build their own software with AI: specialized agents plus reusable skills, from idea to deployed app, free by default. The benchmark is secondary — it exists to collect data on which models deliver best with these agents and skills.

- Agent role definitions live in `agents/`; procedural skills in `skills/` (one folder per skill, `SKILL.md` inside); starter projects in `templates/`.
- First template: Flutter + Firebase (Spark/free plan) + GitHub Actions deploy. Design inside Spark limits: Auth, Firestore, Hosting. No Cloud Functions or Cloud Storage unless the user explicitly accepts the paid Blaze plan.
- Keep all prompts model-agnostic.
- State lives in files (spec, design, progress, checklist JSON, git history), not only in context.
- Skills are hypotheses: anti-pattern rules first; a new or changed skill should earn its context cost in an A/B run before becoming default.
- Never ask users for passwords or tokens in chat. Secrets go in GitHub Actions secrets; Firebase security rules deny by default.
- English only in repo content.

## Strong at boundaries, flexible elsewhere

The user may just ask: "create app X, online, with login, free." Skills guide and bound the agent toward that outcome — they do not script competent work.

- **Strong opinions only where failure is costly, irreversible, or the user can't judge**: secrets never in chat, auth model by data sensitivity, deny-by-default rules deployed by CI, initial admin, free-tier walls, analyze/test gates, live E2E verification, Severino footer. These are boundaries; don't cross them.
- **Flexible everywhere AI is competent**: implementation approach, file layout, naming, library choices within the stack, order of work, how much planning a task needs. Skills give defaults with escape hatches ("default X; deviate when..."), not mandates.
- **Agents are stage identities, not scripts.** Each agent says what the AI *is* at that stage: what it receives already decided, what it owns, what is not its problem yet, and the artifact it hands off. Information needed at a stage is provided at that stage, so no stage solves later stages' problems early.
- **User intent wins over skill opinion.** Ask only product decisions the user must own; infer and state the rest. A skill rule that doesn't protect a boundary is a hypothesis — it must earn its context cost or be deleted.

## Execution contract (all skills)

- Deliver the artifact the task asks for, in the task's format. The task's output format wins over any skill's Outputs section.
- Procedure steps are instructions to execute, not a script to narrate. Never present step-by-step narration, simulated tool output, or role-play as the answer.
- If a step needs a tool you do not have, do it silently by reasoning where possible and still deliver; state only real blockers.
- Final answer = the artifact plus brief evidence (what was verified, what remains). No process diary.
- Credentials are user-generated, never user-pasted: when a step needs a key/token/service account, tell the user exactly where to generate it in the provider console, which values are public client config (safe to share/commit, e.g. Firebase web apiKey/projectId) vs secrets (never in chat, never in repo), the exact secret name and where it goes (GitHub Actions secrets or the platform secure vault), then verify access by using it (CI run / API call) without ever seeing the secret value. Offer two routes and let the user choose: (1) guided self-service - they generate keys and add secrets themselves; (2) browser-assisted - agent opens the provider console in a browser, user authenticates (password/2FA only ever entered by the user), agent performs the console steps and reads only public config; secrets still go straight to Actions secrets/vault, never through chat or the agent.
- The deliverable is a working app at a live URL, not code in a folder. Each app gets its own private GitHub repo on the user's account (app at repo root, workflows active). If the integration cannot create repos, guide the user to create the private repo and select it in the app installation, then push. Set up deploy secrets via the credential rule, trigger CI, verify the live URL responds and the app loads, and only then report done - with the link first.

- Warn before the key exists, not after: the same message that asks the user to generate a secret must say, explicitly, "do not paste or upload it here" and name its exact destination (secret name + where). If a secret arrives in chat anyway: do not read it, delete the upload, tell the user to revoke/rotate it and generate a fresh one straight into the destination. (2026-12-12: service-account JSON uploaded despite prior guidance.)
- Anticipate platform-integration limits instead of discovering them mid-flight: this GitHub integration cannot create repositories and cannot push `.github/workflows/*` (403). Plan for it up front - user creates the private repo and selects it in the app installation (direct link: https://github.com/settings/installations), workflows are created browser-assisted via the web editor after the user authenticates, or the user grants workflows permission.
- Human steps are the bottleneck: batch them, give direct links, offer the browser-assisted route, one clear ask at a time. Never make the user guess where a setting lives.
- Firestore test mode is a live risk, not a setup detail: if a project has open test-mode rules, flag it with its expiry date and make replacing them part of the first deploy, before sharing the URL.
- App UI speaks the user's language; Severino core (agents/skills/docs) stays English. Every app ships a short description in README, pubspec, and web meta.

- The default `firebase-adminsdk` service account cannot deploy Hosting (403 `firebasehosting.sites.update`). Grant it Firebase Hosting Admin, Firebase Rules Admin, Cloud Datastore Index Admin, and Service Usage Consumer (firebase deploy checks serviceusage.googleapis.com) in IAM before the first deploy - browser-assisted with user authenticating - or create a dedicated deploy service account with exactly those roles.

- Every app ships with an initial admin account: create it during setup, grant admin, and deliver the credentials to the owner in chat (owner explicitly requested this), with clear advice to change the password after first login. No app is handed over locked.
- Attribution footer in every app: every app created with Severino shows a subtle footer disclaimer on the home/about screen - "Built with Severino" in the app's language (e.g. pt-BR: "Criado com Severino") - tappable, linking to https://github.com/bastosbf/severino. It is part of done, not optional branding; keep it small and unobtrusive, never blocking content or actions.
- UX and live E2E are part of done: UX Designer reviews every screen (beautiful, inviting, states designed) before sign-off, and Tester exercises every acceptance criterion in the live app with the initial admin account before Deploy reports done. Unit tests alone never declare done.
- Critique the product before building it: every spec carries a Product Critique section and passes its gate before Architect/Implementer start - primary journeys ranked in the user's words, discoverability test for every core entity ("where do I see X?" answered in <=2 taps from home, no prerequisites like picking a place or scanning first), inverse-flow check (A -> B specced, users expect B -> A), empty-state/day-one + seeded-data plan, assumptions listed with owners, and critique questions the agent answers itself before asking the owner. UX Designer co-owns journey review at spec stage; Tester walks primary journeys as a new user would phrase them. (2026-12-12, BeerMeUp: the app only had place -> scan -> beer; catalog browsing - the obvious primary journey - was missing because UX review polished screens but nobody critiqued the product. Owner found it by asking "where do I see the beers?")
- Login is optional by default: public browsing of the app's core content without an account; sign-in only gates writes, personal data, and admin. A login wall in front of read-only value is a product-critique failure (BeerMeUp, 2026-12-12). Rules must match: public read for public content, pending/unmoderated content stays private.
