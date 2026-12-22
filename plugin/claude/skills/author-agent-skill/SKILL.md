---
name: author-agent-skill
description: Create or edit an AI agent or skill definition (agents/<name>.md, skills/<name>/SKILL.md) so it triggers on the right requests, stays inside its word cap, and earns its context. Use when adding/changing an agent or skill, fixing a trigger that fires wrongly or never fires, or reviewing prompt prose for bloat or duplication.
---

# Author Agent / Skill

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

On demand only — never always-loaded. Its cost is under experiment in
`docs/repeated-escape-rate.md`.

## Boundaries (anti-patterns first)

- **Never add prose to fix a failure a gate could catch.** Machine-checkable
  rule (cap, duplication, missing test case, catalog drift) → extend
  `tool/agent_lint.mjs` or the template gate; prose is for judgment.
- **Never copy a paragraph into a second file.** One canonical home,
  one-line pointers elsewhere; duplicated prose drifts into two authorities.
  Lint fails duplicates ≥25 words outside its justified allowlist.
- **Never ship a trigger without test cases.** ≥2 should-trigger and ≥2
  should-not-trigger prompts in `eval/trigger-cases.json`, including the
  nearest neighbor it must not steal.
- **Never exceed the cap by raising it silently.** `SKILL.md` <600 words,
  agent <600, doc <1,600 (named ratchet exceptions in the lint only shrink).
  Adding always-loaded words requires removing others; detail moves to
  `docs/` loaded on demand.
- **Never encode one project/domain.** Generic about the system,
  opinionated about tools/process; strip domain nouns — if the rule dies,
  it is a local fix or example, not a skill (see `retro-spec-pr`).
- **Never narrate procedure the model already knows.** Anti-patterns
  ("never X, because Y failed") first; examples only where they disambiguate.

## Procedure

1. **Justify existence.** New agent: why no existing role owns it, its gate,
   handoffs. New skill: failure prevented, dated evidence if any. Prefer
   editing/deleting an existing one.
2. **Trigger first.** `name` = folder/file name; `description` = what it
   does + `Use when/for/at …` naming the request shape, not the topic.
   Write trigger cases before the body — no should-not case, unclear scope.
3. **Body:** stage identity for agents (receives / owns / not-yet / hands
   off, `skills:` list, `permissions:`); for skills: boundaries,
   procedure, done-when. Point at canonical docs; do not restate them.
4. **Wire every catalog in the same change:** `skills/README.md` or
   `agents/README.md`, `docs/agents-and-skills.md`, owning agent's
   `skills:` list. Catalog drift is a bug; lint checks it.
5. **Trigger cases:** add/update `eval/trigger-cases.json` (≥2 + ≥2,
   nearest-neighbor negatives). Changed description = re-check its cases.
6. **Prove it:** `node tool/agent_lint.mjs` and
   `node tool/context_budget.mjs` green; new/changed skill states its A/B
   or escape-class retest (how we will know it earned its context) in the
   change description or `docs/repeated-escape-rate.md` experiment log.
   No evidence plan, no merge as default — label experimental instead.

## Done when

Lint + context budget pass, catalogs and trigger cases updated in the same
change, word count reported, and the evidence plan names what would make
us delete it.
