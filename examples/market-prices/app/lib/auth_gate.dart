import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'screens/home_page.dart';
import 'sign_in_page.dart';
import 'theme.dart';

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
          return const _Splash({super.key});
        }
        final user = snapshot.data;
        return user == null ? const SignInPage() : HomePage(user: user);
      },
    );
  }
}

/// Branded loading splash while the auth state resolves.
class _Splash extends StatelessWidget {
  const _Splash({super.key});

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Scaffold(
      body: Container(
        width: double.infinity,
        decoration: const BoxDecoration(gradient: BeerColors.heroGradient),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 88,
                height: 88,
                decoration: const BoxDecoration(
                  shape: BoxShape.circle,
                  color: BeerColors.amberPale,
                ),
                child: const Icon(
                  Icons.sports_bar,
                  size: 46,
                  color: BeerColors.amber,
                  semanticLabel: 'BeerMeUp',
                ),
              ),
              const SizedBox(height: 20),
              Text(
                'BeerMeUp',
                style: textTheme.displaySmall?.copyWith(color: Colors.white),
              ),
              const SizedBox(height: 8),
              Text(
                'Gelando as ideias...',
                style: textTheme.bodyLarge
                    ?.copyWith(color: const Color(0xFFFFE9C7)),
              ),
              const SizedBox(height: 28),
              const CircularProgressIndicator(color: BeerColors.amberPale),
            ],
          ),
        ),
      ),
    );
  }
}
