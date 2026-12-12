# Flow critique — 2026-12-12 (BeerMeUp run)

Honest staff-level critique of Severino's own flow, based on one real
end-to-end run: BeerMeUp, built and deployed in a single day. Evidence from
`docs/lessons-2026-12-12.md`, `benchmark/results/`, and the live app. Written
because the owner asked the right questions: are we testing and delivering
something good? Is it all free? Is the AI discovering/configuring everything
it can, asking only for credentials? Are we ready to release this for others?

Short answers: delivering, yes; testing, only after being told to. Free, yes,
with walls that will bite. Autonomy, partial — the AI configured a lot alone
but discovered several constraints by failing into them. Release: **not yet**.

## 1. What actually worked end-to-end

The full chain ran, once, for real:

| Stage | Evidence |
|---|---|
| Idea → spec | Owner pivoted mid-run ("beer prices only, any place, pre-registered catalog"); spec/architecture/11 acceptance criteria rewritten and kept in `examples/market-prices/` |
| Spec → code | Flutter app (auth, places by radius, barcode scan + manual entry, price records, daily-median chart, admin approval + catalog) generated without a local Flutter SDK |
| Code → private repo | `bastosbf/beermeup`, app at root, pushed via GitHub integration |
| Repo → Firebase Spark | Project `beermeup-4b086`, Auth (email/password), Firestore `southamerica-east1`, web app registered, public config committed |
| CI deploy | GitHub Actions → analyze/test/build web → Hosting + rules/indexes. Run 4 fully green after three instructive failures |
| Live URL | https://beermeup-4b086.web.app returns 200, pt-BR login loads; anonymous Firestore read returns `PERMISSION_DENIED` (production rules replaced test mode) |
| Admin account | Created, promoted via `admins/{uid}`, credentials delivered to owner; now a rule in `AGENTS.md` |
| Seeded real data | 10 real Petrópolis markets searched, geocoded, inserted and approved — app was not handed over empty |
| Functional E2E | API-level: admin login, catalog write, 4 price records, daily median computed (R$ 8.99), anonymous and non-admin writes denied (403). UI-level: login, place search, manual barcode → beer page with prices + chart, admin screen |

That is a real result, not a demo: a stranger could open the URL, register,
and record a beer price today. The "deliverable = live URL" rule is the
single best decision in the project; it forced every other stage to be real.

## 2. Where humans were still the bottleneck

Every stall in the run was a human step. Counted, the owner had to:

1. Create the private GitHub repo (integration cannot create repos).
2. Select the repo in the GitHub App installation.
3. Generate the Firebase service-account key and paste it into GitHub
   Actions secrets — after first uploading it to chat by mistake (see §4).
4. Enable Firebase Auth (email/password) in the console.
5. Create the Firestore database.
6. Register the Firebase web app.
7. Grant five IAM roles to the deploy service account, discovered one
   failure at a time: Firebase Hosting Admin, Firebase Rules Admin, Cloud
   Datastore Index Admin, Service Usage Consumer (plus Authentication Admin
   earlier).
8. Approve 2FA prompts during browser-assisted console work.
9. Create `.github/workflows/deploy-live.yml` via the web editor
   (integration cannot push workflow files, 403).
10. Enter the admin login in a secure card so the E2E test could sign in.

Plus the decisions that are legitimately his: product pivots, approving
pushes, choosing routes.

**Inherent** (account ownership, consent, security — no agent should bypass):
repo creation on his account, secret generation and placement, 2FA, billing
consent if Blaze were ever needed, final approval of anything public.
Roughly steps 1, 3, 8 and the decisions.

**Accidental** (our ordering/discovery failures): steps 4–7 and 9–10 were
only "human" because we reached them late and one at a time. The IAM roles
were discovered through three failed deploys instead of a preflight. The
workflow-file limit was discovered mid-push. The E2E login card appeared
because the test account flow wasn't planned before testing started. A
stranger following Severino today would hit the same sequence of surprises;
the owner tolerated it because he was co-building the system. That tolerance
does not transfer to release users.

