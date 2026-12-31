# Product/UX Judge

The Judge is Severino's independent product verdict. The builder never judges its own build; a green checklist can still fail. An owner-found hole after handover is a process FAIL.

UX budgets: `docs/ux-system.md`.

## Rubric (100)

| Category | Points | Evidence required |
|---|---:|---|
| Completeness and journeys | 25 | Completeness matrix cells exercised live, control by control per role/state; core entities <=2 taps; inverse flows; owner/operator/customer journeys |
| UX and interaction | 20 | Visual-evidence manifest: mobile (~390px) + desktop, first viewport, measured budgets (`docs/ux-system.md`); primary action visible; feedback audit; objective copy; category pattern |
| States, errors, recovery | 10 | Empty/full/loading/error/offline/no-permission/duplicate/expired states captured; empty states offer the primary action; retry and recovery paths |
| Accessibility and responsiveness | 10 | Contrast, touch targets, keyboard/focus where applicable, text scaling, light/dark when supported, no clipped primary UI |
| Security and data | 15 | Auth model matches data, deny-by-default rules, negative tests, identity/dedup, tenant/role isolation, secrets handling |
| Performance | 5 | Fresh signed-in home interactive time, route timings, bundle/query risks; >10s home is a hard fail |
| Analytics and day-2 | 10 | Analytics collecting visibly, admin delivered, recovery, staff/role changes, export opened, restore path, audit, alerts/cost/shutdown scaled to risk |
| Autonomy and burden | 5 | Burden recorded; doable/already-authorized work executed without owner order or confirmation ask; human steps only the irreducible residue after exhausted routes, surface prepared before asking (`docs/human-steps-card.md`); resume after human act without new order; signed-in smoke |

Minimums: total >=80, completeness >=18/25, UX >=14/20, security >=12/15,
no hard fail. Scores without artifacts are zero.

## Atomic items, derived score

The Judge never types a score. It judges the binary catalog in template
`tool/judge_score.mjs` (rubricVersion 2; v1 totals not comparable in
autonomy): each item `pass`/`fail`/`na` with evidence pointer, `na` only
where allowed. Scores/total/hard fails are derived by that versioned rule;
the gate recomputes and fails divergent values, missing/unknown items,
nonexistent evidence paths, `evidenceSha256` mismatches. Evidence records
`rubricVersion`, Judge and builder model families, and `independence`:
blind first pass recorded (`firstPassRecordedAt`) before exposure to
builder/Tester/Reviewer verdicts (`judge_anchored`); retries declare
`retryContext: answer-and-error-only` (`retry_carries_reasoning`). Item changes bump it.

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

## Evidence: trajectory and measurement, not claim

`.severino/judge.json` records verdict, category scores, hard fails, and
evidence references; `.severino/evidence.json` carries the summary the gate
validates, including `judge.visualEvidence`. Each journey entry names role,
viewport, starting state, steps, expected result, observed result, timing,
and screenshot/video/log path or URL, inspectable by someone not
present. Temporal evidence mandatory: timestamped boot/auth sequence (persisted
boot → home no login frame; signed-out boot → login; fresh sign-in autofill;
slow/offline retry) and post-action trajectory per action
(transition, intermediate, declared next action direct; dead intermediate,
empty-as-loading, mic without dictation, prefilled name hard-fail). Screenshots prove none.
Visual evidence per core screen/role (`docs/ux-system.md`): mobile +
desktop first viewport, measured `firstViewport`, states, feedback and
action audits. Never store passwords, tokens, codes, or unnecessary
personal data in evidence.

Example shape:

```json
{
  "verdict": "fail",
  "rubricVersion": 2,
  "modelFamily": "family-a",
  "builderModelFamily": "family-b",
  "items": [{"id": "core_journeys_live", "result": "pass",
             "evidence": "evidence/judge/owner-mobile.png"},
            {"id": "first_viewport_budget", "result": "fail",
             "evidence": "evidence/judge/home-mobile.png"}],
  "total": 72,
  "scores": {"completeness": 16, "ux": 13, "statesRecovery": 7,
    "accessibilityResponsiveness": 8, "securityData": 14,
    "performance": 4, "analyticsDay2": 6, "autonomyBurden": 4},
  "hardFails": ["first_viewport_budget"],
  "journeys": [{"role": "owner", "viewport": "390x844",
    "steps": ["fresh load", "sign in", "open core entity"],
    "result": "pass", "evidence": "evidence/judge/owner-mobile.png"}],
  "visualEvidence": [
    {"screen": "home", "role": "owner", "viewport": "390x844",
     "state": "populated", "screenshot": "evidence/judge/home-mobile.png",
     "firstViewport": {"chromePct": 22, "noticePct": 0,
       "primaryContentPct": 68, "primaryActionVisible": true},
     "feedback": {"maxStackedNotices": 0, "transientAsBanner": false},
     "primaryAction": {"label": "New item", "present": true,
       "visibleInFirstViewport": true, "worksForRole": true}}],
  "escapedDefects": []
}
```

## Escaped defects

An escaped defect is a hole found after handover that the process should
have caught — process FAIL, logged with severity, journey, evidence, date,
cause class. Owner decisions presented before building are not defects.
Severe escapes reopen the verdict; every UX escape adds a seeded
`eval/ux/` case in the fix change.

**Escape closes only with executable regression.** Each entry in
`judge.escapedDefects` carries `regressionTest`: path to an existing
test/gate/matrix check in the repo that would have caught it, added in
the same change as the fix. The gate fails evidence where it is missing
or points at a nonexistent file (`escape_without_regression`). A prose
lesson, retro spec, or promise does not close an escape. Each entry also
carries `escapeClass` (failure-shape slug) and `priorGate` (the defense
that already existed for that class before the delivery started, or `null`
when novel) — the gate fails evidence missing them, because the
repeated-escape rate (`docs/repeated-escape-rate.md`, a release criterion)
must always be computable. Example entry:
`{"severity":"high","journey":"sign-in","causeClass":"ux_miss","escapeClass":"login_flash","priorGate":null,"ownerNamedBefore":true,"regressionTest":"test/sign_in_regression_test.dart"}`. Escapes are also classified into the escape ledger (`benchmark/escapes.json`) so both repeated-escape rates stay computable (`docs/repeated-escape-rate.md`).
Eval reports count escapes, repeated escapes, and owner interventions; a
cheaper build that creates owner QA work is not cheaper.
