# Agents and Skills — Catalog (v1)

Design rule: **agents are roles with responsibilities and permissions; skills are procedural knowledge any agent can load.** Keep both model-agnostic so any model or harness can run Severino — and so benchmark data compares models, not prompts.

## Agents (9)

| Agent | Responsibility | Key outputs | Loads skills |
|---|---|---|---|
| **Orchestrator** (tech lead) | Decompose the brief, sequence work, keep state, decide when it is done | Task plan, progress file, final summary | plan-tasks, ship-pr, severinify-project, retro-spec-pr, author-agent-skill |
| **Spec** (product) | Turn the brief into requirements, completeness matrix, and testable acceptance criteria | `SPEC.md`, acceptance checklist (JSON), `.severino/completeness.json` | write-spec |
| **Architect** | Design, interfaces, data model, trade-offs; keep scope minimal | `DESIGN.md`, ADRs when needed | explore-repo, api-design |
| **UX Designer** | Visual identity, screens, states, copy; every screen reviewed before ship | Design notes, presentation-layer code | write-spec |
| **Implementer** | Write code feature by feature, incremental commits | Code + commits | explore-repo, implement-feature, debug-failure |
| **Tester** (QA) | Write and run tests, verify end-to-end as a user would | Test suite, verification report | write-tests, debug-failure |
| **Reviewer** | Independent review: correctness, security, simplicity. Never reviews its own code | Review findings, approve/request-changes | review-code, security-review, firebase-security-rules |
| **Judge** | Independent product/UX verdict; can fail a green checklist; owns escaped-defect log | `.severino/judge.json`, ranked required fixes | write-spec, review-code |
| **Deploy** (release) | Put the app online for free and keep it deployable: Firebase setup, CI, preview + live deploys, verify the live URL | `firebase.json`, GitHub Actions workflows, live URL | flutter-firebase-setup, firebase-security-rules, deploy-flutter-firebase |

Deliberately out of v1: separate frontend/backend implementers and a docs agent. Add them only when real usage proves the need — every extra agent is coordination cost and tokens. Deploy *is* in v1: an app nobody can open does not help anyone.

Each agent definition (`agents/<name>.md`) specifies: mission, inputs, outputs, allowed tools/permissions, skills it may load, handoff format, and stopping criteria.

## Skills (14 core + 3 free-deploy)

Each skill is a folder with `SKILL.md`: trigger description, inputs, procedure, anti-patterns ("never do X" rules first — they outperform example-heavy content), verification steps, and expected outputs.

| Skill | Trigger | Core procedure |
|---|---|---|
| **explore-repo** | Entering an unfamiliar codebase | Map structure, entry points, build/test commands; write a short repo brief |
| **write-spec** | New project or feature brief | Requirements, non-goals, acceptance criteria as a JSON checklist |
| **plan-tasks** | Spec approved | Ordered, independently verifiable tasks; one feature per iteration |
| **api-design** | New interface or module boundary | Contract first, error model, versioning; smallest surface that works |
| **implement-feature** | Task ready | Read spec + checklist, implement incrementally, commit, update progress |
| **write-tests** | Feature implemented or bug found | Unit + integration + one end-to-end path; tests must fail before the fix |
| **debug-failure** | Test/build/runtime failure | Reproduce, isolate, hypothesize, fix root cause, add regression test |
| **review-code** | Diff ready | Correctness, security, simplicity checklist; findings ranked by severity |
| **security-review** | Auth, input handling, secrets, dependencies | Threat checklist: injection, authz, secret handling, unsafe deps |
| **ship-pr** | Review approved | Clean state, descriptive commits, PR summary with verification evidence |
| **severinify-project** | Existing project, or new feature on a Severino app | Intake, audit vs Severino standards, ranked gap report, safe fix slices, live verification; feature loop with same gates |
| **demo-video** | Announce a new project or feature | Persuasive short video: pain → example conversation → app screen → edge/dedup case → resolution; synced narration, no overlapping text, honest preview caption |
| **retro-spec-pr** | App/feature done, owner-found hole, or retroactive audit | Anonymized evidence + cause, batched ambiguity questions, dedup/privacy scan, spec-only landing in Severino (owner direct commit, else PR) with eval plan; never implements |
| **author-agent-skill** | Creating/editing an agent or skill, or a trigger firing wrongly | Trigger first + test cases, caps, one canonical home per paragraph, catalogs wired, `tool/agent_lint.mjs` green, evidence plan or delete |
| **flutter-firebase-setup** | New app on the free path | Firebase project (Spark), FlutterFire config, `firebase.json`, emulators; design inside free quotas |
| **firebase-security-rules** | Any Firestore/Auth feature | Deny-by-default rules, per-user isolation, rules tests in emulator |
| **deploy-flutter-firebase** | App ready to go online | GitHub Actions: analyze + test + build web + deploy Hosting; preview per PR, live on merge; verify URL |

The first 14 are the general core; the last 3 are the free-deploy pack for the Flutter + Firebase template (see `skills/`). Authoring rules are machine-checked: `node tool/agent_lint.mjs` (agent/doc word caps, duplicated paragraphs, trigger test cases in `eval/trigger-cases.json`, catalog drift) runs in CI fail-closed; load `author-agent-skill` on demand when creating or editing an agent/skill.

## How they compose

```
Brief ──▶ Spec + matrix ──▶ Architect ──▶ UX Designer ──▶ Orchestrator (plan)
                                                        │
         Implementer ──▶ Tester (live gate) ──▶ Reviewer ──▶ Judge ──▶ Deploy ──▶ live URL
```

State between agents lives in files (`SPEC.md`, `.severino/completeness.json`, `.severino/judge.json`, `DESIGN.md`, `progress.md`, checklist JSON, git history) — never only in a context window. Judge rubric: `docs/product-judge.md`; matrix contract: `docs/completeness-matrix.md`; template direction: `docs/product-shell-plan.md`. This is what makes Severino resumable by any model, and benchmark runs reproducible.
