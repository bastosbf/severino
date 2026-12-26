// Feedback-gate self-tests: node --test tool/feedback_gate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeFeedbackSource, checkFeedbackGate } from './feedback_gate.mjs';

const kinds = (src) =>
  analyzeFeedbackSource(src).map((f) => f.split(' ')[1]);

test('raw provider error in snackbar/Text fails (the escaped shape)', () => {
  for (const src of [
    `void f(e) => showAppFeedback(context, e.message, kind: AppFeedbackKind.error);`,
    `Widget build(c) => Text(exception.toString());`,
    `Widget build(c) => Text('Error: $e');`,
    `Widget build(c) => SnackBar(content: Text('\${error}'));`,
    `try {} on FirebaseAuthException catch (failure) {
       showAppFeedback(context, failure.message);
     }`,
    `setState(() => _error = e.toString());`,
    `Widget build(c) => Text(snapshot.error.toString());`,
  ]) assert.ok(kinds(src).includes('raw_provider_error'), src);
});

test('mapped error, data interpolation, debugPrint pass', () => {
  assert.deepEqual(kinds(`
    try { await save(); } catch (e) {
      showAppFeedback(context, friendlyErrorMessage(e),
          kind: AppFeedbackKind.error);
      debugPrint('save failed: $e');
    }
    Widget build(c) => Text('Invite sent to $email.');
    Widget build(c) => Text('\${member.email} is now an admin.');
    void g(e) { setState(() => _error = switch (e.code) {
      'invalid-email' => 'Enter a valid email address.',
      _ => 'Could not sign in. Try again.',
    }); }
  `), []);
});

test('async handler without feedback/error path fails', () => {
  assert.ok(kinds(`
    Future<void> _save() async { await db.collection('n').add({'t': 1}); }
    Widget build(c) => FilledButton(onPressed: _save, child: Text('Save'));
  `).includes('async_without_feedback'));
  // Success snackbar but write outside try/catch: failure still crashes.
  assert.ok(kinds(`
    Future<void> _save() async {
      await doc.update({'t': 1});
      showAppFeedback(context, 'Saved.');
    }
    Widget build(c) => FilledButton(onPressed: _save, child: Text('Save'));
  `).includes('async_without_feedback'));
  // Inline async closure, no feedback.
  assert.ok(kinds(`
    Widget build(c) => FilledButton(
      onPressed: () async { await api.send(); }, child: Text('Send'));
  `).includes('async_without_feedback'));
});

test('async with busy guard, try/catch and feedback passes', () => {
  assert.deepEqual(kinds(`
    bool _busy = false;
    Future<void> _run(Future<void> Function() action) async {
      setState(() => _busy = true);
      try { await action(); showAppFeedback(context, 'Done.'); }
      catch (e) { showAppError(context, e); }
      finally { setState(() => _busy = false); }
    }
    Future<void> _save() => _run(() => doc.update({'t': 1}));
    Widget build(c) => FilledButton(
      onPressed: _busy ? null : _save, child: Text('Save'));
  `), []);
  // Dialog-first flow with error feedback (no busy state) passes.
  assert.deepEqual(kinds(`
    Future<void> _add() async {
      final text = await showDialog<String>(context: context, builder: b);
      if (text == null) return;
      try { await notes.add({'t': text}); showAppFeedback(context, 'Saved.'); }
      catch (e) { showAppError(context, e); }
    }
    Widget build(c) => FloatingActionButton.extended(
      onPressed: _add, icon: Icon(Icons.add), label: Text('New'));
  `), []);
});

test('icon-only controls without a label fail; tooltip passes', () => {
  assert.ok(kinds(
    `Widget b(c) => IconButton(icon: Icon(Icons.close), onPressed: f);`)
    .includes('unlabeled_control'));
  assert.ok(kinds(
    `Widget b(c) => PopupMenuButton(itemBuilder: (_) => []);`)
    .includes('unlabeled_control'));
  assert.ok(kinds(
    `Widget b(c) => GestureDetector(onTap: f, child: Icon(Icons.star));`)
    .includes('unlabeled_control'));
  assert.deepEqual(kinds(`
    Widget b(c) => IconButton(
      icon: Icon(Icons.close), tooltip: 'Dismiss', onPressed: f);
    Widget d(c) => Semantics(button: true, label: 'Star',
      child: InkWell(onTap: f, child: Icon(Icons.star)));
  `), []);
});

test('small tap target and shrunk text fail; 48dp passes', () => {
  assert.ok(kinds(`
    Widget b(c) => InkWell(onTap: f, child: Padding(
      padding: EdgeInsets.symmetric(vertical: 10),
      child: Text('Built with X', style: TextStyle(fontSize: 12))));
  `).includes('small_tap_target'));
  assert.ok(kinds(
    `final s = FilledButton.styleFrom(minimumSize: Size(40, 40));`)
    .includes('small_tap_target'));
  assert.ok(kinds(`Widget b(c) => Text('x', style: TextStyle(fontSize: 10));`)
    .includes('text_scale_shrunk'));
  assert.ok(kinds(`Widget b(c) => MediaQuery(
    data: d.copyWith(textScaler: TextScaler.linear(0.8)), child: w);`)
    .includes('text_scale_shrunk'));
  assert.deepEqual(kinds(`
    Widget b(c) => Semantics(button: true, label: 'Built with X',
      child: InkWell(onTap: f, child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: 48),
        child: Text('Built with X', style: TextStyle(fontSize: 12)))));
  `), []);
});

test('the template itself passes the feedback gate', () => {
  const templateRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
  assert.deepEqual(checkFeedbackGate(templateRoot), []);
});

// Mutation experiment 2026-12-26: raw error returned from the DOM-login
// bridge catch, and rendered by the DOM form JS, both survived.
test('raw provider error returned from catch fails (mutation)', () => {
  assert.ok(kinds(`
    Future<String?> signIn() async {
      try { await auth.signIn(); return null; }
      on FirebaseAuthException catch (e) { return e.message; }
    }
  `).includes('raw_provider_error'));
});
