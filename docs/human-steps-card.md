# Human-steps card (reusable)

The bottleneck in every Severino run is not code — it is the handful of
steps only the account owner can do. Present **all of them up front, in one
card, before the first line of code**, with direct links and the
browser-assisted offer as the default, not a fallback discovered after a
failure. (Lesson from an early end-to-end run: ten human steps arrived
one at a time, several discovered through failed deploys.)

Copy the card below, fill the placeholders, send it as one message.
Do everything doable without being ordered first; ask only for the
irreducible act, surface already prepared, then resume without a new
order. That shape is a verifiable contract, not a tone (below).

---

## 👤 What only you can do (everything else, I handle)

Your app will live in **your** private GitHub repo and **your** Firebase
project, on free tiers. I need you for exactly these steps — batched now so
nothing surprises us mid-flight:

1. **Create the private GitHub repo** for the app (empty, no README):
   https://github.com/new — name it `<app-name>`, visibility **Private**.
   Then select it in the app installation so I can push:
   https://github.com/settings/installations
   *(Integrations typically cannot create repos, and some cannot push
   `.github/workflows/*` — if that happens, I'll ask you to create the
   workflow file in the GitHub web editor after you authenticate, or I do
   it browser-assisted with you logged in.)*
2. **Create the Firebase project** (Spark/free, no credit card):
   https://console.firebase.google.com — then, in the project:
   - Authentication → Sign-in method → enable **Email/Password**
   - Firestore Database → create, **production mode**, region closest to
     your users *(never leave test-mode rules live — open rules with an
     expiry date are a risk, and replacing them is part of first deploy)*
   - Hosting → get started
   - Analytics → enable (free; metrics from day one — data starts at activation, nothing retroactive). You will see usage at `https://console.firebase.google.com/project/<project-id>/analytics`
   - Project settings → Your apps → register a **Web** app
3. **Generate the deploy credential and put it straight into GitHub.**
   ⚠️ **Do not paste or upload the key here in chat — not now, not ever.**
   Generate it and save it directly as the GitHub Actions secret named
   exactly **`FIREBASE_SERVICE_ACCOUNT`** in your repo:
   `https://github.com/<you>/<app-name>/settings/secrets/actions`
   *(Exact name matters: `firebase init hosting:github` creates
   `FIREBASE_SERVICE_ACCOUNT_<PROJECT_ID>` instead, and CI then runs with
   an empty credential. If you use that command, rename/duplicate the
   secret to `FIREBASE_SERVICE_ACCOUNT`.)*
   The service account needs these IAM roles **before first deploy** or
   deploys fail one 403 at a time: **Firebase Hosting Admin**,
   **Firebase Rules Admin**, **Cloud Datastore Index Admin**,
   **Service Usage Consumer**
   (https://console.cloud.google.com/iam-admin/iam?project=<project-id>).
4. **Authenticate when asked** — your password/2FA are only ever entered
   by you, in the provider's own page. Never in chat.

**Default route — assisted, prepared:** I open the consoles in a browser
with the page at the exact destination, name filled, field focused; you
take over only for the irreducible act (paste the secret, authenticate),
then I resume — and the message that mentions the assisted browser
carries the card/link that opens that assisted surface in that same
message, never the destination URL alone and never left to ask for. Secrets still go straight to GitHub Actions secrets —
never through chat or me. A manual step list with direct links is a
declared fallback for when no assisted surface is possible, never the
primary path presented while one is.

**What you get back:** a live URL, an initial admin account (credentials
delivered here in chat — change the password after first login; recovery
tested), a functional test report, metrics collecting from day one with
the console link to see who is using it, and plain-language operating
notes (staff changes, export/backup, alerts, costs, safe shutdown).
Not code in a folder.

**Free-tier walls, stated now:** Firebase Spark = Auth + Firestore +
Hosting + Analytics; no Cloud Functions, no Cloud Storage (paid Blaze). Firestore free
quotas (50k reads/day, 20k writes/day, 1 GiB) pause serving when hit.
Private-repo GitHub Actions includes 2,000 minutes/month. If your app
outgrows these, we decide the upgrade explicitly — nothing silently starts
costing money.

---

## Rules for the agent sending this card

- Before the card: check existing credentials/access and try the routes
  you have (API, connector, CLI, browser console, CI). Already-authorized
  work and anything doable with existing access is executed without
  asking confirmation — never carded. The card is only the irreducible
  residue, each step with its exhausted routes and concrete blockers.
- Send it **before** generating code, once, complete. One clear ask at a
  time afterwards; never make the user guess where a setting lives.
- The secret warning ("do not paste it here") rides in the **same message**
  that asks for the secret, with the exact secret name and destination.
- If a secret arrives in chat anyway: do not read it, delete the upload,
  tell the user to revoke/rotate and generate a fresh one straight into
  the destination.
- Verify each human step by using its result (push works, CI green, API
  responds), never by asking the user to show you a secret.
- Run `templates/flutter-firebase/PREFLIGHT.md` before the first deploy;
  the card prevents surprises, preflight catches what slipped through.

## Verifiable contract (gate-enforced)

Every step asked of the owner is recorded in `.severino/human-steps.json`
(`{"steps": [...]}`) or `evidence.humanSteps`, validated fail-closed by
template `tool/human_steps_gate.mjs` in `severino_gate.mjs`. Each step:
`id`, `act` (only `secret_paste|authenticate|approve_spend|
approve_publication|speak_for_owner|product_decision` — anything else
is doable work dumped on the owner), `authorization:
{alreadyAuthorized: false, gap}` (already authorized = execute, never
ask confirmation; `gap` states what prior authorization does not
cover), `attempts: {existingAccessChecked: true,
doableWithExistingAccess: false, routesTried: [{route:
api|connector|cli|browser_console|ci|existing_credential, blocker}]}`
(concrete blocker per route; no attempt recorded or vague blocker
fails), `whyIrreducible`,
`destinationUrl` (exact https destination), one-line `instruction`
(<=160 chars), `surfacePrepared: {preparedBeforeAsk: true, fieldNamed,
directLink = destinationUrl}`, `presentation: {mode:
assisted_prepared|secure_capture|manual_link, assistedSurfacePossible,
takeoverOnlyForAct (required true for assisted secret/auth),
linkInMessage naming the prepared assisted surface (required when
assisted: every message mentioning the assisted browser carries the
card/link that opens it in that same message; the destination URL
alone is the manual path and fails),
manualFallbackDeclared (required for manual_link)}`, `status:
pending|done`, and on `done` either `resumedWithoutNewOrder: true` or a
declared blocker. Confirmation ask for authorized/existing-access-doable work, unattempted ask, missing surface, manual_link presented as primary
while an assisted surface is possible, vague destination, or waiting
for a new order fails the gate
and the Judge autonomy items. Owner having to order doable work, an
unprepared ask, or stopping without a blocker are burden escapes in
the escape ledger (`owner_ordered_doable_steps`,
`human_step_surface_not_prepared`, `waiting_for_order`).
