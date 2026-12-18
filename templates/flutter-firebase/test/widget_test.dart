import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:severino_app/shell/app_states.dart';
import 'package:severino_app/shell/app_theme.dart';
import 'package:severino_app/sign_in_page.dart';

void main() {
  testWidgets('sign-in page shows recovery and account actions', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: SignInPage()));
    expect(find.text('Email'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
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

  test('shell theme provides light and dark variants', () {
    expect(AppTheme.light().brightness, Brightness.light);
    expect(AppTheme.dark().brightness, Brightness.dark);
  });
}
