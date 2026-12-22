---
name: retro-spec-pr
description: Post-delivery retrospective turning escaped defects/friction into an anonymized generic improvement spec, landed spec-only (direct commit for repo owner/maintainer, spec-only PR otherwise). Use when an owner/Judge/Tester found a hole Severino should have caught, or retroactively on an old project.
---

# Retro Spec PR

> Execution contract: `AGENTS.md`. Detail: `docs/retro-specs/README.md` + `TEMPLATE.md`.

## Boundaries

- **Spec-only. Never implement in the retro change.** Owner/maintainer with write access: direct commit with explicit approval, no PR ceremony/tag/release unless asked. Everyone else: spec-only PR, never self-merge. Permission detected without exposing tokens; ambiguous = ask, default PR.
- **Anonymize before anything leaves the project:** no project/client/person/place/URL/repo/tenant/PII/secret/transcript. Generic shape only: actor, entity, journey, sensitivity, scale band. Unintelligible anonymized = stop and ask; default don't publish.
- **Explicit consent to publish:** show exact spec (or summary + privacy scan) first. Silence/prior approval ≠ consent. Direct commit skips PR, not consent.
- **Fact / inference / opinion separate.** n=1 is n=1; taste never becomes boundary.
- **No duplicates:** search Severino issues/PRs + `docs/retro-specs/` first; add evidence to existing thread instead.
- **No eval, no landing:** name how we'll know it helped (escape class retest, benchmark condition, gate self-test, Judge cell) + context/burden cost. Added context earns its keep or is deleted.
- **Generic about system, opinionated about tools/process:** strip domain nouns; if rule dies, local fix/example. Principle triggered by capability, never domain. Stack prescription stated separately from principle.
- **Admission filter:** score recurrence, error cost, transferability, executability, context+burden cost. Exactly one tier: core boundary / conditional capability module (on-trigger) / template opinion / example only / reject-local.

## Triggers

Owner/user hole after handover, Judge escaped defect, systemic Tester miss, repeated deploy/human-step friction, retroactive audit of old project. Not for: ordinary bug without Severino-system cause, feature request, praise. Say so and stop.

## Procedure

1. **Collect privately:** brief, matrix, Judge verdict/escapes, Tester report, burden, what owner pointed out, earliest stage that could have caught it.
2. **Classify, genericize, score:** escape (severity, journey, cause class), friction, or opportunity. Domain nouns removed, capability trigger named, ≤1 anonymized illustrative example. One spec per failure shape.
3. **Ask ambiguities in one batch:** only owner decisions, plain language, recommended default each. Unanswered: draft locally, don't publish, narrowest enforceable change.
4. **Draft** from `docs/retro-specs/TEMPLATE.md` to `docs/retro-specs/<yyyy-mm-dd>-<slug>.md`: principle + trigger, scores + tier, anonymized evidence, proposed exact files, alternatives (do nothing / delete prose / conditional), non-goals, privacy scan, eval criteria, context cost, rollout/rollback.
5. **Privacy + dedup scan** recorded in commit/PR body.
6. **Land by permission:** owner commit `retro(spec): <generic failure shape>` (spec + index only); third party branch `retro/<slug>` spec-only PR, same title, consent/anonymization/dedup/eval in body. No GitHub access: ready-to-paste spec + title/body, say plainly not landed.
7. **Close locally:** link commit/PR from project notes without private detail; rejected/narrowed recorded, not re-proposed.

## Done when

Defaults/answers recorded, tier assigned, anonymized spec exists, scans recorded, explicit consent, landed spec-only by right route (or blocker + ready artifact), no implementation smuggled in.
