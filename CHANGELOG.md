# Changelog

All notable changes to Severino. Versions follow semver loosely while
pre-1.0: minor = new capability, patch = fixes/docs.

## [Unreleased]

- Briefing validation (2027-01-02, daily evolution loop, no
  release): dated model price (`priceAsOf`/`priceValidUntil`) +
  measured cache write/read tokens; telemetry vendor/subprocessor
  inventory and title/path/project fields as PII; shell allow
  entries workspace-relative, off destructive/network verbs;
  agent publication contract (`.severino/publication.json`:
  allowed https destinations, artifact review, kill switch,
  credential rotation, owner-intent separate from signature,
  incident owner/deadline/report). Gate version 2027-01-02.1,
  stamp regenerated. Record:
  `benchmark/results/2027-01-02-briefing-validation.md`.

- MCP served, not declared (2027-01-01, daily evolution loop, no
  release): `mcp.enabled` requires served proof
  (`.severino/mcp-evidence.json` from new
  `templates/flutter-firebase/tool/mcp_smoke.mjs`: initialize,
  tools/list == registry mcp operations, authenticated read under
  app identity, unauthorized rejected; <=30 days, secret-free).
  Declared-only fails `mcp_declared_only_incomplete` — incomplete,
  never compliant; owner opt-out is the only no-server state.
  Judge binary tightening declared (declared-only fails matrix
  cells, open MCP auth fails deny-by-default; same points).
  Migration declaration + gate version 2027-01-01.2, stamp
  regenerated. Record: `benchmark/results/2027-01-01-mcp-served.md`.

- Gate propagation (2027-01-01, daily evolution loop, no release):
  audit 2026-12-30 proposal 1 — version stamp
  `.severino/gate-version.json` (gateVersion + sha256 per gate file)
  and read-only migration dry-run
  (`templates/flutter-firebase/tool/migration_dry_run.mjs`) listing
  missing/new declarations and drifted/missing gate files before
  gates are copied into an app; severino gate enforces a present
  stamp fail-closed (stale/drifted/missing), absent stamp passes as
  legacy. Anti-drift test: every `.severino/*.json` a gate reads must
  be in the migration report. Severinify runs the dry-run first.
  Plugin 0.2.4. Record:
  `benchmark/results/2027-01-01-gate-propagation.md`.

- Tier routing + continuous evolution (2027-01-01, no release;
  standing owner approval for the daily evolution loop): round-3 data routes context by tier —
  light tasks index+gates only (<=300 loaded words, full prose
  fails), boundary signals (auth/PII/deploy/UX/multi-entity/secrets)
  escalate one-way to declared load sets (`tool/tier_route.mjs`,
  seeded mutants). One evolution queue + per-tier scorecard
  (`benchmark/evolution-queue.json`, `benchmark/scorecard.json`,
  `tool/evolution_gate.mjs` in check): no candidate dies silently,
  blocked carries exact unblock, promote/retire pre-registered,
  quota-aware resume at run 205. Record:
  `benchmark/results/2027-01-01-tier-routing-continuous-evolution.md`.

- Simplification experiment round 3 (2027-01-01, owner-approved, no
  release): order 201-215 resumed D-first; runs 201-204 scored (D has
  data for the first time: s2 10/11 twice, s1 7/16), run 205 stopped by
  429 hard stop, 206-215 not attempted. Kill criteria undecidable, phase
  3 not justified. Record:
  `benchmark/results/2027-01-01-simplification-experiment-round3.md`.

- Progressive disclosure validation 2027-01-01 (no release): index
  lines now route without the body — every skill/agent description
  carries trigger + `Not for …` negative boundary (lint gate; listing
  260 -> 225 est. tokens). Deep sections must be findable from their
  index and reachable via a declared load set or module trigger table
  (context-budget gate, seeded orphan/unreachable mutants). Benchmark
  harness records accessed words (observed reads) next to declared
  loaded words. Three-layer/index/body restatement rejected as
  duplicate of simplification phases 1-2. Plugin 0.2.3. Record:
  `benchmark/results/2027-01-01-progressive-disclosure-validation.md`.

- Briefing validation 2027-01-01 (no release): deny rules hold on
  every path — committed agent config with approve-all /
  bypass-permissions / wildcard-shell allow fails
  `permission_deny_bypass`, real `.env` in the tree fails
  `secret_env_committed`; model-pin scan covers more vendor ID
  shapes and prompt caching requires declared cache-write/read cost
  components. Vendor cost claims, cheap-model+checks, and desktop
  telemetry items rejected/duplicated with reasons in
  `benchmark/results/2027-01-01-briefing-validation.md`.

- Harness A/D/S + S-tier round 2 (2026-12-31, owner-approved, no
  release): benchmark harness no longer names retired skills; conditions
  A pure / D boundaries-only / S simplified Severino with loaded-words
  and input/output token metering, 429 hard stop. Round stopped by
  daily free-model quota after 3 scored runs (S s2 10/11 70.2k tokens,
  S s1 9/16 159.4k, A s2 10/11 44.9k; D n=0, no condition n=3). Phase 3
  retirement not justified, not executed. Record:
  `benchmark/results/2026-12-31-simplification-experiment-round2.md`.

- Simplification phases 1-2 (2026-12-31, owner-approved, no release):
  invest in boundaries, cut prose. `AGENTS.md` 1,198 -> 767 words (cap
  800), skill listing ~515 -> 260 est. tokens (app session 167; meta
  skills explicit-trigger only), verbatim boilerplate in agents/skills
  replaced by pointers. Boundaries/UX/Judge docs split into indexed
  sections; declared load sets (`docs/load-map.json`) each <=2,500
  words vs 8,117 whole-stack, gate-enforced with seeded failures
  (listing/load-set/archive). Historical docs moved to `docs/archive/`,
  never loaded by default. No gate removed; Judge/UX independence
  intact; plugin 0.2.2. Phase 3 retirement not executed — experiment
  pre-registered. Record:
  `benchmark/results/2026-12-31-simplification-phases-1-2.md`.

