# Severino v0.2.0 — 2026-12-26

First release since v0.1.0 (2026-12-12), published by explicit owner
revocation of the release bar. The owner said on 2026-12-26, in
response to a proposal naming the three failures: "Revogo a régua para
esta release, com as falhas nas notas" (I revoke the bar for this
release, with the failures in the notes). The bar stays in force for
the next release unless revoked again the same way.

## Measured results — all three release criteria FAIL

1. **Skills pay their context cost: FAIL.** Brief 2 lean: B 65 vs D 72,
   B − D −7, loaded context B 2,000 vs D 8,215 words (inside the
   6,000-word cap). Brief 3: B 91 vs D 87, B − D +4 at +12,902 context
   words, cap exceeded. Evolution brief: B − D +16 at +12,811 words,
   cap exceeded. No leg pays.
2. **End-to-end win (≥2 of 3 briefs incl. personal data, no hard
   fail): FAIL.** Official 0 in every condition of every decidable
   round, 0 of 3 briefs won, n < 3. Replicas ready, not run. Recovery
   delivery proven 2026-12-26; reset-link use blocked by credential
   redaction, password change unproven.
3. **Repeated escapes ≤20% with zero repeated hard-fail: FAIL.**
   Last 20 escapes: repeated-for-gate 45.0% (9/20),
   repeated-for-owner 45.0% (9/20), 2 repeated hard-fails
   (`benchmark/escapes.json`, 35 entries).

## What ships, counted on disk

- 9 agents, 8 skills (9 generic procedural skills retired 2026-12-25
  under a pre-registered trigger — breaking for by-name invocation),
  Severino Lite plugin 0.2.0 (skills-only; local-clone install proven,
  logged-in skill execution and marketplace distribution not proven).
- Executable fail-closed gates: 12 non-test template tools, 10 non-test
  root tools; `npm run check` chains context budget, agent lint, escape
  ledger, plugin check, tests, UX eval (12 cases), trigger eval
  (64 structural cases; model mode blocked by provider 429).
- Flutter + Firebase Spark + GitHub Actions template, completeness
  matrix, atomic Judge with derived scoring, escape ledger, mutation
  rounds 2026-12-26 (47 mutants, 39 survived prior gates, each now an
  executable regression; synthetic mutants never enter the ledger).
- Not stranger-proven; "one sentence in, working software out" is the
  goal, not a measured result.
