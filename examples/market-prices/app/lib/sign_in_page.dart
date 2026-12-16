import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'widgets.dart';

/// Friendly prompt when a signed-out visitor tries an action that needs
/// an account. Returns true if they signed in.
Future<bool> promptSignIn(BuildContext context,
    {String message = 'Entre para registrar preços e ajudar a comunidade.'}) async {
  final go = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(24)),
      ),
      icon: const Icon(Icons.sports_bar_outlined, size: 36),
      title: const Text('Entre para registrar preços'),
      content: Text(
        '$message Você pode continuar navegando sem conta: '
        'lugares, cervejas, preços e gráficos são abertos.',
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context, false),
          child: const Text('Continuar sem conta'),
        ),
        FilledButton.icon(
          onPressed: () => Navigator.pop(context, true),
          icon: const Icon(Icons.login),
          label: const Text('Entrar'),
        ),
      ],
    ),
  );
  if (go != true || !context.mounted) return false;
  await Navigator.push(
    context,
    MaterialPageRoute(builder: (_) => const SignInPage()),
  );
  return FirebaseAuth.instance.currentUser != null;
}

/// Email/password sign-in and sign-up. Free on the Spark plan.
/// (Google sign-in can be added later; phone auth is Blaze-only.)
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
  bool _showPassword = false;
  String? _error;
  String? _info;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  /// Friendly pt-BR copy instead of Firebase's English messages.
  String _errorMessage(FirebaseAuthException e) => switch (e.code) {
        'invalid-email' => 'Esse e-mail não parece válido. Confira e tente de novo.',
        'user-not-found' ||
        'wrong-password' ||
        'invalid-credential' =>
          'E-mail ou senha incorretos. Confira e tente de novo.',
        'email-already-in-use' =>
          'Esse e-mail já tem conta. Toque em "Já tenho uma conta" para entrar.',
        'weak-password' => 'Senha muito fraca. Use pelo menos 6 caracteres.',
        'network-request-failed' =>
          'Sem conexão por aqui. Confira a internet e tente de novo.',
        'too-many-requests' =>
          'Muitas tentativas seguidas. Espere um pouquinho e tente de novo.',
        _ => 'Não deu para entrar agora. Tente de novo em instantes.',
      };

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    try {
      final auth = FirebaseAuth.instance;
      if (_isSignUp) {
        await auth.createUserWithEmailAndPassword(
          email: _email.text.trim(),
          password: _password.text,
        );
      } else {
        await auth.signInWithEmailAndPassword(
          email: _email.text.trim(),
          password: _password.text,
        );
      }
      if (mounted && Navigator.canPop(context)) Navigator.pop(context);
    } on FirebaseAuthException catch (e) {
      if (mounted) setState(() => _error = _errorMessage(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Day-2 recovery: a forgotten password (including the sole admin's)
  /// must never lock the owner out. Firebase sends the reset e-mail;
  /// the copy does not reveal whether the account exists.
  Future<void> _resetPassword() async {
    final email = _email.text.trim();
    if (email.isEmpty) {
      setState(() {
        _error = 'Digite seu e-mail acima e toque em '
            '"Esqueci minha senha" de novo.';
        _info = null;
      });
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    try {
      await FirebaseAuth.instance.sendPasswordResetEmail(email: email);
      if (mounted) {
        setState(() => _info =
            'Se houver conta com esse e-mail, enviamos um link para '
            'redefinir a senha. Confira a caixa de entrada e o spam.');
      }
    } on FirebaseAuthException catch (e) {
      if (mounted) setState(() => _error = _errorMessage(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Scaffold(
      body: ListView(
        children: [
          const BeerHero(
            centered: true,
            tagline: 'A cerveja mais barata perto de você,\n'
                'sem rodar a cidade inteira.',
          ),
          Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 32),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      _isSignUp ? 'Crie sua conta' : 'Que bom te ver!',
                      textAlign: TextAlign.center,
                      style: textTheme.headlineSmall,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      _isSignUp
                          ? 'Leva menos de um minuto. Depois é só '
                              'escanear e comparar.'
                          : 'Entrar é opcional: navegue à vontade. '
                              'Com conta, você registra preços e '
                              'ajuda a comunidade a economizar.',
                      textAlign: TextAlign.center,
                      style: textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 24),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            TextField(
                              controller: _email,
                              keyboardType: TextInputType.emailAddress,
                              textInputAction: TextInputAction.next,
                              autofillHints: const [AutofillHints.email],
                              decoration: const InputDecoration(
                                labelText: 'E-mail',
                                hintText: 'voce@exemplo.com',
                                prefixIcon: Icon(Icons.mail_outline),
                              ),
                            ),
                            const SizedBox(height: 14),
                            TextField(
                              controller: _password,
                              obscureText: !_showPassword,
                              textInputAction: TextInputAction.done,
                              autofillHints: const [AutofillHints.password],
                              decoration: InputDecoration(
                                labelText: 'Senha',
                                prefixIcon: const Icon(Icons.lock_outline),
                                suffixIcon: IconButton(
                                  icon: Icon(_showPassword
                                      ? Icons.visibility_off_outlined
                                      : Icons.visibility_outlined),
                                  tooltip: _showPassword
                                      ? 'Ocultar senha'
                                      : 'Mostrar senha',
                                  onPressed: () => setState(
                                      () => _showPassword = !_showPassword),
                                ),
                              ),
                              onSubmitted: (_) => _busy ? null : _submit(),
                            ),
                            if (_error != null) ...[
                              const SizedBox(height: 16),
                              InfoBanner(
                                message: _error!,
                                icon: Icons.error_outline,
                                isError: true,
                              ),
                            ],
                            if (_info != null) ...[
                              const SizedBox(height: 16),
                              InfoBanner(
                                message: _info!,
                                icon: Icons.mark_email_read_outlined,
                              ),
                            ],
                            const SizedBox(height: 20),
                            FilledButton.icon(
                              onPressed: _busy ? null : _submit,
                              icon: _busy
                                  ? const SizedBox(
                                      width: 20,
                                      height: 20,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2.5,
                                        color: Colors.white,
                                      ),
                                    )
                                  : Icon(_isSignUp
                                      ? Icons.person_add_alt
                                      : Icons.login),
                              label: Text(_busy
                                  ? 'Um instante...'
                                  : _isSignUp
                                      ? 'Criar conta'
                                      : 'Entrar'),
                            ),
                            const SizedBox(height: 8),
                            TextButton(
                              onPressed: _busy
                                  ? null
                                  : () => Navigator.maybePop(context),
                              child: const Text('Continuar sem conta'),
                            ),
                            if (!_isSignUp)
                              TextButton(
                                onPressed: _busy ? null : _resetPassword,
                                child: const Text('Esqueci minha senha'),
                              ),
                            TextButton(
                              onPressed: _busy
                                  ? null
                                  : () => setState(() {
                                        _isSignUp = !_isSignUp;
                                        _error = null;
                                        _info = null;
                                      }),
                              child: Text(_isSignUp
                                  ? 'Já tenho uma conta'
                                  : 'Ainda não tenho conta'),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          Icons.groups_outlined,
                          size: 18,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                        const SizedBox(width: 6),
                        Flexible(
                          child: Text(
                            'Preços registrados pela comunidade, '
                            'para a comunidade.',
                            textAlign: TextAlign.center,
                            style: textTheme.bodySmall,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
