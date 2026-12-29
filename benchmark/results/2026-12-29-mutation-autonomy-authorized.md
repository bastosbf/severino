# Mutation — autonomy: authorized work asked anyway (2026-12-29)

Owner verdict, generic: when the agent can already act — credentials
already exist, action already authorized — it still asks confirmation,
and returns human steps without first trying browser/console/API.

Diagnosis: autonomy canon and the human-steps gate checked act type,
prepared surface, presentation mode, and resume-without-order. Nothing
checked whether the act was already authorized, doable with existing
access, or attempted at all. An `approve_publication` card for
already-authorized work and a human step with zero recorded attempts
both passed — presence of a card checked, exhaustion not.

Mutants (seeded in `human_steps_gate.test.mjs`): confirmation card
with `alreadyAuthorized: true`; step with
`doableWithExistingAccess: true`; missing `authorization`; vague
`gap`; missing `attempts`; empty `routesTried`;
`existingAccessChecked: false`; vague blocker ("failed"); invented
route (`asked_owner`). All survived before, all fail now
(`asking_confirmation_for_authorized_action` /
`attempts_not_exhausted` / `owner_ordered_doable_steps`). Concrete
exhaustion passes: API 403 naming the missing scope + signed-out
console needing owner auth.

Contract now: `authorization {alreadyAuthorized: false, gap}` +
`attempts {existingAccessChecked: true, doableWithExistingAccess:
false, routesTried: [{route: api|connector|cli|browser_console|ci|
existing_credential, blocker >=30 chars, non-vague}]}` required
fail-closed per recorded human step. Judge `doable_without_order`
tightened, same item/points, comparability declared in
`judge_score.mjs`. Orchestrator/Deploy/Judge duties updated within
caps; AGENTS index line rewritten, not lengthened.

Limits: authorization/attempts are declared records, not verified
against the provider — a fabricated blocker passes the static gate;
Judge live audit of burden evidence is the second layer. Confirmation
asks made in chat with no card recorded are invisible to the gate;
they remain burden escapes when the owner names them.
