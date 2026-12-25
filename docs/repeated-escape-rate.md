# Repeated-Escape Rate

Severino's claim is that it learns: an escaped defect becomes a gate,
regression, matrix cell, or eval case so the same failure shape cannot ship
again. A **novel** escape is the system learning. A **repeated** escape —
same class, after the defense already existed — is the system not learning,
with the owner paying as QA. This metric measures that directly; total
escape count alone cannot (it falls when we ship less, and rises when the
Judge gets stricter).

## Operational definition

- **Escape:** a defect the owner/user/Judge finds after a delivery was
  declared ready/handed over, that the process should have caught
  (`docs/product-judge.md`). Owner decisions presented before building are
  not escapes.
- **Escape class (`escapeClass`):** the failure shape, named as a slug —
  prefer an existing hard-fail code, gate check, or eval case id
  (`login_flash`, `meta_copy`, `escape_without_regression`); coin a new
  slug only for a genuinely new shape. `causeClass` (why it escaped) is a
  separate, coarser axis and does not define repetition.
- **Known class (for the gate):** at the moment the delivery **started**,
  a landed *executable* defense already existed for that class: gate
  check, regression test, or seeded eval case that a machine runs. Prose
  — including a named Judge hard fail with no executable check behind it —
  is **not** a defense; if only prose existed, the escape is novel for the
  gate and the fix is to make it executable.
- **Two rates, always both:**
  - **Repeated-for-gate:** `priorGate` names that executable defense;
    `priorGate: null` = novel for the gate. This is the release criterion.
  - **Repeated-for-owner:** `ownerNamedBefore: true` — the owner had
    already named this failure class in any form, gate or not. This
    measures whether the owner is still QA for the same error; a class
    can be novel-for-gate and repeated-for-owner, and that divergence is
    the signal, not a contradiction.
- **Rate:** `repeated escapes / total escapes` over the window, always
  reported with both counts. A rate without its n is not evidence.

**Burden escapes** count in the same ledger/rates:
`owner_ordered_doable_steps` (owner had to order doable work),
`human_step_surface_not_prepared` (human step asked without the guided
surface prepared), `waiting_for_order` (stopped after a human act or
before doable work, no declared blocker). Autonomy failure is an
escape, not a preference; the human-step contract and Judge autonomy
items are its executable defense (`docs/human-steps-card.md`).

Classification is made at escape closure by the Judge/retro, not by the
builder, and `priorGate` must name a defense that predates the delivery —
a regression added in the fix change makes the *next* one repeated, not
this one.

## Where it is measured

1. **Per delivery:** `judge.escapedDefects[]` in `.severino/evidence.json`
   carries `escapeClass` + `priorGate` beside `severity`, `journey`,
   `causeClass`, `regressionTest`. The template gate
   (`tool/severino_gate.mjs`) fails evidence missing them — unmeasured is
   not a state the rate can be computed from later.
2. **Per retro:** `docs/retro-specs/` entries state the class and whether
   it was repeated; a repeated class is the strongest admission signal a
   retro can carry.
3. **Aggregate — the ledger:** `benchmark/escapes.json` is the versioned
   record (id, date, class, severity, foundBy, priorGate,
   ownerNamedBefore, both repeated flags, regressionTest, status), and
   `tool/escape_ledger.mjs` — wired into `npm run check`, fail-closed on
   unclassified entries, inconsistent flags, or ghost regression files —
   computes both rates over the rolling window of the **last 20 escapes**.
   Classification happens at escape closure by Judge/retro, generically:
   failure-shape slugs only, never project/client/domain detail. Evidence
   JSON and retro specs feed the ledger; the ledger is the source the
   release criterion is computed from.

## Release criterion

Third release criterion, beside skills paying their context cost and the
end-to-end eval win (`benchmark/e2e/README.md`):

- **Repeated-for-gate rate ≤ 20%** over the window, **and zero repeated
  escapes of a hard-fail class** (a class with a Judge hard fail or gate
  check escaping again means the defense is decorative, whatever the rate).
- **Minimum n:** fewer than 10 escapes in the window = *insufficient data*,
  not a pass. Release then needs more measured deliveries or an explicit
  owner waiver recorded with the counts.
- Rationale for 20%: novel escapes are expected while the system explores;
  more than 1 in 5 escapes being a known class means defenses are being
  written but not holding — exactly the failure this metric exists to catch.
  The threshold tightens only with data, never loosens to fit a release.

## Pre-registered experiment: author-agent-skill + agent_lint

Registered 2026-12-21, before results. **Hypothesis:** prompt-authoring
defects (trigger misfires, duplicated/drifting prose, cap creep, catalog
drift, trigger without test cases) are a recurring escape class that prose
review does not hold; an on-demand authoring skill plus a fail-closed lint
(`tool/agent_lint.mjs`, CI) converts them from repeated escapes into
pre-merge failures, at zero always-loaded context cost (skill loads only
when authoring agents/skills; lint is code, not context).

- **Primary measure:** escapes of class `prompt_authoring_*` (trigger,
  duplication, cap, catalog) in deliveries/authoring changes after landing,
  classified per the definition above; these classes are known from
  2026-12-21, so any recurrence counts as repeated.
- **Secondary:** lint catches per authoring change (true positives vs
  false positives requiring allowlist/exception edits), authoring-change
  word delta, trigger-case coverage (must stay 100% — lint-enforced).
- **Window:** first 10 authoring changes or 60 days, whichever ends later.
- **Success:** zero repeated `prompt_authoring_*` escapes in the window and
  ≥1 true-positive lint catch that prose review had previously missed
  (the landing change itself already caught one duplicated paragraph and
  two catalog drifts — recorded as baseline, not as the result).
- **Kill criterion:** delete the skill (keep or drop the lint on its own
  evidence) if any of: (a) a repeated `prompt_authoring_*` escape occurs
  despite skill+lint — the defense does not hold, redesign instead of
  adding prose; (b) zero lint catches and zero escapes in the window while
  the skill was loaded ≥3 times — it is context cost without observed
  value, demote to a doc pointer; (c) false positives force >2
  allowlist/exception additions — the lint is taxing authoring, narrow or
  remove the offending check. Deletion is the default outcome of a failed
  experiment, per "skills are hypotheses" (`AGENTS.md`).
