// Mutant round: tool-first operation registry. Each mutant is a
// plausible one-line defect that passed before this gate existed.
import { test } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { validateOperations, checkOperationRegistry } from './operation_registry_gate.mjs';

const op = (over = {}) => ({
  name: 'note.create', entity: 'note', action: 'create', kind: 'write',
  exposure: 'mcp',
  input: { text: 'string' }, output: { id: 'string' },
  auth: { roles: ['member'] }, confirmation: 'not-required',
  idempotency: 'key', errors: ['validation_failed', 'permission_denied'],
  audit: true, ...over,
});
const readOp = () => op({ name: 'note.list', action: 'list', kind: 'read',
  input: {}, output: { notes: 'array' }, idempotency: 'not-applicable', audit: false });
const servedEvidence = (ops) => ({ version: 1, endpoint: 'https://example.invalid/mcp',
  checkedAt: new Date().toISOString(),
  initialize: { ok: true, protocolVersion: '2025-03-26', serverName: 'fixture' },
  toolsList: { tools: ops.filter((o) => o.exposure === 'mcp').map((o) => o.name) },
  readCall: { operation: 'note.list', ok: true, auth: 'app' },
  unauthorized: { operation: 'note.list', rejected: true, status: 401 } });
// Fixtures are served-proven by default: a read op + matching evidence.
// Declared-only is its own mutant below.
const reg = (ops, over = {}) => {
  const all = ops.some((o) => o.name === 'note.list') || over.mcp?.enabled === false || over.mcp === undefined && 'mcp' in over ? ops : [...ops, readOp()];
  return { version: 1, appAuth: 'required', mcp: { enabled: true, auth: 'same-as-app', rateLimitPerMinute: 60 }, implementationPaths: ['lib/operations/'], operations: all, ...over };
};
const ev = (registry) => ({ mcpEvidence: servedEvidence(registry.operations) });
const matrix = (cells) => ({ entities: ['note'], actors: ['member'], cells });
const cell = (over = {}) => ({ entity: 'note', actor: 'member', action: 'create',
  states: ['empty'], status: 'included', evidence: 'live journey create read-back',
  operation: 'note.create', ...over });

test('clean operation passes: MCP on, same identity as app', () => {
  assert.deepEqual(validateOperations(reg([op()]), { matrix: matrix([cell()]), ...ev(reg([op()])) }), []);
});

test('capability in matrix without operation fails', () => {
  const f = validateOperations(reg([op()]), { matrix: matrix([cell({ operation: undefined })]), ...ev(reg([op()])) });
  assert.ok(f.some((x) => x.includes('capability_without_operation')), f.join('\n'));
});

test('operation drift: cell names unknown operation', () => {
  const f = validateOperations(reg([op()]), { matrix: matrix([cell({ operation: 'note.fly' })]), ...ev(reg([op()])) });
  assert.ok(f.some((x) => x.includes('operation_drift')), f.join('\n'));
});

for (const [label, over, code] of [
  ['no auth', { auth: {} }, 'operation_without_auth'],
  ['no schema', { input: null }, 'operation_without_schema'],
  ['exposure undeclared', { exposure: 'public' }, 'operation_exposure_undeclared'],
  ['public write', { auth: { public: true, publicData: true } }, 'operation_public_write'],
  ['delete without confirmation', { name: 'note.delete', action: 'delete' }, 'operation_without_confirmation'],
  ['sensitive without confirmation', { sensitive: true }, 'operation_without_confirmation'],
  ['write without idempotency', { idempotency: 'not-applicable' }, 'operation_without_idempotency'],
  ['no typed errors', { errors: [] }, 'operation_without_typed_errors'],
  ['write without audit', { audit: false }, 'operation_without_audit'],
  ['assistant exposure undeclared', { exposure: 'assistant' }, 'assistant_operation_undeclared'],
]) {
  test(`mutant: ${label} fails`, () => {
    const f = validateOperations(reg([op(over)]), ev(reg([op(over)])));
    assert.ok(f.some((x) => x.includes(code)), `${code} not in:\n${f.join('\n')}`);
  });
}

test('mcp roles diverging from app roles fail', () => {
  const f = validateOperations(reg([op({ mcp: { roles: ['admin'] } })]), ev(reg([op()])));
  assert.ok(f.some((x) => x.includes('mcp_permission_diverges')), f.join('\n'));
});

