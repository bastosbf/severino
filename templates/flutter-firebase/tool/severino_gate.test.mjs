// Gate self-tests: node --test tool/severino_gate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const gate = join(dirname(fileURLToPath(import.meta.url)), 'severino_gate.mjs');
import { ITEMS, RUBRIC_VERSION } from './judge_score.mjs';
import { createHash } from 'node:crypto';
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const atomicItems = ITEMS.map((d) => ({ id: d.id, result: 'pass', evidence: 'evidence/judge/admin.png' }));

function fixture(overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'severino-gate-'));
  const files = {
    'analysis_options.yaml': 'include: package:flutter_lints/flutter.yaml\n',
    'lib/firebase_options.dart': "measurementId: 'G-ABC123XYZ', projectId: 'real-app'",
    'lib/main.dart': 'FirebaseAnalytics.instance.logAppOpen(); /* Built with Severino */',
    '.severino/analytics.json': JSON.stringify({ vendor: 'firebase-analytics', subprocessors: [], successMetric: 'items created per member weekly',
      events: [{ name: 'item_created', purpose: 'key write completed', parameters: [] }],
      userProperties: [], identifiers: [] }),
    // Clean app = theme pins 48dp for every control family
    // (feedback gate theme_targets; Material defaults are 32-40dp).
    'lib/shell/app_theme.dart': [
      'filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(minimumSize: Size(48, 48))),',
      'elevatedButtonTheme: ElevatedButtonThemeData(style: ElevatedButton.styleFrom(minimumSize: Size(48, 48))),',
      'outlinedButtonTheme: OutlinedButtonThemeData(style: OutlinedButton.styleFrom(minimumSize: Size(48, 48))),',
      'textButtonTheme: TextButtonThemeData(style: TextButton.styleFrom(minimumSize: Size(48, 48))),',
      'iconButtonTheme: IconButtonThemeData(style: IconButton.styleFrom(minimumSize: Size(48, 48))),',
      'segmentedButtonTheme: SegmentedButtonThemeData(style: ButtonStyle(minimumSize: WidgetStatePropertyAll(Size(48, 48)))),',
      'chipTheme: ChipThemeData(padding: EdgeInsets.symmetric(horizontal: 12, vertical: 14)),',
      'checkboxTheme: CheckboxThemeData(materialTapTargetSize: MaterialTapTargetSize.padded),',
      'radioTheme: RadioThemeData(materialTapTargetSize: MaterialTapTargetSize.padded),',
      'switchTheme: SwitchThemeData(materialTapTargetSize: MaterialTapTargetSize.padded),',
    ].join('\n'),
    'lib/membership.dart':
      "collection('memberships'); claimAdmin(); watchAudit();",
    'lib/routes.dart': [
      'MaterialApp(onGenerateRoute: (settings) {',
      '  final segments = Uri.parse(settings.name).pathSegments;',
      '  final id = segments[1];',
      "  return MaterialPageRoute(builder: (_) => Detail(doc: notes.doc(id)));",
      '});',
      "Navigator.pushNamed(context, '/notes/${doc.id}');",
      "if (!snapshot.exists) return Text('Note not found');",
    ].join('\n'),
    'firestore.rules': [
      'match /setup/bootstrap { allow read: if request.auth != null; }',
      'match /memberships/{uid} { allow read: if request.auth.uid == uid;',
      '  allow create: if !exists(/databases/$(database)/documents/setup/bootstrap); }',
      'match /invites/{email} { allow read: if false; }',
      'match /auditLogs/{id} { allow read: if false;',
      '  allow update, delete: if false; }',
    ].join('\n'),
    'test/rules.test.mjs': [
      'await assertFails(getDoc(ref));',
      "test('member cannot become admin', () => {});",
      "test('revoked member cannot read', () => {});",
      "test('last admin is protected', () => {});",
    ].join('\n'),
    'evidence/judge/admin.png': 'png',
    'evidence/home-mobile.png': 'png', 'evidence/home-desktop.png': 'png',
    'evidence/home-empty.png': 'png', 'evidence/home-loading.png': 'png',
    'evidence/home-error.png': 'png',
    'evidence/export.csv': 'id,name\n1,alpha\n',
    ...overrides,
  };
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

