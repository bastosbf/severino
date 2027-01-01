// MCP served smoke — declared is not served, fail-closed.
//
// A registry that declares MCP enabled is a contract, not a server.
// Compliance requires served proof: a live MCP endpoint answering
// initialize, tools/list matching the registry's mcp-exposure
// operations exactly, one authenticated read call under the app's
// own identity, and the same class of call rejected without auth.
// Declared-only is incomplete, never compliant; an owner opt-out is
// the only declared way to have no server.
//
// Evidence: .severino/mcp-evidence.json, produced by this tool
// against the live endpoint, never hand-typed into compliance:
//   { version: 1, endpoint: "https://.../mcp", checkedAt: ISO,
//     initialize: { ok: true, protocolVersion, serverName },
//     toolsList: { tools: ["note.list", ...] },
//     readCall: { operation, ok: true, auth: "app" },
//     unauthorized: { operation, rejected: true, status: 401 } }
// Evidence carries no credential: a token/secret field fails.
//
// CLI: node tool/mcp_smoke.mjs --endpoint https://host/mcp \
//        --registry .severino/operations.json \
//        --token-env MCP_SMOKE_TOKEN --out .severino/mcp-evidence.json
// The token is read from the named env var and never printed. The
// read operation is registry.mcp.smokeRead { operation, arguments }
// or the first mcp-exposure read operation with {} arguments.
import { readFileSync, writeFileSync } from 'node:fs';

export const MCP_EVIDENCE_MAX_AGE_DAYS = 30;

export function mcpOperations(registry) {
  return (registry?.operations ?? []).filter((op) => op?.exposure === 'mcp');
}

export function classifyMcp(registry, evidence, { now = new Date() } = {}) {
  if (registry?.mcp?.enabled === false) return 'opted-out';
  if (registry?.mcp?.enabled !== true) return 'undeclared';
  return validateMcpServedEvidence(registry, evidence, { now }).length
    ? 'declared-only' : 'served-proven';
}

