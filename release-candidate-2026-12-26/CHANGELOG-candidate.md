# Release candidate changelog — DRAFT, NOT A RELEASE

Prepared 2026-12-26. No tag created, nothing published. This draft is the
proposed `## [0.2.0]` section for `CHANGELOG.md` **if and only if** the
owner explicitly revokes the release bar (see `REVOCATION.md`); until then
everything below stays under `[Unreleased]`, where it already lives in full
detail. Counts below were re-counted on disk on 2026-12-26; every number
points at its source file or record. No project or client is named.

## [0.2.0] — candidate, date TBD by owner decision

First release since 0.1.0 (2026-12-12). Minor bump per this repo's
pre-1.0 semver (minor = new capability); it also matches the Severino Lite
plugin version already recorded on disk (0.2.0, `tool/plugin_release.json`,
`plugin/claude/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`).
Proposed tag, **not created**: `v0.2.0`.

### What ships, counted on disk

- **9 agents** (`agents/*.md` excluding `agents/README.md`): orchestrator,
  spec, architect, UX designer, implementer, tester, reviewer, judge,
  deploy. The independent Judge (added after 0.1.0's 8) scores binary
  atomic items with evidence pointers; totals and hard fails are derived
  by rule (`templates/flutter-firebase/tool/judge_score.mjs`), never typed.
- **8 skills** (`skills/*/SKILL.md`): write-spec, severinify-project,
  demo-video, retro-spec-pr, author-agent-skill, flutter-firebase-setup,
  firebase-security-rules, deploy-flutter-firebase. Nine generic
  procedural skills were **retired 2026-12-25** under a pre-registered
  trigger (decidable run B 91 vs D 87, B − D +4 ≤ 5, context +12,902 words
  vs the 6,000-word cap; `docs/skill-retirement-2026-12-25.md`). Breaking
  change for anyone invoking the retired skills by name.
- **Severino Lite plugin 0.2.0** (skills-only, generated from `skills/` by
  `tool/build_plugin.mjs`; `plugin/claude/skills/` holds the same 8
  skills). No agents, gates, or template in the plugin. A version-bump
  gate fails closed when packaged skills change without a bump above the
  version recorded in `tool/plugin_release.json`. Install was proven with
  a local marketplace clone; executing a skill end to end in a logged-in
  session and marketplace distribution are **not** proven.
- **Executable gates, fail-closed.** Template (`templates/flutter-firebase/tool/`,
  12 non-test tools): `severino_gate.mjs` wiring copy, AI-assistant,
  data-safety, feedback, reference-data, human-steps, and browser-evidence
  sub-gates plus derived Judge scoring; `prepush.mjs` (CI-mirror);
  `verify_live_deploy.mjs` (live commit marker); `collect_reference_data.mjs`.
  Repo root (`tool/`, 10 non-test tools): context budget, agent lint,
  escape ledger, eval-record validator, plugin builder, recovery-proof,
  media and reference-data gates, demo-video renderer, reference-data
  collector. `npm run check` chains budget, lint, ledger, plugin check,
  tests, UX eval (12 cases, `eval/ux/cases/`), and trigger eval
  (64 structural cases, `eval/trigger/cases.json`; model mode not run).
- **Template**: Flutter + Firebase Spark + GitHub Actions, deny-by-default
  rules deployed by CI, initial-admin and day-2 operability boundaries,
  completeness matrix, objective-copy and measured-UX budgets,
  conversational-assistant and messaging-KB conditional modules
  (`docs/modules/`: 3 modules), human-steps card contract.
- **Measurement apparatus**: escape ledger (`benchmark/escapes.json`,
  35 entries; `tool/escape_ledger.mjs` computes both repeated-escape rates
  over the last 20), pre-registered end-to-end eval with atomic scoring
  and a declared metering proxy (`benchmark/e2e/PREREGISTRATION-2026-12-26-28.md`),
  mutation rounds on 2026-12-26 (11 boot/login mutants, 9 survived prior
  gates; 36 lifecycle/data/conversational/copy/deploy/accounts mutants,
  30 survived; each survivor is now an executable regression —
  `benchmark/results/2026-12-26-mutation-boot-login.md`,
  `benchmark/results/2026-12-26-mutation-round-2.md`). Synthetic mutants
  are not escapes and do not enter the ledger.

### Measured results — the honest part

None of the three pre-registered release criteria passes as of 2026-12-26:

1. **Skills pay their context cost: FAIL.** Lean 8-skill run on brief 2:
   derived B 65 vs D 72 (B − D −7; D = boundaries + gates + Judge, no
   skills), loaded context B 2,000 vs D 8,215 words — inside the
   6,000-word cap, so the cost side is fixed and the score side is not.
   Brief 3: B 91 vs D 87 (B − D +4, a tie inside the 6-point margin) at
   +12,902 context words, cap exceeded. Evolution brief: B − D +16
   derived-local at +12,811 words, cap exceeded. No leg pays.
   (`benchmark/results/e2e/2026-12-25-lean-brief2/report.md`,
   `benchmark/results/e2e/2026-12-25-decidable/report.md`.) Amendment
   2026-12-26: brief-2 condition B's derived 65 was judged over an app
   that did not boot signed out (error overlay); official score was
   already 0, and the defect weakens B − D further, not for it. Signed-out
   boot was re-proven clean in a browser after the fix; scores unchanged.
2. **End-to-end win (≥2 of 3 briefs incl. personal data, no hard fail):
   FAIL, official 0, n < 3 decidable.** Every condition in every decidable
   round scored official 0 on hard fails, largely unverifiability without
   a browser (admin recovery delivery, signed-in home timing, export
   triggered from the UI, signed-in smoke, 390px first viewport) plus
   real defects. Recovery delivery to an agent inbox was proven
   2026-12-26, but the reset link arrives redacted, so password change +
   sign-in with the new password remain unproven
   (`benchmark/results/e2e/2026-12-26-recovery-attempt/report.md`).
   Replicas are ready, not run.
3. **Repeated escapes ≤20% with zero repeated hard-fail: FAIL.**
   Ledger, last 20 escapes: repeated-for-gate 45.0% (9/20),
   repeated-for-owner 45.0% (9/20), repeated hard-fail (gate) 2.
   (`node tool/escape_ledger.mjs`, run 2026-12-26; definition in
   `docs/repeated-escape-rate.md`.)

### Known limitations stated up front

- Not stranger-proven: no clean-room run with fresh accounts following
  only these docs has completed.
- "One sentence in, working software out" is the design goal, not a
  measured result: the direct-vs-Severino eval has not produced an
  official win, and boundaries + gates + Judge without skills (condition
  D) currently match or beat the full system on derived score.
- Free means the free tier, with the walls in `README.md` (Spark: no
  Cloud Functions/Storage; Firestore quotas; 2,000 Actions minutes/month
  on private repos).
- Human steps remain: create repo/project, authenticate, paste the deploy
  secret into its destination. They are batched and counted, not removed.
