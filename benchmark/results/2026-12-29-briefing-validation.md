# Briefing validation — what entered, what did not (2026-12-29)

External AI-briefing items treated as candidates, not lessons. Each
was checked against the current canon/gates; only measurable holes
became executable. No new skill, no prose-only rule, no project or
client named. Synthetic mutants stay out of the escape ledger — no
owner-found product escape occurred here.

## 1. Correctness vs quality/convention — VALIDATED, gate added

Claim: on underspecified senior tasks, functional correctness and
quality/convention adherence diverge sharply, and hints lift
correctness far more than quality. Current state before: CI ran
`flutter analyze` + `flutter test`, Reviewer owned simplicity, Judge
had no code-quality item, and nothing checked format, lint-config
integrity, or blanket suppression. A green test suite could ship
convention rot with no separate verdict — the exact divergence.
Now `quality_convention` in `tool/agent_boundary_gate.mjs` (template):
lint include intact, no blanket `ignore_for_file`, analyze + format
check required in build/deploy workflows; template workflows run
`dart format --set-exit-if-changed`. Reviewer treats weakened
convention as request-changes. Seeded mutants (lint removed, blanket
ignore, format/analyze dropped) fail; specific-code suppression
passes.

## 2. Managed agent harness on customer compute — REJECTED

A managed harness executing in the customer's cloud under their IAM
does not change any Severino design decision today: prompts are
already model-agnostic, state lives in files, deploy is CI with
declared secrets. Preview pricing must not anchor architecture.
Revisit only if a delivery actually needs that execution model;
nothing executable to add now.

## 3. Sandbox breach / secrets in agent environment — VALIDATED, gate added

Claim: a secret inside an agent sandbox is a secret on a third-party
machine. Current state before: secrets never in chat/repo, straight
to Actions secrets/vault, least-privilege IAM roles named for the
deploy account — but no machine-checkable declaration of scope, home,
or agent access, so broad scope or permanent production access from
the agent environment passed silently. Now `credential_scope`:
every workflow secret declared by name in `.severino/credentials.json`
with least-privilege scope and home (`ci-secret|vault|platform-secret`);
`agentAccess` is `none|ephemeral` only; broad roles (owner/editor/
admin/`*`) fail, narrow product roles (`hosting-admin`) pass.
Template ships its own declaration. Seeded mutants fail.

## 4. Hidden desktop module removed — REJECTED

A vendor removing an undocumented module validates no missing
generic boundary: Severino already forbids depending on undeclared
capabilities (conditional modules declare themselves in
`.severino/*.json` and fail closed when absent/mismatched). No
executable addition; recording the rejection so it is not re-litigated
as a lesson.

## 5. January model price/deprecation dates — VALIDATED, gate added

Claim: a major model's price doubles on a set date and older models
leave an API days later. Current state before: no hardcoded model ID
in the templates (checked), but nothing stopped an app pinning one
with no review date, or anchoring cost claims on introductory
pricing. Now `model_pin_review`: hardcoded model IDs in `lib/`,
`web/`, `tool/` require `.severino/model-pins.json` with `reviewBy`
(not past, ≤180 days) and `priceBasis` standard/free-tier/owner-key;
introductory/preview basis fails. Seeded mutants (undeclared,
expired, distant, intro-priced) fail.

## Limits

Static shapes only: credential scope is declared, not verified
against the provider console; model-ID detection covers known ID
families in code dirs, not IDs assembled at runtime or stored in a
database (those still need the pin declaration by discipline);
format/analyze presence in workflow text is not proof the step ran
green — CI/prepush execution is. Judge rubric unchanged: quality is
a gate verdict, not new points, so totals stay comparable.
