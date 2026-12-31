# Mutation round — post-action UX trajectory (2026-12-31)

Owner escape: after registering an item, an intermediate home screen,
a list appearing late with no loading state, and only then the next
action that should have come directly; a microphone that only stopped
without dictating; a field prefilled with an unneeded name. Verdict:
the UX agent was not focusing on UX.

Diagnosis: temporal trajectory meant boot/auth; `stateCaptures` proved
static states (selected/error/loading/success/doubleTap/field); the
completeness matrix declared no post-success landing; no gate read
post-success navigation, collection waiting branches, voice-to-text
paths, or known-name prefills. The seconds after the primary action
were unjudged.

Mutants seeded (all survived before, all fail now):

| Mutant | Gate |
|---|---|
| save succeeds, `Navigator.pop` with declared next action | `post_success_dead_end` |
| save succeeds, push `/home` with declared next action | `post_success_dead_end` |
| next action behind `Future.delayed` | `post_success_dead_end` |
| write cell without `postSuccess` | `post_success_undeclared` |
| declared next action, landing `list` | `post_success_dead_end` (matrix) |
| `nextAction: null` without reason | `post_success_undeclared` |
| StreamBuilder list, `snapshot.data?.docs ?? []`, no waiting branch | `collection_without_loading` |
| FutureBuilder list, no waiting branch | `collection_without_loading` |
| mic toggles `_listening` only | `voice_without_dictation` |
| controller prefilled `user.displayName` / `member.name` / bare name | `prefilled_unneeded_value` |
| evidence without `postAction` capture | `state_evidence_missing` |

Honest shapes pass: direct landing on the declared next action
(`openOnce` to its route), declared no-next-action with reason,
skeleton waiting branch, dictation into an editable field, voice-note
send path, empty field, editing a record's own initial field, and
returning to a list when no next action is declared (the matrix owns
that decision).

Eval: `eval/ux/` cases 22–25 fail as required, 26 (direct next action
+ skeleton + dictation) passes.

Declared limits: static same-file shapes; next-action matching is by
declared token in the navigation/feedback span; cross-file success
handlers and server-driven landings are Judge-live with the timed
`postAction` capture. Existing apps fail closed until write cells
declare `postSuccess` and evidence carries `postAction` — intended
tightening, severinify path.
