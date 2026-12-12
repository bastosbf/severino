
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:severino_app/sign_in_page.dart';

void main() {
  testWidgets('sign-in page shows email, password and actions', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: SignInPage()));
    expect(find.text('Email'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
    expect(find.text('Sign in'), findsOneWidget);
    expect(find.text('Create an account'), findsOneWidget);
  });
}
