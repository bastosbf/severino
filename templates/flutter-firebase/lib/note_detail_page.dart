import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'analytics.dart';
import 'note_editor_page.dart';
import 'operations/note_operations.dart';
import 'shell/app_feedback.dart';
import 'shell/app_states.dart';

/// Detail resolved by stable ID from the route (`/notes/<id>`): the
/// document is read by ID, never picked from a loaded list, so a
/// reloaded or shared link lands on the same note. A missing or
/// deleted ID is an honest not-found state, not a redirect home.
class NoteDetailPage extends StatefulWidget {
  const NoteDetailPage({super.key, required this.user, required this.noteId});

  final User user;
  final String noteId;

  @override
  State<NoteDetailPage> createState() => _NoteDetailPageState();
}

class _NoteDetailPageState extends State<NoteDetailPage> {
  bool _busy = false;

  CollectionReference<Map<String, dynamic>> get _notes =>
      FirebaseFirestore.instance
          .collection('users')
          .doc(widget.user.uid)
          .collection('notes');

  void _back(BuildContext context) {
    if (Navigator.canPop(context)) {
      Navigator.pop(context);
    } else {
      // Deep-linked cold: no list underneath, so back goes home.
      Navigator.pushNamedAndRemoveUntil(context, '/', (_) => false);
    }
  }

  Future<void> _edit(BuildContext context, String initial) async {
    // A form is a screen, never a dialog (mobile keyboard).
    final text = await Navigator.push<String>(
      context,
      MaterialPageRoute(
        builder: (_) => NoteEditorPage(title: 'Edit note', initial: initial),
      ),
    );
    if (text == null || text.isEmpty || !mounted) return;
    setState(() => _busy = true);
    try {
      await NoteOperations(_notes).update(widget.noteId, text);
      if (context.mounted) showAppFeedback(context, 'Note saved.');
    } catch (e) {
      if (context.mounted) showAppError(context, e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _delete(
    BuildContext context,
    Map<String, dynamic> data,
  ) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete this note?'),
        content: const Text('You can undo right after deleting.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return;
    setState(() => _busy = true);
    try {
      await NoteOperations(_notes).delete(widget.noteId);
    } catch (e) {
      if (context.mounted) showAppError(context, e);
      return;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
    await AppAnalytics.current.noteDeleted();
    if (!context.mounted) return;
    showAppFeedback(
      context,
      'Note deleted.',
      actionLabel: 'Undo',
      // Restore under the same ID: links to this note keep working.
      onAction: () async {
        setState(() => _busy = true);
        try {
          await NoteOperations(_notes).restore(widget.noteId, data);
          if (context.mounted) showAppFeedback(context, 'Note restored.');
        } catch (e) {
          if (context.mounted) showAppError(context, e);
        } finally {
          if (mounted) setState(() => _busy = false);
        }
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Note'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          tooltip: 'Back to notes',
          onPressed: () => _back(context),
        ),
      ),
      body: StreamBuilder<DocumentSnapshot<Map<String, dynamic>>>(
        // Single-document listener, resolved by the route ID.
        stream: FirebaseFirestore.instance
            .collection('users')
            .doc(widget.user.uid)
            .collection('notes')
            .doc(widget.noteId)
            .snapshots(),
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return ErrorState(onRetry: () => _back(context));
          }
          if (!snapshot.hasData) {
            return const LoadingSkeleton(label: 'Loading note');
          }
          final doc = snapshot.data!;
          if (!doc.exists || doc.data() == null) {
            return EmptyState(
              title: 'Note not found',
              message: 'It may have been deleted.',
              icon: Icons.search_off,
              actionLabel: 'Back to notes',
              onAction: () => _back(context),
            );
          }
          final data = doc.data()!;
          final text = data['text'] as String? ?? '';
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: SelectableText(text),
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  FilledButton.icon(
                    onPressed: _busy ? null : () => _edit(context, text),
                    icon: const Icon(Icons.edit_outlined),
                    label: const Text('Edit'),
                  ),
                  const SizedBox(width: 12),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : () => _delete(context, data),
                    icon: const Icon(Icons.delete_outline),
                    label: const Text('Delete'),
                  ),
                ],
              ),
            ],
          );
        },
      ),
    );
  }
}
