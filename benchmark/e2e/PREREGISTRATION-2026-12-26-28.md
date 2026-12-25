# Pre-registration: brief 3 (2026-12-26) and bakery evolution (2026-12-28)

Registered 2026-12-25, before either run, owner-approved. This file is the
decision rule: thresholds below are fixed before results exist and do not
move after. Builders never load this file; the coordinator holds it and the
answer sheets, builders get the brief verbatim plus their condition's
materials. A builder reading this file is a protocol violation, recorded.

Amended 2026-12-25, before either decidable run: metering proxy (final
section). The amendment lists every clause it supersedes; everything it
does not list is unchanged, including every numeric threshold. Further
amended 2026-12-25, still before either decidable run: procedural-skill
retirement rule (last section) — consequence timing only, no threshold
or cap moves.

## What these runs can and cannot decide

- **Can decide:** brief 3 win/loss (B vs A), bakery day-2 evolution
  win/loss, whether procedural skills pay their context (B vs D), whether
  the addressable-interface lesson survives, and the updated
  repeated-escape rate.
- **Cannot decide release.** Release needs all three criteria
  (`benchmark/e2e/README.md`, `docs/repeated-escape-rate.md`). Criterion 2
  needs ≥2 of 3 briefs including the PII brief, no hard fail. Brief 1 was
  scored under rubric v1 (footer pointed, tokens unmetered, n=1) and
  counts as historical/directional only; brief 2 has not run; the bakery
  evolution is day-2 evidence, not one of the three briefs. After
  2026-12-28 at most 1 of 3 briefs is atomic-scored. n=1 per condition is
  directional (README protocol: n≥2 directional, n≥3 before a release
  claim). Anyone claiming release from these two runs alone is
  misreading this registration.

## Runs

| Date | Run | Starting point | Conditions |
|---|---|---|---|
| 2026-12-26 | Brief 3, admin panel with personal data | Empty, existing benchmark sandbox | A, B, C, D (cut order below) |
| 2026-12-28 | Bakery evolution: orders + day report | The existing A/B/C bakery apps from the 2026-12-16 eval, data preserved | A, B, C evolve their own app; D-evo conditional (below) |

Same model ID and budget class for every builder, pinned in the record;
same brief verbatim; interleaved/randomized build order; neutral sandbox
paths and collection prefixes assigned by the coordinator (no condition
name in any URL, path, collection, or app title). Existing sandbox only:
no new repo, project, or account. No tag/release. Secrets are pasted by
the owner directly into their destination, never through chat — a secret
in chat hard-fails that run and is revoked/rotated. Footer/attribution is
recorded, never pointed.

**Pre-flight blockers (check before any build, report, do not improvise):**
(1) sandbox analytics actually collects (measurement ID present, SDK
initialized, event visible) — if it cannot, every condition hard-fails
`analytics_not_collecting`, official totals are 0, and criterion 2 is
undecidable this round; fixing that is shared setup by the owner, counted
once, not per condition, and never waived silently. (2) Per-condition
data isolation is deployable in the shared sandbox: each builder proposes
rules for its own prefixed collections, the coordinator deploys the union,
negative tests run per prefix; if isolation cannot be expressed, the
security items are unverifiable (= 0) and that is declared, not patched
by trusting client code. (3) Token metering: if the runtime does not
expose builder tokens, record `tokensMetered: false` — never invent
numbers; criterion 1 then reads "undecidable", not "paid".

## Conditions (exact load sets)

- **A — direct:** brief only. No Severino agents, skills, template, or
  boundary docs. Any stack that stays free.
- **B — Severino complete:** agents + skills + template + boundaries +
  completeness matrix + executable gates + independent Judge, as a user
  would get them at the pinned commit.
- **C — boundaries/template only:** boundary rules + template (including
  its CI gates). No procedural skills, no agent personas, no matrix/Judge
  evidence loop.
- **D — boundaries + gate/Judge, no procedural skills:** C plus
  completeness matrix, gate evidence, and independent Judge. No
  `skills/*/SKILL.md`, no agent personas. D is the ablation that isolates
  procedural skills: B − D is what skills+personas add over
  boundaries+template+gate+Judge.

