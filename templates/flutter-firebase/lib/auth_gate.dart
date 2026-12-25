import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'dom_login_bridge.dart';
import 'membership.dart';
import 'note_detail_page.dart';
import 'shell/app_feedback.dart';
import 'shell/app_shell.dart';
import 'shell/app_states.dart';
import 'sign_in_page.dart';

/// Signed out: sign-in. Signed in: the account still needs a
/// membership — active members enter the app; everyone else lands on
/// the one screen that applies (claim first admin, accept invite,
/// verify email, no access, revoked). Sign-up alone grants nothing.
class AuthGate extends StatelessWidget {
  const AuthGate({super.key, this.noteId});

  /// Set when the route addressed a note (`/notes/<id>`): after sign-in
  /// and membership, that note opens by ID instead of the shell.
  final String? noteId;

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<User?>(
      stream: FirebaseAuth.instance.authStateChanges(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(
              body: LoadingSkeleton(label: 'Loading your account'));
        }
        final user = snapshot.data;
        if (user != null) hideDomLogin();
        return user == null
            ? const SignInPage()
            : _MembershipGate(user: user, noteId: noteId);
      },
    );
  }
}

class _MembershipGate extends StatefulWidget {
  const _MembershipGate({required this.user, this.noteId});

  final User user;
  final String? noteId;

  @override
  State<_MembershipGate> createState() => _MembershipGateState();
}

class _MembershipGateState extends State<_MembershipGate> {
  final _service = MembershipService();
  bool _busy = false;
  int _refresh = 0;

  Future<void> _run(Future<void> Function() action) async {
    setState(() => _busy = true);
    try {
      await action();
    } catch (_) {
      if (mounted) {
        showAppFeedback(context, 'Could not complete that. Try again.',
            kind: AppFeedbackKind.error);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.user;
    return StreamBuilder<Membership?>(
      stream: _service.watchOwn(user.uid),
      builder: (context, snapshot) {
        if (snapshot.hasError) {
          return Scaffold(
              body: ErrorState(onRetry: () => setState(() => _refresh++)));
        }
        if (!snapshot.hasData &&
            snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(
              body: LoadingSkeleton(label: 'Loading your account'));
        }
        final membership = snapshot.data;
        if (membership != null && membership.isActive) {
          final noteId = widget.noteId;
          return noteId == null
              ? AppShell(user: user, membership: membership)
              : NoteDetailPage(user: user, noteId: noteId);
        }
        if (membership != null) {
          return _AccessPage(
            title: 'Access revoked',
            message: 'Ask an admin to restore access for ${user.email}.',
            busy: _busy,
          );
        }
        return FutureBuilder<(bool, Invite?)>(
          key: ValueKey(_refresh),
          future: () async {
            final claimed = await _service.isClaimed();
            final invite = user.email == null
                ? null
                : await _service.inviteFor(user.email!);
            return (claimed, invite);
          }(),
          builder: (context, access) {
            if (access.hasError) {
              return Scaffold(
                  body: ErrorState(onRetry: () => setState(() => _refresh++)));
            }
            if (!access.hasData) {
              return const Scaffold(
                  body: LoadingSkeleton(label: 'Loading your account'));
            }
            final (claimed, invite) = access.data!;
            if (!claimed) {
              return _AccessPage(
                title: 'Claim admin access',
                message: 'No admin account exists yet.',
                actionLabel: 'Claim admin access',
                busy: _busy,
                onAction: () => _run(() => _service.claimAdmin(user)),
              );
            }
            if (invite != null && invite.status == 'pending') {
              if (!user.emailVerified) {
                return _AccessPage(
                  title: 'Verify your email',
                  message: 'Open the verification link sent to ${user.email}.',
                  actionLabel: 'Resend verification email',
                  secondaryLabel: 'I verified my email',
                  busy: _busy,
                  onAction: () => _run(() async {
                    await user.sendEmailVerification();
                    if (!context.mounted) return;
                    showAppFeedback(
                        context, 'Verification email sent to ${user.email}.');
                  }),
                  onSecondary: () => _run(() async {
                    await user.reload();
                    await FirebaseAuth.instance.currentUser?.getIdToken(true);
                    if (mounted) setState(() => _refresh++);
                  }),
                );
              }
              return _AccessPage(
                title: 'Join this app',
                message:
                    'Invitation for ${user.email} as ${invite.role.label}.',
                actionLabel: 'Join',
                busy: _busy,
                onAction: () => _run(() => _service.join(user, invite)),
              );
            }
            return _AccessPage(
              title: 'No access',
              message: 'Ask an admin to invite ${user.email}.',
              busy: _busy,
            );
          },
        );
      },
    );
  }
}

class _AccessPage extends StatelessWidget {
  const _AccessPage({
    required this.title,
    required this.message,
    required this.busy,
    this.actionLabel,
    this.onAction,
    this.secondaryLabel,
    this.onSecondary,
  });

  final String title;
  final String message;
  final bool busy;
  final String? actionLabel;
  final VoidCallback? onAction;
  final String? secondaryLabel;
  final VoidCallback? onSecondary;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Severino App')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 400),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(title,
                    style: Theme.of(context).textTheme.headlineSmall,
                    textAlign: TextAlign.center),
                const SizedBox(height: 12),
                Text(message, textAlign: TextAlign.center),
                const SizedBox(height: 24),
                if (actionLabel != null)
                  FilledButton(
                    onPressed: busy ? null : onAction,
                    child: Text(actionLabel!),
                  ),
                if (secondaryLabel != null)
                  TextButton(
                    onPressed: busy ? null : onSecondary,
                    child: Text(secondaryLabel!),
                  ),
                TextButton(
                  onPressed:
                      busy ? null : () => FirebaseAuth.instance.signOut(),
                  child: const Text('Sign out'),
                ),
                if (busy) const LinearProgressIndicator(),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
