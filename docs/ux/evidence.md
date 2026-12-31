# UX — evidence

Section of `docs/ux-system.md` (index). Load only when its trigger fires.

## Visual evidence contract (hard)


No visual evidence, no pass. UX Designer produces it; Judge verifies it
independently in the live app; the gate validates the manifest in
`.severino/evidence.json` (`judge.visualEvidence`).

Required per core screen and role that sees it differently:

- Screenshots at mobile (~390px) and desktop, first viewport, real data
  (seeded realistic volume, longest plausible names/copy).
- States: populated, empty, loading/skeleton, error/offline, no-permission
  where applicable — each captured, not described.
- Temporal sequence for boot/auth: boot -> home (persisted session, no
  login frame), boot -> login (signed out), fresh sign-in, sign-out,
  expired session, slow/offline boot timeout + retry. Timestamped frames.
- Post-action trajectory per primary action (`postAction` capture):
  transition, intermediate state, natural next action landed on directly.
  Declared next action behind an intermediate home/list
  (`post_success_dead_end`), collection empty while loading
  (`collection_without_loading`), mic without dictation into editable
  text (`voice_without_dictation`), known name prefilled for re-confirm
  (`prefilled_unneeded_value`): hard fails (gate).
- Feedback states: each notice/snackbar/dialog type the screen can show,
  captured in place, proving the first-viewport budget with notices active.
- Browser chrome per variant: tab title, favicon legible at 16px, light/dark.
- Manifest entry per capture: `screen`, `role`, `viewport`, `state`,
  `screenshot`, measured `firstViewport`, `feedback` audit.

A screen missing from the manifest, a missing viewport/state, or a budget
number over ceiling is a Judge hard fail (`visual_evidence_missing`,
`first_viewport_budget`), not a deduction.

## Best-in-market bar, by pattern not brand


Compare patterns, not logos: the spec names the category pattern the screen
must match (e.g. "list + detail with inline create", "operator queue with
one-tap resolve", "checkout with persistent summary") and the Judge checks
the pattern's expected affordances — search/filter/sort where lists grow,
undo over confirm where reversible, inline edit over modal where frequent,
progressive disclosure over walls of fields/notices. "It works" below the
pattern bar is a UX finding with the missing affordance named.

## Escaped-defect loop


Every owner-found UX hole is logged in `judge.escapedDefects` with severity,
journey, evidence, and cause class (`spec_omission`, `matrix_gap`,
`ux_miss`, `tester_miss`, `template_gap`, `gate_proxy`, `provider_limit`,
`owner_decision`). A UX escape adds a seeded case to `eval/ux/` in the same
change that fixes it — the eval is the regression suite for taste.
