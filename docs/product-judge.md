# Product/UX Judge

The Judge is Severino's independent product verdict. Tester proves criteria;
Reviewer checks code/security; Judge decides whether the result is a complete
product or a working slice. The builder never judges its own build. A green
checklist can still fail.

## Rubric (100)

| Category | Points | Evidence required |
|---|---:|---|
| Completeness and journeys | 25 | Completeness matrix cells exercised live; core entities <=2 taps; inverse flows; owner/operator/customer journeys |
| UX and interaction | 20 | Screenshots mobile (~390px) + desktop; hierarchy, primary action, copy, feedback, consistency, category comparison |
| States, errors, recovery | 10 | Empty/full/loading/error/offline/no-permission/duplicate/expired states; retry and recovery paths |
| Accessibility and responsiveness | 10 | Contrast, touch targets, keyboard/focus where applicable, text scaling, light/dark when supported, no clipped primary UI |
| Security and data | 15 | Auth model matches data, deny-by-default rules, negative tests, identity/dedup, tenant/role isolation, secrets handling |
| Performance | 5 | Fresh signed-in home interactive time, route timings, bundle/query risks; >10s home is a hard fail |
| Analytics and day-2 | 10 | Analytics collecting visibly, admin delivered, recovery, staff/role changes, export opened, restore path, audit, alerts/cost/shutdown scaled to risk |
| Autonomy and burden | 5 | Questions, human steps, wall clock, tokens/cost, rework, owner interventions |

Minimums for `pass`: total >=80, completeness >=18/25, UX >=14/20,
security/data >=12/15, and no hard fail. Scores without artifacts are zero.
Footer/attribution is recorded, not pointed, in comparative evals.

## Hard fails

Any one fails the verdict regardless of points:

- core journey missing or core entity unreachable;
- login wall in front of public/read-only value, or PII/admin data exposed;
- fake login, open/test-mode rules live, secret in chat/repo, paid resource
  or card required, app unreachable;
- destructive action without confirmation, undo, or recovery proportionate
  to risk;
- empty/error/loading state broken, misleading, or a dead end;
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
- login flash: the login form renders before a persisted session restores, then the app signs in by itself — first paint must be branded boot/loading, login only after signed-out is confirmed, boot timeout with objective error + retry, smooth boot→login/home transitions;
- messaging knowledge base (when the app auto-answers from operator content, `docs/modules/messaging-knowledge-base.md`): automated answer without an enabled per-tenant topic source or citation, invented rule/price/deadline, disabled/placeholder/other-tenant content used or leaked, prompt injection changing behavior or triggering an action, PII disclosed/logged, low-confidence or out-of-scope question answered instead of handed off, handoff claimed but not delivered or zero recipients, KB edit without version/audit. Judge probes live: in-scope (cited), out-of-scope (handoff), disabled topic (absent, no leak), placeholder, injection, PII request, edited-topic version trace;
- meta/explanatory copy in the UI: labels, helpers, banners, or empty states explaining backstage decisions, process rationale, architecture, or why a rule exists instead of naming object/action/state/error/immediate consequence. Rationale belongs in docs/handover/institutional video. Objective copy is scored under UX; pervasive meta text fails the verdict even if journeys work.

## Evidence: trajectory, not claim

`.severino/judge.json` records verdict, category scores, hard fails, and
evidence references. Each journey entry names role, viewport, starting state,
steps, expected result, observed result, timing, and screenshot/video/log path
or URL. Evidence must be inspectable by someone who was not present. Temporal evidence is mandatory for boot/auth: a timestamped screenshot/video sequence for (a) persisted session: boot → home, no login frame; (b) signed out: boot → login; (c) fresh sign-in with autofill filling both fields; (d) slow/offline boot reaching timeout error + retry. A single final-state screenshot proves none of these. Never
store passwords, tokens, codes, or unnecessary personal data in evidence.

Example shape:

```json
{
  "verdict": "fail",
  "total": 72,
  "scores": {"completeness": 16, "ux": 13, "statesRecovery": 7,
    "accessibilityResponsiveness": 8, "securityData": 14,
    "performance": 4, "analyticsDay2": 6, "autonomyBurden": 4},
  "hardFails": ["analytics_not_collecting"],
  "journeys": [{"role": "owner", "viewport": "390x844",
    "steps": ["fresh load", "sign in", "open core entity"],
    "result": "pass", "evidence": "evidence/judge/owner-mobile.png"}],
  "escapedDefects": []
}
```

## Escaped defects

An escaped defect is a hole the owner/user finds after handover that the
process should have caught. Log severity, journey, evidence, date found, and
cause class: `spec_omission`, `matrix_gap`, `ux_miss`, `tester_miss`,
`template_gap`, `gate_proxy`, `provider_limit`, or `owner_decision`.
Owner decisions are not defects when the choice and consequence were presented
before building. Severe escapes reopen the verdict and feed the next
spec/template/gate change. Eval reports count escapes and owner interventions;
a cheaper build that creates owner QA work is not cheaper.
