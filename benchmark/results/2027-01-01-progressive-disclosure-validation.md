# Progressive disclosure validation — 2027-01-01

Owner sent the daily article ("index in context, body on demand:
progressive disclosure in skills", after Lost in the Middle,
arXiv 2307.03172) to Severino. Validated against simplification
phases 1-2 (2026-12-31). Owner approved publication without
tag/release on 2027-01-01.

## Already covered (rejected as duplicate, with reason)

- **Resident index + body on demand**: phases 1-2 already cut
  `AGENTS.md` to <800 words, skill listing to <=300 est. tokens
  (meta skills explicit-trigger only), split boundaries/UX/Judge docs
  into indexed sections, declared per-task load sets <=2,500 words,
  archive never default — all gate-enforced
  (`tool/context_budget.mjs`, `docs/load-map.json`). Re-adding the
  three-layer prose would be the anti-pattern the article names.
- **Routing metric**: trigger cases (should / should-not, >=2 each,
  no overlap) + structural trigger eval already gate routing shape;
  model trigger eval exists (`eval:trigger:model`) and is quota-blocked,
  not missing. No new metric invented.
- **Execution metric**: S-tier harness already meters tokens/time/
  loaded words per condition. Unchanged.

## Real holes closed executable

1. **Index line had trigger, no negative boundary.** Skill
   descriptions carried "Use when…" but nothing saying what they are
   not for; agent descriptions had neither. Routing near-misses had to
   load the body to decide. `tool/agent_lint.mjs` now fails any
   skill/agent description without a `Not for …` clause. All 8 skills
   and 9 agents rewritten shorter with the clause: listing
   260 -> **225 est. tokens** (app session 167 -> 147), still under the
   300 cap. Seeded mutants (skill and agent without the clause) fail;
   honest descriptions pass.
2. **Deep section could be orphaned.** Nothing proved a section under
   `docs/boundaries|ux|judge|modules` was findable from its index or
   reachable through a declared load set — a new section could ship
   never-opened, or get stacked by precaution. `tool/context_budget.mjs`
   now fails `orphan section … not routed from <index>` and
   `section … in no declared load set` (conditional modules route via
   their trigger table instead). Seeded mutants fail; routed+declared
   and trigger-table shapes pass. Current tree passes unchanged.
3. **Declared load was never compared with actual access.** Harness
   recorded `loaded_words` (declared) but not what the model actually
   read during the run. `benchmark/harness/run_loop.py` now tallies
   every `read_file` result (`accessed_files`, `accessed_words`,
   repeats counted — each re-read is re-sent) into transcript,
   `runs.csv` note, and RESULT line, next to declared load. Dry test
   in `benchmark/harness/test_conditions.py`. No run executed here
   (quota/order belong to the S-tier resume); metric lands before the
   next window so declared-vs-read is observed, not asserted.

## Proof, context, ledger

- `npm run check` green complete: budget, lint, ledger, plugin,
  **332 tests** (+4 seeded: negative boundary skill/agent, orphan
  section, section in no load set; module trigger-table pass),
  eval UX 26/26, trigger structural PASS (64 cases, listing ~225).
- Plugin regenerated **0.2.3** (skill descriptions changed; bump gate
  required it). Skill copies outside this repo are recopied on
  publication, not before approval.
- Context: AGENTS.md unchanged by this batch; listing -35 est.
  tokens/session; no new skill, no prose layer added.
- Ledger unchanged (external article, synthetic mutants outside the
  rate): gate 65.0%, owner 70.0%, 1 repeated hard-fail — release
  criterion still fail.
- Name scan over batch files: zero project/client names.

## Batch files

`agents/*.md` (9 descriptions), `skills/*/SKILL.md` (8 descriptions),
`tool/agent_lint.mjs` + test, `tool/context_budget.mjs` + test,
`benchmark/harness/run_loop.py` + `test_conditions.py`,
`tool/build_plugin.mjs` (version), `plugin/claude/**` (generated),
`CHANGELOG.md`, this record. The 2027-01-01 briefing batch published
separately first; changelog entries are separate and both preserved.