export function validateMcpServedEvidence(registry, evidence, { now = new Date() } = {}) {
  const failures = [];
  const fail = (m) => failures.push(m);
  if (registry?.mcp?.enabled !== true) return failures;
  if (!evidence || typeof evidence !== 'object') {
    fail('mcp: declared enabled but no served proof (.severino/mcp-evidence.json from tool/mcp_smoke.mjs) — declared-only is incomplete, never compliant (mcp_declared_only_incomplete)');
    return failures;
  }
  const raw = JSON.stringify(evidence);
  if (/"(token|secret|password|authorization|api[_-]?key)"\s*:/i.test(raw))
    fail('mcp: evidence carries a credential field — proof never contains secrets (mcp_evidence_secret)');
  if (!/^https:\/\//.test(String(evidence.endpoint ?? '')))
    fail('mcp: served evidence needs the https endpoint it probed (mcp_served_unproven)');
  const checkedAt = Date.parse(evidence.checkedAt ?? '');
  if (!Number.isFinite(checkedAt) || checkedAt > now.getTime() + 86400000)
    fail('mcp: served evidence checkedAt missing or in the future (mcp_served_unproven)');
  else if (now.getTime() - checkedAt > MCP_EVIDENCE_MAX_AGE_DAYS * 86400000)
    fail(`mcp: served evidence older than ${MCP_EVIDENCE_MAX_AGE_DAYS} days — re-run the smoke, a dead server keeps old proof (mcp_evidence_stale)`);
  const init = evidence.initialize ?? {};
  if (init.ok !== true || !String(init.protocolVersion ?? '').trim() ||
      !String(init.serverName ?? '').trim())
    fail('mcp: initialize not proven (ok + protocolVersion + serverName) (mcp_served_unproven)');
  const expected = mcpOperations(registry).map((op) => op.name).sort();
  const served = Array.isArray(evidence.toolsList?.tools)
    ? [...evidence.toolsList.tools].sort() : null;
  if (!served || JSON.stringify(served) !== JSON.stringify(expected))
    fail(`mcp: tools/list ${JSON.stringify(served)} does not match registry mcp operations ${JSON.stringify(expected)} — registry right, server wrong/absent (mcp_tools_mismatch)`);
  const byName = new Map((registry.operations ?? []).map((op) => [op.name, op]));
  const read = evidence.readCall ?? {};
  const readOp = byName.get(read.operation);
  if (read.ok !== true || read.auth !== 'app' || !readOp ||
      readOp.exposure !== 'mcp' || readOp.kind !== 'read')
    fail('mcp: no authenticated read call proven under app identity (readCall ok, auth "app", mcp read operation) (mcp_served_unproven)');
  const unauth = evidence.unauthorized ?? {};
  const unauthOp = byName.get(unauth.operation);
  const needsAuth = unauthOp && unauthOp.auth?.public !== true;
  if (unauth.rejected !== true || !needsAuth ||
      !(unauth.status === 401 || unauth.status === 403 ||
        unauth.error === 'permission_denied'))
    fail('mcp: unauthenticated call not proven rejected (401/403/permission_denied on an auth-required operation) — open MCP auth is a bypass (mcp_auth_open)');
  return failures;
}

async function rpc(fetchImpl, endpoint, headers, id, method, params) {
  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json',
      accept: 'application/json, text/event-stream', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch {
    const line = text.split('\n').find((l) => l.startsWith('data:'));
    if (line) try { body = JSON.parse(line.slice(5)); } catch { /* keep null */ }
  }
  return { status: res.status, body };
}

export async function runMcpSmoke({ endpoint, registry, authHeaders = {},
    fetchImpl = fetch, now = new Date() }) {
  const failures = [];
  const evidence = { version: 1, endpoint, checkedAt: now.toISOString() };
  const smokeRead = registry?.mcp?.smokeRead ??
    { operation: mcpOperations(registry).find((op) => op.kind === 'read')?.name,
      arguments: {} };
  let init;
  try {
    init = await rpc(fetchImpl, endpoint, authHeaders, 1, 'initialize', {
      protocolVersion: '2025-03-26', capabilities: {},
      clientInfo: { name: 'severino-mcp-smoke', version: '1' } });
  } catch (e) {
    return { evidence, failures: [`mcp: endpoint unreachable (${e?.cause?.code ?? e?.message ?? 'fetch failed'}) — declared-only is incomplete (mcp_declared_only_incomplete)`] };
  }
  const initResult = init.body?.result;
  if (init.status !== 200 || !initResult)
    failures.push(`mcp: initialize answered ${init.status} without result — server absent or wrong (mcp_served_unproven)`);
  evidence.initialize = { ok: Boolean(initResult),
    protocolVersion: initResult?.protocolVersion ?? null,
    serverName: initResult?.serverInfo?.name ?? null };
  const list = await rpc(fetchImpl, endpoint, authHeaders, 2, 'tools/list', {});
  evidence.toolsList = { tools: (list.body?.result?.tools ?? [])
    .map((t) => t.name).sort() };
  const read = await rpc(fetchImpl, endpoint, authHeaders, 3, 'tools/call',
    { name: smokeRead.operation, arguments: smokeRead.arguments ?? {} });
  evidence.readCall = { operation: smokeRead.operation,
    ok: read.status === 200 && Boolean(read.body?.result) &&
      read.body.result.isError !== true, auth: 'app' };
  const unauth = await rpc(fetchImpl, endpoint, {}, 4, 'tools/call',
    { name: smokeRead.operation, arguments: smokeRead.arguments ?? {} });
  const unauthError = unauth.body?.error;
  evidence.unauthorized = { operation: smokeRead.operation,
    rejected: unauth.status === 401 || unauth.status === 403 ||
      Boolean(unauthError) || unauth.body?.result?.isError === true,
    status: unauth.status,
    ...(unauthError?.data?.code ? { error: unauthError.data.code } : {}) };
  failures.push(...validateMcpServedEvidence(registry, evidence, { now }));
  return { evidence, failures };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (name) => { const i = process.argv.indexOf(name);
    return i >= 0 ? process.argv[i + 1] : null; };
  const endpoint = arg('--endpoint');
  const registry = JSON.parse(readFileSync(
    arg('--registry') ?? '.severino/operations.json', 'utf8'));
  const tokenEnv = arg('--token-env');
  const token = tokenEnv ? process.env[tokenEnv] : null;
  if (!endpoint) { console.error('usage: mcp_smoke --endpoint https://host/mcp [--token-env ENV] [--out file]'); process.exit(2); }
  if (tokenEnv && !token) { console.error(`mcp smoke: env ${tokenEnv} empty — app identity required`); process.exit(2); }
  const { evidence, failures } = await runMcpSmoke({ endpoint, registry,
    authHeaders: token ? { authorization: `Bearer ${token}` } : {} });
  const out = arg('--out');
  if (out && !failures.length) writeFileSync(out, JSON.stringify(evidence, null, 2) + '\n');
  for (const f of failures) console.error(f);
  console.log(failures.length ? 'MCP smoke: FAIL (declared-only/incomplete)'
    : `MCP smoke: served-proven (${evidence.toolsList.tools.length} tools)`);
  process.exit(failures.length ? 1 : 0);
}