- Post-action UX trajectory (2026-12-31). Owner-found escape: register
  -> intermediate home -> late list without loading -> only then the
  next action; mic that only stopped; known name prefilled. Temporal
  UX now covers the primary action's aftermath, not just boot/auth:
  matrix write cells declare `postSuccess` (next action landed on
  directly, or null + reason), feedback gate fails
  `post_success_dead_end`, `collection_without_loading`,
  `voice_without_dictation`, `prefilled_unneeded_value` (seeded
  mutants, honest shapes pass), `stateCaptures` requires timed
  `postAction`, eval/ux cases 22-26. Judge feedback/loading tightened,
  same points, comparability declared.
  Record: `benchmark/results/2026-12-31-mutation-ux-post-action-trajectory.md`.

- Briefing validation round 3 (2026-12-31): three holes closed
  executable, two items rejected as duplicates/no-design. Consumed
  MCP/tool servers must be declared (`.severino/mcp-servers.json`,
  exact pinned version, official/vendor/local source, no literal
  secret in config env — `mcp_server_undeclared`/`mcp_server_unpinned`/
  `mcp_secret_literal`). Floating/routed model aliases fail
  (`model_alias_routed`) beyond the pin rule. Judge evidence requires
  a recorded blind first pass before builder/Tester/Reviewer verdicts
  (`judge_anchored`); retries carry answer+error only
  (`retry_carries_reasoning`). Lab-attack item duplicates the
  credential-scope boundary; regulation item changes no design.
  Record: `benchmark/results/2026-12-31-briefing-validation.md`.

- Tool-first, MCP by design (2026-12-31). Owner-found hole: AI-first
  was canon, but no boundary made every service a tool for the AI —
  assistant was a conditional module, matrix cells named no operation,
  template UI wrote Firestore directly. Now every capability is a named
  operation in `.severino/operations.json` (schema, auth,
  sensitive-confirmation, idempotency, typed errors, audit), matrix
  cells name their operation, UI/AI share the operation, UI-only write
  bypass fails. MCP is the registry binding, on by design under the
  app's own identity/roles/permissions (public app: declared public
  reads, authenticated writes); opt-out only as declared owner
  decision. Gate `tool/operation_registry_gate.mjs` with seeded
  mutants; template notes refactored through `lib/operations/`.

- Briefing validation round 2 (2026-12-30): duplicates declared, three
  holes closed executable. Interactive assistant UI must be declared
  (`interactiveUi` in `.severino/ai-assistant.json`; enabled needs text
  fallback + manual equivalent). Specs carry gate-enforced
  diagnosis/design lines in the completeness matrix (problem,
  constraint, classified unknowns, decision + rejected alternative).
  Analytics collection is declared (`.severino/analytics.json`: success
  metric, 1-5 events with purpose, no PII; undeclared event/user
  property/ID/fingerprint fails). Managed-harness and sandbox-disclosure
  items were duplicates of 2026-12-29 and rejected again with reasons in
  `benchmark/results/2026-12-30-briefing-validation.md`. Seeded mutants
  fail; no new skill.

- Public-app exception, declared and gate-enforced (2026-12-29). Owner
  decision after revalidation: a public optional-login app with public
  data and a simple admin model failed the membership-model gate, plus
  shape false positives (localized not-found copy, multi-site hosting
  array). New template gate `tool/public_app_gate.mjs`: with
  `.severino/public-app.json` (owner-decided, public collections with
  fields + justification, never personal data) public read passes only
  on declared collections, simple admin needs last-admin guard + closed
  one-time claim, writes stay admin or authenticated-and-validated;
  public/anonymous write, undeclared public read, reopenable claim,
  escalation, and declaration/rules drift still fail. No declaration =
  full accounts model unchanged. Localized not-found (pt/es/fr/de/it)
  and hosting-as-array accepted with seeded cases. Judge
  `auth_matches_data` clarified, same points.

- Autonomy: authorized/doable work is executed, never confirmed
  (2026-12-29). Owner verdict: the agent asked confirmation for work
  it could already do with existing credentials/access and returned
  human steps without exhausting browser/console/API routes. The
  human-steps gate checked act/surface/presentation/resume but never
  authorization or attempts. Now each recorded step requires
  `authorization {alreadyAuthorized: false, gap}` and `attempts
  {existingAccessChecked, doableWithExistingAccess: false,
  routesTried: [{route, concrete blocker}]}` fail-closed;
  already-authorized or existing-access-doable fails
  `asking_confirmation_for_authorized_action`, unattempted/vague
  fails `attempts_not_exhausted`. Seeded mutants fail; Judge
  `doable_without_order` tightened, same points.

- Agent boundaries from external evidence, validated before adoption
  (2026-12-29): correctness and convention/quality are separate
  verdicts, a sandbox secret is a third-party-machine secret, and
  model pins expire on vendor schedules. New template gate
  `tool/agent_boundary_gate.mjs`, wired into `severino_gate.mjs`:
  `quality_convention` (lint include intact, no blanket
  `ignore_for_file`, analyze + format check in build/deploy
  workflows; template workflows now run the format check),
  `credential_scope` (every workflow secret declared by name in
  `.severino/credentials.json` with least-privilege scope and home;
  agent access none/ephemeral, permanent production access fails;
  template ships its declaration), `model_pin_review` (hardcoded
  model ID needs `.severino/model-pins.json` with `reviewBy` within
  180 days and non-introductory `priceBasis`). Seeded mutants fail;
  record in `benchmark/results/2026-12-29-briefing-validation.md`.
  Managed-harness and desktop-module items from the same briefing
  were rejected with reasons there — no architecture change, no
  prose-only lesson, no new skill.

