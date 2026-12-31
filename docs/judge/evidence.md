# Judge — evidence

Section of `docs/product-judge.md` (index). Load only when its trigger fires.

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
