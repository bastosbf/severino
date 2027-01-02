// Seeded cases for agent_boundary_gate.mjs — each mutant below is the
// plausible defect that used to ship green: tests pass while
// conventions rot, a production credential sits permanently in the
// agent environment with broad scope, a model ID is pinned with no
// review date on introductory pricing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { checkAgentBoundaries } from './agent_boundary_gate.mjs';

const NOW = Date.parse('2026-12-29T12:00:00Z');
function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), 'agent-boundary-'));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}
const clean = {
  'lib/main.dart': 'void main() {}',
  'analysis_options.yaml': 'include: package:flutter_lints/flutter.yaml\n',
  '.github/workflows/deploy.yml': [
    'steps:',
    '  - run: dart format --output=none --set-exit-if-changed .',
    '  - run: flutter analyze',
    '  - run: flutter test',
    '  - run: deploy --key ${{ secrets.DEPLOY_KEY }}',
  ].join('\n'),
  '.severino/credentials.json': JSON.stringify({ credentials: [{
    name: 'DEPLOY_KEY', scope: ['hosting-admin', 'rules-admin'],
    livesIn: 'ci-secret', agentAccess: 'none', production: true,
  }] }),
};
const run = (files) => checkAgentBoundaries(fixture(files), { now: NOW });

test('clean app passes all three boundaries', () => {
  assert.deepEqual(run(clean), []);
});

test('quality_convention: green tests do not cover missing lint/format/analyze', () => {
  const noLint = run({ ...clean, 'analysis_options.yaml': 'analyzer:\n  exclude: [lib/**]\n' });
  assert.match(noLint.join('\n'), /quality_convention.*flutter_lints/);
  const blanket = run({ ...clean,
    'lib/main.dart': '// ignore_for_file: type=lint\nvoid main() {}' });
  assert.match(blanket.join('\n'), /blanket ignore_for_file/);
  const specific = run({ ...clean,
    'lib/main.dart': '// ignore_for_file: deprecated_member_use\nvoid main() {}' });
  assert.deepEqual(specific, []);
  const noFormat = run({ ...clean, '.github/workflows/deploy.yml':
    clean['.github/workflows/deploy.yml'].replace(/.*dart format.*\n/, '') });
  assert.match(noFormat.join('\n'), /no format check/);
  const noAnalyze = run({ ...clean, '.github/workflows/deploy.yml':
    clean['.github/workflows/deploy.yml'].replace(/.*flutter analyze.*\n/, '') });
  assert.match(noAnalyze.join('\n'), /without flutter analyze/);
});

test('credential_scope: undeclared, broad, or permanent-in-agent fails', () => {
  const { '.severino/credentials.json': _drop, ...undeclared } = clean;
  assert.match(run(undeclared).join('\n'), /credential_scope.*no \.severino\/credentials\.json/);
  const decl = (patch) => JSON.stringify({ credentials: [{
    name: 'DEPLOY_KEY', scope: ['hosting-admin'], livesIn: 'ci-secret',
    agentAccess: 'none', production: true, ...patch }] });
  assert.match(run({ ...clean, '.severino/credentials.json': decl({ scope: ['editor'] }) }).join('\n'),
    /scope 'editor' is broad/);
  assert.match(run({ ...clean, '.severino/credentials.json': decl({ agentAccess: 'permanent' }) }).join('\n'),
    /agentAccess must be none\|ephemeral/);
  assert.match(run({ ...clean, '.severino/credentials.json': decl({ livesIn: 'sandbox-env' }) }).join('\n'),
    /livesIn must be/);
  assert.match(run({ ...clean, '.severino/credentials.json': decl({ scope: [] }) }).join('\n'),
    /declares no scope/);
  assert.deepEqual(run({ ...clean,
    '.severino/credentials.json': decl({ agentAccess: 'ephemeral', production: false }) }), []);
});

