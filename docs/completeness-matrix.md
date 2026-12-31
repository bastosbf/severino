# Completeness Matrix

Every spec ships `.severino/completeness.json` beside `SPEC.md`. The matrix
forces the obvious product to be decided before code: entity x actor x action
x state x evidence. Tester tests it; Judge audits omissions. A missing cell is
not a non-goal unless it says so.

## Cell contract

Each cell has: `entity`, `actor`, `action`, `states`, `status`, and included cells name their named operation(s) in `operation` (tool-first registry `.severino/operations.json`; capability without operation fails)
(`included` | `non-goal` | `later`), `reason` (required for non-goal/later),
write cells also `postSuccess` (`{nextAction, landing: "next-action"}` —
landed on directly, no intermediate screen — or `{nextAction: null,
reason}` when no follow-up step exists; gate-enforced),
`risk` (required for later), and `evidence` (required for included: test,
live journey, screenshot, export artifact, console view, or audit entry).
Vague evidence such as "works" or "tested" is invalid (gate-enforced:
path-like evidence must exist in the repo; every declared entity and
actor needs at least one cell — omission is not a non-goal).

```json
{
  "version": 1,
  "entities": ["item"],
  "actors": ["visitor", "member"],
  "cells": [
    {"entity": "item", "actor": "member", "action": "create",
     "states": ["empty", "invalid", "duplicate", "offline"],
     "status": "included", "evidence": "live journey: create + read-back"},
    {"entity": "item", "actor": "visitor", "action": "delete",
     "states": ["no-permission"], "status": "non-goal",
     "reason": "visitors never mutate data"}
  ]
}
```

## Mandatory prompts

For each core entity and actor, decide explicitly:

- **Identity:** canonical identity, uniqueness, aliases, duplicate detection,
  merge/correction, import identity, external IDs, tenant/owner scope.
- **Lifecycle:** list, search, filter, sort, detail, create, edit, duplicate,
  archive, delete, restore, history/audit, bulk actions when category expects.
- **Discovery:** home entry, <=2 taps to core entity, inverse flow
  (place -> items and item -> places), notifications/alerts, onboarding,
  seed/demo data, first value without setup prerequisites.
- **Boot/auth states (mandatory cells):** first paint/boot with brand, persisted-session restore (boot → home, no login flash), signed-out confirmed (boot → login), fresh sign-in + autofill, expired/revoked session, sign-out, slow/offline boot timeout + retry, stale-cache/version update first paint, transitions between states.
- **States:** empty, loading/skeleton, partial, full/large list, error,
  offline, expired session, no permission, removed user, duplicate, conflict,
  stale/expired data, provider unavailable, index/config still building.
- **Accounts:** visitor/member/staff/admin/system-admin distinction; multiple
  people per role and multiple roles per person; who creates/approves/removes
  whom; profile data; contact identity — every collected identifier (phone/email) is unique in scope, normalized, editable, and works as login with the same password, optional-at-signup included; passwordless/first access and
  recovery; revocation; last-admin/owner transfer; shared-device/shared-contact
  cases when plausible.
- **Data movement:** import, export, share, print/PDF, backup, restore,
  retention/deletion, privacy/minimization, audit of sensitive actions.
- **Integrations end to end:** input, processing, persistence, output,
  delivery at destination, provider limits/cost, templates/windows,
  idempotency/dedup, abuse/rate limits, fallback, production path vs sandbox.
- **Actions in the real UI:** every included cell names where the action
  lives (screen -> control -> role -> state); the primary action of each core
  screen is visible in the first viewport on mobile, in thumb reach, never
  buried in a menu; no visible action refuses for the role seeing it.
- **Post-action trajectory:** every write's aftermath — transition,
  intermediate state, natural next action direct (no dead home/list, no
  empty-as-loading collection, mic dictates to editable text, known data
  shown not prefilled for re-confirm).
- **Feedback and notices:** each message type classified (transient /
  standing condition / field error / blocking decision) with its component
  per `docs/ux-system.md`; worst-case stacked notices inside the
  first-viewport budget; dismissal/expiry/action for every notice.
- **AI in the UX (when AI-first is declared):** contextual intent,
  dismissible suggestions, confirmation before consequential actions, undo,
  confidence/source transparency, manual fallback, delivered human handoff,
  channel parity — cells for AI success, low confidence, AI unavailable, and
  manual path.
- **Operations:** analytics success metric + 3-5 events, alerts, cost walls,
  support/help/settings, brand surfaces, cache/version update, safe shutdown.

## Conditional capability modules

When a capability triggers a module in `docs/modules/`, its required cells
are mandatory matrix cells, not prompts. Messaging knowledge base
(`docs/modules/messaging-knowledge-base.md`): per-tenant topics the operator
can edit/enable/disable, placeholder shells shipped disabled, answers only
from enabled topics with citation, low-confidence/out-of-scope handoff
delivered to a human, injection/PII guards, versioning/audit — cells for
enabled match, no match, disabled topic, placeholder, other tenant,
injection, and zero-recipient handoff. Conversational AI assistant (`docs/modules/conversational-assistant.md`): assistant × role × ask/act/confirm/correct/cancel, with AI-off, provider-down, timeout, ambiguous, duplicate-submission, new-session, and budget-spent states, plus adversarial-eval evidence. Social identity (`docs/modules/social-identity.md`): provider identity × matched account / no match (approval queue, no personal data) / divergent or unverified e-mail / already linked elsewhere / system-account e-mail / other scope / provider not enabled in console; profile link/unlink with confirmation; existing credential login and recovery unchanged; live provider sign-in evidence.

Scale depth to risk: a personal list needs fewer cells than staff + PII, but
never zero. `later` is allowed only with reason, risk, and what trigger would
promote it. Judge may fail a spec whose obvious category core is deferred as
"small v1": smallest useful v1 still includes the complete core journey.
