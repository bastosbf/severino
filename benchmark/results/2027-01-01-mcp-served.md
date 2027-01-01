# MCP served, not declared — 2027-01-01

Audit proposal approved by the owner (daily evolution loop, standing
approval): tool-first/MCP declared-only was counting as compliant
while no transport existed. Registry is a contract; compliance is a
server answering.

## Change

- `templates/flutter-firebase/tool/mcp_smoke.mjs`: live JSON-RPC
  smoke against the MCP endpoint — `initialize`, `tools/list`,
  one authenticated read `tools/call` under the app identity
  (token from a named env var, never printed or stored), and the
  same call without auth, which must be rejected (401/403/
  permission_denied). Writes `.severino/mcp-evidence.json` only on
  full pass; evidence is secret-free by gate.
- `operation_registry_gate.mjs`: `mcp.enabled: true` now requires
  served evidence — initialize proven, tools/list exactly the
  registry's mcp-exposure operations, authenticated read proven,
  unauthorized rejected, evidence <=30 days. Missing proof fails
  `mcp_declared_only_incomplete`: declared-only is incomplete,
  never compliant. Owner opt-out remains the only no-server state.
- Judge binary tightening (same items/points, declared in
  `judge_score.mjs`): declared-only MCP fails
  `matrix_cells_exercised`; unauthenticated MCP answering fails
  `deny_by_default_negative`.
- Migration dry-run: `mcp-evidence.json` declaration listed
  (trigger: registry with mcp enabled), gate version
  2027-01-01.2, template stamp regenerated (19 gate files).

## Mutants killed (seeded, synthetic — never in ledger)

Registry right + server absent (`mcp_declared_only_incomplete`),
forged evidence with tools missing/extra incl. internal-only leak
(`mcp_tools_mismatch`), open auth live and in evidence
(`mcp_auth_open`), read unproven, stale proof, secret in evidence.
Honest fake server passes served-proven end to end.

## Meaning for existing apps (generic)

An app whose registry declares MCP enabled but serves no transport
is now, correctly, incomplete — not compliant. It has three honest
states: serve the transport and prove it with the smoke, declare
the owner opt-out with reason, or stay incomplete and say so. The
template itself ships declared-only until the generated app serves
or opts out; the gate blocks calling that done. On free tiers
without a server runtime this is a real constraint, surfaced
instead of papered over: an external worker/endpoint or the
opt-out decision is the owner's, made explicitly.

## Ledger / scorecard

No ledger entry (synthetic mutants, no owner escape): repeated
gate 65.0% (13/20), owner 70.0% (14/20), 1 hard-fail repeated —
release criteria unchanged, still fail. Queue item
`evo-mcp-served` published to main, no tag/release, owner present
for the GitHub approval card; scorecard component
gates-template-judge notes MCP served proof.
