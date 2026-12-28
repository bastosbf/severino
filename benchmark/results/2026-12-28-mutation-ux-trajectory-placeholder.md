# Mutation round — UX trajectory + placeholder detail (2026-12-28)

Second owner UX verdict the same day as the state-capture lot: UX
does not look at details — an action opens the screen more than
once, and a placeholder reads as neither real value nor label.
Generic record; no project/client named.

## Diagnosis

Per-state evidence (selected/error/loading/success at 390px) proved
states, never trajectory or field semantics. No gate checked a
re-entry guard on route/dialog opens, and no gate distinguished
hint from label from value. The template modeled both defects:
unguarded `Navigator.pushNamed` on tile tap, unguarded confirm
dialog, and `hintText` duplicating `labelText` on sign-in/profile
fields. Evidence proved the happy screen; the detail escaped.

## Mutants (seeded, all survived before, all dead now)

| Mutant | Regression |
|---|---|
| Tile `onTap` pushNamed, no guard | `duplicate_navigation` |
| Button `onPressed` showDialog, no guard | `duplicate_navigation` |
| Tear-off method pushing route, no guard | `duplicate_navigation` |
| `context.push` (router) in tap handler | `duplicate_navigation` |
| Bottom sheet opened from button, no guard | `duplicate_navigation` |
| Hint is a real-looking email, no example marker | `placeholder_as_value` |
| Hint is a person name | `placeholder_as_value` |
| Hint is a phone number | `placeholder_as_value` |
| Hint duplicates the label | `placeholder_as_value` |
| Controller prefilled with example email | `placeholder_as_value` |
| `initialValue` prefilled with a name | `placeholder_as_value` |
| Hint with no label (vanishes on typing) | `placeholder_without_label` |

Passing shapes, seeded: `openOnce(...)` helper (new template
`lib/shell/navigation_guard.dart`, keyed in-flight set), busy-disable
(`onPressed: _busy ? null : ...`), opening-flag early return,
`ModalRoute.isCurrent` check; marked example hint
(`Ex.: name@example.com`, example domain), format pattern
(`DD/MM/YYYY`), search hint naming the action, label + instructive
hint.

## Evidence + agents

`stateCaptures` extended: doubleTap (same action tapped twice opens
once), fieldEmpty and fieldFilled (label persists, hint exemplifies,
value real) at 390px, gate-required for feedback/loading/
first-viewport pass. UX Designer and Judge detail duty tightened;
Judge items same points, comparability declared in
`judge_score.mjs`. `eval/ux/` cases 20-21 with real Dart source.

## Limits, declared

Same-file static shapes: a handler tear-off to another file, a
guard in a wrapper widget, or a hint built from a variable is
unknown here — the Judge walks the live trajectory (double-tap,
field empty/filled captures) for what the gate cannot see.
Synthetic mutants stay out of the escape ledger and rate; the
owner-found escape is recorded separately, repeated for gate and
owner.