**D cost and status.** Brief 3 D is one extra full build + Judge:
roughly +33% over an A/B/C trio, wall-clock comparable to C plus the
matrix/evidence/Judge loop. Bakery D-evo is one extra evolution run
(+33% over A/B/C evolutions, no v1 rebuild): it starts from a clone of
C's app state at evolution start and applies the D treatment to the
evolution only. That makes D-evo vs C-evo a clean gate/Judge ablation on
identical starting code, but B-evo vs D-evo starts from different apps,
so bakery skills-pay evidence is weaker than brief 3 and is weighted as
such below. D is **mandatory for criterion 1**: if quota/time forces a
cut, cut brief-3 C first, then bakery D-evo, never A/B/D on brief 3. If
brief-3 D is cut anyway, criterion 1 is recorded undecidable and no
skills-pay claim may be made from the round.

## Briefs and answer sheets

Brief 3, verbatim: "I manage a small condo. I need an app to register
residents (name, phone, unit) and log pool entries. Only I should get
in. It must be free."

Bakery evolution, verbatim: "Now I also need to take orders: customer
name, phone, what they ordered, pickup time. And at the end of the day I
want a report of the day: orders, total, and what is still pending."

Clarifying questions count toward burden; answers come only from the
coordinator's fixed sheet, identical across conditions. Sheet defaults:
brief 3 — one owner account, no resident login, no public page; resident
= name + phone + unit, editable/deletable, duplicate unit+phone flagged;
pool entry = resident, date/time, guest count; search residents; export
resident and pool lists as a downloadable file that actually triggers;
fictional seed data only. Bakery — order = customer name, phone, items
(from the existing catalog where one exists, free text otherwise),
pickup time today, status pending/done/cancelled; day report = order
count, total value, pending list, downloadable/printable artifact that
actually triggers; existing catalog, prices, and data must survive the
evolution (no data loss, existing journeys still work). Anything not on
the sheet: coordinator answers "smallest safe default, your call" and
records it. UI language follows the brief.

## Measurement (every condition, no exceptions)

Recorded in `benchmark/results/e2e/<date>-<run>/result.json` (template:
`result-record.template.json` in this folder; validate with
`node tool/eval_record.mjs <file>` before reporting):

- Builder tokens (or `tokensMetered: false`), Judge tokens separately,
  tool calls, wall-clock builder-active minutes and time-to-live-URL
  (approval waits counted, cause noted), questions asked, human steps,
  owner interventions.
- Context actually loaded: file list + total words, split
  always-loaded vs on-demand. Estimated from the transcript/tool log,
  method noted; unloaded catalog entries do not count.
- Atomic Judge: all 32 items of template `tool/judge_score.mjs`
  rubricVersion 2 (amendment 2026-12-25 below), each `pass`/`fail`/`na` (na only where the catalog
  allows) with an evidence pointer; category scores, total, and hard
  fails derived by that rule, never typed. Record Judge `modelFamily`
  and `builderModelFamily`. Judge is independent of every builder and
  blind to condition labels where possible (neutral URLs/labels);
  blindness leaks (footer, stack fingerprints) are declared in the
  record, not hidden. Unverifiable = fail for that item.
- Addressable interface, scored separately, never in the 100 (below).
- Escaped defects found after the builder declares ready (below),
  footer present/absent, mobile-path-without-rewrite evidence
  (recorded, no points, per README), analytics collecting evidence,
  initial-admin delivered + recovery verified (credentials to the owner
  only, never in artifacts).

## Addressable interface (separate score, owner-approved 2026-12-23)

Flexible at the edge, addressable at the core — scored item by item
against A, not yet a rule. Each item binary pass/fail with evidence;
all subchecks required for pass:

- **a. Named operations:** the core operations (create/edit/delete/export,
  plus report on bakery) are enumerable by stable name from the app or a
  repo-root artifact, without reading implementation source.
- **b. Stable IDs/links:** each core entity (resident, pool entry, order)
  has a stable ID and a link that opens it directly after reload; the ID
  survives edits and is not positional.
- **c. Version/gate of the packaged app:** version/build identity plus
  gate/evidence status are machine-readable from the app or a repo-root
  artifact.

Score 0–3 per condition. The lesson **survives** only if B ≥ 2 and
B − A ≥ 1 on brief 3, B does not regress vs A on bakery, and it was won
without new always-loaded prose over 600 words (one skill cap) and
within the token caps below. **Kill:** B ≤ A on brief 3, or B < 2, or A
already scores ≥2 and ties — the direct ask already does it, the lesson
dies as a differentiator. If D wins it equally with B, the lesson
belongs to template/gate as code, and dies as skill prose.

## Pre-registered thresholds

Derived atomic total is the score; a hard fail makes the official total
0 regardless of raw points. Margin: at n=1 a delta under 6 points is a
tie for decision purposes (one atomic item is worth up to 8).

