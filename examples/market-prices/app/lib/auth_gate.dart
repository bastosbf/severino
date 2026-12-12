import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'screens/home_page.dart';
import 'sign_in_page.dart';

/// Shows the home page when signed in, the sign-in page otherwise.
/// Anonymous reads are disabled in v1 (see ARCHITECTURE.md).
class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<User?>(
      stream: FirebaseAuth.instance.authStateChanges(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(body: Center(child: CircularProgressIndicator()));
        }
        final user = snapshot.data;
        return user == null ? const SignInPage() : HomePage(user: user);
      },
    );
  }
}
