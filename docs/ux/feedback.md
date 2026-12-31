# UX — feedback

Section of `docs/ux-system.md` (index). Load only when its trigger fires.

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
