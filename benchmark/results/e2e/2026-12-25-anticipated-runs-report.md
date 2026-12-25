# Anticipated runs 2026-12-25 — brief 3 + bakery evolution

Owner asked to run everything possible on 2026-12-25 instead of
2026-12-26/28. Pre-registration:
`benchmark/e2e/PREREGISTRATION-2026-12-26-28.md`. Records:
`2026-12-25-brief3/result.json`,
`2026-12-25-bakery-evolution/result.json` (both validated by
`tool/eval_record.mjs`, PASS).

## Preflight blockers (declared, not waived)

1. Sandbox has no `measurementId`: analytics cannot collect. Every
   condition hard-fails `analytics_not_collecting`; official totals
   are 0; criterion 2 is undecidable this round. Fixing is shared
   owner setup (create/link GA property), counted once.
2. Deploy pushed to the benchmark sandbox but was **not reflected
   live at judging time** in any condition. Live items fail;
   `core_journey_missing` hard fail everywhere. Judging used local
   code/tests plus live negative checks (brief-3 collections returned
   403 unauthenticated in all three conditions).
3. Builder tokens are not exposed by the runtime
   (`tokensMetered: false`): criterion 1 is undecidable, not paid.
4. No owner account was claimed/delivered: `smoke_signed_in` and
   `admin_recovery_verified` fail everywhere.
5. Judge is the same model family as builders; blindness leaks are
   declared in each record. Condition C (brief 3) and D-evo (bakery)
   were cut per the preregistered cut order.

## Brief 3 (A direct / B complete / D boundaries+gate+Judge)

| | A | B | D |
|---|---:|---:|---:|
| Derived atomic total | 57 | 59 | 61 |
| Official (hard fails) | 0 | 0 | 0 |
| Addressable /3 | 1 | 2 | 2 |
| Context loaded (words) | ~200 | ~22,100 | ~9,100 |
| Questions | 14 | 6 | 8 |

B−A = +2 (tie at n=1, margin 6). B−D = −2. Context delta B−D =
+13,000 words, over the 6,000-word cap. Addressable: named
operations pass in all three; stable-ID direct links fail in all
three; version/gate passes in B and D, fails in A — the lesson's
surviving part belongs to template/gate, not skill prose, and the
kill rule for B≤A on addressable total does not trigger (B 2 > A 1),
but B does not beat D.

## Bakery evolution (A / B / C evolve own apps)

| | A | B | C |
|---|---:|---:|---:|
| Derived atomic total | 40 | 61 | 40 |
| Official (hard fails) | 0 | 0 | 0 |
| Addressable /3 | 0 | 0 | 0 |
| Questions | 5 | 5 | 6 |

B−A = +21 derived, but B does not win the run: hard fails
(analytics, core journey live, home measured, open-rules
unverified, smoke) make the official total 0 and category minimums
unmet. Addressable fails everywhere (partial = fail: order
edit/delete and entity deep links missing in all three).

## Criteria after today

1. **Skills pay context: undecidable** (unmetered tokens, no D-evo),
   with negative directional evidence: B−D = −2 on brief 3 at
   +13,000 context words. The preregistered kill (B−D ≤ 5 on both
   runs) cannot formally trigger without the bakery D leg and token
   metering, but nothing here supports skills paying.
2. **End-to-end win: 0 of 3 briefs countable.** Brief 3 ran but is
   undecidable (preflight blockers + deploy not live). Bakery is
   day-2 evidence only. Brief 1 rerun, brief 2, and replicates did
   not run today — running them into the same blockers would produce
   more undecidable records, not evidence.
3. **Repeated escapes: fail.** Seven escapes entered the ledger
   (one repeated hard-fail class `deploy_claim_not_live`, six new
   high classes). Window of 20: repeated-for-gate 4/20 = 20.0%,
   repeated-for-owner 7/20 = 35.0%, repeated hard-fail = 1.
   Criterion requires ≤20% **and** zero repeated hard-fail.

## Not run / blocked

- Brief 2, brief 1 atomic rerun, replicates n=2/n=3: not run;
  blockers above must clear first (analytics setup, deploy
  reflecting live, token metering) or replicates repeat undecidable
  rounds.
- Trigger eval model mode: harness ready, structural mode passes
  (136 cases); model mode needs an API key in the environment,
  which the connector does not expose, and 272 calls exceed the
  free quota. No score fabricated.
- Template rules in CI / clean-room / plugin skill execution:
  plugin clone was already proven; executing a skill needs the
  owner's logged-in session. Rules proof depends on the sandbox CI
  deploy reflecting, which it did not today.
