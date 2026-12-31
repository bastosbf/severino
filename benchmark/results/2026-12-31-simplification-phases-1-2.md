# Simplification phases 1-2 — executed (2026-12-31)

Owner approved phases 1-2, no release. Phase 3 (agent/skill retirement)
NOT executed; pre-registered experiment stays in
`2026-12-31-simplification-proposal.md`.

## Measured before -> after (gate counters)

- `AGENTS.md`: 1,198 -> 767 words (-36%); cap ratcheted 1,200 -> 800.
- Skill listing: ~515 -> 260 est. tokens (-50%); app session (meta
  skills author/retro/demo-video excluded, explicit trigger only): 167.
  Cap <=300 gate-enforced in `tool/context_budget.mjs`.
- Boilerplate: verbatim working-agreements/execution-contract paragraphs
  in 9 agents + 7 skills replaced by short `AGENTS.md` pointers;
  duplicate allowlist deleted. Agents 4,933 -> 4,680 words; skills
  3,356 -> 3,022 words.
- On-demand stack: boundaries+ux-system+product-judge 8,117 words whole
  -> indexes 239 words routing to sections
  (`docs/boundaries/`, `docs/ux/`, `docs/judge/`). Declared load sets
  (`docs/load-map.json`), each <=2,500 gate-enforced: core-change 1,782;
  spec-product 717; ux-design 2,483; ux-judge-boundary 1,122;
  judge-pass 2,001; identity 1,224. Worst declared set -69% vs stack.
- Historical docs (lessons, flow-critique, clean-room, skill-retirement)
  moved to `docs/archive/`, index-only, never in a load set (gate fails
  archive in a set).

## No gate removed, no mutant reopened

Section text preserved verbatim from the split docs; AGENTS lines
compressed to index form, detail in sections/gates. Judge/UX
independence untouched. New seeded failures: listing over cap, load set
over cap, archive in load set. `npm run check` green: budget, lint
(31 docs incl. sections), ledger, plugin 0.2.2, 326 tests, UX eval
26/26, trigger structural PASS (64 cases, listing ~260).

Limits: load sets are declared, not observed in a harness; a task can
still load extra sections — review fails it, gate proves the declared
sets fit. Utility/token saving in real runs is the pre-registered
experiment's job, not claimed here.
