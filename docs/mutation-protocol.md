# Mutation protocol — presence checked is not content checked

Loaded on demand. Index line: `AGENTS.md` (escape → regression
boundary). Owner of the round: Tester (`agents/tester.md`). This is a
Tester/Judge protocol, not a skill: generic procedural skills were
retired 2026-12-25, and nothing here is always-loaded prose beyond the
index line.

## What the evidence actually shows (validated 2026-12-26)

Two rounds the same day, ACH-style — generate the bug first, then ask
whether existing gates kill it
(`benchmark/results/2026-12-26-mutation-boot-login.md`,
`benchmark/results/2026-12-26-mutation-round-2.md`): 47 plausible
one-line/block mutants across seven Judge concerns (boot/login,
completeness/lifecycle, data/reference, conversational, copy/UX
mobile, deploy/CI, accounts/roles). **39 survived every pre-existing
gate.** Each survivor became an executable regression in the gate that
already owned the concern; afterwards 47/47 killed, instantiated
baseline clean, `npm run check` green. Both rounds also found a
baseline false-positive in the gate itself (comment named a banned
widget; a build-generated file demanded in source) — mutation audits
the gate, not only the app.

The transferable pattern, repeated in all seven concerns: **presence
was checked, content was not.** The dialog existed but its answer was
ignored; the helper existed but neutralized nothing; the gate step
existed in another job; `isAdmin()` existed without the role
comparison; the deep-link ID was parsed and dropped while a global
`doc(<id>)` conjunction was satisfied by other code.

Generalization check at incorporation time: a new mutant not used in
either round — analytics fully present (measurementId, SDK reference,
event call) with `setAnalyticsCollectionEnabled(false)` — passed the
gate before this protocol landed and fails it now
(`analytics_collection_disabled`, seeded test in
`templates/flutter-firebase/tool/severino_gate.test.mjs`). The pattern
predicts holes outside the shapes it was derived from; that is what
makes it knowledge rather than a list of yesterday's regexes.

## What does not validate — not incorporated

- **39/47 is not a product defect rate.** Mutants were chosen by the
  same author who wrote the gates, aimed at known-weak shapes.
  Survival measures gate style (presence regexes), not how broken
  shipped apps were.
- **Static kills prove shape, not trajectory.** A killed mutant means
  a regex now rejects that diff; boot flash, rendered budgets, and
  delete/undo in the real UI still owe browser proof. Mutation never
  substitutes for the logged-in smoke gate.
- **Shapes do not transfer across stacks.** The regressions are
  Flutter/Firestore/GitHub-Actions shapes. What transfers is the
  authoring rule below and the round itself, re-run per stack.
- **Holes per hour is a weak denominator** at this scale (round 2 said
  so itself). Report survivors/total and classification; do not
  optimize the ratio.
- **No evidence yet that this reduces owner-found escapes.** That
  claim is decidable only in the escape ledger over future deliveries.
  Until then this protocol is bought evidence about gate coverage,
  priced in review time, and it does not move the repeated-escape
  rate — synthetic mutants never enter `benchmark/escapes.json`.
- **No new Judge atomic item.** A "mutation round done" item would
  duplicate the gate, break rubric comparability (rubricVersion bump),
  and reward performing the round over killing survivors. The Judge
  keeps scoring trajectory evidence; the Tester owns the round.

## The protocol

Trigger — run a round when any of these is true:

- a new gate check or Judge concern is added;
- an escape class recurs or a hard-fail escape lands (the concern that
  escaped gets a round, not only a regression for the instance);
- a template concern is touched for the first time in a release cycle.

Round, one concern at a time:

1. **Baseline first.** Instantiate the template/app copy, fill
   placeholders, run the gate. A red baseline is a gate bug: fix it in
   the same change or every verdict after it is noise.
2. **Generate plausible mutants**: one-line/block diffs a competent
   builder could plausibly ship — delete the init, ignore the dialog
   answer, empty the helper's set, move the step to another job,
   hardcode the flag, parse and drop the ID. Implausible mutants buy
   nothing.
3. **Run existing gates per mutant**; count new failures vs baseline.
4. **Classify every survivor**: real hole / equivalent mutant (same
   behavior) / irrelevant (outside the boundary). Classification is
   judgment — record it, do not hide it in the count.
5. **A surviving relevant mutant closes only with an executable
   regression** in the gate that owns the concern, seeded test
   reproducing the exact shape, same change. Prose does not close it —
   same rule as escapes, without entering the escape ledger.
6. **Record the round** in `benchmark/results/` (method, baseline
   finding, killed/survived/classified, browser debt still owed).
   Synthetic mutants are evidence about coverage, never escapes.

## Gate-authoring rule the rounds bought

When writing or reviewing a check, ask what content/effect it proves,
not what presence it detects:

- Bind the check to the value's use, scoped to the window/job/branch
  that must do the job — global conjunctions get satisfied by other
  code (deep-link ID, gate step in another job, second `waiting`).
- Re-derive claimed numbers from the data (`collected` from
  `items.length`); never trust a declared count beside its payload.
- Check the negative shape too: unconditional allow any verb/path,
  collection switched off, result ignored, `onPressed: null` behind a
  visible control.
- A check that cannot distinguish declared intent from behavior needs
  a declaration to bind to (auth model, deterministic-shortcut
  contract) — then fail when behavior contradicts the declaration.
- Heuristic shape checks declare their limit in a comment (literal
  `false` judged, variable not); the unjudgeable remainder belongs to
  live proof, stated as debt, not silently passed.