The fix is not fewer human steps — it is **one consolidated human-steps
card at the start**: everything only the owner can do, in order, with direct
links, presented before the first line of code, with browser-assisted as the
default offer rather than a fallback discovered after a failure.

## 3. Free-tier audit

Everything used today cost R$ 0: Firebase Spark (Auth, Firestore, Hosting),
GitHub Actions, OpenRouter free models for the benchmark. That part of the
promise is true. The walls, and what happens at each:

- **Firestore Spark quotas** (50k reads/day, 20k writes/day, 1 GiB): fine
  for a community app; a successful app hits the read quota and simply
  stops serving until midnight Pacific. There is no graceful degradation
  story in the template, and no usage alerting guidance.
- **No Cloud Functions, no Cloud Storage on Spark** (Storage left Spark in
  Feb 2026): anything server-side — scheduled jobs, image uploads, push
  triggers — requires Blaze (card on file) or a client-side workaround.
  BeerMeUp's daily median is computed client-side for exactly this reason;
  that is a real architectural constraint users must understand before
  choosing features, not after.
- **GitHub Actions minutes**: free and unlimited on public repos, but apps
  now ship in **private** repos (owner's rule), where free accounts get
  2,000 minutes/month. A Flutter web build is several minutes; ~10 deploys
  a day across a few apps eats the allowance, then CI stops until the month
  resets. The README still says "public repo, so Actions minutes are free"
  — that sentence is now wrong for the actual flow and must be fixed.
- **Free model rate limits**: OpenRouter free models capped at 50
  requests/day and returned 429s mid-benchmark (Gemma cells never ran, loop
  iteration 3 blocked). The benchmark plan must budget cells against quota;
  a user running agents on free models will hit the same wall mid-task,
  with no resume story yet.
- **Firebase project quotas per account** and Spark's one-project-per-app
  pattern: fine for a few apps, friction at dozens.

Verdict: free is real for the target user (personal/community apps), but
"free by default" needs the walls documented per template, with the
upgrade-or-workaround decision made at spec time.

## 4. Autonomy audit

**Discovered/configured alone:** spec and architecture from a two-line pivot;
the whole app code; security rules (deny-by-default, validation, immutability
— verified live); CI workflow content; diagnosis of all three deploy
failures from logs; admin account creation/promotion; searching, geocoding
and seeding real places; API-level E2E; the UX redesign itself.

**Asked or stumbled:**

- **No preflight.** IAM roles, workflow-push limits, and repo-creation
  limits were all discovered by failing. The knowledge now exists in
  `AGENTS.md` prose, but prose is not execution: nothing *runs* a checklist
  before the first deploy. Fix: a preflight step in the Deploy agent —
  verify repo/installation, secret presence (by triggering a no-op CI job,
  never by seeing the value), service-account roles via a dry-run deploy,
  workflow file existence — and report all gaps in one card before building.
- **CI as compiler.** No local Flutter SDK means `flutter analyze` runs only
  in CI: the UX redesign shipped with 3 analyze errors and the loop was
  push → wait → read log → fix. Slow and embarrassing. Fix: local analyze
  via container/remote SDK where available, or at minimum pre-push static
  checks (syntax-level) and a rule that generated code avoids APIs the
  agent cannot verify. Until then, say so honestly in the template docs.
- **E2E login friction.** The tester needed a secure-card login mid-run
  because admin credentials weren't part of the test plan from the start.
  Fix: initial admin account is created during setup (now a rule) and its
  credentials are the tester's input by design.
- **Secret near-miss.** The service-account JSON was uploaded to chat
  despite prior guidance; deleted unread, revoked, regenerated. The
  same-message warning rule came from this. It worked as incident response;
  it should never have been needed. Guidance must live at the moment of
  action, in the same message, every time — now codified, not yet proven
  over multiple runs.
- **Browser-assisted offered late.** Console setup went smoothly once the
  owner authenticated, but the route was proposed after friction, not as
  the default at step 1. Fix: offer both routes (guided self-service /
  browser-assisted) in the first setup message, with the human-steps card.

Net: the AI did the engineering alone and asked mainly for credentials and
account actions — close to the goal. The gap is sequencing: constraints
surfaced serially through failures instead of in one preflight.

## 5. Quality audit

Uncomfortable but clear: **quality gates arrived because the owner
complained, not because the flow produced them.**

- UX shipped default-Material and the owner called it "muito ruim". The UX
  Designer agent, identity, empty states and pt-BR error copy all came
  after. Nothing in the original flow would have caught it.
- Functional E2E ran because the owner asked for an agent that tests
  everything. Before that, "done" meant CI green + URL 200 — which would
  have shipped the "Outro lugar" nameless-place bug and the missing
  cheapest-price highlight that E2E found.
- The benchmark says skills are not yet paying their context cost: S2
  single-shot, skills caused procedure narration (0/11 vs 10–11/11 without);
  after the execution contract, loop mode matched no-skills at +35% tokens.
  n=1 per cell, free-model quota truncated the matrix. Skills currently
  rest on plausibility, not evidence.
- Acceptance criteria exist but `examples/market-prices/acceptance.json`
  still marks all 11 "failing" — the E2E evidence was never written back.
  State-in-files only works if someone updates the files.

What changed: done now means UX sign-off per screen + live E2E per
criterion + initial admin + seeded data + live URL (`AGENTS.md`,
Orchestrator step 6, Tester gate). That definition is one run old. It has
not yet survived a second app built without the owner pushing.

## 6. Release readiness for others

**Verdict: NOT YET — close in spirit, not in packaging.** The flow worked
for its co-author. A stranger has no co-author.

| Item | Status |
|---|---|
| README quickstart a stranger can follow | ❌ Missing. README describes the idea, lists 6 agents (now 8), claims public-repo Actions, says "early design", no quickstart |
| Template compiles green from scratch (clean-room) | ❌ Untested. Template was never scaffolded fresh into a new repo/project by following only its own docs |
| LICENSE | ❌ Missing. No LICENSE file in repo root — legally, nobody may reuse this |
| Contribution guide | ❌ Missing (no CONTRIBUTING.md) |
| Example app acceptance marked with evidence | ❌ All 11 criteria still "failing" despite live E2E |
| Benchmark n≥3 per cell | ❌ n=1, cells lost to 429/quota; directional only |
| Security review of template rules | ⚠️ Partial. Rules verified live on BeerMeUp (anonymous/non-admin denied), but no independent review pass recorded for the template itself |
| Versioning / changelog | ❌ Missing. No tags, no CHANGELOG; agents/skills change in place |
| Human-steps card + preflight | ❌ Knowledge in prose, not an executable checklist |
| Free-tier walls documented | ⚠️ Partial. Spark constraints stated; Actions private-minutes and quota behavior not documented |

## 7. Top 5 changes before release

1. **Clean-room test.** One fresh run — new repo, new Firebase project,
   following only the published docs, ideally by someone who didn't build
   Severino — timed, with every stall logged. This is the release gate;
   everything else is guessing until it passes.
2. **Preflight + one human-steps card.** Deploy agent verifies repo,
   installation, secret-by-use, IAM roles and workflow file up front and
   presents all owner actions once, browser-assisted by default. Kills the
   serial-surprise pattern that dominated today's stalls.
3. **Package the repo for strangers.** LICENSE, README quickstart (8
   agents, private-repo Actions caveat, free-tier walls), CONTRIBUTING,
   version tags + changelog. An afternoon of work; currently the biggest
   gap between "works for us" and "usable by others".
4. **Close the evidence loop.** Mark BeerMeUp acceptance criteria from the
   E2E report, record the template rules security review, and rerun the
   benchmark at n≥3 on a task with headroom (S1/M) within free quota — or
   explicitly ship skills as unproven hypotheses with that label in the
   README.
5. **Shorten the compile loop.** Local/container `flutter analyze` before
   push, or pre-push static checks plus conservative-API rules for
   generated code. CI-as-compiler cost three failed deploys today and will
   cost every user the same.

Do these five and Severino is releasable as an honest alpha: free, opinionated,
evidence-linked about what it does not yet know. Skip the clean-room test and
we would be releasing our own tolerance for friction, not a product.
