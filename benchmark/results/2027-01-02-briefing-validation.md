# Briefing validation — 2027-01-02

Validated item by item against current main under the owner's
standing daily-evolution approval. All five items named a real
hole next to an existing gate; each entered as gate tightening in
`templates/flutter-firebase/tool/agent_boundary_gate.mjs` with
seeded mutants. No new skill, no loose prose, no tag/release.

## 1. Dated price/cache validity, measured write/read — entered

Already covered: pin `reviewBy` <=180d, non-intro `priceBasis`,
routed alias fails, caching requires declared cache-write/read
components (2026-12-29..2027-01-01). Hole: price itself was
undated, and cache economics could be asserted with no measured
write/read tokens. Now pins require `priceAsOf` +
`priceValidUntil` covering today (<=180d horizon;
`model_price_undated`/`model_price_expired`), and caching in code
requires a fresh `cacheMeasurement` {writeTokens>0, readTokens>=0,
measuredAt <=90d} (`model_cache_unmeasured`) — measured tokens,
never an assumed hit ratio.

## 2. Vendor telemetry, sensitive fields, subprocessor inventory — entered

Already covered: declared collection, <=5 events with purpose,
PII parameters, undeclared event/identifier/fingerprint fails
(2026-12-30). Hole: declaration never named who receives the
data, and context fields (title/path/project name) were not PII.
Now `vendor` + `subprocessors` inventory is required
(`telemetry_vendor_undeclared`) and title/window_title/path/
file_path/project_name/project/url/document_title parameters fail
as PII. Template analytics declaration updated.

## 3. Agent publication — entered

Already covered: autonomy (authorized/doable executes, ask only
irreducible residue), deny holds on every path, credential scope
none/ephemeral, preservation post-checks. Hole: nothing declared
where an autonomous agent may publish, who reviews the artifact,
how it is stopped, or that signature != intent. New
`agent_publication` check: auto-publish agent config without
`.severino/publication.json` fails; declaration requires exact
https `allowedDestinations`, `artifactReview`
owner-review|independent-judge, a named `killSwitch`,
`credentialRotationDays` 1-90, and `intentConfirmation:
owner-intent` AND `signatureVerification: true` as separate
checks (`signature_not_intent`).

## 4. Shell allow-list scope — entered

Already covered: approve-all/bypass/wildcard shell fails, real
`.env` in tree fails (2027-01-01). Hole: a narrow read-only entry
could still aim outside the workspace (`Bash(cat /etc/...)`,
`../`) or allow-list destructive/network/environment verbs —
bash-only approval is still a shell. Now allow entries reaching
absolute/home/parent paths or env files fail
(`shell_allow_outside_workspace`), and rm/mv/dd/curl/wget/nc/ssh/
scp/printenv/env verbs fail (`shell_allow_dangerous_verb`).
Workspace-relative narrow commands pass.

## 5. Agent incident owner/deadline/report — entered with item 3

No prior incident contract existed for autonomous publication.
`publication.json` requires `incident {owner,
responseDeadlineHours 1-72, reportTo}` (`agent_incident_unowned`)
— an incident with no named owner, deadline, and report route is
discovered by users, not handled.

## Proof, context, ledger

- Seeded mutants fail: undated/expired price, unmeasured cache,
  undeclared telemetry vendor, title/file_path/project_name
  parameters, shell outside workspace, dangerous shell verb,
  undeclared publication, signature-as-intent, non-https
  destination, unowned incident. Honest shapes pass.
- Migration: `publication.json` declaration added, gate version
  2027-01-02.1, template stamp regenerated.
- Ledger unchanged (external briefing, synthetic mutants):
  gate 65.0% (13/20), owner 70.0% (14/20), 1 repeated hard-fail;
  release criteria still fail.
