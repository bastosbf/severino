# Tool-first / MCP by design — 2026-12-31

Owner-found hole: AI-first was canon, but nothing made every service a
tool for the AI. Audit: conversational assistant was a conditional
module (tools per feature when an assistant exists), completeness
cells named no operation, addressable meant deep link by ID, template
UI wrote Firestore directly from pages, MCP appeared nowhere.

Design (owner-corrected same day): every user-facing capability is a
named operation in `.severino/operations.json` — input/output schema,
auth, confirmation when sensitive, idempotency, typed errors, audit.
UI and AI are clients of the same operation. MCP is the registry's
binding and is on by design: an app with auth exposes MCP under the
same identity, roles, and permissions as the app, no bypass; a public
app exposes declared public reads and authenticated writes. MCP
opt-out is a declared owner decision with a reason; `internal-only`
operations declare a reason. Timid optional exposure was the first
draft and the owner rejected it: "app has auth, MCP has it too."

Gate `tool/operation_registry_gate.mjs`, mutants seeded and failing:
capability without operation, operation drift, no auth/schema,
exposure undeclared, public write, sensitive/destructive without
confirmation, write without idempotency/audit, untyped errors, MCP
absent without owner opt-out, MCP auth not same-as-app, MCP roles
diverging from app roles, internal-only without reason, assistant
exposure without assistant manifest, UI-only Firestore write outside
the operation layer. Passing: MCP on same-identity, declared owner
opt-out, public read of declared public data, write inside the layer.
Template notes refactored through `lib/operations/note_operations.dart`
and ships a real registry (MCP enabled, same-as-app).

Limits: registry is declared contract — runtime MCP server transport
is app implementation, gate proves declaration, permission parity, and
the detectable UI-bypass shape, not a live MCP handshake; write-shape
scan is heuristic (Firestore shapes in lib/), cross-file/service
indirection is Judge-live territory. Existing apps fail closed until
they declare a registry — intended tightening, severinify path.
