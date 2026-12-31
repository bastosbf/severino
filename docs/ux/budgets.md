# UX — budgets

Section of `docs/ux-system.md` (index). Load only when its trigger fires.

Canonical UX budgets for Severino apps. The UX Designer designs to this
document; the Judge fails against it; the template gate
(`templates/flutter-firebase/tool/severino_gate.mjs`) enforces the
machine-checkable part; `eval/ux/` regression-tests the rules against seeded
bad screens. Numbers here are the single source — agents and gate cite them,
never invent their own.

## Why this exists (root cause)


A shipped app reached its owner with a wall of notices: stacked, persistent,
oversized banners explaining account/role rules, pushing the actual content
below the fold on mobile. Every stage had "reviewed UX". It passed because:

1. **UX review was prose, not measurement.** The old UX Designer owned
   "screens and states" with adjectives (beautiful, inviting, hierarchy)
   and no budget. Nothing defined how much of the first viewport notices,
   chrome, or cards may occupy, so "a lot" was never a failing number.
2. **Feedback had no system.** No rule decided snackbar vs banner vs inline
   vs dialog, so every message became the most visible component available:
   a persistent banner. Transient confirmations, standing warnings, and
   backstage rationale all rendered at maximum size, forever, stacked.
3. **Screenshots were decoration, not evidence.** "Screenshot-reviewed" had
   no required set (which screens, viewports, states), no first-viewport
   measurement, and no fail condition. A screen nobody captured at 390px
   with real notices visible was reviewed from code and imagination.
4. **The Judge scored taste, not budgets.** UX points came from hierarchy
   impressions; there was no hard fail for chrome/notice domination, no
   required visual-evidence manifest, and a green checklist plus a correct
   final screen outweighed an unusable first viewport.
5. **Copy rules had no surface budget.** Each banner was individually
   defensible; the aggregate wall was nobody's matrix cell.

Fix shape: budgets with numbers, a feedback system with ceilings, mandatory
visual evidence measured against the budgets, Judge hard fails, gate checks,
and seeded eval cases so the failure shape can never silently pass again.

## First-viewport budget (hard)


Measured on the first viewport (no scroll) at mobile ~390x844 and desktop
~1440x900, per core screen, per role, with real data and real notices:

| Element | Mobile ceiling | Desktop ceiling |
|---|---:|---:|
| All notices/banners combined | <= 12% of viewport height | <= 8% |
| Any single notice | <= 8% (and <= 72dp) | <= 6% (and <= 64dp) |
| Chrome total (app bar + nav + notices + sticky bars) | <= 35% | <= 25% |
| Primary content visible | >= 50% of viewport height | >= 60% |
| Stacked persistent notices | at most 1 | at most 1 |

- The primary action of a core screen is visible without scrolling, or the
  screen is not a core screen. A giant hero/card that pushes the primary
  action and first real item below the fold fails the budget.
- Content wins ties: when a notice and content compete, the notice shrinks,
  collapses to one line, moves inline to its object, or becomes transient.
- Budgets apply in the worst realistic state (all notices active, longest
  localized copy, largest text scaling), not the empty demo state.

## Density and hierarchy


- One primary action per screen, visually dominant; secondary actions quiet;
  destructive actions separated and never the loudest element.
- Cards earn their height: a card taller than its content needs (padding,
  meta text, decorative header) is density debt. List rows show the fields
  the journey scans for; the rest lives in detail.
- Type scale from the theme, max ~4 sizes per screen; spacing from one
  scale; no one-off margins to make a banner "fit".
- Empty states are working surfaces: what this is (one objective line), the
  primary action to create/fix, and seed/import path when category expects
  it. An empty state with no action (dead end) is a hard fail.
- Visible action must work for the role seeing it. An action rendered for a
  role that then gets "no permission" is a hard fail: hide it, or explain
  the unlock inline before the tap — never refuse after it.
- **Primary action missing/hidden is its own defect class.** Every
  completeness-matrix cell (entity x actor x action x state) has a designed
  home in the real UI; the primary action of a screen (approve, authorize,
  create, resolve — whatever the journey exists for) is visible in the first
  viewport for every role/state that owns it. Missing entirely, buried in an
  overflow/menu, icon-only without label for a lay operator, or present for
  one role/state and silently absent for another that owns it: hard fail
  (`primary_action_missing`). Action completeness is checked control by
  control in the live UI against the matrix, not inferred from code or spec.
  Severino costs more tokens than a direct agent; market-best quality is the
  only justification. The owner tests only when we say it is ready — partial
  is never presented as done — and an escaped defect is a FAIL of the
  process, recorded and regression-seeded, not owner feedback.
- Forms are screens, never dialogs/modal sheets (above): one column
  mobile, labels above fields, correct keyboard/autofill, inline
  errors, submit in thumb reach showing progress, no double-submit,
  success = transient feedback + visible result. Optional fields stay
  optional and editable later; collected identifiers are first-class
  (see AGENTS.md).
- Roles see their own product: navigation, home, and empty states differ by
  role where journeys differ; a role never sees a wall of disabled controls
  meant for another role.

## Mobile-first, for real


Mobile is the primary design surface, desktop the adaptation — not the
reverse. Evidence order proves it: mobile captures and budgets are produced
and judged first; a screen that only works at desktop width, or whose mobile
capture is an afterthought (shrunk desktop layout, horizontal scroll,
hover-only actions, tiny targets, primary action out of thumb reach), is
`desktop_first` — hard fail.

- Design at ~390px first: one column, primary action in the thumb zone
  (bottom half / reachable without grip change, or sticky bottom bar inside
  the chrome budget), targets >=48dp, no hover-dependent affordance.
- First-viewport budget is judged on the phone first (notices <=12%, chrome
  <=35%, content >=50%, primary action visible). Passing desktop while
  failing mobile fails.
- Desktop adds density and parallelism (multi-column, keyboard, bulk); it
  never unlocks actions mobile lacks. Channel/device parity: every matrix
  action works on mobile unless the spec names a reasoned non-goal.
- Real-device conditions: cheap phone, slow network, bright light, one hand,
  interruptions. Skeleton + optimistic feedback over spinners; nothing
  essential behind a gesture with no visible alternative.
