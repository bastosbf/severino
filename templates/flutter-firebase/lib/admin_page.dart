import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'analytics.dart';
import 'membership.dart';
import 'shell/app_feedback.dart';
import 'shell/app_states.dart';

/// Admin: members and roles, invites, audit log, data export.
/// Visible only to admins; firestore.rules enforces every action here
/// again server-side, including the last-admin guard (no self-demote,
/// no self-revoke) and an audit entry per change.
class AdminPage extends StatefulWidget {
  const AdminPage({super.key, required this.user});

  final User user;

  @override
  State<AdminPage> createState() => _AdminPageState();
}

class _AdminPageState extends State<AdminPage> {
  final _service = MembershipService();
  final _inviteEmail = TextEditingController();
  MemberRole _inviteRole = MemberRole.member;
  bool _busy = false;

  @override
  void dispose() {
    _inviteEmail.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action, String success) async {
    setState(() => _busy = true);
    try {
      await action();
      if (mounted) showAppFeedback(context, success);
    } on StateError catch (e) {
      if (mounted) {
        showAppFeedback(context, e.message, kind: AppFeedbackKind.error);
      }
    } catch (_) {
      if (mounted) {
        showAppFeedback(context, 'Could not complete that. Try again.',
            kind: AppFeedbackKind.error);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<bool> _confirm(String title, String message, String action) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(action),
          ),
        ],
      ),
    );
    return confirmed == true;
  }

  Future<void> _invite() async {
    final email = _inviteEmail.text.trim();
    if (email.isEmpty) return;
    await _run(() async {
      await _service.inviteMember(
          actorUid: widget.user.uid, email: email, role: _inviteRole);
      _inviteEmail.clear();
    }, 'Invite sent to $email.');
  }

  Future<void> _memberAction(Membership target, String action) async {
    final actorUid = widget.user.uid;
    switch (action) {
      case 'make_admin':
        await _run(() async {
          await _service.setRole(
              actorUid: actorUid, target: target, role: MemberRole.admin);
          await AppAnalytics.current.roleChanged();
        }, '${target.email} is now an admin.');
      case 'make_member':
        if (!await _confirm('Remove admin access?',
            '${target.email} will lose admin access.', 'Remove')) {
          return;
        }
        await _run(() async {
          await _service.setRole(
              actorUid: actorUid, target: target, role: MemberRole.member);
          await AppAnalytics.current.roleChanged();
        }, '${target.email} is now a member.');
      case 'revoke':
        if (!await _confirm('Revoke access?',
            '${target.email} will no longer open this app.', 'Revoke')) {
          return;
        }
        await _run(
          () => _service.setStatus(
              actorUid: actorUid, target: target, status: 'revoked'),
          'Access revoked for ${target.email}.',
        );
      case 'restore':
        await _run(
          () => _service.setStatus(
              actorUid: actorUid, target: target, status: 'active'),
          'Access restored for ${target.email}.',
        );
    }
  }

  Future<void> _export() async {
    await _run(() async {
      final payload = await _service.exportAdminData(widget.user.uid);
      final json = const JsonEncoder.withIndent('  ').convert(payload);
      await Clipboard.setData(ClipboardData(text: json));
      await AppAnalytics.current.dataExported();
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Admin data export'),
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

  Widget _sectionTitle(String title) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 8),
        child: Text(title, style: Theme.of(context).textTheme.titleMedium),
      );

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        if (_busy) const LinearProgressIndicator(),
        _sectionTitle('Members'),
        StreamBuilder<List<Membership>>(
          stream: _service.watchMembers(),
          builder: (context, snapshot) {
            if (snapshot.hasError) {
              return ErrorState(onRetry: () => setState(() {}));
            }
            if (!snapshot.hasData) return const LoadingSkeleton();
            final members = snapshot.data!;
            if (members.isEmpty) {
              return const EmptyState(
                  title: 'No members yet', message: 'Invite someone below.');
            }
            return Column(
              children: [
                for (final member in members)
                  ListTile(
                    leading: CircleAvatar(
                      child: Icon(member.isAdmin
                          ? Icons.admin_panel_settings_outlined
                          : Icons.person_outline),
                    ),
                    title: Text(member.email),
                    subtitle: Text(
                      '${member.role.label} · '
                      '${member.isActive ? 'Active' : 'Revoked'}'
                      '${member.uid == widget.user.uid ? ' · You' : ''}',
                    ),
                    trailing: canManageMember(
                            actorUid: widget.user.uid, targetUid: member.uid)
                        ? PopupMenuButton<String>(
                            tooltip: 'Member actions',
                            onSelected: (action) =>
                                _busy ? null : _memberAction(member, action),
                            itemBuilder: (_) => [
                              if (!member.isAdmin)
                                const PopupMenuItem(
                                    value: 'make_admin',
                                    child: Text('Make admin')),
                              if (member.isAdmin)
                                const PopupMenuItem(
                                    value: 'make_member',
                                    child: Text('Make member')),
                              if (member.isActive)
                                const PopupMenuItem(
                                    value: 'revoke',
                                    child: Text('Revoke access')),
                              if (!member.isActive)
                                const PopupMenuItem(
                                    value: 'restore',
                                    child: Text('Restore access')),
                            ],
                          )
                        : null,
                  ),
              ],
            );
          },
        ),
        _sectionTitle('Invite'),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: _inviteEmail,
                keyboardType: TextInputType.emailAddress,
                autocorrect: false,
                enableSuggestions: false,
                decoration: const InputDecoration(
                  labelText: 'Email',
                  hintText: 'name@example.com',
                ),
              ),
              const SizedBox(height: 12),
              SegmentedButton<MemberRole>(
                segments: const [
                  ButtonSegment(value: MemberRole.member, label: Text('Member')),
                  ButtonSegment(value: MemberRole.admin, label: Text('Admin')),
                ],
                selected: {_inviteRole},
                onSelectionChanged: (selection) =>
                    setState(() => _inviteRole = selection.first),
              ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: _busy ? null : _invite,
                child: const Text('Send invite'),
              ),
            ],
          ),
        ),
        StreamBuilder<List<Invite>>(
          stream: _service.watchInvites(),
          builder: (context, snapshot) {
            if (snapshot.hasError) {
              return ErrorState(onRetry: () => setState(() {}));
            }
            if (!snapshot.hasData) return const LoadingSkeleton();
            final pending =
                snapshot.data!.where((i) => i.status == 'pending').toList();
            if (pending.isEmpty) return const SizedBox.shrink();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _sectionTitle('Pending invites'),
                for (final invite in pending)
                  ListTile(
                    leading: const Icon(Icons.mail_outline),
                    title: Text(invite.email),
                    subtitle: Text(invite.role.label),
                    trailing: IconButton(
                      tooltip: 'Revoke invite',
                      icon: const Icon(Icons.close),
                      onPressed: _busy
                          ? null
                          : () => _run(
                                () => _service.revokeInvite(
                                    actorUid: widget.user.uid,
                                    email: invite.email),
                                'Invite revoked for ${invite.email}.',
                              ),
                    ),
                  ),
              ],
            );
          },
        ),
        _sectionTitle('Data'),
        ListTile(
          leading: const Icon(Icons.download_outlined),
          title: const Text('Export admin data'),
          subtitle: const Text('Members, invites, audit log, and my notes'),
          trailing: const Icon(Icons.chevron_right),
          onTap: _busy ? null : _export,
        ),
        _sectionTitle('Audit log'),
        StreamBuilder<List<AuditEntry>>(
          stream: _service.watchAudit(),
          builder: (context, snapshot) {
            if (snapshot.hasError) {
              return ErrorState(onRetry: () => setState(() {}));
            }
            if (!snapshot.hasData) return const LoadingSkeleton();
            final entries = snapshot.data!;
            if (entries.isEmpty) {
              return const EmptyState(
                  title: 'No audit entries yet',
                  message: 'Admin actions will appear here.');
            }
            return Column(
              children: [
                for (final entry in entries)
                  ListTile(
                    leading: const Icon(Icons.history),
                    title: Text(entry.label),
                    subtitle: Text(
                      '${entry.target}'
                      '${entry.createdAt == null ? '' : ' · ${entry.createdAt!.toLocal()}'}',
                    ),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}
