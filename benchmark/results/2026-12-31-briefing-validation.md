# Briefing validation — 2026-12-31

Item-by-item against current state, including 2026-12-29/30 rounds.
Validated items entered executable; duplicates/rejected recorded so
they do not return as prose lessons. No new skill. Synthetic mutants
never enter the escape ledger.

## 1. Fake MCP packages (stealer at startup) — validated, gate

Severino declares the MCP it *exposes* (operations registry), but
nothing declared MCP/tool servers an app/agent *consumes*: a config
file (`.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`, ...)
installing an unpinned, search-suggested package ran third-party
code at startup unchecked.

`agent_boundary_gate.mjs` now fails, only when such a config exists:
server not declared in `.severino/mcp-servers.json`
(`mcp_server_undeclared`); source not official-registry/vendor/local,
install not at the declared exact version (`package@x.y.z` /
`package==x.y.z`), or download piped into a shell
(`mcp_server_unpinned`); literal secret in config env
(`mcp_secret_literal`, `${PLACEHOLDER}` passes); remote URL not
https or not matching its declaration. Example ships as
`.severino/mcp-servers.example.json`. Seeded mutants fail; declared
pinned server passes.

Limit: declaration is provenance recorded, not registry-verified;
hash/lockfile verification of the installed artifact is not claimed.

## 2. Labs under attack / employee credentials — duplicate, rejected

Credential scope already gate-enforced 2026-12-29: secrets declared
by name, least scope, home in CI/vault, agent access none/ephemeral,
permanent production access fails. Test-environment credentials are
the same boundary (`production` declared explicitly). No design
change; rejected again with reason.

## 3. Model price step / routed alias billed as another — validated in part

Price step duplicates the 2026-12-29 pin rule (`reviewBy`,
non-introductory `priceBasis`). New hole: a floating/routed alias
(`*-latest`, `model: 'auto'|'default'|'latest'`) names no exact
model, so served/billed model can change under the name and the pin
declaration itself could pin an alias. Now `model_alias_routed`
fails both shapes, seeded. Exact IDs keep the existing pin rule.

Limit: alias assembled at runtime or stored server-side is outside
the static scan, as declared for pins before.

## 4. Retry without old reasoning; wrong answer anchors verification — validated, gate

Real hole: the Judge *received* Tester/Reviewer reports before
judging, and evidence recorded model families but not exposure
order. Independence was separation of builder, not blindness to
prior conclusions.

Now: Judge records a blind first pass before seeing
builder/Tester/Reviewer verdicts or reasoning, reconciles after.
Evidence requires `judge.independence {blindFirstPass: true,
sawPriorVerdictBeforeFirstPass: false, firstPassRecordedAt}`
(`judge_anchored`), optional first-pass evidence pointer checked;
retries (`judge.retries > 0`) require
`retryContext: answer-and-error-only` (`retry_carries_reasoning`).
Same rubric items/points; comparability note in `judge_score.mjs`.
Seeded anchored/retry mutants fail; clean evidence passes.

Limit: exposure order is a recorded declaration, not observable by
the gate; a false declaration is an honesty escape, not a gate pass
the tool can detect.

## 5. China/US regulation — rejected, no design change

No rule, gate, or template decision changes today. Mapping
regulation into prose would be a lesson without a check; rejected.

## Context and ledger

Always-loaded `AGENTS.md` within its 1,200-word cap after offsetting
trims; Judge/boundaries/product-judge within caps. Ledger: no new
entry (external briefing, synthetic mutants). Rates unchanged from
the ledger tool at check time.
