# Mutation round — UX states (2026-12-28)

Owner verdict: the UX agent lets too much through — selected tab
breaking a word, truncated title, form in dialog, error off-screen,
button without loading, success snackbar styled as error. Generic
record; no project/client named.

## Diagnosis

Evidence proved one happy state: manifest budget numbers were
self-declared, screenshot existence/hash was checked, per-state
captures were prose. No gate looked at label fit in fixed slots,
error visibility/scroll-to, busy-before-await (a snackbar after
completion satisfied the async rule), or feedback-kind rendering —
the template's own `showAppFeedback` accepted `kind` and rendered
success and error identically except duration. `form_in_dialog`
existed and was wired, but missed `showBottomSheet`,
`showCupertinoModalPopup`, `Dialog.fullscreen`, and adaptive
constructor variants; cross-file form widgets remain a declared
same-file limit the Judge must catch live.

## Mutants (one plausible shape per defect, seeded)

| Mutant | Before | Regression |
|---|---|---|
| Tab label `softWrap: true, maxLines: 2` | survived | `truncated_label` |
| Segmented label ellipsized, no Semantics | survived | `truncated_label` |
| Long tab literal (>18 chars), no alternative | survived | `truncated_label` |
| AppBar title ellipsized, no alternative | survived | `truncated_label` |
| Form in `showBottomSheet` | survived | `form_in_dialog` widened |
| Form in `Dialog.fullscreen` | survived | `form_in_dialog` widened |
| Form in `showCupertinoModalPopup` | survived | `form_in_dialog` widened |
| Scrollable form, validate fails, no scroll-to-error | survived | `error_offscreen` |
| Inline error state in scrollable page, no ensureVisible | survived | `error_offscreen` |
| Async write, snackbar after, no busy state | survived | `async_without_loading` |
| Success copy with error kind | survived | `feedback_kind_mismatch` |
| Error copy as success feedback | survived | `feedback_kind_mismatch` |
| `showAppFeedback` ignoring kind visually | survived (template itself) | `feedback_kind_ignored` + template renders icon/color/semantics |
| Feedback/loading Judge pass, no per-state captures | survived | `browserProof.stateCaptures` required (selected/error/loading/success, 390px, hashed) |

Template baseline also violated the new loading rule (notes
add/edit/delete/undo writes with no busy state) — fixed with busy
state + disabled controls, not by weakening the gate. Synthetic
mutants stay out of the escape ledger; the owner-found escape is
`esc-2026-12-28-ux-state-defects-pass-judge`.

## Limits (declared)

Static shapes only: label fit is heuristic (literal length,
softWrap/maxLines/ellipsis), error visibility is scroll-shape, busy
detection is same-file. Rendered proof is the per-state 390px
capture the browser-proof gate now requires; the Judge still walks
the live UI for what static checks cannot see.
