
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'shell/app_shell.dart';
import 'shell/app_states.dart';
import 'sign_in_page.dart';
import 'dom_login_bridge.dart';

/// Shows the notes page when signed in, the sign-in page otherwise.
class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<User?>(
      stream: FirebaseAuth.instance.authStateChanges(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(body: LoadingSkeleton(label: 'Loading your account'));
        }
        final user = snapshot.data;
        if (user != null) hideDomLogin();
        return user == null ? const SignInPage() : AppShell(user: user);
      },
    );
  }
}