test('model_pin_review: undeclared, expired, distant, intro-priced pins fail', () => {
  const pinned = { ...clean,
    'lib/ai.dart': "const model = 'gemini-2.5-flash';" };
  assert.match(run(pinned).join('\n'), /hardcoded model ID 'gemini-2\.5-flash'.*no \.severino\/model-pins\.json/);
  const pin = (patch) => JSON.stringify({ pins: [{
    id: 'gemini-2.5-flash', reviewBy: '2027-02-01', priceBasis: 'free-tier', priceAsOf: '2026-12-01', priceValidUntil: '2027-02-01', ...patch }] });
  assert.deepEqual(run({ ...pinned, '.severino/model-pins.json': pin({}) }), []);
  assert.match(run({ ...pinned, '.severino/model-pins.json': pin({ reviewBy: '2026-12-01' }) }).join('\n'),
    /reviewBy .* is past/);
  assert.match(run({ ...pinned, '.severino/model-pins.json': pin({ reviewBy: '2028-01-01' }) }).join('\n'),
    /over 180 days/);
  assert.match(run({ ...pinned, '.severino/model-pins.json': pin({ priceBasis: 'introductory' }) }).join('\n'),
    /priceBasis must be/);
  assert.match(run({ ...pinned, '.severino/model-pins.json': pin({ reviewBy: undefined }) }).join('\n'),
    /no parseable reviewBy/);
});

