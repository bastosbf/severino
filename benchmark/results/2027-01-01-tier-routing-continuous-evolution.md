# Tier routing + continuous evolution (2027-01-01, owner approved, no release)

Owner asked, given round-3 data: what changes, and make Severino
evolution continuous. Reading validated: S-tier simple tasks, no
prose bought score (S/D equal-or-below A, +43-88% tokens); product
briefs, boundaries bought +38-49% completeness (official 0-0).
Conclusion is routing, not retirement: spend context where it pays.

## What changes today (executable, not prose)

- `tool/tier_route.mjs`: declared classifier + route gate. Light
  (bugfix/refactor/doc/CLI/library/config, zero boundary signals) =
  index + deterministic gates, `tier-light` load set, <=300 loaded
  words; loading boundary prose on a light task fails. Any signal
  (auth, personalData, deploy, userFacingUx, multiEntity,
  sharedState, migration, secrets, billing, publicRelease) escalates
  one-way to boundary with required load sets per signal; unknown
  kind fails closed to boundary. Seeded mutants: PII declared light,
  deploy without boundary load, light task loading full prose.
- `docs/load-map.json`: `tier-light` set (empty by design) + routing
  rule; existing boundary sets unchanged, caps unchanged.
- `tool/evolution_gate.mjs` + `benchmark/evolution-queue.json` +
  `benchmark/scorecard.json`, wired into `npm run check`: one queue
  candidate -> validating -> gated -> evaluating -> awaiting-owner ->
  published | rejected | blocked; rejected needs reason, blocked
  needs reason + exact unblock, awaiting-owner needs prepared lot,
  gated+ needs evidence. Seeded mutants for each silent-death shape.
- Scorecard: utility per tier never blended, dated metrics (escape
  gate 65.0%/owner 70.0%/1 repeated hard fail as of 2026-12-31;
  light-tier token premium as of 2027-01-01), components with
  pre-registered promote/retire criteria (phase 3 fires only on
  D >= S at n=3, contradicted at n=1).
- Queue seeded with real open items: this lot (published under owner approval),
  S-tier order resume at 205 (blocked, quota), trigger-model
  (blocked, quota), e2e briefs n>=3 (blocked, H1/recovery/browser),
  phase-3 retirement (evaluating), gate propagation proposal 1
  (awaiting-owner).
- `docs/evolution-loop.md`: states/owners/exit proof, tier routing,
  cadence. Existing briefing/article/audit routines feed the queue;
  no new cron. Experiments resume pre-registered order, 429 hard
  stop. Standing owner approval 2027-01-01: daily evolution loop
  always runs; validated green-check lots publish to main without
  tag/release, no per-lot approval. Tag/release only on criteria or
  explicit waiver; retirement only on pre-registered criterion;
  never spend money.

## What does not change

No gate removed, no skill/agent retired, Judge/UX independence,
release criteria and ledger rates untouched, plugin untouched
(no skill/agent description changed). AGENTS.md stays under cap.
Context cost: light tier drops from ~1,926-3,567 loaded words
(D/S conditions) to index-only <=300; boundary tier unchanged.

## Publication

Owner approved 2027-01-01, including standing daily-loop approval
above. Published to main without tag/release; commit in sync record.
