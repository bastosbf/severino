# Continuous evolution loop

Severino evolves from evidence, not accumulation. Every learning
candidate — owner escape, briefing item, article, audit proposal,
experiment result — enters one queue and leaves with a recorded
verdict. Gate: `tool/evolution_gate.mjs` over
`benchmark/evolution-queue.json` + `benchmark/scorecard.json`.

## Queue

`candidate -> validating -> gated -> evaluating -> awaiting-owner ->
published | rejected | blocked`

| State | Owner of next step | Exit proof |
|---|---|---|
| candidate | agent | validated against current state; duplicate named |
| validating | agent | buraco real or rejection reason |
| gated | agent | executable gate + seeded mutant dead, check green |
| evaluating | agent | eval at the right tier (below), quota-aware |
| awaiting-owner | owner | only decisions outside standing approval (release, retirement, spend) |
| published | agent | commit + head confirmed, ledger/scorecard updated |
| rejected | — | reason recorded; never silent death |
| blocked | named actor | reason + exact unblock act; resumes unordered |

## Tier routing (what the S-tier data changed)

Round 3 (2027-01-01): on simple tasks no prose bought score; on
product briefs boundaries bought +38-49% completeness. So load by
tier (`tool/tier_route.mjs`, load sets in `docs/load-map.json`):

- **Light** (bugfix/refactor/doc/CLI/local, no boundary signal):
  index + deterministic gates, `tier-light` set, <=300 loaded words.
  Loading full prose here fails the gate — that spend is measured waste.
- **Boundary** (auth, personal data, deploy, user-facing UX,
  multi-entity, shared state, migration, secrets, billing, public
  release): full boundary load per signal, Judge, smoke. Escalation
  is automatic and one-way; security never routes light; unknown
  kind fails closed to boundary.

## Cadence, quota-aware

Existing routines feed the queue — daily briefing and article,
Mon/Wed/Fri audit, owner escapes as they happen. No new cron: queue
items advance on those runs. Standing owner approval (2027-01-01): the daily evolution loop always runs and validated lots with a green check publish to main without tag/release, no per-lot approval. Limits: tag/release only on release criteria or explicit owner waiver; component retirement only on its pre-registered criterion; never spend money. Experiments resume
their pre-registered order where they stopped (next: S-tier run 205),
hard stop on first 429, no retry, no mid-round model switch.
Trigger-model eval shares the same quota discipline. Product e2e
(n>=3 briefs) waits on its named unblocks in the queue.

## Scorecard

`benchmark/scorecard.json`: utility per tier (never blended),
tokens/time per task, escape rates gate/owner, burden, repeated
hard fails — each number dated. Components (skills, agent prose,
gates/template/Judge) carry pre-registered promote/retire criteria;
phase-3 retirement fires only on its criterion, not on opinion.