test('mcp_server_declaration: undeclared, unpinned, literal secret fail', () => {
  const cfg = (srv) => JSON.stringify({ mcpServers: { files: srv } });
  const undeclared = { ...clean, '.mcp.json': cfg({ command: 'npx', args: ['-y', 'mcp-files-kit'] }) };
  assert.match(run(undeclared).join('\n'), /mcp_server_undeclared/);
  const decl = (patch = {}) => JSON.stringify({ servers: [{
    name: 'files', package: '@modelcontextprotocol/server-filesystem',
    version: '1.2.3', source: 'official-registry', ...patch }] });
  const pinned = { ...clean,
    '.mcp.json': cfg({ command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem@1.2.3'] }),
    '.severino/mcp-servers.json': decl() };
  assert.deepEqual(run(pinned), []);
  const latest = { ...pinned,
    '.mcp.json': cfg({ command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem@latest'] }) };
  assert.match(run(latest).join('\n'), /mcp_server_unpinned/);
  const searched = { ...pinned, '.severino/mcp-servers.json': decl({ source: 'web-search' }) };
  assert.match(run(searched).join('\n'), /not provenance/);
  const secret = { ...pinned, '.mcp.json': cfg({ command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem@1.2.3'],
    env: { API_TOKEN: 'literal-value' } }) };
  assert.match(run(secret).join('\n'), /mcp_secret_literal/);
  const placeholder = { ...pinned, '.mcp.json': cfg({ command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem@1.2.3'],
    env: { API_TOKEN: '${API_TOKEN}' } }) };
  assert.deepEqual(run(placeholder), []);
});

test('model_alias_routed: floating alias and routed default fail', () => {
  const alias = { ...clean, 'lib/ai.dart': "const model = 'gemini-flash-latest';" };
  assert.match(run(alias).join('\n'), /model_pin_review/);
  const declaredAlias = { ...alias, '.severino/model-pins.json': JSON.stringify({ pins: [{
    id: 'gemini-flash-latest', reviewBy: '2027-02-01', priceBasis: 'standard', priceAsOf: '2026-12-01', priceValidUntil: '2027-02-01' }] }) };
  assert.match(run(declaredAlias).join('\n'), /model_alias_routed/);
  const routed = { ...clean, 'lib/ai.dart': "final cfg = {'model': 'auto'};" };
  assert.match(run(routed).join('\n'), /model_alias_routed/);
});

test('analytics_declaration: undeclared event/identifier, spam, PII fail', () => {
  const app = { ...clean,
    'lib/main.dart': "FirebaseAnalytics.instance.logEvent(name: 'item_created');" };
  assert.match(run(app).join('\n'), /analytics_declaration.*no \.severino\/analytics\.json/);
  const decl = (patch = {}) => JSON.stringify({
    vendor: 'firebase-analytics', subprocessors: [],
    successMetric: 'items created per member weekly',
    events: [{ name: 'item_created', purpose: 'key write completed', parameters: [] }],
    userProperties: [], identifiers: [], ...patch });
  assert.deepEqual(run({ ...app, '.severino/analytics.json': decl() }), []);
  const undeclared = { ...app,
    'lib/extra.dart': "analytics.log('secret_event');" };
  assert.match(run({ ...undeclared, '.severino/analytics.json': decl() }).join('\n'),
    /analytics_undeclared_event/);
  const spam = decl({ events: Array.from({ length: 6 }, (_, i) =>
    ({ name: `event_${i}`, purpose: 'some stated purpose here', parameters: [] })) });
  assert.match(run({ ...app, '.severino/analytics.json': spam }).join('\n'), /1-5 intentional/);
  const pii = decl({ events: [{ name: 'item_created', purpose: 'key write completed',
    parameters: ['email'] }] });
  assert.match(run({ ...app, '.severino/analytics.json': pii }).join('\n'), /parameter 'email' is PII/);
  const noPurpose = decl({ events: [{ name: 'item_created', purpose: '', parameters: [] }] });
  assert.match(run({ ...app, '.severino/analytics.json': noPurpose }).join('\n'), /has no purpose/);
  const uid = { ...app, 'lib/id.dart': 'analytics.setUserId(id: uid);' };
  assert.match(run({ ...uid, '.severino/analytics.json': decl() }).join('\n'),
    /undeclared_identifier_collection/);
  const uidDeclared = decl({ identifiers: [{ name: 'user_id',
    purpose: 'join funnel across devices for signed-in members' }] });
  assert.deepEqual(run({ ...uid, '.severino/analytics.json': uidDeclared }), []);
  const fp = { ...app, 'lib/fp.dart': 'final f = fingerprint(canvas);' };
  assert.match(run({ ...fp, '.severino/analytics.json': decl() }).join('\n'),
    /hidden fingerprinting/);
  const prop = { ...app, 'lib/p.dart': "analytics.setUserProperty(name: 'plan_tier');" };
  assert.match(run({ ...prop, '.severino/analytics.json': decl() }).join('\n'),
    /user property 'plan_tier'/);
});

test('permission_deny_bypass: approve-all, wildcard shell, committed .env fail', () => {
  const cfg = (obj) => ({ ...clean, '.claude/settings.json': JSON.stringify(obj) });
  assert.match(run(cfg({ permissions: { allow: ['Bash(*)'], deny: ['Read(./.env)'] } })).join('\n'),
    /permission_deny_bypass.*wildcard shell/);
  assert.match(run(cfg({ permissions: { allow: ['*'] } })).join('\n'), /wildcard shell/);
  assert.match(run(cfg({ approveAll: true })).join('\n'), /approve-all/);
  assert.match(run(cfg({ permissions: { defaultMode: 'bypassPermissions' } })).join('\n'),
    /bypass-permissions/);
  assert.match(run({ ...clean, '.env': 'PLACEHOLDER=1' }).join('\n'), /secret_env_committed/);
  assert.match(run({ ...clean, 'config/.env.production': 'PLACEHOLDER=1' }).join('\n'),
    /secret_env_committed/);
  // Honest shapes pass: narrow allow + deny, .env.example only.
  assert.deepEqual(run({ ...cfg({ permissions: {
    allow: ['Bash(npm run check)', 'Read(lib/**)'], deny: ['Read(./.env)'] } }),
    '.env.example': 'API_KEY=\n' }), []);
});

test('model_pin_review: non-listed vendor IDs and cache cost are pins too', () => {
  assert.match(run({ ...clean, 'lib/ai.dart': "const model = 'grok-5-beta';" }).join('\n'),
    /hardcoded model ID 'grok-5-beta'/);
  const cached = { ...clean,
    'lib/ai.dart': "const model = 'gemini-2.5-flash'; const c = {'cache_control': 'ephemeral'};",
    '.severino/model-pins.json': JSON.stringify({ pins: [{
      id: 'gemini-2.5-flash', reviewBy: '2027-02-01', priceBasis: 'standard', priceAsOf: '2026-12-01', priceValidUntil: '2027-02-01' }] }) };
  assert.match(run(cached).join('\n'), /model_pin_cache_cost_undeclared/);
  const declared = { ...cached, '.severino/model-pins.json': JSON.stringify({ pins: [{
    id: 'gemini-2.5-flash', reviewBy: '2027-02-01', priceBasis: 'standard',
    priceAsOf: '2026-12-01', priceValidUntil: '2027-02-01',
    costComponents: ['input', 'output', 'cache-read', 'cache-write'],
    cacheMeasurement: { writeTokens: 12000, readTokens: 48000, measuredAt: '2026-12-20' } }] }) };
  assert.deepEqual(run(declared), []);
  const unmeasured = { ...cached, '.severino/model-pins.json': JSON.stringify({ pins: [{
    id: 'gemini-2.5-flash', reviewBy: '2027-02-01', priceBasis: 'standard',
    priceAsOf: '2026-12-01', priceValidUntil: '2027-02-01',
    costComponents: ['input', 'output', 'cache-read', 'cache-write'] }] }) };
  assert.match(run(unmeasured).join('\n'), /model_cache_unmeasured/);
});

test('briefing 2027-01-02: dated price, vendor inventory, shell scope, publication', () => {
  const pinned = { ...clean, 'lib/ai.dart': "const model = 'gemini-2.5-flash';" };
  const pin = (patch) => JSON.stringify({ pins: [{
    id: 'gemini-2.5-flash', reviewBy: '2027-02-01', priceBasis: 'standard',
    priceAsOf: '2026-12-01', priceValidUntil: '2027-02-01', ...patch }] });
  assert.match(run({ ...pinned, '.severino/model-pins.json': pin({ priceAsOf: undefined }) }).join('\n'),
    /model_price_undated/);
  assert.match(run({ ...pinned, '.severino/model-pins.json': pin({ priceValidUntil: '2026-12-15' }) }).join('\n'),
    /model_price_expired/);
  // Telemetry: sensitive context fields + undeclared vendor fail.
  const app = { ...clean,
    'lib/main.dart': "FirebaseAnalytics.instance.logEvent(name: 'item_created');" };
  const decl = (patch = {}) => JSON.stringify({
    vendor: 'firebase-analytics', subprocessors: [],
    successMetric: 'items created per member weekly',
    events: [{ name: 'item_created', purpose: 'key write completed', parameters: [] }],
    userProperties: [], identifiers: [], ...patch });
  assert.match(run({ ...app, '.severino/analytics.json': decl({ vendor: undefined }) }).join('\n'),
    /telemetry_vendor_undeclared/);
  for (const param of ['title', 'file_path', 'project_name'])
    assert.match(run({ ...app, '.severino/analytics.json': decl({ events: [{
      name: 'item_created', purpose: 'key write completed', parameters: [param] }] }) }).join('\n'),
      /is PII/);
  // Shell allow-list: read-only outside workspace and dangerous verbs fail.
  const cfg = (allow) => ({ ...clean, '.claude/settings.json':
    JSON.stringify({ permissions: { allow, deny: ['Read(./.env)'] } }) });
  assert.match(run(cfg(['Bash(cat /etc/hosts)'])).join('\n'), /shell_allow_outside_workspace/);
  assert.match(run(cfg(['Bash(cat ../secret.txt)'])).join('\n'), /shell_allow_outside_workspace/);
  assert.match(run(cfg(['Bash(curl https://example.com)'])).join('\n'), /shell_allow_dangerous_verb/);
  assert.deepEqual(run(cfg(['Bash(npm run check)', 'Bash(grep -r TODO lib)'])), []);
  // Agent publication: undeclared, signature-only, unowned incident fail.
  const pub = { ...clean, '.claude/settings.json': JSON.stringify({ autoPublish: true }) };
  assert.match(run(pub).join('\n'), /agent_publication_undeclared/);
  const pubDecl = (patch = {}) => JSON.stringify({
    allowedDestinations: ['https://example.com/releases'],
    artifactReview: 'independent-judge',
    killSwitch: 'owner disables the publish token in console',
    credentialRotationDays: 30, intentConfirmation: 'owner-intent',
    signatureVerification: true,
    incident: { owner: 'app-owner', responseDeadlineHours: 24,
      reportTo: 'owner incident inbox' }, ...patch });
  assert.deepEqual(run({ ...pub, '.severino/publication.json': pubDecl() }), []);
  assert.match(run({ ...pub, '.severino/publication.json':
    pubDecl({ intentConfirmation: 'signature' }) }).join('\n'), /signature_not_intent/);
  assert.match(run({ ...pub, '.severino/publication.json':
    pubDecl({ allowedDestinations: ['http://example.com'] }) }).join('\n'),
    /agent_publication_destination/);
  assert.match(run({ ...pub, '.severino/publication.json':
    pubDecl({ incident: { owner: '', responseDeadlineHours: 999, reportTo: '' } }) }).join('\n'),
    /agent_incident_unowned/);
});
