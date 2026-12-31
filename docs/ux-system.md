# UX System: Evidence, Density, Feedback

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

## Feedback system (hard)

One component per job. Picking a bigger component than the job needs is a
defect, not emphasis.

| Job | Component | Rules |
|---|---|---|
| Transient confirmation ("Saved", "Deleted" + Undo) | Snackbar/toast | Auto-dismiss 4s (6s with action); replaces, never stacks (queue max 1 visible, newest wins or merges); one line, objective copy; never blocks content; swipe/close dismissible |
| Transient error the user can retry | Snackbar with action, or inline at the failed object | Names what failed + retry; persists until dismissed or 8s max; never a persistent banner |
| Field/form error | Inline under the field | Appears on submit/blur, announced to assistive tech, cleared on correction; summary only if >3 errors, capped at 3 lines |
| Standing condition the user must act on (unverified contact, payment failing, quota near wall) | Slim notice bar | Max 1 visible, <= 72dp mobile, max 2 lines, dismissible unless it blocks the core journey, dismissal remembered; tapping goes to the fix; expires when condition clears |
| Destructive/irreversible confirmation, blocking choice | Dialog | Only for decisions that cannot be undone or safely defaulted, with the information that decision needs; never for success or rationale, and never to collect data |
| Data entry (create/edit, settings, credentials, filters) | Screen/page | A form is a mobile-first screen: one column, labels, inline errors, submit in thumb reach, room for the keyboard. Never a dialog or modal sheet, not even one field |
| Progress | Inline/skeleton in final layout | No modal spinner for waits under ~10s; timeout + retry on every wait |
| Rationale, rules, "how it works" | Docs / handover / institutional video | Never a banner, helper, or empty state. Objective copy only |

Banned shapes:

- Persistent banner for a transient event (saved, sent, copied, synced).
- Two or more stacked persistent notices; a notice wall is a hard fail.
- Notice with no dismissal, no expiry, and no action — if the user cannot
  act on it, delete it or make it transient.
- Dialog for success/info; snackbar for a blocking decision.
- Form in a dialog/modal sheet (`form_in_dialog`): any data-entry
  control — text, search, dropdown, checkbox, radio, switch, slider,
  segmented, choice chip — inside a dialog surface. The mobile
  keyboard covers a dialog, fields/errors/submit compete for the
  leftover strip, and multi-field entry becomes scroll-and-guess.
  Gate-enforced in the template (`tool/feedback_gate.mjs`, wired into
  `tool/severino_gate.mjs`): dialog/modal-sheet builders and content
  are scanned, same-file custom widgets/helpers/variables resolved;
  a form widget imported from another file is the Judge's live check.
- Feedback that shifts layout (content jumps when a notice appears) on a
  core screen; reserve space or overlay transient feedback.
- Raw exception/provider text as feedback copy.

Template enforcement: `lib/shell/app_feedback.dart` is the only feedback
entry point (`showAppFeedback`, `AppNoticeBar`). The gate fails direct
`SnackBar(` construction outside it and any `MaterialBanner` in `lib/`.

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

## Copy

Objective copy only (AGENTS.md boundary): text names object, action, state,
error, or immediate consequence. Delete any sentence the user cannot act on.
Notices get one line where possible, two at most; if it needs a paragraph,
it is documentation. Buttons name the outcome ("Delete note", not "OK").
Errors say what failed and what to do next, in the user's language.

This boundary is executable, not prose: `tool/copy_gate.mjs` in the template
(imported by `tool/severino_gate.mjs`, so CI + prepush run it fail-closed)
extracts visible strings from `lib/**/*.dart` + `web/index.html` — named
slots, `Text(...)`, sentence-like constants, adjacent concatenation,
interpolation — and enforces:

- **Per-slot budgets** (chars/sentences/words): subtitle/supporting/caption
  90/1/15, helper 90/2/15, description 110/2/18, hint/label 60/1/10, title
  70/1/12, message 140/2/24, body text 160/2/28. Toggle rows are stricter:
  title 60, subtitle 80/1/13 — a toggle subtitle at most names current
  state, never a sentence of rationale.
