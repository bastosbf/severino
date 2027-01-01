// Operation-registry gate — tool-first by design, fail-closed.
//
// Every user-facing capability is born as a named operation (a tool):
// input/output schema, auth, confirmation when sensitive, idempotency,
// typed errors, audit. UI and AI assistant are clients of the same
// operation; neither re-implements the write. MCP is a binding of this
// registry, not a second API — and it is on by design: an app with
// auth exposes MCP under the same identity, roles, and permissions
// as the app, no bypass; a public app exposes declared public reads
// and authenticated writes. Opting out of MCP is a declared owner
// decision with a reason, never the timid default. Per-operation
// exposure: mcp (default) | assistant | internal-only (reason).
//
// Contract: .severino/operations.json
//   { version: 1, appAuth: "required"|"optional"|"public",
//     mcp: { enabled: true, auth: "same-as-app", rateLimitPerMinute: 60 }
//        | { enabled: false, optOut: { decidedBy: "owner", reason } },
//     implementationPaths: ["lib/operations/", ...],
//     operations: [{ name: "note.create", entity, action,
//       kind: "read"|"write", exposure, sensitive?: true,
//       input: { field: "string" }, output: { field: "string" },
//       auth: { roles: ["member"] } | { public: true, publicData: true },
//       confirmation: "required"|"not-required",
//       idempotency: "key"|"natural"|"not-applicable",
//       errors: ["not_found", ...], audit: true|false,
//       mcp?: { auth: "oauth"|"api-key"|"session", scope, rateLimitPerMinute } }] }
//
// Declared is not served: mcp.enabled requires served proof
// (.severino/mcp-evidence.json from tool/mcp_smoke.mjs: initialize,
// tools/list == registry, authenticated read, unauthorized rejected).
// Declared-only fails mcp_declared_only_incomplete — incomplete,
// never compliant. Owner opt-out is the only no-server state.
//
// Completeness-matrix included cells name their operation(s) in
// `operation` (string or array); a capability with no operation fails
// (capability_without_operation). Firestore writes in lib/ outside the
// declared implementationPaths fail (ui_write_bypasses_operation) —
// the detectable shape of a UI-only write path.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { validateMcpServedEvidence } from './mcp_smoke.mjs';

const EXPOSURES = new Set(['internal-only', 'assistant', 'mcp']);
const DESTRUCTIVE = /(delete|remove|revoke|transfer|purge|destroy)/i;