- UX trajectory/field detail: second owner verdict the same day as
  the state-capture lot — double-tap opened a screen more than once
  and a placeholder read as neither real value nor label. Feedback
  gate now fails `duplicate_navigation` (route/dialog open with no
  re-entry guard; template ships `openOnce` in
  `lib/shell/navigation_guard.dart`) and
  `placeholder_as_value`/`placeholder_without_label` (fake-value or
  label-duplicate hints, example-prefilled fields; marked example,
  format-pattern, and search hints pass). `stateCaptures` extended
  with doubleTap/fieldEmpty/fieldFilled at 390px. Seeded tests +
  `eval/ux/` cases 20-21. Judge items tightened, same points,
  comparability declared.

- UX state evidence + label/error/loading/feedback-kind gates: the
  UX Designer/Judge let selected-tab word-breaking, truncated titles,
  off-screen errors, buttons without loading, and success-as-error
  snackbars ship — evidence proved one happy state and no gate looked
  at label fit, error visibility, busy-before-await, or feedback
  kind rendering (the template's own `showAppFeedback` ignored
  `kind` visually). Feedback gate now fails `truncated_label`,
  `error_offscreen`, `async_without_loading`,
  `feedback_kind_mismatch`/`feedback_kind_ignored`, and widened
  `form_in_dialog` surfaces (`showBottomSheet`,
  `showCupertinoModalPopup`, `Dialog.fullscreen`, adaptive variants);
  template renders kind (icon/color/semantics) and busy states.
  Browser proof requires per-state 390px captures
  (`stateCaptures`: selected/error/loading/success) for
  feedback/loading/first-viewport pass. Seeded tests + `eval/ux/`
  cases 15-19. Judge items tightened, same points, comparability
  declared in `judge_score.mjs`.

- Preservation boundary: an overwriting operation (deploy/seed/reset/
  migration) preserves what the owner registered — expected
  config/bindings declared before, checked after landing fail-closed,
  seed/reset never deletes or rotates an owner-registered credential
  or config, real login smoke after (not-applicable only declared,
  never with a credential expected). Gate-enforced in the template
  (`tool/preservation_gate.mjs`, wired into `severino_gate.mjs`;
  `--evidence` requires the declaration, seeded binding-drop and
  credential-delete cases fail). Escape recorded in the ledger
  (repeated for owner; no prior executable check).

- A form is a screen, never a dialog: data entry (create/edit,
  settings, credentials, filters) is a mobile-first page with keyboard
  room, labels, inline errors, and a thumb-reachable submit; dialogs
  and modal sheets only confirm a blocking/irreversible decision,
  never collect data, not even one field. Gate-enforced
  (`form_in_dialog` in template `tool/feedback_gate.mjs`, wired into
  `severino_gate.mjs`): dialog/modal-sheet content and builders are
  scanned for data-entry controls, same-file custom widgets, helpers,
  and variables resolved, seeded tests + `eval/ux/` cases 13/14 with
  real Dart source. UX Designer/Judge/boundaries/`docs/ux-system.md`
  carry the rule, paid for by trimming prose (caps unchanged); Judge
  `feedback_system` pass condition tightened, same item/points,
  comparability caveat declared in `judge_score.mjs`. Template forms
  moved to pages (note editor, change password). Escape recorded in
  the ledger (repeated for owner; no prior executable check).

- Human-step presentation is part of the surface: a secret/auth ask
  defaults to a prepared assisted surface (page open, name filled,
  field focused, owner takes over only for the act) or secure capture;
  manual links are a declared fallback, never the primary path while an
  assisted surface is possible. Gate-enforced
  (`presentation.mode/assistedSurfacePossible/takeoverOnlyForAct/
  manualFallbackDeclared` in `human_steps_gate.mjs`, seeded tests);
  Judge `human_surface_prepared` pass condition tightened, same
  item/points, comparability caveat declared in `judge_score.mjs`.
  Escape recorded in the ledger (repeated for gate and owner).

- Social identity as a conditional capability module
  (`docs/modules/social-identity.md`): an external provider (Google,
  Apple, OAuth/OIDC) is an alternative identity linked to an existing
  account by verified e-mail unique in scope, never a loose account —
  unmatched provider sign-up waits in the approval queue with no access
  to personal data, the system account never signs in via provider,
  existing credential login is preserved, link/unlink happens in the
  profile with confirmation, divergent e-mail never assumes another
  account, and console enablement is a prepared human step when
  irreducible, never claimed done before a live provider sign-in.
  Gate-enforced in the template (`tool/social_identity_gate.mjs`, wired
  into `severino_gate.mjs`, self-tests 20/20): provider sign-in code
  without `.severino/social-identity.json` fails, as does a manifest
  without provider code or with any contract value weakened. Index
  pointers in `AGENTS.md`, `docs/boundaries.md`,
  `docs/completeness-matrix.md`, Judge, and `docs/product-judge.md`,
  paid for by trimming equivalent prose (caps unchanged).

- Mutation protocol incorporated as Tester-owned boundary
  (`docs/mutation-protocol.md`): new/changed gate or Judge concern, or
  recurring escape class, earns a mutant round; surviving relevant
  mutant closes only with an executable regression; presence checked
  is not content checked; synthetic mutants never enter the escape
  ledger. Validated against the 2026-12-26 rounds (47 mutants, 39
  survived prior gates) plus a new presence-without-content case
  (analytics present, collection disabled) that passed the gate before
  and fails it now (`analytics_collection_disabled`).

## [0.2.0] — 2026-12-26

First release since 0.1.0 (2026-12-12), published by explicit owner
revocation of the release bar. The owner said on 2026-12-26, in
response to a proposal naming the three failures: "Revogo a régua para
esta release, com as falhas nas notas" (I revoke the bar for this
release, with the failures in the notes). The bar stays in force for
the next release unless revoked again the same way.

### Measured results — all three release criteria FAIL

