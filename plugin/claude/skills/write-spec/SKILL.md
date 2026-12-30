---
name: write-spec
description: Critique the idea first (journeys, discoverability, inverse flows, day-one, completeness matrix), then turn it into SPEC.md, a JSON acceptance checklist, and .severino/completeness.json. Use at project start or for a new feature.
---

# Write Spec

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

This skill is a boundary, not a procedure: product critique + completeness
matrix. Spec format and question style are the agent's call.

## Boundaries
- Criteria are observable behavior, never implementation ("uses Firestore") or unverifiable adjectives ("fast", "intuitive"). Acceptance checklist JSON, all items start failing, every primary journey gets a criterion in user words.
- Flag paid-tier needs in the spec, with a free alternative or reduced scope. v1 is the smallest complete core product; the rest is explicit non-goals. Deferring obvious category behavior is a completeness failure, not lean scope.
- Never spec only the flow the brief named: briefs describe how data gets in; users come to see the main thing. If "where do I see X?" needs a prerequisite, add the direct browse path.
- Product Critique gate before Architect/Implementer: primary journeys ranked in user words; every core entity reachable in <=2 taps from home, no prerequisites; inverse flows specced or rejected with reason; day-one/empty-state + seed plan; success metric named (the number that tells the owner it is working, and where they will see it — Analytics by default) with 3–5 intentional events max; assumptions listed with owners; business snapshot + actors/pains (vague brief never becomes spec without them); ambiguities classified ask (changes scope/cost/risk) / decide-and-record (reversible, clear market default) / non-goal with reason; best-of-market check — incorporate, adapt, or reject with reason. Day-2 check: forgotten password, staff leaving, export/backup, audit, alerts, cost wall, safe shutdown — each specced as observable behavior or explicitly non-goal with reason (scaled to actors/PII).
- Diagnosis/design lines before effort, gate-enforced in the matrix `diagnosis`: problem sentence, constraint that changes design, unknowns classified ask (with owner)/decide/non-goal, at least one decision with rejected alternative, reason, reversibility. Hints buy correctness, not quality — underspecification recorded beats underspecification discovered mid-build.
- Completeness matrix is mandatory (`docs/completeness-matrix.md`): entity x actor x action x state x evidence; each cell `included`/`non-goal`/`later` with evidence or reason+risk, validated by the gate. Cover identity/dedup/merge, CRUD/search/filter/sort/detail/history, import/export/share/print, notifications, permissions, empty/loading/error/offline/no-permission/duplicate/conflict, onboarding, profile/admin/recovery, analytics, integration delivery end to end with provider limits/cost.
- Answer critique questions yourself first; only survivors go to the owner, batched, each with a recommended default. Never ask what market convention or the brief already answers.

## Done when
Owner approves (or explicitly delegates) after hearing critique findings first; every criterion testable by a person or a test; matrix cells all classified with evidence or reason+risk.