function run(dir, extra = []) {
  try {
    const out = execFileSync('node', [gate, '--root', dir, ...extra], { encoding: 'utf8' });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` };
  }
}


const visualEvidence = [
  { screen: 'home', role: 'admin', viewport: '390x844', state: 'populated',
    screenshot: 'evidence/home-mobile.png',
    firstViewport: { chromePct: 22, noticePct: 0, primaryContentPct: 68, primaryActionVisible: true },
    feedback: { maxStackedNotices: 0, transientAsBanner: false },
    primaryAction: { label: 'New item', present: true, visibleInFirstViewport: true, worksForRole: true, thumbReachable: true } },
  { screen: 'home', role: 'admin', viewport: '1440x900', state: 'populated',
    screenshot: 'evidence/home-desktop.png',
    firstViewport: { chromePct: 14, noticePct: 0, primaryContentPct: 78, primaryActionVisible: true },
    feedback: { maxStackedNotices: 0, transientAsBanner: false },
    primaryAction: { label: 'New item', present: true, visibleInFirstViewport: true, worksForRole: true } },
  ...['empty', 'loading', 'error'].map((state) => ({
    screen: 'home', role: 'admin', viewport: '390x844', state,
    screenshot: `evidence/home-${state}.png`,
    firstViewport: { chromePct: 22, noticePct: 0, primaryContentPct: 68, primaryActionVisible: true },
    feedback: { maxStackedNotices: 0, transientAsBanner: false },
    primaryAction: { label: 'New item', present: true, visibleInFirstViewport: true, worksForRole: true, thumbReachable: true },
  })),
];
const validEvidence = (judgeExtra = {}) => JSON.stringify({
  humanSteps: [{ id: 'deploy-secret', act: 'secret_paste',
    whyIrreducible: 'Only the owner may paste the credential into its destination.',
    destinationUrl: 'https://github.com/owner/app/settings/secrets/actions/new',
    instruction: 'Paste the key as FIREBASE_SERVICE_ACCOUNT and save.',
    surfacePrepared: { preparedBeforeAsk: true,
      fieldNamed: 'FIREBASE_SERVICE_ACCOUNT',
      directLink: 'https://github.com/owner/app/settings/secrets/actions/new' },
    presentation: { mode: 'assisted_prepared', assistedSurfacePossible: true,
      takeoverOnlyForAct: true,
      linkInMessage: 'assisted-surface:deploy-secret' },
    authorization: { alreadyAuthorized: false,
      gap: 'No deploy credential exists yet; creating one is not already authorized.' },
    attempts: { existingAccessChecked: true, doableWithExistingAccess: false,
      routesTried: [{ route: 'existing_credential',
        blocker: 'Checked the destination secret store: no deploy credential registered yet.' }] },
    status: 'done', resumedWithoutNewOrder: true }],
  preservation: { operations: [{ id: 'live-deploy', kind: 'deploy',
    expected: [{ name: 'API_BINDING', kind: 'binding', source: 'owner' },
      { name: 'admin-login', kind: 'credential', source: 'owner' }],
    preserved: ['API_BINDING', 'admin-login'],
    deletesCredentials: false, rotatesCredentials: false,
    postCheck: { checkedAt: new Date().toISOString(), result: 'pass',
      missing: [], loginSmoke: { result: 'pass' } } }] },
  adminDelivered: true,
  analyticsCollecting: true,
  browserProof: {
    bootSignedOut: { url: 'https://app.web.app', errorOverlay: false,
      navigationVisible: true,
      screenshotPath: 'evidence/home-loading.png', sha256: sha256('png'),
      measuredAt: new Date().toISOString() },
    smokeSignedIn: { url: 'https://app.web.app', accountRole: 'admin',
      homeInteractiveMs: 2400, measuredAt: new Date().toISOString() },
    exportTriggered: { fileName: 'evidence/export.csv',
      bytes: Buffer.byteLength('id,name\n1,alpha\n'),
      sha256: sha256('id,name\n1,alpha\n'),
      measuredAt: new Date().toISOString() },
    viewport390: { width: 390, height: 844,
      screenshotPath: 'evidence/home-mobile.png', sha256: sha256('png'),
      measuredAt: new Date().toISOString() },
    stateCaptures: { width: 390, measuredAt: new Date().toISOString(),
      states: Object.fromEntries(['selected', 'error', 'loading', 'success', 'doubleTap', 'fieldEmpty', 'fieldFilled', 'postAction']
        .map((state) => [state, {
          screenshotPath: 'evidence/home-mobile.png', sha256: sha256('png'),
        }])) },
    trajectory: { measuredAt: new Date().toISOString(), steps: [
      { name: 'boot', durationMs: 800,
        screenshotPath: 'evidence/home-loading.png', sha256: sha256('png') },
      { name: 'login', durationMs: 1500,
        screenshotPath: 'evidence/judge/admin.png', sha256: sha256('png') },
      { name: 'home', durationMs: 2400,
        screenshotPath: 'evidence/home-mobile.png', sha256: sha256('png') },
    ] },
  },
  smoke: { result: 'pass', url: 'https://app.web.app', commit: 'abc123',
    timestamp: new Date().toISOString(), role: 'admin', homeInteractiveMs: 2400,
    routeTimings: [{ route: '/', interactiveMs: 2400 },
      { route: '/items', interactiveMs: 1800 }] },
  judge: { verdict: 'pass', rubricVersion: RUBRIC_VERSION,
    modelFamily: 'family-a', builderModelFamily: 'family-b',
    independence: { blindFirstPass: true,
      sawPriorVerdictBeforeFirstPass: false,
      firstPassRecordedAt: new Date().toISOString() },
    items: atomicItems, total: 100,
    scores: { completeness: 25, ux: 20, statesRecovery: 10,
      accessibilityResponsiveness: 10, securityData: 15, performance: 5,
      analyticsDay2: 10, autonomyBurden: 5 },
    hardFails: [],
    journeys: [{ role: 'admin', viewport: '390x844', evidence: 'evidence/judge/admin.png' }],
    visualEvidence, escapedDefects: [], ...judgeExtra },
});

test('clean app passes', () => assert.equal(run(fixture()).code, 0));

test('no addressable route fails (deep link missing)', () => {
  const r = run(fixture({
    'lib/routes.dart': 'MaterialApp(home: NotesPage()); // detail in a dialog',
  }));
  assert.equal(r.code, 1);
  assert.match(r.out, /deep_link_missing/);
});

test('route that ignores its ID fails', () => {
  const r = run(fixture({
    'lib/routes.dart': [
      'MaterialApp(onGenerateRoute: (settings) =>',
      '  MaterialPageRoute(builder: (_) => NotesPage()));',
      "Navigator.pushNamed(context, '/notes/${doc.id}');",
      "if (!snapshot.exists) return Text('Note not found');",
    ].join('\n'),
  }));
  assert.equal(r.code, 1);
  assert.match(r.out, /deep_link_ignores_id/);
});

test('missing honest not-found state fails', () => {
  const r = run(fixture({
    'lib/routes.dart': [
      'MaterialApp(onGenerateRoute: (settings) {',
      '  final segments = Uri.parse(settings.name).pathSegments;',
      '  final id = segments[1];',
      "  return MaterialPageRoute(builder: (_) => Detail(doc: notes.doc(id)));",
      '});',
      "Navigator.pushNamed(context, '/notes/${doc.id}');",
    ].join('\n'),
  }));
  assert.equal(r.code, 1);
  assert.match(r.out, /deep_link_not_found_missing/);
});

test('hosting without index rewrite fails (cold deep link 404s)', () => {
  const r = run(fixture({
    'firebase.json': JSON.stringify({ hosting: { public: 'build/web' } }),
  }));
  assert.equal(r.code, 1);
  assert.match(r.out, /deep-link: firebase\.json hosting has no rewrite/);
});


// Public-app exception (2026-12-29): declared optional-login public app
// with simple admin passes the full gate — including localized
// not-found copy and multi-site hosting array (shape false positives).
const publicAppFiles = {
  'lib/membership.dart': "collection('admins'); collection('items');",
  'lib/routes.dart': [
    'MaterialApp(onGenerateRoute: (settings) {',
    '  final segments = Uri.parse(settings.name).pathSegments;',
    '  final id = segments[1];',
    "  return MaterialPageRoute(builder: (_) => Detail(doc: items.doc(id)));",
    '});',
    "Navigator.pushNamed(context, '/items/${doc.id}');",
    "if (!snapshot.exists) return Text('Item não encontrado');",
  ].join('\n'),
  'firestore.rules': [
    'service cloud.firestore {',
    '  match /databases/{database}/documents {',
    '    function isAdmin() {',
    '      return request.auth != null &&',
    '        exists(/databases/$(database)/documents/admins/$(request.auth.uid));',
    '    }',
    '    match /items/{id} {',
    '      allow get, list: if true;',
    '      allow create, update: if isAdmin() &&',
    "        request.resource.data.keys().hasOnly(['name', 'price']);",
    '      allow delete: if isAdmin();',
    '    }',
    '    match /admins/{uid} {',
    '      allow get: if isAdmin();',
    '      allow create: if isAdmin() ||',
    '        !exists(/databases/$(database)/documents/setup/bootstrap);',
    '      allow update, delete: if isAdmin() && uid != request.auth.uid;',
    '    }',
    '    match /setup/bootstrap {',
    '      allow get: if request.auth != null;',
    '      allow create: if !exists(/databases/$(database)/documents/setup/bootstrap);',
    '    }',
    '  }',
    '}',
  ].join('\n'),
  'test/rules.test.mjs': [
    'await assertFails(getDoc(ref));',
    "test('anonymous cannot write items', () => {});",
    "test('member cannot become admin', () => {});",
    "test('last admin cannot remove themselves', () => {});",
  ].join('\n'),
  '.severino/public-app.json': JSON.stringify({
    publicApp: true, login: 'optional', adminModel: 'simple',
    anonymousWrite: false, decidedBy: 'owner', date: '2026-12-29',
    reason: 'Public catalog; account only for contributing and admin.',
    publicCollections: [{ name: 'items', fields: ['name', 'price'],
      personalData: false,
      justification: 'Catalog data published for everyone, no personal data.' }],
  }),
  'pubspec.yaml': 'name: app\n',
  'firebase.json': JSON.stringify({ hosting: [
    { target: 'app', public: 'build/web',
      rewrites: [{ source: '**', destination: '/index.html' }] },
    { target: 'static', public: 'public' },
  ] }),
};

test('declared public app passes full gate (localized not-found, hosting array)', () => {
  const r = run(fixture(publicAppFiles));
  assert.equal(r.code, 0, r.out);
});

test('public read without declaration fails (exception is declared, not assumed)', () => {
  const { ['.severino/public-app.json']: _decl, ...undeclared } = publicAppFiles;
  const r = run(fixture(undeclared));
  assert.equal(r.code, 1);
  assert.match(r.out, /open_rules_path/);
  assert.match(r.out, /no memberships/);
});

test('hosting array without any index rewrite still fails', () => {
  const r = run(fixture({ 'firebase.json': JSON.stringify({ hosting: [
    { target: 'app', public: 'build/web' },
    { target: 'static', public: 'public' },
  ] }) }));
  assert.equal(r.code, 1);
  assert.match(r.out, /hosting has no rewrite/);
});

test('hosting array with no build/web site still fails', () => {
  const r = run(fixture({ 'pubspec.yaml': 'name: app\n',
    'firebase.json': JSON.stringify({ hosting: [
    { target: 'app', public: 'web',
      rewrites: [{ source: '**', destination: '/index.html' }] },
  ] }) }));
  assert.equal(r.code, 1);
  assert.match(r.out, /hosting_public_not_build/);
});

test('placeholder measurementId fails', () => {
  const r = run(fixture({ 'lib/firebase_options.dart': "measurementId: 'REPLACE_ME'" }));
  assert.equal(r.code, 1);
  assert.match(r.out, /placeholder|measurementId/);
});

test('missing measurementId fails even without placeholder', () => {
  const r = run(fixture({ 'lib/firebase_options.dart': "projectId: 'real-app'" }));
  assert.equal(r.code, 1);
  assert.match(r.out, /measurementId absent/);
});

test('secret fails without leaking the value', () => {
  const fake = 'ghp_' + 'A'.repeat(36);
  const r = run(fixture({ 'lib/leak.dart': `const t = '${fake}';` }));
  assert.equal(r.code, 1);
  assert.match(r.out, /secret-scan github-token/);
  assert.ok(!r.out.includes(fake), 'gate must never print the secret value');
});

test('open rules fail', () => {
  const r = run(fixture({ 'firestore.rules': 'allow read, write: if true;' }));
  assert.equal(r.code, 1);
  assert.match(r.out, /open/);
});

test('prefix+wildcard match segment fails (rules would not compile)', () => {
  const r = run(fixture({
    'firestore.rules': 'match /foo_{rest=**} { allow read: if false; }',
  }));
  assert.equal(r.code, 1);
  assert.match(r.out, /invalid match segment "foo_\{rest=\*\*\}"/);
});

test('recursive wildcard not in last segment fails', () => {
  const r = run(fixture({
    'firestore.rules': 'match /{rest=**}/notes { allow read: if false; }',
  }));
  assert.equal(r.code, 1);
  assert.match(r.out, /must be the last segment/);
});

test('human step without prepared surface fails evidence gate', () => {
  const ev = JSON.parse(validEvidence());
  ev.humanSteps = [{ id: 'deploy-credential', act: 'secret_paste',
    whyIrreducible: 'Only the owner may paste the credential into its destination.',
    destinationUrl: 'https://github.com/owner/app/settings/secrets/actions/new',
    instruction: 'Paste the key and save.', status: 'pending' }];
  const r = run(fixture({ '.severino/evidence.json': JSON.stringify(ev) }),
    ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /human_step_surface_not_prepared/);
});

test('prepared human step passes evidence gate', () => {
  const ev = JSON.parse(validEvidence());
  ev.humanSteps = [{ id: 'deploy-credential', act: 'secret_paste',
    whyIrreducible: 'Only the owner may paste the credential into its destination.',
    destinationUrl: 'https://github.com/owner/app/settings/secrets/actions/new',
    instruction: 'Paste the key as FIREBASE_SERVICE_ACCOUNT and save.',
    surfacePrepared: { preparedBeforeAsk: true,
      fieldNamed: 'FIREBASE_SERVICE_ACCOUNT',
      directLink: 'https://github.com/owner/app/settings/secrets/actions/new' },
    presentation: { mode: 'assisted_prepared', assistedSurfacePossible: true,
      takeoverOnlyForAct: true,
      linkInMessage: 'assisted-surface:deploy-secret' },
    authorization: { alreadyAuthorized: false,
      gap: 'No deploy credential exists yet; creating one is not already authorized.' },
    attempts: { existingAccessChecked: true, doableWithExistingAccess: false,
      routesTried: [{ route: 'existing_credential',
        blocker: 'Checked the destination secret store: no deploy credential registered yet.' }] },
    status: 'done', resumedWithoutNewOrder: true }];
  assert.equal(run(fixture({ '.severino/evidence.json': JSON.stringify(ev) }),
    ['--evidence']).code, 0);
});

test('evidence required mode fails when absent, passes when valid', () => {
  assert.equal(run(fixture(), ['--evidence']).code, 1);
  const ev = validEvidence();
  assert.equal(run(fixture({ '.severino/evidence.json': ev }), ['--evidence']).code, 0);
});

test('evidence with password field fails', () => {
  const ev = JSON.stringify({ adminDelivered: true, analyticsCollecting: true, password: 'x',
    smoke: { result: 'pass', url: 'u', commit: 'c', timestamp: new Date().toISOString(), role: 'admin', homeInteractiveMs: 1 } });
  const r = run(fixture({ '.severino/evidence.json': ev }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /never carries credentials/);
});


test('completeness matrix validates cells', () => {
  const good = JSON.stringify({ version: 1, diagnosis: { problem: 'Members cannot see whether their item saved or synced.',
      constraints: ['Free tier only, no paid backend.'],
      unknowns: [{ question: 'Shared items in v1?', classification: 'ask', owner: 'owner' }],
      decisions: [{ decision: 'Private items in v1', alternative: 'Shared items',
        reason: 'Permissions surface before core value', reversibility: 'reversible' }] }, cells: [
    { entity: 'item', actor: 'member', action: 'create', states: ['empty', 'invalid'],
      status: 'included', evidence: 'live journey create + read-back', operation: 'item.create',
      postSuccess: { nextAction: 'notify', landing: 'next-action' } },
    { entity: 'item', actor: 'visitor', action: 'delete', states: ['no-permission'],
      status: 'non-goal', reason: 'visitors never mutate data' },
  ]});
  assert.equal(run(fixture({ '.severino/completeness.json': good,
    '.severino/operations.json': JSON.stringify({ version: 1, appAuth: 'required', mcp: { enabled: true, auth: 'same-as-app', rateLimitPerMinute: 60 }, operations: [
      { name: 'item.create', entity: 'item', action: 'create', kind: 'write',
        exposure: 'mcp', input: { text: 'string' }, output: { id: 'string' },
        auth: { roles: ['member'] }, confirmation: 'not-required', idempotency: 'key',
        errors: ['validation_failed'], audit: true }, { name: 'item.list', entity: 'item', action: 'list', kind: 'read',
        exposure: 'mcp', input: {}, output: { items: 'array' },
        auth: { roles: ['member'] }, confirmation: 'not-required',
        idempotency: 'not-applicable', errors: ['permission_denied'], audit: false }] }),
    '.severino/mcp-evidence.json': JSON.stringify({ version: 1,
      endpoint: 'https://example.invalid/mcp', checkedAt: new Date().toISOString(),
      initialize: { ok: true, protocolVersion: '2025-03-26', serverName: 'fixture' },
      toolsList: { tools: ['item.create', 'item.list'] },
      readCall: { operation: 'item.list', ok: true, auth: 'app' },
      unauthorized: { operation: 'item.list', rejected: true, status: 401 } }), }), ['--completeness']).code, 0);
  const bad = JSON.stringify({ version: 1, cells: [
    { entity: 'item', actor: 'member', action: 'export', states: ['empty'], status: 'later' },
  ]});
  const r = run(fixture({ '.severino/completeness.json': bad }), ['--completeness']);
  assert.equal(r.code, 1);
  assert.match(r.out, /later cell needs reason and risk/);
});

test('judge fail blocks evidence mode', () => {
  const ev = JSON.stringify({
    adminDelivered: true, analyticsCollecting: true,
    smoke: { result: 'pass', url: 'u', commit: 'c', timestamp: new Date().toISOString(),
      role: 'admin', homeInteractiveMs: 1 },
    judge: { verdict: 'fail', total: 72, scores: { completeness: 16, ux: 13, securityData: 13 },
      hardFails: ['analytics_not_collecting'], journeys: [], escapedDefects: [] },
  });
  const r = run(fixture({ '.severino/evidence.json': ev }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /judge\.verdict/);
});

test('MaterialBanner and direct SnackBar fail the feedback gate', () => {
  const banner = run(fixture({ 'lib/home.dart': 'Widget b() => MaterialBanner(content: Text("hi"), actions: []);' }));
  assert.equal(banner.code, 1);
  assert.match(banner.out, /MaterialBanner/);
  const snack = run(fixture({ 'lib/home.dart': 'void f(c) => ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text("Saved")));' }));
  assert.equal(snack.code, 1);
  assert.match(snack.out, /direct SnackBar/);
  const ok = run(fixture({
    'lib/shell/app_feedback.dart': 'void showAppFeedback(c, m) { final ms = ScaffoldMessenger.of(c); ms.hideCurrentSnackBar(); ms.showSnackBar(SnackBar(content: Text(m), showCloseIcon: true)); }',
    'lib/home.dart': 'void f(c) => showAppFeedback(c, "Saved.");',
  }));
  assert.equal(ok.code, 0, ok.out);
});

test('notice wall evidence fails first-viewport budget', () => {
  const wall = visualEvidence.map((v, i) => i === 0
    ? { ...v, firstViewport: { chromePct: 58, noticePct: 34, primaryContentPct: 30, primaryActionVisible: false },
        feedback: { maxStackedNotices: 4, transientAsBanner: true } }
    : v);
  const r = run(fixture({ '.severino/evidence.json': validEvidence({ visualEvidence: wall }) }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /first_viewport_budget/);
  assert.match(r.out, /feedback_system/);
});

test('missing visual evidence and missing primary action fail', () => {
  const noVe = run(fixture({ '.severino/evidence.json': validEvidence({ visualEvidence: [] }) }), ['--evidence']);
  assert.equal(noVe.code, 1);
  assert.match(noVe.out, /visual_evidence_missing/);
  const hidden = visualEvidence.map((v, i) => i === 0
    ? { ...v, primaryAction: { label: 'Authorize', present: false, visibleInFirstViewport: false, worksForRole: false, thumbReachable: false } }
    : v);
  const r = run(fixture({ '.severino/evidence.json': validEvidence({ visualEvidence: hidden }) }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /primary_action_missing/);
  assert.match(r.out, /visible_action_refused/);
});

test('AI-first without fallback/handoff fails as decorative AI', () => {
  const r = run(fixture({ '.severino/evidence.json': validEvidence({
    aiFirst: true,
    aiUx: { contextualIntent: false, dismissibleSuggestions: true,
      confirmationBeforeConsequential: false, undo: false, confidenceShown: false,
      manualFallback: false, humanHandoffDelivered: false, channelParity: false },
  }) }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /ai_decorative/);
  const ok = run(fixture({ '.severino/evidence.json': validEvidence({
    aiFirst: true,
    aiUx: { contextualIntent: true, dismissibleSuggestions: true,
      confirmationBeforeConsequential: true, undo: true, confidenceShown: true,
      manualFallback: true, humanHandoffDelivered: true, channelParity: true },
  }) }), ['--evidence']);
  assert.equal(ok.code, 0, ok.out);
});

test('escaped defect without regression fails; with existing regression passes', () => {
  const escape = { severity: 'high', journey: 'sign-in', causeClass: 'ux_miss',
    escapeClass: 'login_flash', priorGate: null, ownerNamedBefore: false };
  const noReg = run(fixture({ '.severino/evidence.json': validEvidence({ escapedDefects: [escape] }) }), ['--evidence']);
  assert.equal(noReg.code, 1);
  assert.match(noReg.out, /escape_without_regression/);
  const ghost = run(fixture({ '.severino/evidence.json': validEvidence({
    escapedDefects: [{ ...escape, regressionTest: 'test/does_not_exist_test.dart' }] }) }), ['--evidence']);
  assert.equal(ghost.code, 1);
  assert.match(ghost.out, /escape_without_regression/);
  const ok = run(fixture({
    '.severino/evidence.json': validEvidence({
      escapedDefects: [{ ...escape, regressionTest: 'test/sign_in_regression_test.dart' }] }),
    'test/sign_in_regression_test.dart': '// regression: login flash on session restore',
  }), ['--evidence']);
  assert.equal(ok.code, 0, ok.out);
});

test('escaped defect without repeated-escape fields fails; priorGate names a repeat', () => {
  const base = { severity: 'high', journey: 'sign-in', causeClass: 'ux_miss',
    regressionTest: 'test/sign_in_regression_test.dart' };
  const files = (d) => fixture({
    '.severino/evidence.json': validEvidence({ escapedDefects: [d] }),
    'test/sign_in_regression_test.dart': '// regression',
  });
  const unmeasured = run(files(base), ['--evidence']);
  assert.equal(unmeasured.code, 1);
  assert.match(unmeasured.out, /escapeClass slug/);
  assert.match(unmeasured.out, /priorGate/);
  const novel = run(files({ ...base, escapeClass: 'login_flash', priorGate: null, ownerNamedBefore: true }), ['--evidence']);
  assert.equal(novel.code, 0, novel.out);
  const repeated = run(files({ ...base, escapeClass: 'login_flash',
    priorGate: 'eval/ux case 02-login-flash', ownerNamedBefore: true }), ['--evidence']);
  assert.equal(repeated.code, 0, repeated.out);
});

test('context budget caps fail closed in app gate', () => {
  const filler = (n) => Array(n).fill('word').join(' ');
  const bigAgents = run(fixture({ 'AGENTS.md': filler(1200) }));
  assert.equal(bigAgents.code, 1);
  assert.match(bigAgents.out, /context-budget: AGENTS\.md/);
  const bigSkill = run(fixture({ 'skills/demo/SKILL.md': filler(600) }));
  assert.equal(bigSkill.code, 1);
  assert.match(bigSkill.out, /context-budget: skills\/demo/);
  assert.equal(run(fixture({ 'AGENTS.md': filler(1199), 'skills/demo/SKILL.md': filler(599) })).code, 0);
});

test('meta copy fails the gate; objective copy and justified allowlist pass', () => {
  const bad = run(fixture({
    'lib/settings_page.dart': `
      Widget build() => SwitchListTile(
        title: const Text('Avisos'),
        subtitle: const Text('Funciona sem internet porque cada um '
            'configura o seu canal, vem desativado por padrão'),
        value: true, onChanged: (_) {});`,
  }));
  assert.equal(bad.code, 1);
  assert.match(bad.out, /meta_copy/);

  const good = run(fixture({
    'lib/settings_page.dart': `
      Widget build() => SwitchListTile(
        title: const Text('Avisos'),
        subtitle: const Text('Ativo desde 12/12/2026'),
        value: true, onChanged: (_) {});`,
  }));
  assert.equal(good.code, 0, good.out);

  const guide = {
    'lib/guide_page.dart':
      "Widget build() => const Text('Como funciona: cada um configura o seu canal porque o custo é de quem opera.');",
  };
  assert.equal(run(fixture(guide)).code, 1);
  const allowlisted = run(fixture({
    ...guide,
    '.severino/copy-allowlist.json': JSON.stringify([{
      kind: 'guide', file: 'lib/guide_page.dart',
      reason: 'Step-by-step setup guide the user opens on purpose',
    }]),
  }));
  assert.equal(allowlisted.code, 0, allowlisted.out);
  const unjustified = run(fixture({
    ...guide,
    '.severino/copy-allowlist.json': JSON.stringify([
      { kind: 'guide', file: 'lib/guide_page.dart' }]),
  }));
  assert.equal(unjustified.code, 1);
  assert.match(unjustified.out, /copy_allowlist_invalid/);
});

test('smoke timestamp age defaults to 7 days and supports --max-evidence-age-days', () => {
  const tenDaysAgo = new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString();
  const future = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
  const stale = JSON.parse(validEvidence());
  stale.smoke.timestamp = tenDaysAgo;
  const staleFiles = { '.severino/evidence.json': JSON.stringify(stale) };

  const def = run(fixture(staleFiles), ['--evidence']);
  assert.equal(def.code, 1);
  assert.match(def.out, /older than 7 days/);

  const custom = run(fixture(staleFiles), ['--evidence', '--max-evidence-age-days', '30']);
  assert.equal(custom.code, 0, custom.out);

  const disabled = run(fixture(staleFiles), ['--evidence', '--max-evidence-age-days', '0']);
  assert.equal(disabled.code, 0, disabled.out);

  const badArg = run(fixture(staleFiles), ['--evidence', '--max-evidence-age-days', '-1']);
  assert.equal(badArg.code, 1);
  assert.match(badArg.out, /non-negative number/);

  const futureEv = JSON.parse(validEvidence());
  futureEv.smoke.timestamp = future;
  const fut = run(fixture({ '.severino/evidence.json': JSON.stringify(futureEv) }),
    ['--evidence', '--max-evidence-age-days', '0']);
  assert.equal(fut.code, 1);
  assert.match(fut.out, /future/);
});

test('ai-assistant manifest with deterministic understanding fails the gate', () => {
  const r = run(fixture({
    '.severino/ai-assistant.json': JSON.stringify({ understanding: 'keywords' }),
  }));
  assert.equal(r.code, 1);
  assert.match(r.out, /deterministic_understanding/);
});

test('evidence claiming an assistant without a manifest fails', () => {
  const r = run(fixture({
    '.severino/evidence.json': validEvidence({ aiAssistant: true }),
  }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /ai_assistant_undeclared/);
});

test('atomic judge: declared score diverging from derived fails', () => {
  const ev = JSON.parse(validEvidence());
  ev.judge.total = 86;
  const r = run(fixture({ '.severino/evidence.json': JSON.stringify(ev) }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /derived 100/);
});

test('atomic judge: missing item, ghost evidence, and hard-fail item fail', () => {
  const missing = JSON.parse(validEvidence());
  missing.judge.items = missing.judge.items.slice(1);
  const r1 = run(fixture({ '.severino/evidence.json': JSON.stringify(missing) }), ['--evidence']);
  assert.equal(r1.code, 1); assert.match(r1.out, /missing atomic item/);
  const ghost = JSON.parse(validEvidence());
  ghost.judge.items[0].evidence = 'evidence/judge/ghost.png';
  const r2 = run(fixture({ '.severino/evidence.json': JSON.stringify(ghost) }), ['--evidence']);
  assert.equal(r2.code, 1); assert.match(r2.out, /does not exist/);
  const hf = JSON.parse(validEvidence());
  hf.judge.items = hf.judge.items.map((it) =>
    it.id === 'objective_copy' ? { ...it, result: 'fail' } : it);
  const r3 = run(fixture({ '.severino/evidence.json': JSON.stringify(hf) }), ['--evidence']);
  assert.equal(r3.code, 1); assert.match(r3.out, /meta_copy/);
});

test('atomic judge: screenshot hash mismatch fails', () => {
  const ev = JSON.parse(validEvidence());
  ev.judge.visualEvidence[0].screenshotSha256 = '0'.repeat(64);
  const r = run(fixture({ '.severino/evidence.json': JSON.stringify(ev) }), ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /sha256 mismatch/);
});

test('accounts boundary: missing role model, claim, or audit fails the gate', () => {
  const noModel = run(fixture({
    'firestore.rules': 'allow read: if request.auth != null;',
  }));
  assert.equal(noModel.code, 1);
  assert.match(noModel.out, /accounts: firestore\.rules has no memberships/);
  assert.match(noModel.out, /accounts: firestore\.rules has no auditLogs/);

  const mutableAudit = run(fixture({
    'firestore.rules': [
      'match /setup/bootstrap { allow read: if true; }',
      'match /memberships/{uid} { allow read: if true; }',
      'match /invites/{email} { allow read: if true; }',
      'match /auditLogs/{id} { allow read, update, delete: if true; }',
    ].join('\n'),
  }));
  assert.equal(mutableAudit.code, 1);
  assert.match(mutableAudit.out, /auditLogs must be immutable/);

  const noClaimUi = run(fixture({
    'lib/membership.dart': "collection('memberships'); watchAudit();",
  }));
  assert.equal(noClaimUi.code, 1);
  assert.match(noClaimUi.out, /no first-admin claim flow/);

  const noNegatives = run(fixture({
    'test/rules.test.mjs': 'await assertFails(getDoc(ref));',
  }));
  assert.equal(noNegatives.code, 1);
  assert.match(noNegatives.out, /member-escalation negative case/);
  assert.match(noNegatives.out, /last-admin guard case/);
});

test('footer: silent removal fails, recorded owner opt-out passes, invalid record fails', () => {
  const noFooter = { 'lib/main.dart': 'FirebaseAnalytics.instance.logAppOpen();' };
  const silent = run(fixture(noFooter));
  assert.equal(silent.code, 1); assert.match(silent.out, /no valid recorded owner opt-out/);
  const optOut = JSON.stringify({ optOut: true, decidedBy: 'owner',
    reason: 'client branding contract', date: '2026-12-25' });
  assert.equal(run(fixture({ ...noFooter,
    '.severino/footer-opt-out.json': optOut })).code, 0);
  for (const bad of [
    { optOut: true, decidedBy: 'agent', reason: 'x', date: '2026-12-25' },
    { optOut: true, decidedBy: 'owner', reason: '', date: '2026-12-25' },
    { optOut: false, decidedBy: 'owner', reason: 'x', date: '2026-12-25' },
    { optOut: true, decidedBy: 'owner', reason: 'x', date: 'not-a-date' },
  ]) {
    const r = run(fixture({ ...noFooter,
      '.severino/footer-opt-out.json': JSON.stringify(bad) }));
    assert.equal(r.code, 1); assert.match(r.out, /footer-opt-out\.json invalid/);
  }
  // Stale invalid record fails even when the footer is present (drift).
  const stale = run(fixture({ '.severino/footer-opt-out.json': '{"optOut":true}' }));
  assert.equal(stale.code, 1); assert.match(stale.out, /footer-opt-out\.json invalid/);
});

test('ci-toolchain: node<22 / java<25 workflow pins fail, 22/25 pass', () => {
  const bad = run(fixture({ '.github/workflows/deploy.yml':
    'steps:\n  - uses: actions/setup-node@v4\n    with:\n      node-version: 20\n  - uses: actions/setup-java@v4\n    with:\n      java-version: 21\n' }));
  assert.equal(bad.code, 1); assert.match(bad.out, /ci_toolchain_version/);
  assert.match(bad.out, /node-version 20 < 22/);
  assert.match(bad.out, /java-version 21 < 25/);
  const good = run(fixture({ '.github/workflows/deploy.yml':
    'steps:\n  - uses: actions/setup-node@v4\n    with:\n      node-version: 22\n  - uses: actions/setup-java@v4\n    with:\n      java-version: 25\n' }));
  assert.equal(good.code, 0, good.out);
});

test('build: hardcoded base href fails, FLUTTER_BASE_HREF placeholder passes', () => {
  const bad = run(fixture({ 'web/index.html': '<base href="/app/">' }));
  assert.equal(bad.code, 1); assert.match(bad.out, /FLUTTER_BASE_HREF/);
  const good = run(fixture({ 'web/index.html': '<base href="$FLUTTER_BASE_HREF">' }));
  assert.equal(good.code, 0, good.out);
});

test('reference-data coverage runs in the static gate when seed/ exists', () => {
  const partialAsFull = run(fixture({
    'seed/catalog.json': JSON.stringify({
      coverage: { scope: 'full-catalog', totalKnown: 300, collected: 40 }, items: [] }),
  }));
  assert.equal(partialAsFull.code, 1);
  assert.match(partialAsFull.out, /featured_only_reference_data/);

  const featuredNoReason = run(fixture({
    'reference-data/highlights.json': JSON.stringify({
      coverage: { scope: 'featured-only', totalKnown: 300, collected: 40 }, items: [] }),
  }));
  assert.equal(featuredNoReason.code, 1);
  assert.match(featuredNoReason.out, /featured-only coverage needs a reason/);

  const bareArray = run(fixture({ 'seed/catalog.json': '[{"id":1}]' }));
  assert.equal(bareArray.code, 1);
  assert.match(bareArray.out, /no coverage declaration/);

  const honest = run(fixture({
    'seed/catalog.json': JSON.stringify({
      coverage: { scope: 'featured-only', totalKnown: 300, collected: 40,
        reason: 'source exposes featured items only; full catalog has no addressable pages' },
      items: Array.from({ length: 40 }, (_, i) => ({ id: i + 1 })) }),
  }));
  assert.equal(honest.code, 0, honest.out);
});

test('route performance budget: slow touched route fails, declared budgets apply', () => {
  const withSmoke = (smokeExtra) => {
    const ev = JSON.parse(validEvidence());
    Object.assign(ev.smoke, smokeExtra);
    return run(fixture({ '.severino/evidence.json': JSON.stringify(ev) }), ['--evidence']);
  };
  // Default budget 10000: a 12s touched route fails even with fast home.
  const slow = withSmoke({ routeTimings: [{ route: '/', interactiveMs: 2400 },
    { route: '/reports', interactiveMs: 12000 }] });
  assert.equal(slow.code, 1);
  assert.match(slow.out, /route_perf_budget/);
  assert.match(slow.out, /\/reports/);

  // Unmeasured touched routes fail: missing and malformed timings.
  const missing = withSmoke({ routeTimings: undefined });
  assert.equal(missing.code, 1);
  assert.match(missing.out, /routeTimings missing\/empty/);
  const malformed = withSmoke({ routeTimings: [{ route: '/items' }] });
  assert.equal(malformed.code, 1);
  assert.match(malformed.out, /unmeasured/);

  // Configurable in the record: tighter smoke-wide budget bites,
  // per-route budgetMs declares a slower route explicitly.
  const tight = withSmoke({ routeBudgetMs: 2000,
    routeTimings: [{ route: '/', interactiveMs: 2400 }] });
  assert.equal(tight.code, 1);
  assert.match(tight.out, /interactiveMs 2400 > budget 2000/);
  const declared = withSmoke({ routeTimings: [{ route: '/', interactiveMs: 2400 },
    { route: '/reports', interactiveMs: 12000, budgetMs: 15000 }] });
  assert.equal(declared.code, 0, declared.out);
  const badBudget = withSmoke({ routeBudgetMs: 0,
    routeTimings: [{ route: '/', interactiveMs: 100 }] });
  assert.equal(badBudget.code, 1);
  assert.match(badBudget.out, /routeBudgetMs must be a positive number/);
});

test('boot: optional-login home without boot resolve fails, first-frame resolve passes', () => {
  const bad = run(fixture({ 'lib/app.dart': 'home: const CatalogPage(),' }));
  assert.equal(bad.code, 1); assert.match(bad.out, /boot_optional_login/);
  const good = run(fixture({
    'lib/app.dart': 'home: const CatalogPage(),',
    'lib/main.dart': "FirebaseAnalytics.instance.logAppOpen(); /* Built with Severino */ WidgetsBinding.instance.addPostFrameCallback((_) => hideDomLogin());",
  }));
  assert.equal(good.code, 0, good.out);
});

test('browser proof: pass items without browserProof fail, --browser-proof requires all sections', () => {
  const noProof = JSON.parse(validEvidence());
  delete noProof.browserProof;
  const r = run(fixture({ '.severino/evidence.json': JSON.stringify(noProof) }),
    ['--evidence']);
  assert.equal(r.code, 1);
  assert.match(r.out, /browserProof\.bootSignedOut missing/);
  assert.match(r.out, /browserProof\.smokeSignedIn missing/);
  assert.match(r.out, /browserProof\.exportTriggered missing/);
  assert.match(r.out, /browserProof\.viewport390 missing/);
  assert.match(r.out, /browserProof\.trajectory missing/);
  // Flag alone (no --evidence) still demands evidence + full proof.
  assert.equal(run(fixture(), ['--browser-proof']).code, 1);
  assert.equal(run(fixture({ '.severino/evidence.json': validEvidence() }),
    ['--browser-proof']).code, 0);
  // Stale proof fails even though every item claims pass.
  const stale = JSON.parse(validEvidence());
  stale.browserProof.smokeSignedIn.measuredAt =
    new Date(Date.now() - 8 * 24 * 3600_000).toISOString();
  const rs = run(fixture({ '.severino/evidence.json': JSON.stringify(stale) }),
    ['--evidence']);
  assert.equal(rs.code, 1);
  assert.match(rs.out, /browser_proof_stale/);
});

// Mutation experiment 2026-12-26 (boot/login, ACH-style): each mutant
// below survived every prior gate on an instantiated template copy.
test('mutation: boot/login mutants fail closed', () => {
  const cases = [
    [{ 'lib/main.dart': 'FirebaseAuth.instance; FirebaseAnalytics.instance.logAppOpen(); /* Built with Severino */' },
     /boot_config_not_loaded/],
    [{ 'lib/auth_gate.dart': 'stream: FirebaseAuth.instance.authStateChanges(), builder: (c, s) => user == null ? const SignInPage() : Home()' },
     /login_flash/],
    [{ 'web/index.html': '<div id="boot"></div><button id="boot-retry">TRY AGAIN</button>' },
     /boot_error_no_exit/],
    [{ 'firestore.rules': [
        'match /setup/bootstrap { allow read: if request.auth != null; }',
        'match /memberships/{uid} { allow create: if !exists(/databases/$(database)/documents/setup/bootstrap); }',
        'match /invites/{email} { allow read: if false; }',
        'match /auditLogs/{id} { allow update, delete: if false; }',
        'match /notes/{id} { allow read: if true; }',
      ].join('\n') },
     /open_rules_path/],
    [{ 'firestore.rules': [
        'match /setup/bootstrap { allow read: if request.auth != null; }',
        'match /memberships/{uid} { allow create: if request.resource.data.role == "admin"; }',
        'match /invites/{email} { allow read: if false; }',
        'match /auditLogs/{id} { allow update, delete: if false; }',
      ].join('\n') },
     /admin_claim_open/],
    [{ 'lib/app.dart': 'final noteId = noteIdFromRoute(name); page = const AuthGate();' },
     /deep_link_ignores_id/],
    [{ 'lib/admin_page.dart': "Future<void> _export() async { await _run(() async {}, ''); }" },
     /export_no_feedback/],
    [{ '.severino/auth.json': '{"login":"optional","publicHome":"lib/routes.dart"}',
       'lib/app.dart': 'home: const AuthGate(),' },
     /optional_login_blocks_public/],
  ];
  for (const [overrides, pattern] of cases) {
    const r = run(fixture(overrides));
    assert.equal(r.code, 1, JSON.stringify(overrides));
    assert.match(r.out, pattern);
  }
});

// Mutation round 2 (2026-12-26): lifecycle, deploy/CI, accounts/roles,
// completeness records. Each mutant survived every prior gate on an
// instantiated template; synthetic mutants are not escapes.
test('mutation round 2: lifecycle mutants fail closed', () => {
  const cases = [
    [{ 'lib/notes_page.dart': `Future<void> _delete(doc) async {
         final confirmed = await showDialog<bool>(context: context, builder: (_) => AlertDialog());
         await doc.reference.delete();
         showAppFeedback(context, 'Deleted.', actionLabel: 'Undo', onAction: () async {}); }` },
     /delete_without_confirmation/],
    [{ 'lib/notes_page.dart': `Future<void> _delete(doc) async {
         final confirmed = await showDialog<bool>(context: context, builder: (_) => AlertDialog());
         if (confirmed != true) return;
         await doc.reference.delete();
         showAppFeedback(context, 'Deleted.'); }` },
     /delete_without_undo/],
    [{ 'lib/notes_page.dart': `Widget w() => EmptyState(title: 'No notes yet',
         message: 'Create one.', actionLabel: 'New note', onAction: null);` },
     /dead_empty_state/],
    [{ 'lib/notes_page.dart': `Future<void> _edit(doc) async {
         await notes.add({'text': text}); }` },
     /edit_creates_duplicate/],
    [{ 'lib/note_detail_page.dart': `final ref = notes.doc(noteId);
       Future<void> _delete() async { await ref.delete();
         showAppFeedback(context, 'Deleted.', actionLabel: 'Undo',
           onAction: () async { await notes.add(data); }); }` },
     /restore_breaks_deep_link/],
  ];
  for (const [overrides, pattern] of cases) {
    const r = run(fixture(overrides));
    assert.equal(r.code, 1, JSON.stringify(overrides));
    assert.match(r.out, pattern);
  }
});

test('mutation round 2: completeness record mutants fail closed', () => {
  const matrix = (cells, extra = {}) => JSON.stringify({
    entities: ['note', 'account'], actors: ['member', 'admin'], diagnosis: { problem: 'Members cannot see whether their item saved or synced.',
      constraints: ['Free tier only, no paid backend.'],
      unknowns: [{ question: 'Shared items in v1?', classification: 'ask', owner: 'owner' }],
      decisions: [{ decision: 'Private items in v1', alternative: 'Shared items',
        reason: 'Permissions surface before core value', reversibility: 'reversible' }] }, cells, ...extra });
  const cell = { entity: 'note', actor: 'member', action: 'create',
    states: ['empty'], status: 'included', evidence: 'live journey: create + read-back' };
  const ghost = run(fixture({ '.severino/completeness.json': matrix([
    { ...cell, evidence: 'evidence/does-not-exist.png' },
    { entity: 'account', actor: 'admin', action: 'manage', states: ['full'],
      status: 'included', evidence: 'rules tests: claim, invite, revoke' },
  ]) }), ['--completeness']);
  assert.equal(ghost.code, 1); assert.match(ghost.out, /does not exist in repo/);
  const vague = run(fixture({ '.severino/completeness.json': matrix([
    { ...cell, evidence: 'works' },
    { entity: 'account', actor: 'admin', action: 'manage', states: ['full'],
      status: 'included', evidence: 'rules tests: claim, invite, revoke' },
  ]) }), ['--completeness']);
  assert.equal(vague.code, 1); assert.match(vague.out, /vague/);
  const omitted = run(fixture({ '.severino/completeness.json': matrix([cell]) }),
    ['--completeness']);
  assert.equal(omitted.code, 1);
  assert.match(omitted.out, /declared entity 'account' has no cells/);
  assert.match(omitted.out, /declared actor 'admin' has no cells/);
});

test('mutation round 2: deploy workflow mutants fail closed', () => {
  const live = (hostingSteps, firestoreSteps) => [
    'on:', '  push:', 'jobs:', '  hosting:', '    steps:', hostingSteps,
    '  firestore:', '    steps:', firestoreSteps,
  ].join('\n');
  const gate = '      - name: Severino gate\n        run: node tool/severino_gate.mjs --evidence-if-present';
  const hostingOk = [gate, '      - run: dart format --output=none --set-exit-if-changed .',
    '      - run: flutter analyze', '      - run: flutter test',
    '      - uses: FirebaseExtended/action-hosting-deploy@v0',
    '        with:', '          channelId: live',
    '      - run: node tool/verify_live_deploy.mjs --url https://app.web.app/version.json --expect abc'].join('\n');
  const firestoreOk = [gate, '      - run: npm run test:rules',
    '      - run: firebase deploy --only firestore --non-interactive'].join('\n');
  assert.equal(run(fixture({
    '.github/workflows/deploy-live.yml': live(hostingOk, firestoreOk),
  })).code, 0);
  const cases = [
    [live(hostingOk.replace(gate + '\n', ''), firestoreOk), /deploy_without_gate/],
    [live(hostingOk.replace('      - run: flutter test\n', ''), firestoreOk), /deploy_without_tests/],
    [live(hostingOk.replace(/\n      - run: node tool\/verify_live_deploy[^\n]*/, ''), firestoreOk), /deploy_unverified/],
    [live(hostingOk, firestoreOk.replace('      - run: npm run test:rules\n', '')), /rules_deploy_untested/],
    [live(hostingOk.replace(gate, gate.replace('run:', 'continue-on-error: true\n        run:')), firestoreOk), /gate_step_optional/],
  ];
  for (const [yml, pattern] of cases) {
    const r = run(fixture({ '.github/workflows/deploy-live.yml': yml }));
    assert.equal(r.code, 1, pattern.source);
    assert.match(r.out, pattern);
  }
  const preview = run(fixture({ '.github/workflows/deploy-preview.yml': [
    'on:', '  pull_request:', 'jobs:', '  preview:', '    steps:', gate,
    '      - run: dart format --output=none --set-exit-if-changed .',
    '      - run: flutter analyze',
    '      - run: flutter test',
    '      - uses: FirebaseExtended/action-hosting-deploy@v0',
    '        with:', '          channelId: live',
  ].join('\n') }));
  assert.equal(preview.code, 1); assert.match(preview.out, /preview_deploys_live/);
  const pub = run(fixture({
    'pubspec.yaml': 'name: app\n',
    'firebase.json': JSON.stringify({ hosting: { public: 'web',
      rewrites: [{ source: '**', destination: '/index.html' }] } }),
  }));
  assert.equal(pub.code, 1); assert.match(pub.out, /hosting_public_not_build/);
});

test('mutation round 2: accounts/roles mutants fail closed', () => {
  const rulesWith = (extra) => [
    'match /setup/bootstrap { allow read: if request.auth != null; }',
    'match /memberships/{uid} { allow read: if request.auth.uid == uid;',
    '  allow create: if !exists(/databases/$(database)/documents/setup/bootstrap); }',
    'match /invites/{email} { allow read: if false; }',
    'match /auditLogs/{id} { allow read: if false;',
    '  allow update, delete: if false; }',
    ...extra,
  ].join('\n');
  const cases = [
    [{ 'firestore.rules': rulesWith([
        'function isAdmin() {',
        "  return get(membershipPath(request.auth.uid)).data.status == 'active';",
        '    }']) }, /role_check_missing/],
    [{ 'firestore.rules': rulesWith([
        'function auditAfter(auditId, action, target) {',
        '  let entry = getAfter(/databases/$(database)/documents/auditLogs/$(auditId)).data;',
        '  return entry.action == action && entry.target == target;',
        '    }']) }, /audit_unbound/],
    [{ 'firestore.rules': [
        'match /setup/bootstrap { allow read: if request.auth != null; }',
        'match /memberships/{uid} {',
        '  allow create: if !exists(/databases/$(database)/documents/setup/bootstrap);',
        '  allow update: if isAdmin();',
        '}',
        'match /invites/{email} { allow read: if false; }',
        'match /auditLogs/{id} { allow read: if false;',
        '  allow update, delete: if false; }',
      ].join('\n') }, /last_admin_guard_missing/],
    [{ 'firestore.rules': rulesWith([
        'match /users/{uid}/notes/{noteId} {',
        '  allow read, delete: if signedIn() && isActiveMember();',
        '}']) }, /ownership_check_missing/],
    [{ 'lib/membership.dart': "collection('memberships'); claimAdmin(); watchAudit(); " +
        'bool canManageMember({required String actorUid, required String targetUid}) => true;' },
     /last_admin_guard_missing/],
    [{ 'lib/shell/app_shell.dart': `Widget build(c) => Scaffold(
         body: IndexedStack(children: [if (true) AdminPage(user: user)]),
         bottomNavigationBar: NavigationBar(destinations: []));` },
     /admin_visible_to_member/],
  ];
  for (const [overrides, pattern] of cases) {
    const r = run(fixture(overrides));
    assert.equal(r.code, 1, pattern.source);
    assert.match(r.out, pattern);
  }
});

// Mutation protocol incorporation (2026-12-26): a NEW presence-without-
// content mutant, not used in either round that day. measurementId,
// SDK reference, and an event call are all present — but collection is
// switched off, so nothing collects. Presence checks passed it.
test('mutation protocol: analytics present but collection disabled fails', () => {
  const r = run(fixture({
    'lib/main.dart': [
      'await FirebaseAnalytics.instance.setAnalyticsCollectionEnabled(false);',
      'FirebaseAnalytics.instance.logAppOpen(); /* Built with Severino */',
    ].join('\n'),
  }));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /analytics_collection_disabled/);
  // Enabling explicitly (or never touching the switch) still passes.
  const ok = run(fixture({
    'lib/main.dart': [
      'await FirebaseAnalytics.instance.setAnalyticsCollectionEnabled(true);',
      'FirebaseAnalytics.instance.logAppOpen(); /* Built with Severino */',
    ].join('\n'),
  }));
  assert.equal(ok.code, 0, ok.out);
});

test('evidence without preservation declaration fails; dropped binding fails', () => {
  const ev = JSON.parse(validEvidence());
  delete ev.preservation;
  const r = run(fixture({ '.severino/evidence.json': JSON.stringify(ev) }), ['--evidence']);
  assert.notEqual(r.code, 0);
  assert.match(r.out, /overwrite_drops_binding/);
  const ev2 = JSON.parse(validEvidence());
  ev2.preservation.operations[0].postCheck.missing = ['API_BINDING'];
  const r2 = run(fixture({ '.severino/evidence.json': JSON.stringify(ev2) }), ['--evidence']);
  assert.notEqual(r2.code, 0);
  assert.match(r2.out, /overwrite_drops_binding/);
});

test('briefing 2026-12-30: spec without diagnosis/design lines fails', () => {
  const cell = { entity: 'item', actor: 'member', action: 'create',
    states: ['empty'], status: 'included', evidence: 'live journey create + read-back' };
  const noDiag = run(fixture({ '.severino/completeness.json':
    JSON.stringify({ version: 1, cells: [cell] }) }), ['--completeness']);
  assert.equal(noDiag.code, 1); assert.match(noDiag.out, /spec_without_diagnosis/);
  const unowned = run(fixture({ '.severino/completeness.json': JSON.stringify({
    version: 1, cells: [cell],
    diagnosis: { problem: 'Members cannot tell whether an item saved at all.',
      constraints: ['Free tier only, no paid backend.'],
      unknowns: [{ question: 'Shared?', classification: 'ask' }],
      decisions: [{ decision: 'Private first', alternative: 'Shared',
        reason: 'Smaller surface', reversibility: 'reversible' }] } }) }),
    ['--completeness']);
  assert.equal(unowned.code, 1); assert.match(unowned.out, /classified ask with no owner/);
  const noAlt = run(fixture({ '.severino/completeness.json': JSON.stringify({
    version: 1, cells: [cell],
    diagnosis: { problem: 'Members cannot tell whether an item saved at all.',
      constraints: ['Free tier only, no paid backend.'], unknowns: [],
      decisions: [{ decision: 'Private first', reason: 'Smaller',
        reversibility: 'reversible' }] } }) }), ['--completeness']);
  assert.equal(noAlt.code, 1); assert.match(noAlt.out, /decision \+ alternative/);
});

test('anchored judge / reasoning-carrying retry fails evidence', () => {
  const anchored = run(fixture({ '.severino/evidence.json': validEvidence({
    independence: { blindFirstPass: false,
      sawPriorVerdictBeforeFirstPass: true,
      firstPassRecordedAt: new Date().toISOString() } }) }), ['--evidence']);
  assert.equal(anchored.code, 1);
  assert.match(anchored.out, /judge_anchored/);
  const retry = run(fixture({ '.severino/evidence.json': validEvidence({
    retries: 1,
    independence: { blindFirstPass: true,
      sawPriorVerdictBeforeFirstPass: false,
      firstPassRecordedAt: new Date().toISOString(),
      retryContext: 'full-transcript' } }) }), ['--evidence']);
  assert.equal(retry.code, 1);
  assert.match(retry.out, /retry_carries_reasoning/);
});

test('post-action trajectory: write cell declares where success lands', () => {
  const matrix = (postSuccess) => JSON.stringify({ version: 1,
    diagnosis: { problem: 'Members cannot see whether their item saved or synced.',
      constraints: ['Free tier only, no paid backend.'], unknowns: [],
      decisions: [{ decision: 'Private items in v1', alternative: 'Shared items',
        reason: 'Permissions surface before core value', reversibility: 'reversible' }] },
    cells: [{ entity: 'item', actor: 'member', action: 'create',
      states: ['empty'], status: 'included',
      evidence: 'live journey create + read-back', operation: 'item.create',
      ...(postSuccess === undefined ? {} : { postSuccess }) }] });
  const ops = JSON.stringify({ version: 1, appAuth: 'required',
    mcp: { enabled: true, auth: 'same-as-app', rateLimitPerMinute: 60 },
    operations: [{ name: 'item.create', entity: 'item', action: 'create',
      kind: 'write', exposure: 'mcp', input: { text: 'string' },
      output: { id: 'string' }, auth: { roles: ['member'] },
      confirmation: 'not-required', idempotency: 'key',
      errors: ['validation_failed'], audit: true }, { name: 'item.list', entity: 'item', action: 'list', kind: 'read',
        exposure: 'mcp', input: {}, output: { items: 'array' },
        auth: { roles: ['member'] }, confirmation: 'not-required',
        idempotency: 'not-applicable', errors: ['permission_denied'], audit: false }] });
  const runMatrix = (ps) => run(fixture({
    '.severino/completeness.json': matrix(ps),
    '.severino/operations.json': ops,
    '.severino/mcp-evidence.json': JSON.stringify({ version: 1,
      endpoint: 'https://example.invalid/mcp', checkedAt: new Date().toISOString(),
      initialize: { ok: true, protocolVersion: '2025-03-26', serverName: 'fixture' },
      toolsList: { tools: ['item.create', 'item.list'] },
      readCall: { operation: 'item.list', ok: true, auth: 'app' },
      unauthorized: { operation: 'item.list', rejected: true, status: 401 } }), }), ['--completeness']);
  assert.equal(runMatrix({ nextAction: 'notify', landing: 'next-action' }).code, 0);
  assert.equal(runMatrix({ nextAction: null,
    reason: 'Saved in place; no follow-up step exists.' }).code, 0);
  const undeclared = runMatrix(undefined);
  assert.equal(undeclared.code, 1);
  assert.match(undeclared.out, /post_success_undeclared/);
  const intermediate = runMatrix({ nextAction: 'notify', landing: 'list' });
  assert.equal(intermediate.code, 1);
  assert.match(intermediate.out, /post_success_dead_end/);
  const noReason = runMatrix({ nextAction: null });
  assert.equal(noReason.code, 1);
  assert.match(noReason.out, /post_success_undeclared/);
});
