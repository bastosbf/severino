import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'analytics.dart';

/// Profile is a journey, not a sign-out button: identity, recovery,
/// export, and session actions live here.
class ProfilePage extends StatefulWidget {
  const ProfilePage({super.key, required this.user});

  final User user;

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  bool _busy = false;

  Future<void> _run(Future<void> Function() action, String success) async {
    setState(() => _busy = true);
    try {
      await action();
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(success)));
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not complete that. Try again.')),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _recover() async {
    final email = widget.user.email;
    if (email == null) return;
    await _run(
      () async {
        await FirebaseAuth.instance.sendPasswordResetEmail(email: email);
        await AppAnalytics.current.passwordRecoveryRequested();
      },
      'Password recovery email sent.',
    );
  }

  Future<void> _export() async {
    await _run(() async {
      final snapshot = await FirebaseFirestore.instance
          .collection('users')
          .doc(widget.user.uid)
          .collection('notes')
          .orderBy('createdAt', descending: true)
          .get();
      final payload = {
        'exportedAt': DateTime.now().toUtc().toIso8601String(),
        'notes': [
          for (final doc in snapshot.docs)
            {
              'id': doc.id,
              'text': doc.data()['text'],
              'createdAt': (doc.data()['createdAt'] as Timestamp?)
                  ?.toDate()
                  .toUtc()
                  .toIso8601String(),
            },
        ],
      };
      final json = const JsonEncoder.withIndent('  ').convert(payload);
      await Clipboard.setData(ClipboardData(text: json));
      await AppAnalytics.current.dataExported();
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Your data export'),
          content: SingleChildScrollView(child: SelectableText(json)),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Done'),
            ),
          ],
        ),
      );
    }, 'Export copied to clipboard.');
  }

  Future<void> _signOut() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Sign out?'),
        content: const Text('You can sign in again with your email and password.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Sign out'),
          ),
        ],
      ),
    );
    if (confirmed == true) await FirebaseAuth.instance.signOut();
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.user;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: ListTile(
            leading: const CircleAvatar(child: Icon(Icons.person)),
            title: Text(user.displayName ?? 'Your account'),
            subtitle: Text(user.email ?? 'No email on this account'),
          ),
        ),
        const SizedBox(height: 16),
        ListTile(
          leading: const Icon(Icons.lock_reset),
          title: const Text('Password recovery'),
          subtitle: const Text('Send a reset link to your email'),
          trailing: const Icon(Icons.chevron_right),
          onTap: _busy || user.email == null ? null : _recover,
        ),
        ListTile(
          leading: const Icon(Icons.download_outlined),
          title: const Text('Export my data'),
          subtitle: const Text('Copy a JSON export you can save or inspect'),
          trailing: const Icon(Icons.chevron_right),
          onTap: _busy ? null : _export,
        ),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.logout),
          title: const Text('Sign out'),
          onTap: _busy ? null : _signOut,
        ),
        if (_busy) const LinearProgressIndicator(),
      ],
    );
  }
}
