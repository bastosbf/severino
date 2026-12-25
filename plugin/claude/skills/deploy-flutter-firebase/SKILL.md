---
name: deploy-flutter-firebase
description: Deploy a Flutter web app to Firebase Hosting with GitHub Actions — preview per PR, live on merge. Use when an app is ready to go online or its pipeline needs fixing.
---

# Deploy Flutter to Firebase Hosting

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- CI credentials only in Actions secrets; never commit service-account JSON/tokens. Credential rule: `AGENTS.md`.
- Analyze + test gate every deploy; executable Severino gate (`node tool/severino_gate.mjs --evidence-if-present`) + Firestore rules tests run fail-closed in CI before build/deploy — placeholders, committed secrets, placeholder `measurementId`, missing footer (without a recorded owner opt-out)/rules tests block the pipeline, not just the report. never deploy untested code or bypass a red pipeline. Before pushing, `node tool/prepush.mjs` mirrors every pre-deploy workflow step locally fail-closed (gate, rules tests, pub get, analyze, test, build — discovered from the workflow, not a remembered list); missing Flutter/Java/firebase-tools locally means install them, not skip.
- Never claim "deployed" without opening the live URL and verifying the new version, then passing the mandatory logged-in smoke gate on that build (fresh load → sign in as initial admin/real role → home interactive, time recorded → touched routes + core read → safe write/read-back or explicit no-write reason; evidence recorded). HTTP 200/bundle grep/REST/CI never substitute; no browser/login = unverified, not done. Done = live URL, link first.
- Live workflow deploys Hosting **and** Firestore rules/indexes; preview Hosting only. Never assume rules shipped unless the live rules step is green.
- Info-level deprecations don't block deploy (template ignores `deprecated_member_use`); fix real warnings/errors.
- Handover includes metrics and day-2 operability: Analytics collecting on the live build (event/Realtime check), owner shown console → Analytics + usage/cost, initial admin delivered + recovery tested, claim window closed, `OPERATIONS.md` (staff, export/restore, audit, alerts, shutdown). Not collecting or locked owner = not done.
- Preflight before first deploy (IAM roles, secret name, workflow-file limits): `templates/flutter-firebase/PREFLIGHT.md`.

## Defaults (adapt freely)
Template workflows are the starting point: PR → preview channel + URL comment; main → live. Pin versions, cache pub deps, keep jobs lean (private-repo Actions minutes are metered). Cache headers: index/entry no-cache, hashed assets immutable.

## Done when
Preview URL loads the change; live URL serves the new build; a failing test demonstrably blocks deploy; rollback + operations noted in app repo; Analytics verified collecting live; admin/recovery/export/alert paths verified or explicitly unverified.