test('MCP absent without owner opt-out fails; declared opt-out passes', () => {
  const noMcp = validateOperations(reg([op({ exposure: 'internal-only', internalReason: 'local only' })], { mcp: undefined }));
  assert.ok(noMcp.some((x) => x.includes('mcp_absent_without_optout')), noMcp.join('\n'));
  const optOut = validateOperations(reg(
    [op({ exposure: 'internal-only', internalReason: 'local only' })],
    { mcp: { enabled: false, optOut: { decidedBy: 'owner', reason: 'offline kiosk, no external AI' } } }));
  assert.deepEqual(optOut, []);
});

test('app with auth but MCP auth not same-as-app fails', () => {
  const f = validateOperations(reg([op()], { mcp: { enabled: true, auth: 'api-key', rateLimitPerMinute: 60 } }), ev(reg([op()])));
  assert.ok(f.some((x) => x.includes('mcp_without_app_auth')), f.join('\n'));
});

test('internal-only without reason fails', () => {
  const f = validateOperations(reg([op({ exposure: 'internal-only' })]), ev(reg([op({ exposure: 'internal-only' })])));
  assert.ok(f.some((x) => x.includes('internal_without_reason')), f.join('\n'));
});

test('public read of declared public data passes', () => {
  const pub = op({ name: 'note.list', action: 'list',
    kind: 'read', auth: { public: true, publicData: true },
    idempotency: 'not-applicable', audit: false });
  const f = validateOperations(reg([pub, op()]), { mcpEvidence: { ...servedEvidence([pub, op()]),
    unauthorized: { operation: 'note.create', rejected: true, status: 401 } } });
  assert.deepEqual(f, []);
});

function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), 'severino-ops-'));
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

test('UI-only Firestore write outside operation layer fails', () => {
  const dir = fixture({
    '.severino/operations.json': JSON.stringify(reg([op()])),
    '.severino/mcp-evidence.json': JSON.stringify(servedEvidence(reg([op()]).operations)),
    'lib/notes_page.dart': "await _notes.add({'text': text});",
  });
  const failures = [];
  checkOperationRegistry(dir, (m) => failures.push(m), { matrix: matrix([cell()]) });
  assert.ok(failures.some((x) => x.includes('ui_write_bypasses_operation')), failures.join('\n'));
});

test('write inside declared operation layer passes', () => {
  const dir = fixture({
    '.severino/operations.json': JSON.stringify(reg([op()])),
    '.severino/mcp-evidence.json': JSON.stringify(servedEvidence(reg([op()]).operations)),
    'lib/operations/note_operations.dart': "await _notes.add({'text': text});",
    'lib/notes_page.dart': 'await NoteOperations.create(text);',
  });
  const failures = [];
  checkOperationRegistry(dir, (m) => failures.push(m), { matrix: matrix([cell()]) });
  assert.deepEqual(failures, []);
});

test('matrix without registry fails closed', () => {
  const dir = fixture({ 'lib/main.dart': 'void main() {}' });
  const failures = [];
  checkOperationRegistry(dir, (m) => failures.push(m), { matrix: matrix([cell()]) });
  assert.ok(failures.some((x) => x.includes('operation_registry_missing')), failures.join('\n'));
});

test('mutant: declared-only MCP (registry right, no server proof) fails incomplete', () => {
  const f = validateOperations(reg([op()]));
  assert.ok(f.some((x) => x.includes('mcp_declared_only_incomplete')), f.join('\n'));
});

test('mutant: forged evidence, tools/list missing an operation fails', () => {
  const r = reg([op()]);
  const e = servedEvidence(r.operations);
  e.toolsList.tools = ['note.list'];
  const f = validateOperations(r, { mcpEvidence: e });
  assert.ok(f.some((x) => x.includes('mcp_tools_mismatch')), f.join('\n'));
});

test('mutant: open MCP auth (unauthorized not rejected) fails', () => {
  const r = reg([op()]);
  const e = servedEvidence(r.operations);
  e.unauthorized = { operation: 'note.list', rejected: false, status: 200 };
  const f = validateOperations(r, { mcpEvidence: e });
  assert.ok(f.some((x) => x.includes('mcp_auth_open')), f.join('\n'));
});
