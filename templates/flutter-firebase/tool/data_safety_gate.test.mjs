import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDataSafety } from './data_safety_gate.mjs';

function app(files) {
  const root = mkdtempSync(join(tmpdir(), 'data-safety-'));
  mkdirSync(join(root, 'lib'), { recursive: true });
  for (const [name, body] of Object.entries(files))
    writeFileSync(join(root, 'lib', name), body);
  return root;
}
const failsWith = (root, cls) =>
  checkDataSafety(root).some((f) => f.includes(cls));

test('error_state: builder without hasError fails; error+retry passes', () => {
  const bad = app({ 'a.dart': `Widget w() => StreamBuilder(stream: s, builder: (c, snap) {
    if (!snap.hasData) return EmptyState(); return ListView(); });` });
  assert.ok(failsWith(bad, 'error_state_shows_empty_and_seed'));
  const seeded = app({ 'a.dart': `Widget w() => StreamBuilder(stream: s, builder: (c, snap) {
    if (snap.hasError) return EmptyState(action: seedSample); return ListView(); });` });
  assert.ok(failsWith(seeded, 'error_state_shows_empty_and_seed'));
  const good = app({ 'a.dart': `Widget w() => StreamBuilder(stream: s, builder: (c, snap) {
    if (snap.hasError) return ErrorState(onRetry: reload);
    if (!snap.hasData) return Loading(); return ListView(); });` });
  assert.equal(checkDataSafety(good).length, 0);
});

test('unbounded listener fails; limited and single-doc pass', () => {
  const bad = app({ 'a.dart': `final s = db.collection('items').snapshots();` });
  assert.ok(failsWith(bad, 'unbounded_collection_listeners'));
  const good = app({ 'a.dart': `
    final s = db.collection('items').orderBy('at').limit(50).snapshots();
    final d = db.collection('items').doc(id).snapshots();` });
  assert.equal(checkDataSafety(good).length, 0);
});

test('silent truncation fails; disclosed cap passes', () => {
  const bad = app({ 'a.dart': `final out = records.take(100).toList();` });
  assert.ok(failsWith(bad, 'silent_truncation_list_and_export'));
  const good = app({ 'a.dart': `
    final truncated = records.length > 100;
    final out = records.take(100).toList();` });
  assert.equal(checkDataSafety(good).length, 0);
});

test('offline claim without persistence fails; enabled passes', () => {
  const bad = app({ 'a.dart': `const label = 'Works offline, syncs when you reconnect';` });
  assert.ok(failsWith(bad, 'offline_sync_claim_without_persistence'));
  const good = app({
    'a.dart': `const label = 'Works offline, syncs when you reconnect';`,
    'main.dart': `db.settings = const Settings(persistenceEnabled: true);`,
  });
  assert.equal(checkDataSafety(good).length, 0);
});

test('csv without formula neutralization fails; csvSafe passes', () => {
  const bad = app({ 'a.dart': `final csv = rows.map((r) => r.join(',')).join('\\n'); // export.csv` });
  assert.ok(failsWith(bad, 'csv_formula_injection'));
  const good = app({
    'a.dart': `final csv = rows.map(csvSafeRow).join('\\n'); // export.csv`,
    'csv_export.dart': `String csvSafeCell(Object? v) { var c = '$v'; if (c.isNotEmpty && '=+-@'.contains(c[0])) c = \"'$c\"; return c; }`,
  });
  assert.equal(checkDataSafety(good).length, 0);
});

test('restore in one batch fails; chunked restore passes', () => {
  const bad = app({ 'a.dart': `
    Future<void> restore(List docs) async {
      final batch = db.batch();
      for (final d in docs) batch.set(ref(d), d);
      await batch.commit();
    }` });
  assert.ok(failsWith(bad, 'restore_single_batch_cap'));
  const good = app({ 'a.dart': `
    Future<void> restore(List docs) async {
      const chunkSize = 400;
      for (var i = 0; i < docs.length; i += chunkSize) {
        final batch = db.batch();
        for (final d in docs.skip(i).take(chunkSize)) batch.set(ref(d), d);
        await batch.commit();
      }
    }` });
  assert.equal(checkDataSafety(good).length, 0);
});

test('the template itself passes the data-safety gate', () => {
  const templateRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
  assert.deepEqual(checkDataSafety(templateRoot), []);
});

test('mutation round 2: emptied csv set, false truncation flag, huge limit, analytics PII fail', () => {
  const emptied = app({
    'a.dart': `final csv = rows.map(csvSafeRow).join('\n'); // export.csv`,
    'csv_export.dart': `String csvSafeCell(Object? v) { var c = '$v'; if (c.isNotEmpty && ''.contains(c[0])) c = "'$c"; return c; }`,
  });
  assert.ok(failsWith(emptied, 'csv_formula_injection'));
  const flag = app({ 'a.dart': `
    final audit = await db.collection('auditLogs').limit(500).get();
    final payload = {'auditLogsTruncated': false};` });
  assert.ok(failsWith(flag, 'silent_truncation_list_and_export'));
  const huge = app({ 'a.dart': `final s = db.collection('items').limit(10000).snapshots();` });
  assert.ok(failsWith(huge, 'unbounded_collection_listeners'));
  const pii = app({ 'a.dart': `analytics.logEvent(name: 'note_created', parameters: {'email': user.email});` });
  assert.ok(failsWith(pii, 'analytics_pii_parameter'));
  const clean = app({ 'a.dart': `analytics.logEvent(name: 'note_created', parameters: {'source': 'home'});` });
  assert.equal(checkDataSafety(clean).length, 0);
});