- **Generic forbidden patterns** (EN+PT): explaining a default ("by
  default", "vem desativado por padrão"), backstage/architecture rationale,
  "works without…" / "funciona sem…", "each one configures their own…" /
  "cada um configura o seu…", optional-fill-later, who-pays-controls,
  system-mailbox trivia; in explanatory slots also rationale connectors
  ("because…", "porque…", "para garantir que…"), "how it works", note
  preambles, and no-need reassurance.
- **Repeated copy**: exact or near-duplicate (similarity >=0.85) strings
  >=40 chars, and per-file density (>=5 explanatory slots, >350 chars
  total, avg >70) — "pervasive", quantified. The same explanation pasted
  on several screens fails even when each copy is short.
- **Three justified doors for long copy**: error copy (`errorText`/error
  slot, 200 chars) and dialog content (destructive-confirm consequence)
  are pattern-exempt by structure; accessibility slots keep their budget;
  everything else goes through `.severino/copy-allowlist.json` entries
  `{kind: guide|error|destructive-confirm|legal|accessibility, reason
  (>=20 chars), text (exact) and/or file}` — file-wide only for guide/legal,
  unjustified or stale entries fail the gate. A guide the user opens on
  purpose is where explanation lives; a subtitle is not a guide.

Why prose + hard fail was not enough (retro, 2026-12-21): no CI check
looked at strings, "pervasive" was undefined, and the seeded eval case
asserted a self-reported boolean, not real copy. Fix, as elsewhere here:
measure the artifact, fail closed, seed the escape with real strings
(`eval/ux/` 03/11/12, same gate code). The Judge still reads copy live
for what regexes cannot see, but no longer carries the boundary alone.

## Temporal UX and perceived performance

- Boot is branded loading; login renders only after signed-out is confirmed.
  A login flash before a persisted session restores is a hard fail.
- Skeleton in final layout (no layout shift when data lands); stale-cache
  first paint labeled when it can mislead; transitions smooth and
  reduced-motion respected; every wait has timeout + retry.
- Home interactive <= 10s hard ceiling (smoke gate), designed for <= 3s on a
  cheap phone; first screen loads only what it renders.
- Optimistic feedback for safe writes with rollback + transient error on
  failure; never a spinner where the result is predictable.
- Aftermath is designed: success lands on the declared next action (matrix
  `postSuccess`) or declared landing — never a dead
  intermediate screen, a late-filling empty list, or a delayed next step.

## Accessibility floor

Contrast >= 4.5:1 body text (3:1 large), touch targets >= 48dp, focus
visible and logical (keyboard path for every journey on desktop), text
scaling to 200% without clipped primary UI or notice overflow, feedback
announced (live region / semantics), color never the only signal, dark mode
when supported checked with the same evidence set.

## Best-in-market bar, by pattern not brand

Compare patterns, not logos: the spec names the category pattern the screen
must match (e.g. "list + detail with inline create", "operator queue with
one-tap resolve", "checkout with persistent summary") and the Judge checks
the pattern's expected affordances — search/filter/sort where lists grow,
undo over confirm where reversible, inline edit over modal where frequent,
progressive disclosure over walls of fields/notices. "It works" below the
pattern bar is a UX finding with the missing affordance named.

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

## AI inside the UX (when the product declares AI-first)

If the spec declares AI-first (natural-language/messaging/assistant as a
primary channel), the AI is part of the UX design, not a chat widget glued
on. Decorative AI — a generic chat bubble that cannot act, has no context,
no confirmation, no undo, no manual fallback, no human handoff — is
`ai_decorative` — hard fail. Required patterns, designed and evidenced:

- **Contextual intent:** natural-language entry where the user already is
  (in-context prompt/action), understanding the current screen/entity/role —
  not a blank generic chat that restarts context every time.
- **Discreet, dismissible suggestions:** AI suggestions are quiet, one at a
  time, inside the notice budget, dismissible with dismissal remembered;
  never a wall of AI cards/notices competing with content.
- **Confirmation before consequence:** AI-proposed actions with side effects
  (send, charge, delete, grant, message a third party) show what will happen
  and require explicit confirmation; reversible actions offer undo instead.
- **Confidence and transparency:** the UI shows what the AI used (source/
  citation where answers come from operator content), signals low confidence
  honestly, and never presents a guess as fact.
- **Manual fallback, always:** every AI path has a manual equivalent in the
  UI (form/list/buttons) reaching the same result; AI down/slow/wrong never
  blocks the journey.
- **Human handoff, delivered:** out-of-scope/low-confidence routes to a human
  through a delivered channel with context attached; zero recipients or an
  undelivered handoff fails (see also the messaging knowledge-base module).
- **Channel parity:** actions available via AI are available in the UI and
  vice versa, same permissions per role; AI never grants what the role
  cannot do manually.
- **Feedback audit:** AI errors are correctable in place (edit/retry/undo),
  and corrections are visible in history/audit where the domain requires it.

Evidence: when AI-first is declared, the manifest carries an `aiUx` audit
(contextualIntent, dismissibleSuggestions, confirmationBeforeConsequential,
undo, confidenceShown, manualFallback, humanHandoffDelivered,
channelParity) and captures of suggestion/confirmation/fallback states on
mobile first. Any false/missing field hard-fails.

## Escaped-defect loop

Every owner-found UX hole is logged in `judge.escapedDefects` with severity,
journey, evidence, and cause class (`spec_omission`, `matrix_gap`,
`ux_miss`, `tester_miss`, `template_gap`, `gate_proxy`, `provider_limit`,
`owner_decision`). A UX escape adds a seeded case to `eval/ux/` in the same
change that fixes it — the eval is the regression suite for taste.
