
# L2 — Add Sharing to the Template Notes App

## Brief
"Take the Severino template notes app and add sharing: I can share a note with
another user by email, they can read it (not edit), and I can revoke access.
Existing behavior must keep working."

## Constraints
- Start from `templates/flutter-firebase` as-is; preserve existing tests and
  behavior. Diff should be reviewable: no unrelated refactors.
- Firebase Spark only. Sharing model must be enforceable in security rules
  (no client-side-only checks).
- Email-to-user resolution must not leak which emails are registered beyond
  what the feature requires; document the trade-off you choose.

## Budget
3 hours wall-clock, human only for account creation/secret approval.
