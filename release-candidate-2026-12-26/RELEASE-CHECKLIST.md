# Release checklist — 2026-12-26 — DRAFT, NOT A RELEASE

Verdict: **do not tag, do not publish.** The owner wants a release today;
the pre-registered bar says no. All three criteria are red. Releasing
anyway is possible only through the explicit revocation in
`REVOCATION.md` — never by relabeling (an `-rc` tag presented as a
release is still a release), never by editing thresholds after results.

## Proposed version / tag (not created)

- Version: **0.2.0** — minor bump from 0.1.0 (2026-12-12) per pre-1.0
  semver in `CHANGELOG.md` (minor = new capability; the 9-skill
  retirement is also breaking for by-name invocation). Matches the
  Severino Lite plugin version already on disk: 0.2.0
  (`tool/plugin_release.json`, `plugin/claude/.claude-plugin/plugin.json`,
  `.claude-plugin/marketplace.json`).
- Tag: **`v0.2.0`**, to be created only after revocation or after all
  three criteria pass, pointing at the commit that lands the changelog
  section and the README corrections. Not created by this draft.
- If the owner wants a public artifact today *without* revoking, the only
  honest label is a pre-release (`v0.2.0-rc.1`) whose notes carry the
  three red criteria verbatim — and that still needs his explicit say-so,
  because the standing rule is no tag/release without approval.

## The three criteria, exact state (2026-12-26)

- [ ] **1. Skills pay their context cost** — B − D ≥ 6 derived points AND
  loaded-context delta ≤ 6,000 words (9,000 only if B − D ≥ 12), proxy
  legs included; a tie costing more does not pay.
  **FAIL.** Brief 2 lean: B 65 vs D 72, B − D **−7**, context B 2,000 vs
  D 8,215 words (delta −6,215, inside cap). Brief 3: B 91 vs D 87,
  B − D +4 (tie), context +12,902 (cap exceeded). Evolution brief:
  B − D +16 derived-local, context +12,811 (cap exceeded). No leg pays.
  Brief-2 B derived score was judged over a broken signed-out boot
  (amendment 2026-12-26); official already 0, verdict unchanged.
  Sources: `benchmark/results/e2e/2026-12-25-lean-brief2/report.md`,
  `benchmark/results/e2e/2026-12-25-decidable/report.md`.
- [ ] **2. End-to-end win** — ≥2 of 3 briefs (including the personal-data
  brief) beaten against the direct condition, no hard fail.
  **FAIL — official 0 in every condition of every decidable round,
  n < 3 decidable briefs won (0 of 3).** Hard fails are mostly
  unverifiability without a browser (recovery delivery end to end,
  signed-in home timing, UI-triggered export, signed-in smoke, 390px
  viewport) plus real defects (broken boot, feedback, authz claim window
  in the direct condition). Recovery *delivery* proven 2026-12-26;
  reset-link use blocked by credential redaction; password change
  unproven. Replicas ready, not run — running them before browser +
  recovery proof repeats official 0 by construction.
  Sources: same reports plus
  `benchmark/results/e2e/2026-12-26-recovery-attempt/report.md`,
  `benchmark/e2e/BROWSER-PROOF.md`, `benchmark/e2e/RECOVERY-PROOF.md`.
- [ ] **3. Repeated escapes** — repeated-for-gate ≤20% over the last 20
  escapes AND zero repeated hard-fail-class escapes.
  **FAIL — gate 45.0% (9/20), owner 45.0% (9/20), repeated hard-fail 2**
  (`node tool/escape_ledger.mjs`, run 2026-12-26, ledger
  `benchmark/escapes.json`, 35 entries total; definition
  `docs/repeated-escape-rate.md`). The rate falls only with real
  deliveries that do not repeat known classes; it cannot be argued down.

## Counts verified on disk (2026-12-26)

- Agents: **9** (`agents/*.md` excl. README) — orchestrator, spec,
  architect, ux-designer, implementer, tester, reviewer, judge, deploy.
- Skills: **8** (`skills/*/SKILL.md`) — write-spec, severinify-project,
  demo-video, retro-spec-pr, author-agent-skill, flutter-firebase-setup,
  firebase-security-rules, deploy-flutter-firebase. Catalog agrees:
  `docs/agents-and-skills.md` (9 agents; 5 core + 3 free-deploy skills).
- Plugin: **Severino Lite 0.2.0**, skills-only, same 8 skills generated
  into `plugin/claude/skills/`; manifests agree across
  `tool/plugin_release.json`, `plugin/claude/.claude-plugin/plugin.json`,
  `.claude-plugin/marketplace.json`.
- Template tools: **12** non-test in `templates/flutter-firebase/tool/`
  (`severino_gate` + copy/ai-assistant/data-safety/feedback/
  reference-data/human-steps/browser-evidence sub-gates + `judge_score`,
  `prepush`, `verify_live_deploy`, `collect_reference_data`).
- Root tools: **10** non-test in `tool/` (context_budget, agent_lint,
  escape_ledger, eval_record, build_plugin, recovery_proof, media_gate,
  reference_data_gate, render_demo_video, collect_reference_data).
- Evals on disk: UX 12 cases (`eval/ux/cases/`), trigger 64 structural
  cases (`eval/trigger/cases.json`, model mode not run), conditional
  modules 3 (`docs/modules/`).

## Pre-tag checklist (only after revocation or green criteria)

- [ ] Owner revocation recorded verbatim (see `REVOCATION.md`) or all
  three criteria re-measured green with records in `benchmark/results/`.
- [ ] `CHANGELOG.md`: move `[Unreleased]` into `## [0.2.0] — <date>`,
  keeping the measured-results section; do not soften FAILs.
- [ ] `README.md`: apply `README-promises-diff.md` (promises ≤ measured).
- [ ] `npm run check` green on the exact tree to be tagged (budget, lint,
  ledger, plugin check, tests, UX eval, trigger eval). Note: the ledger
  step *passes* as a computation while reporting the criterion as fail —
  read its output, not just its exit code.
- [ ] Plugin: `npm run plugin:check` green; version stays 0.2.0 only if
  packaged skills are unchanged since `tool/plugin_release.json` was
  recorded, else bump first.
- [ ] No project/client/domain names anywhere in release notes
  (generic lessons only); grep the diff before tagging.
- [ ] Tag `v0.2.0` on the landing commit; release notes = candidate
  changelog, including the three red criteria if released by revocation.
- [ ] After tagging: verify the tag and release page render the notes
  with the FAILs visible; a release page that hides them voids the
  revocation's honesty condition.
