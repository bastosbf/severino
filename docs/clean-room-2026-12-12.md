# Clean-room test — 2026-12-12

Method: a stranger's pass over only the public docs (`README.md`, `AGENTS.md`,
`agents/`, `skills/`, `templates/flutter-firebase/`, `docs/` minus lessons and
flow-critique, read only at the end for the gap comparison). Template copied to
a scratch dir and followed on paper + static validation (YAML/JSON parse,
placeholder inventory, import/file cross-check). No real accounts, no Flutter
SDK locally — compile-green is therefore **not** proven here, only
compile-plausible.

## Verdict

**Not stranger-ready yet, close.** The architecture and rules are sound and
the agent/skill set is coherent, but a stranger following `SETUP.md`
literally hits two hard stalls (secret-name mismatch, unannounced local
prerequisites), one silent correctness trap (CI never deploys Firestore
rules), and several stale claims. Most were fixable in docs and were fixed in
this pass (listed at the end). Remaining blockers need a real-account run.

## Step-by-step log (SETUP.md as found)

1. **Create accounts/projects** — mostly clear. Missing: register a web app
   (needed by step 3); select repo in GitHub app installation if an
   integration pushes; integration cannot push `.github/workflows/*`.
   Human steps were marked 👤 per step but never batched up front.
2. **Copy template, replace `YOUR_FIREBASE_PROJECT_ID`** — incomplete
   inventory: also in `lib/firebase_options.dart` (plus 9× `REPLACE_ME`),
   and the app still calls itself `severino_app`/"Severino App" in
   `pubspec.yaml`, `lib/app.dart`, `web/index.html` with no rename step.
3. **Configure FlutterFire** — assumes Flutter/Dart SDK installed (never
   stated), assumes `firebase login` already done (it is step 4), no
   `--project`/`--platforms` guidance; template has no `android/`/`ios/`
   folders, so accepting mobile platforms in the prompt scaffolds into
   missing directories. No note that generated config is public/safe.
4. **Wire CI (`firebase init hosting:github`)** — **blocker:** the command
   creates the secret as `FIREBASE_SERVICE_ACCOUNT_<PROJECT_ID>` and offers
   its own workflow files; template workflows read `FIREBASE_SERVICE_ACCOUNT`.
   Following the doc literally yields CI with an empty credential. The
   alternative service-account path (exact IAM roles) existed only in
   `AGENTS.md`/deploy skill, not in SETUP.
5. **Deploy rules + push** — works once, but **silent trap:** template
   workflows deploy Hosting only. Docs (`agents/deploy.md`, deploy skill)
   claimed rules/indexes deploy via CI. Later rules changes would never
   ship while everything looks green.
6. **Emulators** — fine; needs Node (unstated) and Java for Firestore
   emulator (still unstated after this pass — verify).

## Static validation of the template

- YAML (both workflows) and JSON (`firebase.json`, indexes, `package.json`,
  `.firebaserc`) parse. `firebase.json` targets match files present.
- Imports all resolve to files in `lib/`; widget test imports
  `package:severino_app/...` matching pubspec name.
- Rules ↔ code consistent: `users/{uid}/notes` {text, createdAt}, immutable,
  deny-by-default catch-all; rules tests cover owner/stranger/anon/malformed.
  Indexes empty — correct, single-field `orderBy` needs none.
- `pubspec.yaml`: sane, current majors, SDK ^3.6.0. `pubspec.lock` gitignored
  (reproducibility vs freshness trade-off, undocumented).
- Workflows: Flutter `stable` unpinned (deploy skill said "pinned" — claim
  fixed), actions at v4/v2/v0, preview comment relies on action defaults,
  no rules deploy step (see trap above), `concurrency` only on live.
- `web/index.html`: minimal, no `$FLUTTER_BASE_HREF`, no manifest/favicon/
  icons — builds, but PWA/install polish absent; title/meta are template
  leftovers until renamed.
- No LICENSE anywhere in repo; no CONTRIBUTING; README status says "Early
  design" with no quickstart for a stranger (where do I start: agents?
  template? which harness?).

## Agents/skills coherence

- Execution contract present in all 8 agents + 13 skills. ✔
- Orchestrator flow references all agents incl. UX + live-E2E gate;
  `agents/README.md` agrees. `docs/agents-and-skills.md` disagreed (7 agents,
  no UX, "8 core" skills, old flow diagram) — fixed. Root README agent list
  omitted orchestrator/UX — fixed.
- All skill references in agent frontmatter exist. UX Designer loads only
  `write-spec` (no design skill exists — acceptable, noted).
- Human-steps batching, secret warning-before-generation, integration
  limits, IAM role list, Spark walls, private-repo minutes: present in
  `AGENTS.md`/skills, but **absent from the stranger-facing SETUP.md** —
  the one doc a human actually follows. No executable preflight anywhere;
  it is prose. Initial-admin rule in `AGENTS.md` only; template has no
  admin concept and SETUP never mentioned handover.

## Lessons vs stranger-facing docs (gap comparison, read last)

Lessons 2 (warn before key), 3 (integration limits), 4 (browser-assisted,
test mode), 7 (batch human steps) and the IAM-roles addendum were encoded in
agent-facing files but missing from `SETUP.md` — a human following the
template alone would repeat the day's stalls. Lesson 5 (analyzer infos) is
in the template. Lesson 6 (user's language, description) had no rename step
to attach to. Lesson 1 (skills unproven) is honestly stated in README
principles. Critique's "human-steps card + preflight" still does not exist
as an executable artifact.

## Gaps ranked

**Blocker**
1. Secret-name mismatch in SETUP step 4 → first CI deploy fails. (Doc-fixed;
   needs real-account confirmation of exact generated name.)
2. No real-account clean-room run yet; compile-green unproven (no SDK here).
3. No LICENSE — legally unreusable for release.

**Major**
4. CI never deploys rules/indexes while docs claimed it did. (Docs fixed to
   warn; proper fix = CI step + IAM roles, untested.)
5. Unannounced prerequisites: Flutter SDK, Node, web-app registration,
   repo-installation selection, workflow-push limits. (Doc-fixed in SETUP.)
6. No stranger quickstart in README (harness? first command?).
7. No executable preflight / human-steps card artifact.

**Minor**
8. Stale claims: template README "public repo", catalog counts/flow, root
   README agent list, "pinned Flutter". (All fixed.)
9. Placeholder/rename inventory missing. (Fixed, table in SETUP.)
10. `web/index.html` polish (manifest, favicon, base href); unpinned
    Flutter channel; `pubspec.lock` policy undocumented.

## Fixes applied in this pass (docs only, not pushed)

- `templates/flutter-firebase/SETUP.md`: rewritten — prerequisites, batched
  human-steps card, web-app registration, installation/workflow limits,
  placeholder+rename table, web-only FlutterFire command, secret-name and
  duplicate-workflow gotchas, alternative SA path with exact IAM roles and
  same-message secret warning, rules-not-in-CI warning, verify-like-a-user
  + initial-admin handover, Actions-minutes guardrail.
- `templates/flutter-firebase/README.md`: public→private repo claim.
- `docs/agents-and-skills.md`: 8 agents (+UX row), 10+3 skills, flow diagram
  with UX + E2E gate.
- `README.md`: agent list completed.
- `skills/deploy-flutter-firebase/SKILL.md`, `agents/deploy.md`: Hosting-only
  CI truth + rules deploy instruction; pinning claim corrected.