1. **Skills pay their context cost: FAIL.** Brief 2 lean: B 65 vs D 72,
   B − D −7, loaded context B 2,000 vs D 8,215 words (inside the
   6,000-word cap). Brief 3: B 91 vs D 87, B − D +4 at +12,902 context
   words, cap exceeded. Evolution brief: B − D +16 at +12,811 words,
   cap exceeded. No leg pays.
2. **End-to-end win (≥2 of 3 briefs incl. personal data, no hard
   fail): FAIL.** Official 0 in every condition of every decidable
   round, 0 of 3 briefs won, n < 3. Replicas ready, not run. Recovery
   delivery proven 2026-12-26; reset-link use blocked by credential
   redaction, password change unproven.
3. **Repeated escapes ≤20% with zero repeated hard-fail: FAIL.**
   Last 20 escapes: repeated-for-gate 45.0% (9/20),
   repeated-for-owner 45.0% (9/20), 2 repeated hard-fails
   (`benchmark/escapes.json`, 35 entries).

### What ships, counted on disk

- 9 agents, 8 skills (9 generic procedural skills retired 2026-12-25
  under a pre-registered trigger — breaking for by-name invocation),
  Severino Lite plugin 0.2.0 (skills-only; local-clone install proven,
  logged-in skill execution and marketplace distribution not proven).
- Executable fail-closed gates: 12 non-test template tools, 10 non-test
  root tools; `npm run check` chains context budget, agent lint, escape
  ledger, plugin check, tests, UX eval (12 cases), trigger eval
  (64 structural cases; model mode blocked by provider 429).
- Flutter + Firebase Spark + GitHub Actions template, completeness
  matrix, atomic Judge with derived scoring, escape ledger, mutation
  rounds 2026-12-26 (47 mutants, 39 survived prior gates, each now an
  executable regression; synthetic mutants never enter the ledger).
- Not stranger-proven; "one sentence in, working software out" is the
  goal, not a measured result.

### Removed

- **Generic procedural skills retired** (2026-12-25, no tag/release):
  pre-registered trigger fired (decidable run B 91 vs D 87, B − D +4 ≤ 5,
  context +12,902 words vs 6,000 cap), so plan-tasks, implement-feature,
  explore-repo, review-code, debug-failure, ship-pr, api-design,
  security-review, and write-tests are deleted. Their machine-checkable
  boundaries already live in `AGENTS.md`, `docs/boundaries.md`, and the
  executable gates; no new gate invented. Eight specific-knowledge /
  boundary skills remain (write-spec slimmed to critique + matrix);
  plugin bumped to 0.2.0. Record: `docs/skill-retirement-2026-12-25.md`.

### Added

- **Mutation round 2: lifecycle, data/reference, conversational,
  copy/UX mobile, deploy/CI, accounts/roles** (2026-12-26, no
  tag/release): 36 ACH mutants on an instantiated template; 30
  survived every prior gate, each now an executable regression in the
  existing gates (delete confirmation/undo, dead empty state,
  edit-duplicates, restore-under-new-ID, completeness evidence/coverage,
  csvSafe content, truncation flag, seed collected-vs-items and
  duplicate ids, listener limit cap, analytics PII parameters, eval
  case/result identity and vacuous cases, keyword pre-router, dead
  primary/nav, notice/snackbar budgets, workflow contract per job,
  preview-never-live, hosting public dir, rules role/ownership/audit
  shapes). Baseline finding: the evidence gate failed the instantiated
  template on build-generated `flutter_bootstrap.js` absent from
  source. Synthetic mutants are not escapes and do not enter the
  ledger. Record: `benchmark/results/2026-12-26-mutation-round-2.md`.
- **Pre-registration for brief 3 + bakery evolution evals**
  (2026-12-25, no tag/release): `benchmark/e2e/PREREGISTRATION-2026-12-26-28.md`
  fixes conditions A/B/C/D (D = boundaries+gate/Judge without procedural
  skills, mandatory for the skills-pay criterion; cut C first), derived
  atomic scoring, addressable-interface items scored separately against
  direct, numeric thresholds per release criterion, and kill criteria
  for procedural skills and the addressable lesson — before results
  exist. Result records use `benchmark/e2e/result-record.template.json`
  and must pass `tool/eval_record.mjs` (fail-closed; unmetered tokens
  read undecidable, never invented; tie costing more does not pay).
  Amended 2026-12-25, before either decidable run: builder tokens are
  not exposed by the runtime, so a declared metering proxy (gross loaded
  context words with a fixed counting method, wall-clock, tool/subagent
  calls, questions/interventions) decides the cost legs under the same
  thresholds — the 6,000-word B−D context cap is unchanged. Record
  schema v2 requires complete proxy metering (missing = undecidable,
  never a win); v1 records dated ≤ 2026-12-25 stay valid with their
  original verdicts.
- **Deploy-claim regression** (2026-12-25, no tag/release): template
  `deploy-live.yml` now deploys Hosting and Firestore as independent
  jobs (broken rules never hold back Hosting, and vice versa; rules
  land first when new app code depends on them), writes a
  `/version.json` commit marker into the build, and fails CI unless
  the live site serves that exact marker
  (`tool/verify_live_deploy.mjs`, seeded tests: stale/missing/SPA-
  fallback marker fails, propagation retry passes). The gate also
  rejects non-compiling prefix+wildcard match segments
  (`/foo_{rest=**}`) before CI. Closes the repeated
  `deploy_claim_not_live` escape in `benchmark/escapes.json`.

### Added

- **Escape ledger + two repeated-escape rates; atomic Judge**
  (2026-12-25, no tag/release): measurement only, no new boundary.
  `benchmark/escapes.json` is the versioned escape record and
  `tool/escape_ledger.mjs` (in `npm run check`, fail-closed) computes
  repeated-for-gate and repeated-for-owner over the last 20 escapes —
  the release criterion is now computable instead of asserted. The Judge
  no longer types scores: binary atomic items with evidence pointers
  (template `tool/judge_score.mjs`, rubricVersion 1), category scores,
  total, and hard fails derived by rule; the evidence gate recomputes
  them, verifies local evidence/screenshot existence and declared
  sha256, and records Judge/builder model families. Re-judging the
  barbershop and padaria reports atomically preserved rankings, changed
  one verdict, and is recorded honestly in
  `benchmark/results/2026-12-25-atomic-rejudge.md`.

