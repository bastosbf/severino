# Complexity budget — proposal for the Judge (not in the rubric)

Status: **proposal only** (2026-12-25). Nothing here is scored.
Adopting any item means a rubric change in
`templates/flutter-firebase/tool/judge_score.mjs` (new `rubricVersion`,
category weights re-derived, old evidence re-judged or grandfathered by
explicit decision) — a separate change with its own review. This doc
exists so that decision starts from binary, evidence-pointed items
instead of a vibe about simplicity.

Design rule for every candidate: pass/fail from an artifact a reviewer
can open (screenshot, evidence record, config file), never from the
builder's claim. Items that duplicate a current rubric item
(first-viewport budget, objective copy, feedback system, route query
budget) are excluded on purpose.

## Candidate items

| id | Binary question | Evidence pointer | Fail looks like |
| --- | --- | --- | --- |
| `single_primary_action` | Does each core screen expose exactly one primary action for the role? | Mobile screenshot per core screen | Two competing filled buttons; primary action indistinguishable from secondary ones |
| `advanced_opt_in` | Are advanced/rare controls hidden until an explicit opt-in (expand, settings, role)? | Default-state screenshot + expanded-state screenshot | Day-one screen shows tuning knobs a new user cannot interpret |
| `no_dead_surface` | Does every visible nav item and button work for the role that sees it? | Journey record per role | Visible entry opens a placeholder, an error, or a permission refusal |
| `defaults_prefilled` | Does every operator setting ship with a working default, so first value needs no configuration? | Settings screenshot on a fresh tenant/account | Empty required fields block the core journey until someone configures |
| `operator_config_in_panel` | Can the operator change limits/toggles that affect cost or access from the product UI, not only from code or a console? | Admin screenshot showing the control + audit entry | A limit exists only as a constant; changing it needs a deploy |
| `new_feature_default_recorded` | Is the default state of each new feature recorded per existing audience (on/off), with new audiences starting from the declared default? | Feature-flag/config record in evidence | Feature silently appears for existing users, or silently stays off for new ones |
| `empty_state_next_action` | Does every empty list/state name the next action and make it reachable in one tap? | Empty-state screenshot per core list | Blank area, or text with no action |
| `destructive_undo_or_confirm` | Does every destructive action offer undo, or a confirm naming what will be lost? | Journey record or screenshot of the confirm/undo | One tap deletes with no recovery and no warning |

## Open questions for the adopting change

- Category placement: most candidates read as UX or completeness;
  `operator_config_in_panel` and `new_feature_default_recorded` read as
  day-2/analytics. Adding eight items to one category unbalances the
  derived total — pick a subset (suggested first cut:
  `single_primary_action`, `no_dead_surface`, `defaults_prefilled`,
  `new_feature_default_recorded`) or rebalance weights explicitly.
- Hard-fail status: none proposed as hard fails initially; measure
  escape correlation for one rubric version before promoting any.
- Measurement cost: each item needs a screenshot or record the Judge
  already collects where possible; items requiring new capture per
  screen (`single_primary_action`) raise evidence cost and should earn
  it against escapes actually observed.
