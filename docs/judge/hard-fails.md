# Judge — hard-fails

Section of `docs/product-judge.md` (index). Load only when its trigger fires.

## Hard fails


Any one fails the verdict regardless of points. UX hard fails carry stable
codes so gate, eval, and escaped-defect logs can name them:

- `primary_action_missing`: a matrix action (entity x actor x action x
  state) has no working home in the real UI, or a core screen's primary
  action is missing, buried in an overflow/menu, icon-only without label
  for a lay operator, below the fold, or silently absent for a role/state
  that owns it. Checked control by control live; a handler in code proves
  nothing.
- `visible_action_refused`: a visible action refuses after the tap for the
  role seeing it ("no permission", dead click, silent no-op). Hide it or
  state the unlock inline before the tap.
- `first_viewport_budget`: measured first viewport over budget
  (`docs/ux-system.md`) — mobile notices >12% of viewport height combined
  or single notice >8%, chrome >35%, primary content <50%, more than 1
  stacked persistent notice, primary action not visible without scrolling;
  desktop notices >8%, chrome >25%, content <60%. A notice wall or giant
  card/hero dominating the first screen fails here.
- `feedback_system`: persistent banner for a transient event; stacked
  notices; notice with no dismissal/expiry/action; dialog for success/info;
  snackbar for a blocking decision; layout-shifting feedback on a core
  screen; raw exception/provider text as copy. Includes
  `form_in_dialog`: any data-entry control in a dialog/modal sheet — a
  form is a mobile-first screen/page, dialogs only confirm a
  blocking/irreversible decision; template gate-enforced, Judge fails
  it live even when the gate cannot see the widget.
- `visual_evidence_missing`: core screen/role missing from the evidence
  manifest, missing mobile or desktop capture, missing
  empty/loading/error state, missing temporal boot/auth sequence, missing
  budget measurements, or manifest numbers the Judge cannot reproduce live.
  No visual evidence, no pass.
- `login_flash`: the login form renders before a persisted session restores,
  then the app signs in by itself — first paint must be branded
  boot/loading, login only after signed-out is confirmed, boot timeout with
  objective error + retry, smooth boot→login/home transitions.
- `meta_copy`: meta/explanatory copy — labels, helpers, banners, or empty
  states explaining backstage decisions, process rationale, architecture,
  a default, or why a rule exists instead of naming
  object/action/state/error/immediate consequence. Machine floor:
  `tool/copy_gate.mjs` in CI/prepush (per-slot budgets, generic meta
  patterns, repeated/density limits, justified allowlist;
  `docs/ux-system.md` "Copy"). Red gate = this hard fail; green does not
  clear copy the gate cannot see (server strings, images, useless
  helpers) — Judge reads it live. Rationale: docs/handover/video.
- `desktop_first`: mobile treated as shrunk desktop — mobile budget failed
  while desktop passed, hover-only actions, horizontal scroll, primary
  action out of thumb reach, or actions desktop has that mobile lacks
  without a reasoned non-goal. Mobile evidence/budgets are judged first.
- `ai_decorative` (when the product declares AI-first): generic chat glued
  on, AI that cannot act in context, suggestions that are not discreet/
  dismissible, consequential AI action without confirmation or undo, guess
  presented as fact, no manual fallback, undelivered human handoff, or
  channel parity broken (AI grants what the role cannot do manually).
- `dead_empty_state`: empty/error/loading state broken, misleading, or a
  dead end — empty state without the primary create/fix action, error
  without retry, loading without timeout.
- burden/autonomy: `owner_ordered_doable_steps`,
  `human_step_surface_not_prepared`, `waiting_for_order` — burden
  escapes, logged in the ledger;
- core journey missing or core entity unreachable;
- login wall in front of public/read-only value, or PII/admin data exposed;
- fake login, open/test-mode rules live, secret in chat/repo, paid resource
  or card required, app unreachable;
- destructive action without confirmation, undo, or recovery proportionate
  to risk;
- initial admin, account recovery, or role revocation absent/unverified when
  the product has accounts/staff;
- a collected login identifier (phone/email) that is not unique, not editable,
  or does not actually sign in, or an optional identifier treated as
  second-class/immutable;
- analytics instrumented but not collecting, or owner not shown where to see it;
- signed-in smoke missing/failed, or evidence is only CI/HTTP/bundle/REST;
- export/share/print/message/notification claimed but final artifact/delivery
  not triggered and verified;
- integration proven only in sandbox while handover implies production;
- autofill not filling both credential fields together on first tap;
- messaging knowledge base (when the app auto-answers from operator content, `docs/modules/messaging-knowledge-base.md`): answer without an enabled per-tenant topic source or citation, invented rule/price/deadline, disabled/placeholder/other-tenant content used or leaked, prompt injection changing behavior, PII disclosed/logged, low-confidence/out-of-scope answered instead of handed off, handoff claimed but not delivered, KB edit without version/audit. Judge probes live: in-scope (cited), out-of-scope (handoff), disabled topic (no leak), placeholder, injection, PII request, version trace.
- conversational AI assistant (when present, `docs/modules/conversational-assistant.md`): deterministic-only understanding with AI enabled, "don't know" while an enabled topic answers, unvalidated grounding sent, model executing/authorizing, duplicate from retry, timeout losing the draft, cross-session contamination, adversarial eval missing/stale/mock-only. Judge probes live: misspelled/paraphrased requests, corrections, topic switches, provider-down.
- social identity (provider sign-in present, `docs/modules/social-identity.md`): sign-up creating an unapproved account with access, linking on unverified/divergent e-mail, provider resolving to the system account, credential login broken, or claimed working before live provider sign-in. Judge probes matched, unmatched-pending, system-account-refused live.