### Fixed

- **Plugin version-bump gate** (2026-12-23, no tag/release): marketplace
  installs only receive an update when the plugin version changes, and
  `PLUGIN_VERSION` was a fixed constant — a skill fix could publish
  without ever reaching installed users. `tool/plugin_release.json` now
  records `{version, contentHash}` of the registered package;
  `build_plugin.mjs --check` (in `npm run check`) and the build itself
  fail closed when packaged skills change without a bump above the
  recorded version, with no waiver flag. Plugin bumped 0.1.0 → 0.1.1 to
  register the current state. Seeded tests: skill edit/add/remove
  without bump fails, with bump passes; missing/malformed record fails
  closed (self-tests 8/8). Install smoke with the real Claude Code CLI
  (2.1.357): marketplace and plugin manifests validate, marketplace add
  + install succeed, `severino@severino` 0.1.1 enabled with all 17
  skills; executing a skill still needs a logged-in session and was
  not proven here.

### Added

- **Claude Code plugin, skills-only** (2026-12-22, no tag/release):
  Severino installs as a plugin from this repo as its own marketplace
  (`/plugin marketplace add bastosbf/severino`, then
  `/plugin install severino@severino`). One source of truth: the 17
  skills in `skills/` generate the package in `plugin/claude/` plus
  `.claude-plugin/marketplace.json` via `tool/build_plugin.mjs`;
  `--check` (wired into `npm run check`) fails closed on hand-edited,
  missing, or orphan generated files and on weak skill triggers.
  Skills-only by design for this first package — no agents, hooks, or
  MCP server yet; `AGENTS.md` remains the full contract. Self-tests 4/4.

- **Conversational AI assistant module + gate** (2026-12-22, no
  tag/release): new conditional module
  `docs/modules/conversational-assistant.md` — the model understands
  every turn (typos, slang, paraphrase, follow-ups, corrections, KB
  synthesis); deterministic code owns tenant/role/permission, validation,
  confirmation, idempotent execution, audit, and cost caps. A
  deterministic matcher is only a shortcut whose miss escalates to the
  model; "don't know" while an enabled topic answers is an escaped
  defect. Grounding is validated by code before sending (literal
  evidence span in the cited enabled topic + version, answer numbers
  ⊆ evidence ∪ user message). Timeout budgets prefer a slow correct
  answer over a fast error (60s interactive default, progress state,
  draft preserved, retry never duplicates); sessions isolated; no-AI
  mode is declared limited, never pretend. Template ships
  `tool/ai_assistant_gate.mjs` (wired into `severino_gate.mjs`,
  self-tests 11/11): apps declaring `.severino/ai-assistant.json` fail
  closed on deterministic understanding, model-side
  execution/permissions/idempotency, unvalidated grounding, weak
  timeouts, or an adversarial eval (12 required classes, real
  model/path) that is uncovered, failing, stale, or mock-only; evidence
  claiming an assistant without the manifest fails. Messaging KB module
  answering contract updated to the same hybrid: model understanding,
  matcher-miss escalation, validated grounding.

- **author-agent-skill + agent lint + repeated-escape rate** (2026-12-21,
  no tag/release): creating/editing agents/skills loads the new on-demand
  skill `skills/author-agent-skill/SKILL.md` (17 skills total; trigger
  first, caps, one canonical home per paragraph, catalogs wired, evidence
  plan or delete) — never always-loaded. `tool/agent_lint.mjs` (this repo
  only, CI fail-closed, self-tests 12/12) enforces what prose could not:
  agent <600 / doc <1,600 word caps with named ratchet exceptions that
  only shrink (`tool/agent_lint.exceptions.json`, stale exceptions fail),
  duplicated paragraphs ≥25 words across agents/skills/docs (justified
  boilerplate allowlist, stale entries fail), frontmatter/trigger-clause
  contract, agent→skill references, catalog drift, and trigger test cases
  for every agent/skill (`eval/trigger-cases.json`, ≥2 should + ≥2
  should-not, nearest-neighbor negatives; missing/stale fails). Landing
  run caught one real duplicated paragraph (lessons↔boundaries, now a
  pointer) and two catalog drifts. **Repeated-escape rate** is now a
  measured release criterion (`docs/repeated-escape-rate.md`): repeated =
  escape of a class that already had a landed gate/regression/matrix/eval
  defense before the delivery started (prose is not a defense), rate =
  repeated ÷ total over the last 20 escapes, reported with counts;
  release requires ≤20%, zero repeated hard-fail-class escapes, n≥10 or
  explicit owner waiver. Evidence now carries `escapeClass` + `priorGate`
  per escape, gate-enforced in the template (unmeasured fails). Skill+lint
  experiment pre-registered in the same doc with kill criteria (repeated
  prompt-authoring escape, zero value in window, or false-positive tax →
  delete/demote).

