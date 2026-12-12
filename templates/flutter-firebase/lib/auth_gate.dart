
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'notes_page.dart';
import 'sign_in_page.dart';

/// Shows the notes page when signed in, the sign-in page otherwise.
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
        return user == null ? const SignInPage() : NotesPage(user: user);
      },
    );
  }
}
