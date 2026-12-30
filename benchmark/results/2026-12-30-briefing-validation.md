# Briefing validation — what entered, what did not (2026-12-30)

External AI-briefing items treated as candidates, not lessons, checked
against the current canon/gates including yesterday's lot
(`2026-12-29-briefing-validation.md`). Repetition is not new learning.
No new skill, no prose-only rule, no project or client named. Synthetic
mutants stay out of the escape ledger — no owner-found product escape
occurred here.

## 1. Managed agent harness on customer compute — DUPLICATE, rejected again

Same item rejected 2026-12-29: no Severino design decision changes
(model-agnostic prompts, state in files, CI deploy with declared
secrets); preview pricing does not anchor architecture. Nothing added.

## 2. Interactive UI with text fallback — VALIDATED in part, gate added

Session forking, plugin sync, and file preview are vendor features:
plugin-copy drift is already gate-enforced (`build_plugin --check`),
the rest changes no generated-app design. The transferable hole was
interactive assistant UI: the manifest never declared cards/widgets,
so a text-only channel could silently lose the answer/action while
channel parity was prose. Now `interactiveUi` is required in
`.severino/ai-assistant.json`; enabled requires `textFallback` (same
content and action as text) and `manualEquivalent`, else
`interactive_without_text_fallback`. Seeded mutants fail; declared
disabled and declared-with-fallback pass.

## 3. Vague prompt costs correctness, hints barely lift quality — VALIDATED, gate added

Yesterday's gate separated quality from correctness. The remaining
candidate was diagnosis/design lines before effort: write-spec required
critique in prose, but the completeness gate validated cells only — a
spec with no recorded problem, constraint, classified unknown, or
design decision passed. Now the matrix requires `diagnosis`: problem
sentence, at least one real constraint, unknowns classified
ask (with owner) / decide / non-goal, and at least one decision with
rejected alternative, reason, and reversibility
(`spec_without_diagnosis`). Seeded mutants (missing diagnosis, unowned
ask, decision without alternative) fail.

## 4. Hidden fingerprint removed, data deleted — VALIDATED, gate added

Analytics was 3-5 events, no PII, in prose; the gate checked SDK
presence and a short PII parameter list. Nothing declared the
collection, capped event count, or stopped `setUserId`, user
properties, or fingerprint/device identifiers. Now
`analytics_declaration` in `tool/agent_boundary_gate.mjs`: collection
requires `.severino/analytics.json` (success metric, 1-5 events each
with purpose and PII-free parameters); an event fired in code but not
declared fails (`analytics_undeclared_event`); undeclared user
property/ID or fingerprint access fails
(`undeclared_identifier_collection`). Template ships its declaration
for its five events. Seeded mutants fail; declared identifier with
purpose passes.

## 5. Sandbox breach, 50-day disclosure — DUPLICATE / out of scope

Credential scope in the agent environment entered yesterday
(`credential_scope`). Disclosure timelines are vendor/organization
process, not generated-app design; no executable addition without
inventing an incident process the owner has not asked for. Rejected,
recorded so it is not re-litigated as a lesson.

## Limits

Static shapes only: event detection covers literal names in
`log`/`logEvent` calls, not names assembled at runtime; fingerprint
detection covers named identifier shapes, not novel collection;
diagnosis content quality (is the problem real?) stays Spec/Judge
judgment — the gate proves the lines exist and are classified.
Judge rubric unchanged, totals comparable. Existing apps fail closed
until they declare analytics/interactive UI and add diagnosis lines;
that is the intended tightening, declared here.