- **Objective-copy gate** (2026-12-21, no tag/release): prose + Judge
  `meta_copy` hard fail did not stop explanatory UI copy shipping
  repeatedly — no CI check looked at strings, "pervasive" was undefined,
  and the seeded eval asserted a self-reported boolean. Template now ships
  `tool/copy_gate.mjs` (imported by `tool/severino_gate.mjs`, CI + prepush
  fail-closed): extracts visible strings from `lib/` + `web/index.html`,
  enforces per-slot budgets (subtitle/helper 90 chars, toggle subtitle
  80/1 sentence), generic EN+PT meta patterns (default/backstage/"works
  without"/"each one…"/optional-later/rationale connectors), repeated-copy
  and per-file density limits, with structural exemption for error and
  destructive-confirm copy and a justified allowlist
  (`.severino/copy-allowlist.json`, kind+reason; unjustified/stale fail).
  Eval `03` reworked to real strings judged by the same gate code, `11`
  good objective copy must pass, `12` repeated explanatory copy must fail.
  Self-tests: copy gate 11/11, template gate suite 27/27, UX eval 12/12.
  Retro: `docs/retro-specs/2026-12-21-objective-copy-gate.md`.

### Added

- **CI-mirror pre-push gate** (2026-12-21, no tag/release): template ships
  `tool/prepush.mjs` — discovers the repo workflows and runs the local
  equivalent of every pre-deploy `run:` step fail-closed before push
  (secret/deploy steps skipped explicitly, unmirrorable expressions and
  missing local tools fail, evidence hash binds the exact tree, any edit
  after green invalidates). Generic principle: the workflow is the source
  of truth, CI is never the first compiler, and a mirrorable CI red is a
  process escaped defect. Self-tests 7/7. Retro:
  `docs/retro-specs/2026-12-21-ci-mirror-prepush.md`.

### Changed

- **UX Designer and Judge UX rewritten from scratch; measured UX boundary**
  (2026-12-20, no tag/release): root cause of a shipped notice wall
  documented generically in `docs/ux-system.md` (prose review, no feedback
  system, screenshots as decoration, taste scoring, no aggregate budget).
  New hard budgets: mobile-first first viewport (notices <=12% combined,
  chrome <=35%, content >=50%, max 1 stacked persistent notice, primary
  action visible in thumb reach; desktop 8/25/60), feedback system
  (snackbar vs slim notice bar vs inline vs dialog, ceilings, dismissal,
  queue), action completeness control-by-control in the real UI
  (`primary_action_missing`, `visible_action_refused`), mandatory visual
  evidence manifest (mobile+desktop, states, temporal sequence, measured
  budgets), objective copy, temporal trajectory (login flash hard fail),
  accessibility floor, perceived performance, category-pattern bar, and
  AI-in-UX patterns when AI-first is declared (contextual intent,
  dismissible suggestions, confirmation/undo, confidence transparency,
  manual fallback, delivered human handoff, channel parity;
  `ai_decorative` hard fail; `desktop_first` hard fail). Escaped defect =
  process FAIL, regression-seeded. Template: `lib/shell/app_feedback.dart`
  sole feedback entry point; gate fails `MaterialBanner`/direct `SnackBar(`
  in lib/ and validates visual-evidence budgets, action audit, AI-UX audit,
  and escaped-defect shape in evidence mode (self-tests 13/13). Seeded eval
  `eval/ux/` (10 cases: notice wall, login flash, meta-copy, giant card,
  dead empty state, visible-but-refused, primary action missing in menu,
  desktop-first, decorative AI, good mobile AI-first) — all judged as
  required. Release criteria unchanged.

### Added

- **Conditional capability modules + messaging knowledge base**
  (2026-12-19, no tag/release): `docs/modules/` holds rule sets loaded only
  when a capability is present (core keeps one-line pointers; hard fails
  apply when triggered). First module,
  `docs/modules/messaging-knowledge-base.md`: per-tenant KB topics the
  operator edits/enables/disables without a deploy, default placeholder
  shells shipped disabled with no invented rules, automated answers only
  from enabled topics with the topic cited (id + version logged),
  low-confidence/out-of-scope/conflicting questions handed off to a human
  through a delivered path (zero recipients fails), prompt-injection and
  PII guards, immutable versioning/audit/rollback/export, required
  completeness-matrix cells, and Judge probes (in-scope, out-of-scope,
  disabled topic, placeholder, injection, PII, version trace). Wired into
  AGENTS.md, completeness matrix, product Judge, and Judge agent.

### Added

- **retro-spec-pr skill** (16 skills total, owner direction, 2026-12-18):
  post-delivery/retroactive learning loop — collect evidence, classify
  escaped defects/friction by cause, ask ambiguities batched with
  defaults, anonymize project/client/PII/secrets, dedup against
  issues/PRs/specs, explicit owner consent before publishing, and open a
  spec-only landing in Severino (`docs/retro-specs/` + template) with
  alternatives, eval experiment, and context/burden cost — direct commit
  for the repo owner/maintainer with write access (no PR ceremony, no
  tag/release unless asked), spec-only PR for third parties/forks;
  permission detected without exposing tokens, ambiguous = ask. Never
  implements its own proposal. Admission filter: generic about the
  system/domain, opinionated about tools/stack/process — lessons enter
  as capability-triggered transferable principles scored on recurrence,
  error cost, transferability, executability, and context/burden cost,
  tiered core / conditional module / template opinion / example / local.
  Wired into Orchestrator/Judge/Tester,
  catalogs, CONTRIBUTING, AGENTS boundary. No tag/release.

### Added

- **Product/UX Judge + completeness matrix + product-shell first slice**
  (owner-approved P0, no tag/release): independent Judge agent/rubric
  (`agents/judge.md`, `docs/product-judge.md`) can fail a green checklist;
  mandatory entity x actor x action x state x evidence matrix
  (`docs/completeness-matrix.md`) wired into Spec/write-spec/Orchestrator/
  Tester/Reviewer and the executable gate; eval rubric v2 points product
  completeness/UX/states/accessibility/day-2 and records footer + escaped
  defects instead of pointing attribution; template shell slice adds
  responsive navigation, light/dark theme, standard states, completed
  reference-entity journey (search/sort/edit/detail/confirm/undo), profile
  with recovery/export/sign-out, and plain auth errors. Admin/audit/data
  modules remain phased plan in `docs/product-shell-plan.md`, not claimed
  complete.

### Added

- **Executable fail-closed gate** (owner-approved 2026-12-17, first
  seg/qua/sex audit): template ships `tool/severino_gate.mjs` +
  self-tests; both workflows run it and the Firestore rules tests
  (emulator) before build/deploy. Blocks placeholders/critical TODOs,
  committed secrets (pattern name only in logs), absent/placeholder
  `measurementId`, uninitialized Analytics, missing footer, missing
  rules tests, open rules; validates `.severino/evidence.json`
  (admin delivered, analytics collecting, smoke evidence, no
  passwords) when committed, required with `--evidence`. Evidence:
  padaria eval 2026-12-16 — boundaries in prose, analytics/admin
  failed in all conditions. No tag/release.

### Changed

- **Logged-in smoke gate hardened** (owner direction, 2026-12-16):
  every deploy/feature/fix/severinify slice must pass basic
  signed-in smoke in the live app — fresh load, sign in as
  initial admin/real role, home interactive with time recorded
  (>10s/endless spinner = fail), touched primary routes + one
  core read, safe write/read-back or explicit no-write reason,
  signed-out negative when access changed, evidence recorded.
  HTTP 200, bundle grep, REST probes, unit tests and green CI are
  supporting evidence only, never substitutes; no browser/login
  means unverified, not done. Wired through AGENTS.md boundary,
  Tester (owner), Orchestrator, Deploy, Reviewer (blocker),
  write-tests, severinify-project, deploy-flutter-firebase.
  Evidence: a live slice shipped alert badges on
  bundle/REST evidence while owner's home would not load.
  No tag/release.

### Added

- **Home critical path boundary** (2026-12-16): first screen loads
  only what it renders — parallel role lookups, lazy secondary
  lists, deferred seeds, server-filtered alert queries, skeleton
  over spinner; diagnose query shape/bundle before prescribing
  indexes (Firestore single-field indexes are automatic; composite
  only for multi-field filter+sort, and a query shipped before its
  index builds errors live). Evidence: a live home slow/not
  loading — sequential role waterfall, 200 resident docs for a
  dropdown, seed check, 200+200 docs for alert badges; indexes were
  not the cause. No tag/release.

### Added

- **demo-video skill** (15 skills total, owner direction, 2026-12-16):
  announce a new project/feature with a short persuasive video that
  sells the idea — pain → example conversation in user words → app
  screen where it lands → edge/dedup case handled visibly →
  resolution → benefit closing line. Boundaries: fictional data only
  (no real PII), honest preview caption when not live yet, no
  overlapping text (frames extracted and inspected), narration synced
  scene by scene, ready-to-paste caption delivered with the file.
  Evidence: a demo-video iteration — v1 explained
  without showing conversation/app/dedup, v2 overlapped text, v3
  (synced narration, measured layout) approved by owner. No
  tag/release.

### Added

- **Day-2 operability boundary** (owner direction, 2026-12-16, after
  padaria eval A 42 × B 46 × C 45 /60): launch is not done — a lay
  owner must run the app after the agent leaves. `AGENTS.md` boundary:
  tested password recovery (incl. sole-admin lockout), staff
  add/remove/demote + ownership transfer (no shared accounts,
  last-admin guard, revocation verified), export opened + restore
  path, audit of sensitive actions, alerts where the owner looks,
  usage/cost walls before money moves, safe shutdown/offboarding,
  plain-language `OPERATIONS.md` handover; depth scaled to
  actors/PII, never zero. Admin-delivered and analytics-collecting
  hardened into gates (login verified live, credentials delivered,
  first-claim window closed before sharing URL; instrumented ≠
  collecting — measurementId + SDK + event seen live). Wired through
  Spec/write-spec, Architect, UX, Implementer, Tester day-2 gate,
  Reviewer, Deploy, Orchestrator, severinify audit, setup/deploy
  skills, template SETUP/PREFLIGHT, human-steps card, README.
  Evidence: padaria eval 2026-12-16 — all conditions shipped, none
  delivered admin + collecting analytics. No tag/release.

### Added

- **Product empathy / business discovery** (owner direction,
  2026-12-15): empathy is a boundary in `AGENTS.md` — understand
  the business behind the brief, ask only owner decisions (batched,
  plain language, recommended default), decide the rest and record
  why; smallest useful v1, never smaller than the obvious best
  core journey. Spec owns discovery (business snapshot,
  actors/pains, autonomous-decision record, market reference,
  business success metric); write-spec gate adds ambiguity
  classification + best-of-market check; UX designs for the real
  operator; severinify intake/audit includes product gaps. No
  tag/release.

### Added

- **Intentional metrics at critical points** (owner direction,
  2026-12-15): Severino identifies the project's critical points in
  the Spec critique (activation/first value, primary-journey
  completion, key write/conversion, drop-off/error/empty states,
  admin/moderation) and names 3–5 events max tied to the success
  metric — no metric spam. Architect places them, Implementer
  instruments via template `lib/analytics.dart` helper (example:
  `note_created`, no PII), Tester verifies each fires live,
  severinify audits missing instrumentation as a gap. No tag/release.

### Added

- **Analytics/metrics are part of done** (owner direction, 2026-12-15):
  a complete project measures its own success. Template initializes
  `firebase_analytics` (screen-view observer, guarded `logAppOpen`,
  `measurementId` placeholder), SETUP/PREFLIGHT/human-steps card gain
  the console Analytics enable step (free on Spark, data from
  activation only, no PII in events, owner shown where numbers live),
  Spec critique names the success metric, Tester/Deploy done criteria
  require analytics actually collecting live, severinify audit checks
  it. Evidence: an app shipped with `measurementId` in config but no
  SDK initialized — collecting nothing until the owner asked where the
  numbers were. E2E rubric: recorded no-points from brief 3, proposed
  5-point `analytics_collecting` item next round (brief 1
  comparability preserved). No tag/release.

### Changed

- **Flutter default is intentional** (owner decision, 2026-12-14,
  after e2e brief 1 A 77 × B 90): corrected lesson 1 of the brief 1
  report, which recommended stack flexibility for simple CRUD. The
  Flutter default is a strong opinion buying the mobile path without
  a rewrite; do not add stack flexibility. Brief 3 will record the
  mobile path beside burden, no points, so the option is measured
  instead of assumed. No tag/release.

- **README positioning** (owner direction, 2026-12-14): Severino is
  an opinionated "faz tudo" that helps across the whole software
  development journey — one sentence in, working software out, end to
  end, online with login, free. Strong at boundaries, flexible
  elsewhere; human steps and free-tier walls stated up front. No
  tag/release.

### Added

- **End-to-end eval design** (`benchmark/e2e/`): same layperson brief
  ("make app X, online, with login, free"), direct agent vs. Severino,
  three briefs of increasing risk (personal list, community board,
  admin/PII panel), evidence-based rubric with hard fails (fake login,
  open rules, secret in chat, paid resource, unreachable app), user
  burden counted as a score, pre-registered win condition. Release
  recommendation now requires both this eval and the task benchmark.
  Not run yet — first run needs owner approval for account creation.
  No tag/release.

### Changed

- **Skills/agents refactor — strong at boundaries, flexible
  elsewhere** (owner direction, 2026-12-14): prescriptive process
  that protects no boundary trimmed or softened to defaults with
  escape hatches; duplicated execution-contract / working-agreements
  / credential text replaced by pointers to `AGENTS.md`, where the
  principle now lives. Hard boundaries unchanged: secrets, auth by
  data sensitivity, deny-by-default rules in CI, initial admin,
  Spark walls, gates, live E2E, footer. Rationale: S1 benchmark
  2026-12-14 B 10/16 at +52% tokens vs A 10.5/16, S2 tie at +31%
  — process narration costs context without buying outcomes. This
  leaner set is the B2 candidate for the next benchmark day.
  Agents rewritten as stage identities (receives already-decided /
  owns / not yet / hands off) so no stage solves later stages'
  problems early. No tag/release.

### Added

- **severinify-project skill** (14 skills total): bring an existing
  project up to Severino standards — intake questions, audit checklist
  (auth model by data sensitivity, initial admin, deny-by-default rules
  in repo + CI, analyze/test/build gates, cache headers, footer,
  day-one/seed state, UX journeys, live E2E incl. export actions),
  gap report ranked by risk, safe fix slices, live verification; plus
  the feature-addition loop for Severino apps. Evidence: existing-project
  revival and catalog-sorting slices. No tag/release:
  release still waits for benchmark evidence that skills pay their
  context cost.

### Changed

- **write-tests / implement-feature**: invalid-input and boundary
  probing now applies to every task (was bugfix-only), provided
  tests are explicitly not the contract — every explicit brief
  clause needs its own probe — and done requires those probes
  passing, not just green provided tests. Evidence: S1 benchmark
  2026-12-14 (n=2/condition, directional): A median 10.5/16 at
  58,350 tokens vs B 10/16 at 88,774 (+52%) — skills still do not
  pay their context cost; next quota day tests the leaner B2 set.
  No tag/release.

## [0.1.0] — 2026-12-12

First end-to-end proof: a consumer app went from idea to deployed, functionally
tested app in one day, on free tiers only.

### Added

- **8 agents**: Orchestrator, Spec, Architect, UX Designer, Implementer,
  Tester, Reviewer, Deploy. Flow: Spec → Architect → UX Designer →
  Orchestrator → Implementer → Tester (live-app E2E gate) → Reviewer →
  Deploy → live URL.
- **13 skills** (10 core + 3 deploy), each carrying the execution
  contract: deliver the artifact, execute procedure instead of narrating
  it, final answer = artifact + brief evidence.
- **Flutter + Firebase template** (`templates/flutter-firebase/`): login,
  per-user notes, deny-by-default Firestore rules with rules tests,
  GitHub Actions preview/live workflows (Hosting **and** Firestore
  rules/indexes on merge), SETUP + PREFLIGHT checklists.
- **Benchmark**: 6 tasks (S/M/L), A/B/C conditions, hidden tests kept out
  of the public repo, single-shot harness v1 and agentic-loop harness v2.
  First results (S2, n=1, directional): skills initially hurt, stopped
  hurting after the execution contract, have not yet paid their context
  cost. Recorded honestly in `benchmark/results/`.
- **Rules learned the hard way** (`docs/lessons-2026-12-12.md`, encoded in
  `AGENTS.md`): deliverable = live URL in the user's private repo; initial
  admin account created and handed over with every app; UX review + live
  E2E are part of "done"; secret warning in the same message that asks
  for the secret, exact name and destination; anticipate integration
  limits (repo creation, workflow-file pushes); IAM roles for the deploy
  service account (Hosting Admin, Rules Admin, Datastore Index Admin,
  Service Usage Consumer) granted before first deploy; Firestore test
  mode treated as a live risk; app UI in the user's language.
- **Stranger packaging**: MIT LICENSE, README quickstart with free-tier
  walls table, CONTRIBUTING (skills are hypotheses, A/B evidence
  required), reusable human-steps card (`docs/human-steps-card.md`),
  preflight checklist (`templates/flutter-firebase/PREFLIGHT.md`).
- **Honest critiques**: `docs/flow-critique-2026-12-12.md` and
  `docs/clean-room-2026-12-12.md` — what worked, where humans were the
  bottleneck, and why release waits for a clean-room run with fresh
  accounts.

### Fixed

- Stale-cache headers: `main.dart.js` / `index.html` /
  `flutter_service_worker.js` are `no-cache` (immutable caching served
  stale apps after deploy).
- Template CI now deploys Firestore rules/indexes; docs no longer claim
  more (or less) than CI does.
- Secret-name trap documented: `firebase init hosting:github` creates
  `FIREBASE_SERVICE_ACCOUNT_<PROJECT_ID>`; workflows read
  `FIREBASE_SERVICE_ACCOUNT`.
- Stale claims: private-repo Actions minutes (2,000/month free), agent
  catalog counts, unpinned Flutter `stable`.

> Tag note: `v0.1.0` to be created by the owner (or an integration with
> tag permission) pointing at the commit that lands this changelog.
