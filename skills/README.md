# Skills

Reusable procedural modules (`SKILL.md`) that Severino agents load on demand. Format: trigger description in frontmatter, anti-patterns first, procedure, verification, outputs. A skill is a hypothesis: it must earn its context cost (see `docs/benchmark.md` ablation).

## Core (general software delivery)

| Skill | Used by |
|---|---|
| [explore-repo](explore-repo/SKILL.md) | Architect, Implementer |
| [write-spec](write-spec/SKILL.md) | Spec |
| [plan-tasks](plan-tasks/SKILL.md) | Orchestrator |
| [api-design](api-design/SKILL.md) | Architect |
| [implement-feature](implement-feature/SKILL.md) | Implementer |
| [write-tests](write-tests/SKILL.md) | Tester |
| [debug-failure](debug-failure/SKILL.md) | Implementer, Tester |
| [review-code](review-code/SKILL.md) | Reviewer |
| [security-review](security-review/SKILL.md) | Reviewer |
| [ship-pr](ship-pr/SKILL.md) | Orchestrator |
| [severinify-project](severinify-project/SKILL.md) | Orchestrator |
| [demo-video](demo-video/SKILL.md) | Orchestrator, UX Designer |
| [retro-spec-pr](retro-spec-pr/SKILL.md) | Orchestrator, Judge, Tester |
| [author-agent-skill](author-agent-skill/SKILL.md) | Orchestrator (on demand: creating/editing agents or skills) |

## Free-deploy pack (Flutter + Firebase)

| Skill | Used by |
|---|---|
| [flutter-firebase-setup](flutter-firebase-setup/SKILL.md) | Deploy |
| [firebase-security-rules](firebase-security-rules/SKILL.md) | Deploy, Tester, Reviewer |
| [deploy-flutter-firebase](deploy-flutter-firebase/SKILL.md) | Deploy |