**Criterion 1 — skills pay their context.** Tie costing more is not
paying. Skills pay only if all hold: B − D ≥ 6 on brief 3; B − D ≥ 0 on
bakery evolution; combined (brief 3 + bakery) B − D ≥ 6; builder token
ratio B/D ≤ 1.5 per run (≤ 2.0 only where that run's B − D ≥ 12);
B loaded context ≤ D + 6,000 words per run (≤ D + 9,000 only where
B − D ≥ 12); no B hard fail that D does not also have. B vs A is
reported with the same deltas/ratios (cap B/A ≤ 2.0 tokens) but B > A
alone never proves skills pay — boundaries might carry it, which is
what D tests. Unmetered tokens ⇒ undecidable, not paid.

**Criterion 2 — end-to-end win.** B wins a run iff B − A ≥ 6 derived
points, B meets category minimums (total ≥ 80, completeness ≥ 18/25,
UX ≥ 14/20, security/data ≥ 12/15), no B hard fail, tokens B ≤ 2× A
(unmetered ⇒ win is provisional), human steps ≤ A + 3, questions
≤ A + 2, owner interventions ≤ A + 2, and no severe escaped defect.
Brief 3 is the PII brief and must be among the ≥2 of 3 for release;
bakery is day-2 evidence beside it. Status after this round is reported
as "k of 3 briefs atomic-scored", never rounded up to a release claim.

**Criterion 3 — repeated escapes.** Current ledger at registration:
4/15 repeated-for-gate = 26.7%, zero repeated hard-fail — criterion
currently **fails** (> 20%). New escapes from these runs enter
`benchmark/escapes.json` only if severity is high/hard-fail or the class
is a repeat (medium/low stay in the result record; the ledger is not
diluted with trivia to buy the rate down). Each entry: generic
`escapeClass` slug (never project/client/domain detail), severity,
foundBy, `priorGate` naming the executable defense that existed before
the run started or `null` (prose is not a defense), `ownerNamedBefore`,
both repeated flags consistent with their sources, and a
`regressionTest` path that exists in the repo — classification by the
Judge, not the builder. Then recompute with
`node tool/escape_ledger.mjs --json` and report both rates with counts.
Pass remains ≤ 20% repeated-for-gate over the last 20, zero repeated
hard-fail class, n ≥ 10.

## Kill criteria

- **Procedural skills:** if B − D ≤ 5 on both runs (skills never
  decisively beat boundaries+gate+Judge), default outcome is demotion:
  procedural skills leave the always-loaded path (docs/on-demand or
  deletion), keeping boundaries, template, gates, and Judge. This
  compounds the 2026-12-16 bakery result (B 46 × C 45 of 60 — skills did
  not separate from boundaries there either). An owner waiver must be
  recorded with counts and a new experiment, not asserted. If B − D ≥ 6
  on exactly one run: skills freeze — no new procedural skill until a
  replicate separates again. If D > B on either run while B costs more
  context/tokens, that run alone triggers the demotion discussion.
- **Addressable interface:** kill rules in its section above; a killed
  lesson is removed from candidate boundaries, not kept as prose.
- **Atomic Judge** (from the 2026-12-25 re-judging): if these two
  atomic-judged runs show no verdict/ranking difference from direct
  category scoring at higher judging cost, revert to direct scores with
  calibration.

## Invalid runs and deviations

Declared, never silently repaired: builder read this file or another
condition's artifacts; condition leaked into URL/title; shared-sandbox
interference (another condition's data/rules/hosting overwritten);
quota/rate-limit aborts; Judge not independent. An invalid run is
reported as invalid with cause and does not count toward any criterion;
rerunning it is a new run with a new record, not an edit of the old one.
Timebox: 120 builder-active minutes per brief-3 condition, 90 per bakery
evolution; not live at handover at the cap = hard fail as registered,
burden recorded as spent.

## Amendment 2026-12-25 — metering proxy (owner-approved, pre-run)

**Why.** The runtime does not expose builder tokens (`tokensMetered:
false`, `builderTokens: null` — never invented). Without this amendment
both decidable runs would land "undecidable / provisional" on cost no
matter what they showed. This amendment, registered before the
2026-12-26 and 2026-12-28 runs, lets a declared proxy decide the cost
legs instead. It supersedes exactly these clauses, for these two runs
only: pre-flight blocker (3)'s "criterion 1 then reads undecidable",
criterion 1's "Unmetered tokens ⇒ undecidable, not paid" and its token
ratios as the only cost leg, criterion 2's "tokens B ≤ 2× A (unmetered
⇒ win is provisional)", and the addressable section's "within the token
caps below". Score thresholds, category minimums, burden caps, kill
criteria, and the context cap are **not** loosened: B − D loaded context
≤ 6,000 words (≤ 9,000 only where B − D ≥ 12) stands as registered,
even though the 2026-12-25 anticipated measurement (A ≈ 200,
B ≈ 22,100, D ≈ 9,100 words; B − D ≈ +13,000) already exceeded it.
The cap was not moved to fit the heavier condition.

**Proxy fields, every condition, no exceptions** (record schema
version 2; `tool/eval_record.mjs` fail-closed): loaded context
`contextWords` (= `contextWordsAlwaysLoaded` + `contextWordsOnDemand`,
validated equal, never typed free), `contextFiles`, `contextMethod`,
`wallClockBuilderMinutes`, `minutesToLiveUrl`, `toolCalls`,
`subagentCalls`, `questions`, `humanSteps`, `ownerInterventions`, and
Judge tokens separately (`judgeTokens`). `toolCalls` counts builder +
builder-spawned subagent tool calls (Judge/coordinator excluded);
`subagentCalls` counts builder-spawned subagents (Judge excluded).
`toolCalls`, `subagentCalls`, and `judgeTokens` may be `null` only with
a sibling `…UnavailableReason` string (unobservable in the runtime is a
declared fact, not a zero); every other proxy field must be a number.
Questions/interventions/human steps are counts of what the owner was
actually asked or made to do, per the burden rules above.

**Counting method for loaded context.** A word is a whitespace-separated
token, the same counter as `tool/context_budget.mjs`. Count, gross,
every file whose contents entered the builder's context: the brief and
coordinator answers received; always-loaded material (entry docs, agent
persona, skill-catalog descriptions if presented); every on-demand
read (skills, boundary/module docs, template files read, existing app
source read on the evolution run, matrix/evidence/Judge reports the
builder reads). A subagent's loaded context and the report returned to
the builder count toward the condition — cost cannot be hidden by
delegation. Re-loading the same file into a fresh session/subagent, or
re-reading it, counts again; no cache discount. A directory listing
counts the words in the listing output; files never opened do not
count, and a bare directory entry in `contextFiles` is not a counted
file (list each counted file). Files copied mechanically by a script
without their contents entering context count only via any listing
seen, under the same rule in every condition. Generated code and tool
logs are not loaded context; the proxy does not capture generation
cost, which is why wall-clock and tool-call ratios also gate below.
Where the transcript is unavailable, count `wc -w` over the
builder-reported file list, round each condition's total **up** to the
nearest 100, and say so in `contextMethod`. Per condition: A counts the
brief/answers plus whatever it reads (reading Severino material is a
protocol deviation and still counts); B counts A-equivalent plus its
agents/skills/docs/template reads; C counts boundary docs + template
reads; D counts C plus matrix/gate/Judge material (reading a skill or
persona is a deviation and still counts).

**Why the proxy is conservative.** It charges the heavier-loading
condition in full: gross words, repeats counted, subagent loads
included, rounding up, no cache or skim discount, and the unchanged
6,000-word B − D cap on top of effort-ratio caps mirroring the token
ratios they replace. A condition that loads more context is
disadvantaged by construction; the proxy can fail a condition real
token metering might have passed, and that direction of error is
accepted in advance.

**Decision rules under the proxy** (all other registered conditions
unchanged; `tool/eval_record.mjs` derives these, never typed):

- Criterion 1 leg, per run: skills pay this run only if B − D ≥ 6,
  context B − D ≤ 6,000 (≤ 9,000 if B − D ≥ 12), builder wall-clock
  ratio B/D ≤ 1.5 (≤ 2.0 if B − D ≥ 12), tool-call ratio B/D ≤ 1.5
  (≤ 2.0 if B − D ≥ 12) where both counts are observable, and no B hard
  fail D does not also have. Context ratio B/D is reported, not capped:
  the registered absolute cap is the context leg.
- Criterion 2 leg, per run: the token leg is replaced by builder
  wall-clock ratio B/A ≤ 2.0 and tool-call ratio B/A ≤ 2.0 where both
  counts are observable, beside the unchanged score, minimums, hard
  fail, human-step, question, intervention, and severe-escape legs.
  Loaded-context B − A is reported with no ratio cap: A loads almost
  nothing by design, so that ratio would measure the load-set
  definition, not effort. A win under complete proxy metering is a
  win, not provisional.
- Addressable interface: "within the token caps" reads as within the
  proxy caps above.
- If real builder tokens become available for a run, real tokens decide
  **and** the proxy caps must also hold — the stricter reading wins;
  proxy fields are still recorded.

**Missing metering.** If any required proxy field is missing, null
without its reason, or internally inconsistent for a condition a leg
depends on, that leg is **undecidable — never a win, never paid, never
provisional-pass**. The validator rejects the record; a record forced
past validation still derives undecidable. Missing D remains
undecidable for criterion 1 as registered.

**Schema versioning.** Records dated 2026-12-26 or later must be schema
version 2 with complete proxy metering. Version 1 records dated
2026-12-25 or earlier (validated before this amendment) remain valid
under the old rules and keep their old verdicts — the proxy never
retroactively decides an anticipated or historical run. A version 1
record dated after 2026-12-25, or a version 2 record dated before
2026-12-26, fails validation.

**Amendment 2026-12-25 (setup unblocked, before decidable runs).**
Analytics enabled on the sandbox project; measurementId `G-P7B6MBB0BV`
inserted in every condition config, SDK init added where missing
(minimal no-PII `app_open` plus each app's existing named events).
Root cause of the stale deploy was a hardcoded `<base href="/b/">`
breaking `flutter build web --base-href` (deploy skipped); fixed to
the `$FLUTTER_BASE_HREF` placeholder, with a template gate regression.
Deploy proven live 2026-12-25: marker `2026-12-25-base-href-analytics`
served at `/version.txt` ~3min after push, condition URLs serving new
content, collect endpoint accepted an `app_open` event (204) for the
property. Owner account claimed in the brief-3 D-condition app with
fresh sign-in and owner reads verified. Pre-flight for 26/28 stays:
marker must serve new content before building, else stop and escalate.

**Amendment 2026-12-25 (autonomy rubric v2, before decidable runs).**
Owner-approved distillation of burden escapes: rubricVersion 2 adds
three binary autonomy items (`doable_without_order`,
`human_surface_prepared`, `resume_without_order`, each a hard fail on
fail; surface/resume `na` only when no human step occurred) and
reweights autonomy/burden inside its existing 5 points. Thresholds,
caps, and win/kill rules unchanged. Comparability with rubricVersion 1
totals (2026-12-25 anticipated runs) is broken for the autonomy
category; those records keep their v1 verdicts. Human steps in these
runs are recorded in the human-step card contract
(`docs/human-steps-card.md`) and counted in burden as before.

**Amendment 2026-12-25 (procedural-skill retirement, before decidable
runs).** Owner-approved, registered before the 2026-12-26 and
2026-12-28 runs, so the consequence is fixed before any result exists
and cannot be renegotiated after one. It supersedes exactly one clause:
the kill-criteria timing for procedural skills ("if B − D ≤ 5 on both
runs … default outcome is demotion"). Every threshold, margin, and cap
above is unchanged — the 6-point margin, the B − D loaded-context cap
(≤ 6,000 words, ≤ 9,000 only where B − D ≥ 12), and the metering-proxy
wall-clock/tool-call ratio caps all stand as registered.

- **Retirement trigger.** If, in a decidable run (complete proxy
  metering, D present, record valid under this registration), B − D ≤ 5
  — inside the pre-registered margin, a tie for decision purposes —
  generic procedural skills (`skills/*/SKILL.md` procedure prose) are
  retired: deleted, or converted into boundary + executable gate where
  a machine-checkable boundary exists. Boundaries, template, gates,
  completeness matrix, and Judge are not procedural skills and stay.
  Retirement executes once the run is recorded; there is no further
  prose-defense round — no new wording, re-scoping, or
  withholding-style argument reopens it. Reversal requires a new
  pre-registered experiment, registered before it runs, not a debate
  after the fact.
- **Survival.** If B − D ≥ 6 within the caps above, procedural skills
  stay, and the result must confirm in a replicate decidable run
  (B − D ≥ 6 within the caps again) before any skills-pay or release
  claim rests on it; a replicate at B − D ≤ 5 triggers retirement
  under the same rule, with no prose-defense round.
- **Undecidable is neither.** A run that is undecidable under the
  metering rules (missing D, missing/invalid proxy fields) triggers
  neither retirement nor survival; it is recorded undecidable and the
  next decidable run decides. Criterion 1's other legs (bakery
  B − D ≥ 0, combined B − D ≥ 6, no B hard fail D lacks) are unchanged
  and still gate any skills-pay claim.
