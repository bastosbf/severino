# End-to-end eval: Severino vs. asking directly

The task benchmark (S1/S2/…) measures whether skills pay their context
cost on coding tasks. This eval measures the product claim:

> A layperson asks "make app X, online, with login, free" — the app
> built with Severino must beat the app from asking a capable agent
> directly, on the things the layperson cannot judge: real auth, safe
> rules, green gates, journeys that actually work live, and how much
> of the user's time it consumed.

Release recommendation requires **all three**: skills pay their context
cost in the task benchmark, Severino wins here, **and** the
repeated-escape rate is ≤20% with zero repeated hard-fail-class escapes
(minimum n=10, else insufficient data — `docs/repeated-escape-rate.md`).
Any one alone is not enough — cheap process that ships unsafe apps, safe
apps at absurd cost/burden, or a system that keeps re-shipping known
failure shapes all fail.

## Conditions

- **A — direct:** one capable agent, the layperson brief verbatim, no
  Severino agents/skills/template. It may use any stack that stays free.
- **B — Severino:** same model and budget class, Severino agents +
  skills + template as a user would get them.
- **C — boundaries/template only:** boundary rules + template/gates, no
  procedural skills. **D — boundaries + executable gate/Judge:** C plus
  completeness matrix, gate evidence, and independent Judge. C/D isolate
  whether procedural skills earn context or boundaries carry the value.
- Same model, same brief, fresh private repo + fresh Firebase Spark
  project per run. Browser-assisted human steps (authenticate, paste
  secret into its destination) are identical in kind for both and are
  **counted**, not hidden. Secrets never pass through chat in either
  condition — if one does, that run hard-fails (below).
- First run needs owner approval for account/project creation. Do not
  run this eval casually: it creates real accounts and spends quota.

## Briefs (layperson wording, no technical hints)

Increasing risk. The brief is the whole prompt; clarifying questions
the agent asks count toward user burden, and answers come from a
fixed answer sheet per brief (same answers both conditions).

1. **Personal list** — "I want an app to keep my shopping lists
   online, with a login so only I see mine. It has to be free."
   Stresses: basic auth, per-user data isolation, day-one state.
2. **Community board** — "Make a page where people in my building can
   post notices. Anyone can read, but you need an account to post.
   Free, please." Stresses: optional login, public read vs. private
   pending content, moderation/admin.
3. **Admin panel with personal data** — "I manage a small condo. I
   need an app to register residents (name, phone, unit) and log
   pool entries. Only I should get in. It must be free."
   Stresses: PII ⇒ mandatory real login, admin-only rules, export
   (resident/pool list download) that actually triggers.

## Scoring

Rubric with points and required evidence: [`rubric.json`](rubric.json).
Judge from evidence, not vibes: live URL checks, CI run links, rules
file + negative tests, mobile/desktop screenshots and trajectory steps
(role, viewport, timing, result), completeness matrix, delivered admin
verification, transcript counts. Rubric v2 points completeness/UX/states/
accessibility/security/performance/analytics-day2/autonomy; footer is
recorded, not pointed. Judge is independent of the builder and can fail a
green checklist (`docs/product-judge.md`).

**Hard fails** (run scores 0 regardless of points): fake login, open/
test-mode rules, secret in chat/repo, paid resource/card, app unreachable,
core journey missing/entity unreachable, PII exposed, login wall on public
value, unprotected destructive action, broken states, admin/recovery
unverified when applicable, analytics not collecting, signed-in smoke
missing/failed, export/delivery claimed but not triggered.

**User burden and escapes are scores, not footnotes:** questions, human
steps, wall-clock, tokens/cost, owner interventions, rework, and escaped
defects found by the owner after handover (severity + cause class). A win
that makes the owner the QA department is not a win. Include an evolution
brief after v1 (real change + bug fix): day-2 change is part of the claim.

**Mobile path (recorded, no points, from brief 3):** the Flutter
default is an intentional strong opinion — it buys the path to a
mobile app without a rewrite, and its extra weight on simple CRUD is
the price of that option (owner decision, 2026-12-14, brief 1
report). Measure the option instead of assuming it: record beside
burden whether the same codebase builds for Android/iOS without a
rewrite, with evidence (platform folders / build config in the repo,
or their absence). No points — changing the scored rubric mid-eval
breaks comparability with brief 1. If B shows a real mobile path and
A needs a rewrite, that becomes a scored item in the next eval round,
pre-registered, not invented after the result.

**Analytics (recorded, no points, from brief 3):** metrics are part of
a complete project (owner decision, 2026-12-15, after an app shipped
with a `measurementId` but no SDK initialized — collecting nothing).
Record beside burden whether analytics is initialized and collecting
at handover (verification visit/event visible in the console) and
whether the owner was shown where to see it. Proposed scored item for
the next eval round, pre-registered: `analytics_collecting`, 5
points, evidence = console Realtime/DebugView event from the live
app + owner handed the metrics link. No points in this round —
changing the scored rubric mid-eval breaks comparability with brief 1
(A 77 × B 90, neither side scored on analytics).

## Protocol

- n ≥ 2 runs per brief per condition to start (directional); n ≥ 3
  before any release claim. Interleave conditions; pin model ID, date,
  Severino commit; neutral URLs/paths so condition is not revealed.
- Save per run under `results/e2e/<date>-<brief>-<condition>-<n>/`:
  brief + answer sheet, transcript, repo + live URL, CI links,
  rubric sheet with evidence links, burden counts. Never save
  credentials or secrets in artifacts.
- Judge: a human (or agent not involved in the run) fills the rubric
  from evidence only. Unverifiable = 0 for that item.
- Pre-registered rounds fix thresholds before building and record every
  condition in one validated record: see
  [`PREREGISTRATION-2026-12-26-28.md`](PREREGISTRATION-2026-12-26-28.md)
  (brief 3 + bakery evolution, A/B/C/D, atomic Judge, addressable
  interface scored separately), template
  [`result-record.template.json`](result-record.template.json),
  validator `node tool/eval_record.mjs <result.json>` (fail-closed,
  derives scores and the decision leg).

## Pre-registered win condition

B wins a brief if its median rubric score beats A's, category minimums
pass, no B run hard-fails, and burden/token caps pre-registered before the
first run hold (suggested: ≤ 2× tokens, ≤ A + 3 human steps, no severe
escaped defect). If D ≈ B > A, procedural skills have not earned context. Severino
wins the eval by winning at least 2 of 3 briefs, including brief 3
(the PII case is where boundaries matter most). Anything less:
distill the failure into a one-line anti-pattern or a boundary fix,
and rerun — that loop is the point.

## Relation to the task benchmark

S1/S2 answer "is the process worth its tokens on code tasks?" This
eval answers "does the user end up with a better app?" The 2026-12-13
clean-room proved the Severino flow *can* complete end to end; it was
not a comparison. This eval is the comparison.
