import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'analytics.dart';
import 'dom_login_bridge.dart';
import 'shell/app_feedback.dart';
import 'package:flutter/foundation.dart' show kIsWeb;

const _signInConnectionError =
    'Could not sign in. Check your connection and try again.';

/// Email/password sign-in and sign-up. Free on the Spark plan.
/// (Provider sign-in, if added, follows the social-identity module:
/// linked alternative identity, never a loose account; phone auth is
/// Blaze-only.)
class SignInPage extends StatefulWidget {
  const SignInPage({super.key});

  @override
  State<SignInPage> createState() => _SignInPageState();
}

class _SignInPageState extends State<SignInPage> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _isSignUp = false;
  bool _busy = false;
  String? _error;
  bool _useDomLogin = kIsWeb;

  @override
  void initState() {
    super.initState();
    installDomLoginBridge(onLogin: (identifier, password) async {
      try {
        await FirebaseAuth.instance.signInWithEmailAndPassword(
            email: identifier.trim().toLowerCase(), password: password);
        return null;
      } on FirebaseAuthException catch (e) {
        return friendlyErrorMessage(e, fallback: _signInConnectionError);
      }
    });
    setDomLoginAlternativeHandler(() {
      if (mounted) setState(() => _useDomLogin = false);
      hideDomLogin();
    });
    if (_useDomLogin) {
      WidgetsBinding.instance.addPostFrameCallback((_) => showDomLogin());
    }
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final auth = FirebaseAuth.instance;
      if (_isSignUp) {
        final credential = await auth.createUserWithEmailAndPassword(
          email: _email.text.trim().toLowerCase(),
          password: _password.text,
        );
        // Invite acceptance requires a verified email (firestore.rules).
        try {
          await credential.user?.sendEmailVerification();
        } catch (_) {
          // Sign-up succeeded; say the verification email did not go
          // out instead of failing silently. The access gate resends.
          if (mounted) {
            showAppFeedback(
              context,
              'Account created, but the verification email could not be sent.',
              kind: AppFeedbackKind.error,
            );
          }
        }
      } else {
        await auth.signInWithEmailAndPassword(
          email: _email.text.trim().toLowerCase(),
          password: _password.text,
        );
      }
      TextInput.finishAutofillContext(shouldSave: true);
    } on FirebaseAuthException catch (e) {
      setState(() =>
          _error = friendlyErrorMessage(e, fallback: _signInConnectionError));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _recover() async {
    final email = _email.text.trim().toLowerCase();
    if (email.isEmpty) {
      setState(() => _error = 'Enter your email first, then request recovery.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await FirebaseAuth.instance.sendPasswordResetEmail(email: email);
      await AppAnalytics.current.passwordRecoveryRequested();
      if (mounted) {
        showAppFeedback(context, 'Password recovery email sent.');
      }
    } on FirebaseAuthException {
      // Generic on purpose: do not reveal whether the account exists.
      if (mounted) {
        showAppFeedback(context,
            'If that email has an account, recovery instructions are on the way.');
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_useDomLogin) {
      return Scaffold(
        appBar: AppBar(title: const Text('Severino App')),
        body: Center(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('Use the sign-in form to continue.'),
          const SizedBox(height: 16),
          FilledButton(
              onPressed: showDomLogin, child: const Text('Show sign-in form')),
          TextButton(
              onPressed: () {
                setState(() => _useDomLogin = false);
                hideDomLogin();
              },
              child: const Text('Create account / forgot password')),
        ])),
      );
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Severino App')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 400),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: AutofillGroup(
              onDisposeAction: AutofillContextAction.cancel,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.username],
                    autocorrect: false,
                    enableSuggestions: false,
                    textInputAction: TextInputAction.next,
                    decoration: const InputDecoration(labelText: 'Email'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _password,
                    obscureText: true,
                    keyboardType: TextInputType.visiblePassword,
                    autofillHints: [
                      _isSignUp
                          ? AutofillHints.newPassword
                          : AutofillHints.password
                    ],
                    autocorrect: false,
                    enableSuggestions: false,
                    textInputAction: TextInputAction.done,
                    decoration: const InputDecoration(labelText: 'Password'),
                    onSubmitted: (_) => _busy ? null : _submit(),
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: 12),
                    Text(_error!,
                        style: TextStyle(
                            color: Theme.of(context).colorScheme.error)),
                  ],
                  const SizedBox(height: 20),
                  FilledButton(
                    onPressed: _busy ? null : _submit,
                    child: Text(_isSignUp ? 'Create account' : 'Sign in'),
                  ),
                  if (!_isSignUp)
                    TextButton(
                      onPressed: _busy ? null : _recover,
                      child: const Text('Forgot password?'),
                    ),
                  TextButton(
                    onPressed: _busy
                        ? null
                        : () => setState(() => _isSignUp = !_isSignUp),
                    child: Text(_isSignUp
                        ? 'I already have an account'
                        : 'Create an account'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
