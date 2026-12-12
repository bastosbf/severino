---
name: deploy-flutter-firebase
description: Deploy a Flutter web app to Firebase Hosting with GitHub Actions — preview channel per pull request, live deploy on merge to main. Use when an app is ready to go online or its pipeline needs fixing.
---

# Deploy Flutter to Firebase Hosting via GitHub Actions

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.
> Credentials: user generates keys themselves - give exact console steps, separate public client config (safe to commit) from secrets (never in chat/repo), name the exact Actions secret/vault entry, verify by use without seeing the value. Offer guided self-service or browser-assisted (user authenticates in browser, agent does console steps, reads only public config; secrets still never through chat/agent). Warn in the same message that asks for a secret: do not paste/upload it here, exact destination named. If one arrives anyway: do not read it, delete it, advise revoke+regenerate.

## Anti-patterns first

- Never commit service-account JSON or tokens to the repo. CI credentials live only in GitHub Actions secrets.
- Never deploy untested code: analyze + test gate the deploy job.
- Never deploy from a laptop as the normal path; if CI cannot deploy it, the pipeline is broken — fix the pipeline.
- Never claim "deployed" without opening the live URL and verifying the new version responds.
- Never let info-level analyzer deprecations block a first deploy: template `analysis_options.yaml` ignores `deprecated_member_use` with a documented reason; fix real warnings/errors, use current APIs (`initialValue`, not `value`, on form fields).

## Procedure

1. One-time human-guided setup: service account JSON goes user -> `FIREBASE_SERVICE_ACCOUNT` Actions secret directly (warn first: never paste/upload it in chat). Expect integration limits: it cannot create repos or push `.github/workflows/*` (403) - create workflow files browser-assisted via the GitHub web editor after the user authenticates, and say so up front, not after the failure.
2. Adapt the workflows (template: `templates/flutter-firebase/.github/workflows/`):
   - **Pull request:** checkout → Flutter SDK (stable channel, unpinned in template) → `flutter pub get` → `flutter analyze` → `flutter test` → `flutter build web --release` → deploy to an expiring Hosting **preview channel**; comment the preview URL on the PR.
   - **Push to main:** same build → deploy to the **live channel**. The template live workflow also deploys Firestore rules/indexes (`firebase deploy --only firestore`) using the same service account, which therefore needs Firebase Rules Admin + Cloud Datastore Index Admin + Service Usage Consumer in addition to Hosting Admin (see PREFLIGHT). Preview deploys Hosting only; never assume a rules change shipped unless the live run's rules step is green.
3. Pin Flutter and action versions (the template currently tracks Flutter `stable` unpinned - pin it for reproducible builds); cache pub dependencies. App repos are private by default (deliverable rule); Actions minutes are metered there, so keep jobs lean and cache aggressively.
4. `firebase.json` serves `build/web` with SPA rewrites and long cache headers for hashed assets, no-cache for `index.html`.

## Verification

- Preview URL from a test PR loads the app and shows the change.
- After merge, the live URL serves the new build (check a visible change or version string).
- A deliberately failing test blocks deploy (pipeline actually gates).

## Outputs

Working workflows, preview URLs on PRs, live URL verified, and rollback instructions (`firebase hosting:rollback` or redeploy previous commit) in the app repo's README.

## Deliverable
- The deliverable is a working app at a live URL, not code in a folder. Each app gets its own private GitHub repo on the user's account (app at repo root, workflows active). If the integration cannot create repos, guide the user to create the private repo and select it in the app installation, then push. Set up deploy secrets via the credential rule, trigger CI, verify the live URL responds and the app loads, and only then report done - with the link first.

- The default `firebase-adminsdk` service account cannot deploy Hosting (403 `firebasehosting.sites.update`). Grant it Firebase Hosting Admin, Firebase Rules Admin, Cloud Datastore Index Admin, and Service Usage Consumer (firebase deploy checks serviceusage.googleapis.com) in IAM before the first deploy - browser-assisted with user authenticating - or create a dedicated deploy service account with exactly those roles.

## Preflight (mandatory before first deploy)

Run `templates/flutter-firebase/PREFLIGHT.md` and present owner actions once via `docs/human-steps-card.md`. IAM roles, exact secret name, and workflow-file limits are verified there, not discovered through failed deploys.
