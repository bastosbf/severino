# Skills

Specific-knowledge and boundary modules (`SKILL.md`) that Severino agents
load on demand. Format: trigger description in frontmatter, anti-patterns
first, procedure, verification, outputs. A skill is a hypothesis: it must
earn its context cost (see `docs/benchmark.md` ablation). Generic
procedural skills (planning, implementing, exploring, reviewing,
debugging, shipping, generic API/security/test procedure) were retired
2026-12-25 under a pre-registered trigger — a competent agent already
knows that procedure, and its machine-checkable boundaries live in
`AGENTS.md`, `docs/boundaries.md`, and the executable gates. Record:
`docs/archive/skill-retirement-2026-12-25.md`.

## App session (specific knowledge / boundaries)

| Skill | Used by |
|---|---|
| [write-spec](write-spec/SKILL.md) | Spec, UX Designer, Judge |
| [severinify-project](severinify-project/SKILL.md) | Orchestrator |

## Free-deploy pack (Flutter + Firebase)

| Skill | Used by |
|---|---|
| [flutter-firebase-setup](flutter-firebase-setup/SKILL.md) | Deploy |
| [firebase-security-rules](firebase-security-rules/SKILL.md) | Deploy, Tester, Reviewer |
| [deploy-flutter-firebase](deploy-flutter-firebase/SKILL.md) | Deploy |

## Conditional meta (explicit trigger only, not app sessions)

| Skill | Used by |
|---|---|
| [demo-video](demo-video/SKILL.md) | Orchestrator, UX Designer |
| [retro-spec-pr](retro-spec-pr/SKILL.md) | Orchestrator, Judge, Tester |
| [author-agent-skill](author-agent-skill/SKILL.md) | Orchestrator (creating/editing agents or skills) |