export function validateOperations(registry, { matrix = null, assistantDeclared = false, mcpEvidence = null } = {}) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const ops = Array.isArray(registry?.operations) ? registry.operations : null;
  if (!ops || !ops.length) {
    fail('operations: .severino/operations.json needs a non-empty operations array — every capability is a named operation (operation_registry_empty)');
    return failures;
  }
  // MCP by design: absence needs a declared owner opt-out.
  const mcp = registry?.mcp;
  if (!mcp || typeof mcp.enabled !== 'boolean')
    fail('operations: mcp exposure undeclared — MCP is on by design; declare mcp.enabled or an owner opt-out with reason (mcp_absent_without_optout)');
  else if (mcp.enabled === false &&
      (mcp.optOut?.decidedBy !== 'owner' || !String(mcp.optOut?.reason ?? '').trim()))
    fail('operations: MCP disabled without owner opt-out reason (mcp_absent_without_optout)');
  else if (mcp.enabled === true) {
    if (!['required', 'optional', 'public'].includes(registry?.appAuth))
      fail('operations: appAuth must be required|optional|public when MCP is enabled (mcp_auth_undeclared)');
    if (registry?.appAuth !== 'public' && mcp.auth !== 'same-as-app')
      fail('operations: app has auth, so MCP auth must be same-as-app — same identity, roles, permissions, no bypass (mcp_without_app_auth)');
    if (!(Number(mcp.rateLimitPerMinute) > 0))
      fail('operations: MCP needs rateLimitPerMinute (mcp_without_auth_scope)');
    for (const f of validateMcpServedEvidence(registry, mcpEvidence)) fail(f);
  }
  const byName = new Map();
  for (const op of ops) {
    const at = `operation '${op?.name ?? '?'}'`;
    if (!op?.name || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(op.name))
      fail(`${at}: name must be dotted lowercase (entity.action) (operation_unnamed)`);
    else if (byName.has(op.name)) fail(`${at}: duplicate operation name`);
    else byName.set(op.name, op);
    if (!op?.entity || !op?.action) fail(`${at}: entity and action required`);
    if (!['read', 'write'].includes(op?.kind)) fail(`${at}: kind must be read|write`);
    if (!EXPOSURES.has(op?.exposure))
      fail(`${at}: exposure must be internal-only|assistant|mcp — declared, never implied (operation_exposure_undeclared)`);
    if (!op?.input || typeof op.input !== 'object' || Array.isArray(op.input))
      fail(`${at}: input schema required (field -> type) (operation_without_schema)`);
    if (!op?.output || typeof op.output !== 'object' || Array.isArray(op.output) ||
        !Object.keys(op.output).length)
      fail(`${at}: output schema required (operation_without_schema)`);
    const roles = op?.auth?.roles;
    const isPublic = op?.auth?.public === true;
    if (!isPublic && (!Array.isArray(roles) || !roles.length))
      fail(`${at}: auth.roles required — an operation without permission is a hole (operation_without_auth)`);
    if (isPublic && op?.kind === 'write')
      fail(`${at}: public write operation — writes are authenticated and validated (operation_public_write)`);
    if (isPublic && op?.auth?.publicData !== true)
      fail(`${at}: public auth needs publicData: true declared — personal data is never public by default (operation_public_undeclared)`);
    if (!['required', 'not-required'].includes(op?.confirmation))
      fail(`${at}: confirmation must be required|not-required, declared (operation_confirmation_undeclared)`);
    if ((op?.sensitive === true || DESTRUCTIVE.test(op?.action ?? '')) &&
        op?.confirmation !== 'required')
      fail(`${at}: sensitive/destructive operation without confirmation (operation_without_confirmation)`);
    if (!['key', 'natural', 'not-applicable'].includes(op?.idempotency))
      fail(`${at}: idempotency must be key|natural|not-applicable (operation_idempotency_undeclared)`);
    if (op?.kind === 'write' && op?.idempotency === 'not-applicable')
      fail(`${at}: write without idempotency — retry must not duplicate (operation_without_idempotency)`);
    if (!Array.isArray(op?.errors) || !op.errors.length ||
        op.errors.some((e) => !/^[a-z][a-z0-9_]*$/.test(e)))
      fail(`${at}: typed errors required (snake_case codes) (operation_without_typed_errors)`);
    if (typeof op?.audit !== 'boolean')
      fail(`${at}: audit must be declared true|false (operation_audit_undeclared)`);
    if (op?.kind === 'write' && op?.audit !== true)
      fail(`${at}: write without audit trail (operation_without_audit)`);
    if (op?.exposure === 'assistant' && !assistantDeclared)
      fail(`${at}: assistant exposure but no .severino/ai-assistant.json — declare the assistant or keep it internal-only (assistant_operation_undeclared)`);
    if (op?.exposure === 'internal-only' && !String(op?.internalReason ?? '').trim())
      fail(`${at}: internal-only is the exception — declare internalReason, MCP is the default (internal_without_reason)`);
    if (op?.exposure === 'mcp') {
      if (registry?.mcp?.enabled === false)
        fail(`${at}: MCP exposure but registry MCP disabled — drift (operation_drift)`);
      const m = op.mcp ?? {};
      if (m.roles && JSON.stringify([...m.roles].sort()) !==
          JSON.stringify([...(roles ?? [])].sort()))
        fail(`${at}: MCP roles diverge from app roles — same permissions, no bypass (mcp_permission_diverges)`);
      if (m.scope && typeof m.scope !== 'string')
        fail(`${at}: mcp.scope must be a string (mcp_without_auth_scope)`);
      if (isPublic && op?.kind !== 'read')
        fail(`${at}: public MCP write — never (mcp_public_write)`);
    }
  }
  // Matrix cross-check: included capability -> named operation(s).
  if (matrix) {
    for (const [i, cell] of (matrix.cells ?? []).entries()) {
      if (cell?.status !== 'included') continue;
      const names = cell.operation == null ? []
        : Array.isArray(cell.operation) ? cell.operation : [cell.operation];
      if (!names.length) {
        fail(`completeness cell ${i + 1} (${cell.entity}/${cell.action}): included capability names no operation — UI and AI share the operation or it does not ship (capability_without_operation)`);
        continue;
      }
      for (const name of names) {
        const op = byName.get(name);
        if (!op) fail(`completeness cell ${i + 1}: operation '${name}' not in registry (operation_drift)`);
        else if (op.entity !== cell.entity)
          fail(`completeness cell ${i + 1}: operation '${name}' is entity '${op.entity}', cell is '${cell.entity}' (operation_drift)`);
      }
    }
  }
  return failures;
}

// Firestore write shapes outside declared implementation paths.
const WRITE_SHAPE =
  /(?:\.collection\([^)]*\)|\.doc\([^)]*\)|DocumentReference|CollectionReference|batch|transaction)[\s\S]{0,200}?\.(?:set|add|update|delete)\s*\(|(?:_notes|_note|doc\.reference|ref)\.(?:set|add|update|delete)\s*\(/;

export function checkOperationRegistry(root, fail, { matrix = null } = {}) {
  const path = join(root, '.severino/operations.json');
  if (!existsSync(path)) {
    if (matrix)
      fail('operations: .severino/operations.json missing — tool-first: every included capability is a named operation (operation_registry_missing)');
    return;
  }
  let registry;
  try { registry = JSON.parse(readFileSync(path, 'utf8')); }
  catch { fail('operations: .severino/operations.json is not valid JSON'); return; }
  const assistantDeclared = existsSync(join(root, '.severino/ai-assistant.json'));
  const evidencePath = join(root, '.severino/mcp-evidence.json');
  let mcpEvidence = null;
  if (existsSync(evidencePath)) {
    try { mcpEvidence = JSON.parse(readFileSync(evidencePath, 'utf8')); }
    catch { fail('mcp: .severino/mcp-evidence.json is not valid JSON (mcp_served_unproven)'); }
  }
  for (const f of validateOperations(registry, { matrix, assistantDeclared, mcpEvidence })) fail(f);

  const implPaths = Array.isArray(registry.implementationPaths) &&
    registry.implementationPaths.length
    ? registry.implementationPaths : ['lib/operations/'];
  const libDir = join(root, 'lib');
  if (!existsSync(libDir)) return;
  const walk = (dir, out = []) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p, out);
      else if (name.endsWith('.dart')) out.push(p);
    }
    return out;
  };
  for (const file of walk(libDir)) {
    const rel = relative(root, file).split(sep).join('/');
    if (implPaths.some((p) => rel.startsWith(p))) continue;
    const src = readFileSync(file, 'utf8');
    if (WRITE_SHAPE.test(src))
      fail(`operations: ${rel} writes Firestore outside the operation layer (${implPaths.join(', ')}) — UI-only write bypasses the shared operation (ui_write_bypasses_operation)`);
  }
}
