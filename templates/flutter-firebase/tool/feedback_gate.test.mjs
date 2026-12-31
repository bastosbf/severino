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
  // Dialog-first flow: busy set before the write passes.
  assert.deepEqual(kinds(`
    Future<void> _add() async {
      final text = await openOnce<String>('add', () => showDialog<String>(context: context, builder: b));
      if (text == null) return;
      setState(() => _busy = true);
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

test('mutation round 2: dead primary, dead nav, notice cap, stacking, long snackbar fail', () => {
  assert.ok(kinds(`Widget b(c) => FloatingActionButton.extended(onPressed: null, label: Text('New'));`)
    .includes('visible_action_refused'));
  assert.deepEqual(kinds(`Widget b(c) => FilledButton(onPressed: _busy ? null : _save, child: Text('Save'));`), []);
  assert.ok(kinds(`Widget b(c) => Column(children: [if (false) NavigationBar(destinations: [])]);`)
    .includes('primary_action_missing'));
  assert.ok(kinds(`class AppNoticeBar extends StatelessWidget { Widget build(c) =>
    ConstrainedBox(constraints: const BoxConstraints(maxHeight: 720), child: Text(message)); }`)
    .includes('feedback_system'));
  assert.ok(kinds(`void showAppFeedback(c, m) { ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m))); }`)
    .includes('feedback_system'));
  assert.ok(kinds(`void showAppFeedback(c, m) { final ms = ScaffoldMessenger.of(c);
    ms.hideCurrentSnackBar();
    ms.showSnackBar(SnackBar(content: Text(m), showCloseIcon: false,
      duration: const Duration(seconds: 600))); }`)
    .includes('feedback_system'));
  assert.deepEqual(kinds(`void showAppFeedback(c, m) { final ms = ScaffoldMessenger.of(c);
    ms.hideCurrentSnackBar();
    ms.showSnackBar(SnackBar(content: Text(m), showCloseIcon: true,
      duration: const Duration(seconds: 4))); }`), []);
});

// Brief-2 lean B lost feedback_system (raw err.message) and
// targets_contrast (36px nav pills) to D; these seed the shapes that
// still escaped the first feedback gate, found by mutation probing.
test('raw error laundered through a neutral variable fails', () => {
  for (const src of [
    `Future<void> _save() async { try { await ref.set(x); }
       catch (e) { final msg = e.message; showAppFeedback(context, msg); } }`,
    `class S { String? _status; Future<void> _save() async {
       try { await ref.set(x); }
       catch (e) { setState(() => _status = '$e'); } } }`,
    `String describe(Object e) { return 'Failed: $e'; }`,
  ]) assert.ok(kinds(src).includes('raw_provider_error'), src);
  // Branching on the code is not rendering it.
  assert.deepEqual(kinds(`
    void g(e) { final code = e.code;
      setState(() => _error = code == 'x' ? 'No access.' : 'Try again.'); }
  `), []);
});

test('silent catch fails even with a success snackbar; service exempt', () => {
  assert.ok(kinds(`
    Future<void> _save() async {
      try { await ref.set(x); showAppFeedback(context, 'Saved.'); }
      catch (e) { debugPrint('$e'); }
    }
    Widget build(c) => FilledButton(onPressed: _save, child: Text('Save'));
  `).includes('silent_catch'));
  assert.deepEqual(kinds(`
    Future<void> log(String n) async {
      try { await analytics.logEvent(name: n); }
      catch (e) { debugPrint('analytics failed: $e'); }
    }
  `), []);
});

test('delete without confirm or undo fails; confirm passes', () => {
  assert.ok(kinds(`
    Widget b(c) => IconButton(tooltip: 'Delete', icon: Icon(Icons.delete),
      onPressed: () async {
        try { await doc.reference.delete();
              showAppFeedback(context, 'Deleted.'); }
        catch (e) { showAppError(context, e); }
      });
  `).includes('destructive_without_confirm'));
  assert.deepEqual(kinds(`
    Future<void> _delete() async {
      final ok = await openOnce<bool>('delete', () => showDialog<bool>(context: context, builder: b));
      if (ok != true) return;
      setState(() => _busy = true);
      try { await doc.reference.delete();
            showAppFeedback(context, 'Deleted.', actionLabel: 'Undo',
                onAction: restore); }
      catch (e) { showAppError(context, e); }
    }
    Widget b(c) => IconButton(tooltip: 'Delete', icon: Icon(Icons.delete),
      onPressed: _delete);
  `), []);
});

test('write through a same-file delegate still needs try/catch', () => {
  assert.ok(kinds(`
    Future<void> _save() async {
      await _persist(); showAppFeedback(context, 'Saved.'); }
    Future<void> _persist() async { await ref.set(x); }
    Widget b(c) => FilledButton(onPressed: _save, child: Text('Save'));
  `).includes('async_without_feedback'));
});

test('compact density, shrinkWrap, squeezed and faded text fail', () => {
  for (const src of [
    `ThemeData t() => ThemeData(visualDensity: VisualDensity.compact);`,
    `Widget b(c) => Checkbox(value: true, onChanged: f,
       materialTapTargetSize: MaterialTapTargetSize.shrinkWrap);`,
    `Widget b(c) => SizedBox(height: 36,
       child: FilledButton(onPressed: f, child: Text('Go')));`,
    `Widget b(c) => Text('Hint',
       style: TextStyle(color: Color(0xFFBDBDBD), fontSize: 14));`,
    `Widget b(c) => Text('Hint',
       style: TextStyle(color: Colors.black.withOpacity(0.35)));`,
  ]) {
    const k = kinds(src);
    assert.ok(k.includes('small_tap_target') ||
      k.includes('low_contrast_text'), src);
  }
});

test('theme must pin 48dp for every control family', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync } =
    await import('node:fs');
  const { tmpdir } = await import('node:os');
  const templateRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
  const theme = readFileSync(
    join(templateRoot, 'lib/shell/app_theme.dart'), 'utf8');
  const root = mkdtempSync(join(tmpdir(), 'feedback-theme-'));
  mkdirSync(join(root, 'lib/shell'), { recursive: true });
  // Complete theme: no theme_targets failure.
  writeFileSync(join(root, 'lib/shell/app_theme.dart'), theme);
  assert.deepEqual(checkFeedbackGate(root)
    .filter((f) => f.includes('theme_targets')), []);
  // Dropping one family (the text-button default is 40dp) fails.
  writeFileSync(join(root, 'lib/shell/app_theme.dart'),
    theme.replace(/textButtonTheme:[\s\S]*?\),\n      \)/, ''));
  assert.ok(checkFeedbackGate(root)
    .some((f) => f.includes('theme_targets') &&
      f.includes('textButtonTheme')));
});

test('DOM surface: raw JS error and sub-44px interactive CSS fail', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync } =
    await import('node:fs');
  const { tmpdir } = await import('node:os');
  const templateRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
  const root = mkdtempSync(join(tmpdir(), 'feedback-dom-'));
  mkdirSync(join(root, 'lib/shell'), { recursive: true });
  mkdirSync(join(root, 'web'), { recursive: true });
  writeFileSync(join(root, 'lib/shell/app_theme.dart'), readFileSync(
    join(templateRoot, 'lib/shell/app_theme.dart'), 'utf8'));
  writeFileSync(join(root, 'web/index.html'),
    `<style>.nav-pill{height:36px} button{height:52px}</style>
     <script>catch (e) { toast(e.message); }</script>`);
  const failures = checkFeedbackGate(root);
  assert.ok(failures.some((f) => f.includes('raw_provider_error')));
  assert.ok(failures.some((f) => f.includes('small_tap_target')));
});

test('form in dialog fails: multi-field, single-field, Form, sheet', () => {
  for (const src of [
    // Multi-field form squeezed into an AlertDialog (keyboard covers it).
    `Future<void> f() => showDialog<bool>(context: c, builder: (c) =>
       AlertDialog(title: Text('Edit'), content: Column(children: [
         TextField(controller: a), TextField(controller: b),
         DropdownButtonFormField(value: v, items: [])]),
         actions: [FilledButton(onPressed: g, child: Text('Save'))]));`,
    // Even one field is a form: it belongs on a screen.
    `Widget b(c) => AlertDialog(content: TextField(controller: a));`,
    `Widget b(c) => Dialog(child: Form(child: TextFormField()));`,
    `Widget b(c) => CupertinoAlertDialog(content: CupertinoTextField());`,
    `Widget b(c) => SimpleDialog(children: [
       CheckboxListTile(value: v, onChanged: g, title: Text('Notify'))]);`,
    // Renaming the dialog a modal sheet is the same defect.
    `Future<void> f() => showModalBottomSheet(context: c,
       builder: (c) => Padding(padding: p,
         child: Column(children: [TextField(), Switch(value: v, onChanged: g)])));`,
    `Future<void> f() => showGeneralDialog(context: c,
       pageBuilder: (c, a, b) => Scaffold(body: TextField()));`,
  ]) assert.ok(kinds(src).includes('form_in_dialog'), src);
});

test('form-in-dialog evasions fail: custom widget, helper, variable', () => {
  for (const src of [
    // Builder returns a custom widget whose class holds the fields.
    `class EditForm extends StatelessWidget {
       Widget build(c) => Column(children: [TextField(), TextField()]);
     }
     Future<void> f() => showDialog(context: c,
       builder: (c) => EditForm());`,
    // Content delegated to a same-file helper method.
    `Widget _fields() => Column(children: [TextField(), TextField()]);
     Widget b(c) => AlertDialog(content: _fields());`,
    // Content held in a variable first.
    `Widget b(c) {
       final content = Column(children: [TextField(), TextField()]);
       return AlertDialog(content: content);
     }`,
    // StatefulBuilder wrapper around the dialog.
    `Future<void> f() => showDialog(context: c, builder: (c) =>
       StatefulBuilder(builder: (c, setState) =>
         AlertDialog(content: TextField())));`,
    // Imported form widget: body invisible, name gives it away.
    `Widget b(c) => AlertDialog(content: ImportedEditForm());`,
    // Custom field widget inside the dialog content.
    `class NameField extends StatelessWidget {
       Widget build(c) => TextField();
     }
     Widget b(c) => AlertDialog(content: NameField());`,
  ]) assert.ok(kinds(src).includes('form_in_dialog'), src);
});

test('confirm/info dialog and form on a page pass', () => {
  assert.deepEqual(kinds(`
    Future<void> f() async {
      final ok = await showDialog<bool>(context: c, builder: (c) =>
        AlertDialog(title: Text('Delete this item?'),
          content: Text('You can undo right after deleting.'),
          actions: [
            TextButton(onPressed: g, child: Text('Cancel')),
            FilledButton(onPressed: h, child: Text('Delete'))]));
      if (ok == true) showAppFeedback(c, 'Deleted.');
    }
    Widget info(c) => AlertDialog(title: Text('Export'),
      content: SingleChildScrollView(child: SelectableText(json)),
      actions: [TextButton(onPressed: g, child: Text('Done'))]);
    Widget page(c) => Scaffold(appBar: AppBar(title: Text('Edit item')),
      body: Form(child: Column(children: [
        TextField(controller: a), TextField(controller: b),
        FilledButton(onPressed: g, child: Text('Save'))])));
  `), []);
  // A confirm dialog whose action pushes the form page: the form is
  // on the page, not in the dialog.
  assert.ok(!kinds(`
    Widget b(c) => AlertDialog(content: Text('Edit this item?'),
      actions: [FilledButton(
        onPressed: () => Navigator.push(c, MaterialPageRoute(
          builder: (_) => Scaffold(body: TextField()))),
        child: Text('Edit'))]);
  `).includes('form_in_dialog'));
  // The words in a string/comment are copy, not controls.
  assert.ok(!kinds(`
    // Never put a TextField() in an AlertDialog.
    Widget b(c) => AlertDialog(content: Text('Use the edit screen.'));
  `).includes('form_in_dialog'));
});


// UX escapes 2026-12-28: selected tab breaking a word, truncated
// title, form in dialog variants, error off-screen, button without
// loading, success snackbar with error semantics.
test('tab/segmented label breaking or truncating without alternative fails', () => {
  for (const src of [
    `Widget b(c) => Tab(child: Text('Encomendas', softWrap: true, maxLines: 2));`,
    `Widget b(c) => SegmentedButton(segments: [ButtonSegment(value: 1,
       label: Text('Configurações', overflow: TextOverflow.ellipsis))]);`,
    `Widget b(c) => Tab(text: 'Acompanhamento detalhado');`,
    `Widget b(c) => AppBar(title: Text('Relatório mensal completo',
       maxLines: 1, overflow: TextOverflow.ellipsis));`,
  ]) assert.ok(kinds(src).includes('truncated_label'), src);
  assert.deepEqual(kinds(`
    Widget b(c) => Tab(child: Semantics(label: 'Acompanhamento detalhado',
      child: Text('Acompanhamento', maxLines: 1,
        overflow: TextOverflow.ellipsis)));
    Widget t(c) => AppBar(title: Text('Notes'));
  `), []);
});

test('form in bottom-sheet/fullscreen-dialog variants fails', () => {
  for (const src of [
    `Future<void> f() => showBottomSheet(context: c,
       builder: (c) => TextField(controller: a));`,
    `Widget b(c) => Dialog.fullscreen(child: TextFormField());`,
    `Future<void> f() => showCupertinoModalPopup(context: c,
       builder: (c) => CupertinoTextField());`,
  ]) assert.ok(kinds(src).includes('form_in_dialog'), src);
});

test('error rendered off-screen in scrollable form fails', () => {
  assert.ok(kinds(`
    Widget b(c) => Scaffold(body: ListView(children: [
      Form(key: _formKey, child: TextField()),
      FilledButton(onPressed: () {
        if (!_formKey.currentState!.validate()) return;
      }, child: Text('Save'))]));
  `).includes('error_offscreen'));
  assert.ok(!kinds(`
    Widget b(c) => Scaffold(body: ListView(children: [
      Form(key: _formKey, child: TextField(key: _firstErrorKey)),
      FilledButton(onPressed: () {
        if (!_formKey.currentState!.validate()) {
          Scrollable.ensureVisible(_firstErrorKey.currentContext!);
          return;
        }
      }, child: Text('Save'))]));
  `).includes('error_offscreen'));
});

test('async write with only after-the-fact snackbar fails loading', () => {
  assert.ok(kinds(`
    Future<void> _save() async {
      try { await ref.set(x); showAppFeedback(context, 'Saved.'); }
      catch (e) { showAppError(context, e); }
    }
    Widget b(c) => FilledButton(onPressed: _save, child: Text('Save'));
  `).includes('async_without_loading'));
  assert.deepEqual(kinds(`
    Future<void> _save() async {
      setState(() => _busy = true);
      try { await ref.set(x); showAppFeedback(context, 'Saved.'); }
      catch (e) { showAppError(context, e); }
      finally { setState(() => _busy = false); }
    }
    Widget b(c) => FilledButton(onPressed: _busy ? null : _save,
      child: Text('Save'));
  `), []);
});

test('success/error feedback semantics must match copy and kind', () => {
  assert.ok(kinds(
    `void f() => showAppFeedback(c, 'Saved.', kind: AppFeedbackKind.error);`,
  ).includes('feedback_kind_mismatch'));
  assert.ok(kinds(
    `void f() => showAppFeedback(c, 'Could not save. Try again.');`,
  ).includes('feedback_kind_mismatch'));
  assert.ok(kinds(`
    void showAppFeedback(BuildContext context, String message,
        {AppFeedbackKind kind = AppFeedbackKind.success}) {
      ScaffoldMessenger.of(context).hideCurrentSnackBar();
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(message), showCloseIcon: true,
        duration: Duration(seconds: kind == AppFeedbackKind.error ? 8 : 4)));
    }
  `).includes('feedback_kind_ignored'));
  assert.deepEqual(kinds(
    `void f() => showAppFeedback(c, 'Saved.');`), []);
});

test('double-tap navigation without re-entry guard fails', () => {
  for (const src of [
    `Widget b(c) => ListTile(onTap: () => Navigator.pushNamed(c, '/note/1'));`,
    `Widget b(c) => FilledButton(onPressed: () => showDialog(context: c, builder: x), child: Text('Open'));`,
    `Future<void> _open() async { await Navigator.push(c, route); }
     Widget b(c) => ListTile(onTap: _open);`,
    `Widget b(c) => ListTile(onTap: () => context.push('/note/1'));`,
    `Widget b(c) => FilledButton(onPressed: () => showModalBottomSheet(context: c, builder: x), child: Text('More'));`,
  ]) assert.ok(kinds(src).includes('duplicate_navigation'), src);
});

test('guarded navigation passes: openOnce, busy-disable, isCurrent', () => {
  for (const src of [
    `Widget b(c) => ListTile(onTap: () => openOnce('note:1', () => Navigator.pushNamed(c, '/note/1')));`,
    `Widget b(c) => FilledButton(onPressed: _busy ? null : _open, child: Text('Open'));
     Future<void> _open() async { await Navigator.push(c, route); }`,
    `Widget b(c) => ListTile(onTap: () { if (_opening) return; _opening = true; Navigator.pushNamed(c, '/x'); });`,
    `Widget b(c) => ListTile(onTap: () { if (!(ModalRoute.of(c)?.isCurrent ?? false)) return; Navigator.pushNamed(c, '/x'); });`,
  ]) assert.ok(!kinds(src).includes('duplicate_navigation'), src);
});

test('placeholder reading as real value fails', () => {
  for (const src of [
    `Widget b(c) => TextField(decoration: InputDecoration(labelText: 'Email', hintText: 'maria@empresa.com'));`,
    `Widget b(c) => TextField(decoration: InputDecoration(labelText: 'Name', hintText: 'Maria Silva'));`,
    `Widget b(c) => TextField(decoration: InputDecoration(labelText: 'Phone', hintText: '+55 21 99999-0000'));`,
    `Widget b(c) => TextField(decoration: InputDecoration(labelText: 'Email', hintText: 'Email'));`,
    `final _c = TextEditingController(text: 'maria@empresa.com');`,
    `Widget b(c) => TextFormField(initialValue: 'Maria Silva');`,
  ]) assert.ok(kinds(src).includes('placeholder_as_value'), src);
});

test('hint doing the label job fails; honest placeholder passes', () => {
  assert.ok(kinds(
    `Widget b(c) => TextField(decoration: InputDecoration(hintText: 'Full name'));`,
  ).includes('placeholder_without_label'));
  for (const src of [
    `Widget b(c) => TextField(decoration: InputDecoration(labelText: 'Email', hintText: 'Ex.: name@example.com'));`,
    `Widget b(c) => TextField(decoration: InputDecoration(labelText: 'Email', hintText: 'name@example.com'));`,
    `Widget b(c) => TextField(decoration: InputDecoration(labelText: 'Date', hintText: 'DD/MM/YYYY'));`,
    `Widget b(c) => TextField(decoration: InputDecoration(hintText: 'Search notes'));`,
    `Widget b(c) => TextField(decoration: InputDecoration(labelText: 'Note', hintText: 'Write something...'));`,
  ]) assert.deepEqual(kinds(src).filter((k) => k.startsWith('placeholder')), [], src);
});

// Owner escape 2026-12-31: post-action trajectory was unjudged —
// register -> intermediate home -> late list without loading -> only
// then the natural next action; mic only stopped; name prefilled.
test('post-success dead end fails; direct next action passes', () => {
  const opts = { nextActions: ['notify'] };
  const dead = `Future<void> _save() async { _busy = true;
      try { await ref.add(x); Navigator.pop(c); }
      catch (e) { showAppError(c, e); } }
    Widget b(c) => FilledButton(onPressed: _save, child: Text('Save'));`;
  const home = dead.replace('Navigator.pop(c)',
    "Navigator.pushNamed(c, '/home')");
  const delayed = `Future<void> _save() async { _busy = true;
      try { await ref.add(x);
        await Future.delayed(Duration(seconds: 2));
        Navigator.pushNamed(c, '/notify'); }
      catch (e) { showAppError(c, e); } }
    Widget b(c) => FilledButton(onPressed: _save, child: Text('Save'));`;
  for (const src of [dead, home, delayed])
    assert.ok(analyzeFeedbackSource(src, 'lib/x.dart', opts)
      .some((f) => f.includes('post_success_dead_end')), src);
  const direct = `Future<void> _save() async { _busy = true;
      try { await ref.add(x);
        await openOnce(c, 'notify',
          () => Navigator.pushNamed(c, '/notify')); }
      catch (e) { showAppError(c, e); } }
    Widget b(c) => FilledButton(onPressed: _save, child: Text('Save'));`;
  assert.deepEqual(analyzeFeedbackSource(direct, 'lib/x.dart', opts), []);
  // No declared next action: returning to the list is a decision the
  // matrix owns (postSuccess), not this gate's guess.
  assert.ok(!kinds(dead).includes('post_success_dead_end'));
});

test('collection without loading branch fails; skeleton passes', () => {
  for (const src of [
    `Widget b(c) => StreamBuilder(stream: s, builder: (c, snapshot) =>
       ListView(children: [for (final d in snapshot.data?.docs ?? [])
         Text(d.id)]));`,
    `Widget b(c) => FutureBuilder(future: f, builder: (c, snapshot) =>
       ListView.builder(itemCount: snapshot.data?.length ?? 0,
         itemBuilder: (c, i) => Text('x')));`,
  ]) assert.ok(kinds(src).includes('collection_without_loading'), src);
  assert.deepEqual(kinds(
    `Widget b(c) => StreamBuilder(stream: s, builder: (c, snapshot) {
       if (!snapshot.hasData) return const LoadingSkeleton();
       return ListView(children: const []); });`), []);
});

test('mic without dictation fails; dictation/voice-note passes', () => {
  assert.ok(kinds(
    `Widget b(c) => IconButton(tooltip: 'Voice', icon: Icon(Icons.mic),
       onPressed: () { _listening = !_listening; });`)
    .includes('voice_without_dictation'));
  for (const src of [
    `void _d() { _speech.listen(onResult: (r) {
       _note.text = r.recognizedWords; }); }
     Widget b(c) => IconButton(tooltip: 'Dictate',
       icon: Icon(Icons.mic), onPressed: _d);`,
    `void _send() { sendVoiceRecording(_file); }
     Widget b(c) => IconButton(tooltip: 'Voice note',
       icon: Icon(Icons.mic), onPressed: _send);`,
  ]) assert.ok(!kinds(src).includes('voice_without_dictation'), src);
});

test('prefilled known name fails; empty/edit-own-field passes', () => {
  for (const src of [
    `final _name = TextEditingController(text: user.displayName);`,
    `Widget b(c) => TextFormField(initialValue: member.name);`,
    `final _name = TextEditingController(text: 'Maria');`,
  ]) assert.ok(kinds(src).includes('prefilled_unneeded_value'), src);
  for (const src of [
    `final _name = TextEditingController();`,
    `final _t = TextEditingController(text: widget.initialTitle);`,
  ]) assert.ok(!kinds(src).includes('prefilled_unneeded_value'), src);
});
