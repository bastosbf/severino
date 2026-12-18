---
name: retro-spec-pr
description: Run a post-delivery retrospective after an app/feature is done (or retroactively on an old project), turn escaped defects and friction into an anonymized, generic improvement spec, ask batched ambiguity questions with defaults, and land it spec-only: direct commit when the user is the Severino repo owner/maintainer with write access, otherwise a spec-only PR. Use when a user/owner found a hole Severino should have caught, a Judge/Tester verdict exposed a systemic gap, or someone asks what Severino should learn from a finished build.
---

# Retro Spec PR

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries

- **Spec-only landing. Never implement the improvement in the retro change.** Route by permission, detected without exposing any token (repo metadata / `gh repo view --json viewerPermission`, git remote + push dry-run, or platform permission API): **owner/maintainer with write access** commits the spec directly with explicit approval, no PR ceremony, no tag/release unless asked; **everyone else** opens a spec-only PR and never self-merges. Ambiguous: ask one question — direct commit or PR? — default PR. Implementation waits for maintainer/owner scope approval either way.
- **Anonymize before anything leaves the project.** No project/client/business name, person, place, URL, repo, tenant, real-data screenshot, PII, secret, token, account id, or verbatim private transcript. Describe the generic shape: actor, entity, journey, data sensitivity, scale band. If anonymization makes the lesson unintelligible, stop and ask; default do not publish.
- **Consent to publish is explicit.** Show the exact spec text (or faithful summary + privacy scan) and ask before any public PR/direct commit. Silence and prior app approval are not consent. Owner direct commit skips the PR, not the consent.
- **Fact, evidence, opinion stay separate.** Label observed fact (artifact type: live journey, test, log class, owner report), inference/cause hypothesis, opinion/preference. n=1 is n=1; never generalize a taste into a boundary.
- **No duplicates.** Search open/closed Severino issues/PRs plus `docs/retro-specs/` for the same failure shape first. Duplicate: add evidence to the existing thread with consent; no competing PR/spec.
- **A lesson without an eval is prose.** Name how we will know it helped — escaped-defect class to retest, benchmark/e2e condition, gate self-test, Judge cell — and its context/burden cost. Skills are hypotheses; added context earns its keep or is deleted.
- **Generic about the system, opinionated about tools/process.** Severino never learns a domain workflow as a universal rule. Strip domain nouns (business type, entity names, local roles): if the rule dies, it is a local fix or illustrative example, not a boundary. What enters is the transferable principle, triggered by a *capability* ("allocates finite capacity", "sends external messages", "imports reference data"), never a domain ("booking apps", "condos", "catalogs"). Severino may still prescribe implementation inside its chosen stack/process (Flutter/Firebase/GitHub Actions, gates, evidence schema) — state principle and prescription separately so each is judged on its own.
- **Admission filter — score before drafting.** Rate recurrence (repeated, or one escape with a clearly recurring shape), error cost (severity, irreversibility, who pays), transferability (app categories/capabilities covered), executability (gate/test/matrix cell/Judge hard-fail vs prose), context+burden cost (always-loaded vs on-trigger words, owner questions added). Land in exactly one tier: **core boundary** (high recurrence/cost/transfer, enforceable, cheap), **conditional capability module** (real only when the capability exists; loaded on trigger, core keeps a one-line pointer), **template/tool opinion** (stack-specific prescription), **example only** (illustrates, never normative), **reject/local** (fix the app, record the decision). Conditional is not a demotion — it keeps a lesson true without taxing every app.

## When it triggers

- After handover: owner/user finds a hole, Judge fails/records an escaped defect, Tester finds a systemic miss, deploy/human-step friction repeats, feature slice completes with a lesson.
- Retroactively: old Severino-built/severinified project, audit, conversation history. Reconstruct from artifacts first; mark reconstructed memory lower-confidence.
- Not for: ordinary bug with no Severino-system cause (fix the app), app feature request, praise with no actionable gap. Say so and stop.

## Procedure

1. **Collect evidence privately.** Brief, spec/matrix, Judge verdict + escapes, Tester report, human steps/burden, what the owner had to point out, earliest stage that could have caught it. Raw material stays in the project; only the anonymized spec travels.
2. **Classify, genericize, score.** Escaped defect (severity, journey, cause: spec omission, matrix gap, UX miss, tester miss, template gap, gate accepted proxy, provider limit, ambiguity not asked), friction/burden, or opportunity. Rewrite with domain nouns removed and capability trigger named; at most one anonymized example, labeled illustrative. Score the five admission axes, assign the tier. Domain-only learning stops here as a local fix. One spec per failure shape; split unrelated learnings.
3. **Ask ambiguities in one batch.** Only decisions the owner must own, plain language, recommended default each: publish anonymized spec? tier (core vs conditional vs template vs example)? scope? acceptable added context/questions? Unanswered default: draft locally, do not publish, narrowest enforceable change.
4. **Draft the spec** from `docs/retro-specs/TEMPLATE.md` into `docs/retro-specs/<yyyy-mm-dd>-<slug>.md`: generic principle + capability trigger, admission scores + tier, anonymized evidence, fact/inference/opinion, escape + cause, proposed change (exact files; principle vs stack prescription separate), alternatives (do nothing / delete prose / conditional instead of core), non-goals, privacy scan, eval with success/failure criteria, context+burden cost, rollout/rollback.
5. **Privacy + dedup scan.** Grep draft for source names/URLs/ids/secrets; search Severino issues/PRs/specs. Record both in the PR body/commit message.
6. **Land by permission route.** Owner/maintainer: commit only the spec file (+ index line if kept), message `retro(spec): <generic failure shape>`, after batch approval; no PR/tag/release unless asked. Third party/fork/no write: branch `retro/<slug>`, spec-only PR titled the same, body with summary, evidence class, consent + anonymization statement, dedup search, eval plan, "spec only — no implementation"; never self-merge. No GitHub access: deliver ready-to-paste spec + title/body, say plainly it was not landed.
7. **Close the loop locally.** Link commit/PR/draft from project notes without copying private detail into Severino. Rejected/narrowed: record the decision so it is not re-proposed.

## Done when

Ambiguities answered or defaults recorded; admission tier assigned; anonymized spec exists; privacy + dedup scans recorded; explicit consent before public PR/commit; landed spec-only by the right route (or blocker + ready artifact); no implementation smuggled in.
