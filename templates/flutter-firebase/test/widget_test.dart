import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:severino_app/shell/app_states.dart';
import 'package:severino_app/shell/app_theme.dart';
import 'package:severino_app/deep_link.dart';
import 'package:severino_app/membership.dart';
import 'package:severino_app/note_editor_page.dart';
import 'package:severino_app/sign_in_page.dart';

void main() {
  testWidgets('sign-in page shows recovery and account actions',
      (tester) async {
    await tester.pumpWidget(const MaterialApp(home: SignInPage()));
    // Label + hint render each name twice; assert both fields exist.
    expect(find.byType(TextField), findsNWidgets(2));
    expect(find.text('Email'), findsWidgets);
    expect(find.text('Password'), findsWidgets);
    expect(find.text('Sign in'), findsOneWidget);
    expect(find.text('Forgot password?'), findsOneWidget);
    expect(find.text('Create an account'), findsOneWidget);
  });

  testWidgets('empty and error states offer a next action', (tester) async {
    var taps = 0;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: EmptyState(
          title: 'Nothing here',
          message: 'Create the first item.',
          actionLabel: 'Create',
          onAction: () => taps++,
        ),
      ),
    ));
    await tester.tap(find.text('Create'));
    expect(taps, 1);

    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: ErrorState(onRetry: () => taps++)),
    ));
    expect(find.text('Try again'), findsOneWidget);
    expect(find.textContaining('Exception'), findsNothing);
  });

  testWidgets('note form is a page, not a dialog, and returns text',
      (tester) async {
    String? result;
    await tester.pumpWidget(MaterialApp(
      home: Builder(
        builder: (context) => FilledButton(
          onPressed: () async {
            result = await Navigator.push<String>(
              context,
              MaterialPageRoute(
                builder: (_) => const NoteEditorPage(title: 'New note'),
              ),
            );
          },
          child: const Text('Open'),
        ),
      ),
    ));
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    expect(find.byType(AlertDialog), findsNothing);
    expect(find.byType(NoteEditorPage), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'hello');
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(result, 'hello');
  });

  test('roles parse fail-closed and label objectively', () {
    expect(MemberRole.parse('admin'), MemberRole.admin);
    expect(MemberRole.parse('member'), MemberRole.member);
    expect(MemberRole.parse('superuser'), MemberRole.member);
    expect(MemberRole.parse(null), MemberRole.member);
    expect(MemberRole.admin.label, 'Admin');
  });

  test('last-admin guard: admin never manages their own access', () {
    expect(canManageMember(actorUid: 'a', targetUid: 'a'), isFalse);
    expect(canManageMember(actorUid: 'a', targetUid: 'b'), isTrue);
  });

  test('audit actions have objective labels', () {
    const entry = AuditEntry(
      id: '1',
      actorUid: 'a',
      action: 'member_revoked',
      target: 'b',
      createdAt: null,
    );
    expect(entry.label, 'Access revoked');
  });

  test('shell theme provides light and dark variants', () {
    expect(AppTheme.light().brightness, Brightness.light);
    expect(AppTheme.dark().brightness, Brightness.dark);
  });

  test('theme pins 48dp targets for every control family', () {
    // Material defaults leave text/segmented buttons and chips under
    // 48dp; the theme pin is what generated screens inherit.
    final theme = AppTheme.light();
    for (final style in [
      theme.filledButtonTheme.style,
      theme.elevatedButtonTheme.style,
      theme.outlinedButtonTheme.style,
      theme.textButtonTheme.style,
      theme.iconButtonTheme.style,
      theme.segmentedButtonTheme.style,
    ]) {
      expect(style?.minimumSize?.resolve({}), const Size(48, 48));
    }
    expect(theme.chipTheme.padding?.vertical, 28);
    expect(theme.checkboxTheme.materialTapTargetSize,
        MaterialTapTargetSize.padded);
    expect(
        theme.radioTheme.materialTapTargetSize, MaterialTapTargetSize.padded);
    expect(
        theme.switchTheme.materialTapTargetSize, MaterialTapTargetSize.padded);
  });

  test('deep link route resolves the stable ID, rejects the rest', () {
    expect(noteIdFromRoute('/notes/abc123'), 'abc123');
    expect(noteIdFromRoute(noteRoute('a b')), 'a b');
    expect(noteIdFromRoute('/notes'), isNull);
    expect(noteIdFromRoute('/notes/'), isNull);
    expect(noteIdFromRoute('/notes/a/b'), isNull);
    expect(noteIdFromRoute('/other/abc123'), isNull);
    expect(noteIdFromRoute('/'), isNull);
    expect(noteIdFromRoute(null), isNull);
    expect(isHomeRoute('/'), isTrue);
    expect(isHomeRoute('/notes'), isTrue);
    expect(isHomeRoute('/notes/abc123'), isFalse);
  });

  testWidgets('unknown route is an honest not-found page', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: RouteNotFoundPage()));
    expect(find.text('Page not found'), findsOneWidget);
    expect(find.text('Back to notes'), findsOneWidget);
  });
}
