// Mutant round: MCP served proof. Registry right is not served.
import { test } from 'node:test';
import assert from 'node:assert';
import { classifyMcp, validateMcpServedEvidence, runMcpSmoke } from './mcp_smoke.mjs';

const registry = { version: 1, appAuth: 'required',
  mcp: { enabled: true, auth: 'same-as-app', rateLimitPerMinute: 60 },
  operations: [
    { name: 'note.list', kind: 'read', exposure: 'mcp', auth: { roles: ['member'] } },
    { name: 'note.create', kind: 'write', exposure: 'mcp', auth: { roles: ['member'] } },
    { name: 'note.purge', kind: 'write', exposure: 'internal-only', auth: { roles: ['admin'] } },
  ] };
const goodEvidence = () => ({ version: 1, endpoint: 'https://example.invalid/mcp',
  checkedAt: new Date().toISOString(),
  initialize: { ok: true, protocolVersion: '2025-03-26', serverName: 'fixture' },
  toolsList: { tools: ['note.create', 'note.list'] },
  readCall: { operation: 'note.list', ok: true, auth: 'app' },
  unauthorized: { operation: 'note.list', rejected: true, status: 401 } });

test('served-proven passes and classifies', () => {
  assert.deepEqual(validateMcpServedEvidence(registry, goodEvidence()), []);
  assert.equal(classifyMcp(registry, goodEvidence()), 'served-proven');
  assert.equal(classifyMcp(registry, null), 'declared-only');
  assert.equal(classifyMcp({ mcp: { enabled: false } }, null), 'opted-out');
});

for (const [label, mutate, code] of [
  ['no evidence', () => null, 'mcp_declared_only_incomplete'],
  ['tools missing', (e) => { e.toolsList.tools = ['note.list']; return e; }, 'mcp_tools_mismatch'],
  ['tools extra internal op leaked', (e) => { e.toolsList.tools.push('note.purge'); return e; }, 'mcp_tools_mismatch'],
  ['auth open', (e) => { e.unauthorized = { operation: 'note.list', rejected: false, status: 200 }; return e; }, 'mcp_auth_open'],
  ['read not proven', (e) => { e.readCall.ok = false; return e; }, 'mcp_served_unproven'],
  ['stale proof', (e) => { e.checkedAt = '2020-01-01T00:00:00Z'; return e; }, 'mcp_evidence_stale'],
  ['secret in evidence', (e) => { e.token = 'x'; return e; }, 'mcp_evidence_secret'],
]) {
  test(`mutant: ${label} fails`, () => {
    const f = validateMcpServedEvidence(registry, mutate(goodEvidence()));
    assert.ok(f.some((x) => x.includes(code)), `${code} not in:\n${f.join('\n')}`);
  });
}

// Fake live server: behavior switches per mutant.
function fakeServer({ tools = ['note.list', 'note.create'], openAuth = false,
    down = false } = {}) {
  return async (url, opts) => {
    if (down) throw Object.assign(new Error('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
    const req = JSON.parse(opts.body);
    const authed = Boolean(opts.headers.authorization);
    const reply = (status, body) => ({ status, text: async () => JSON.stringify(body) });
    if (req.method === 'initialize')
      return reply(200, { jsonrpc: '2.0', id: req.id, result: {
        protocolVersion: '2025-03-26', serverInfo: { name: 'fixture', version: '1' } } });
    if (req.method === 'tools/list')
      return reply(200, { jsonrpc: '2.0', id: req.id,
        result: { tools: tools.map((name) => ({ name })) } });
    if (req.method === 'tools/call') {
      if (!authed && !openAuth) return reply(401, { error: 'unauthorized' });
      return reply(200, { jsonrpc: '2.0', id: req.id,
        result: { content: [{ type: 'text', text: '[]' }] } });
    }
    return reply(400, {});
  };
}
const smoke = (fetchImpl) => runMcpSmoke({ endpoint: 'https://example.invalid/mcp',
  registry, authHeaders: { authorization: 'Bearer fixture' }, fetchImpl });

test('live smoke: honest server is served-proven, evidence secret-free', async () => {
  const { evidence, failures } = await smoke(fakeServer());
  assert.deepEqual(failures, []);
  assert.ok(!JSON.stringify(evidence).includes('fixture') ||
    evidence.initialize.serverName === 'fixture');
  assert.ok(!JSON.stringify(evidence).includes('Bearer'));
});

test('mutant live: registry right, server absent fails declared-only', async () => {
  const { failures } = await smoke(fakeServer({ down: true }));
  assert.ok(failures.some((x) => x.includes('mcp_declared_only_incomplete')), failures.join('\n'));
});

test('mutant live: server wrong tools fails mismatch', async () => {
  const { failures } = await smoke(fakeServer({ tools: ['note.list'] }));
  assert.ok(failures.some((x) => x.includes('mcp_tools_mismatch')), failures.join('\n'));
});

test('mutant live: auth aberta fails open', async () => {
  const { failures } = await smoke(fakeServer({ openAuth: true }));
  assert.ok(failures.some((x) => x.includes('mcp_auth_open')), failures.join('\n'));
});
