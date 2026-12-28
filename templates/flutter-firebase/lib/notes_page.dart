import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'analytics.dart';
import 'deep_link.dart';
import 'note_editor_page.dart';
import 'shell/app_feedback.dart';
import 'shell/app_states.dart';
import 'shell/navigation_guard.dart';

enum _NoteSort { newest, oldest, alphabetical }

/// Reference entity journey: search, sort, create, detail by stable
/// ID route (`/notes/<id>`, see deep_link.dart), edit,
/// delete with confirmation + undo, and designed empty/error states.
class NotesPage extends StatefulWidget {
  const NotesPage({super.key, required this.user});

  final User user;

  @override
  State<NotesPage> createState() => _NotesPageState();
}

class _NotesPageState extends State<NotesPage> {
  final _search = TextEditingController();
  _NoteSort _sort = _NoteSort.newest;
  String _query = '';
  bool _busy = false;

  CollectionReference<Map<String, dynamic>> get _notes =>
      FirebaseFirestore.instance
          .collection('users')
          .doc(widget.user.uid)
          .collection('notes');

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  // A form is a screen, never a dialog (mobile keyboard).
  Future<String?> _editText({String initial = '', required String title}) {
    return Navigator.push<String>(
      context,
      MaterialPageRoute(
        builder: (_) => NoteEditorPage(title: title, initial: initial),
      ),
    );
  }

  Future<void> _add() async {
    final text = await _editText(title: 'New note');
    if (text == null || text.isEmpty) return;
    setState(() => _busy = true);
    try {
      await _notes
          .add({'text': text, 'createdAt': FieldValue.serverTimestamp()});
      await AppAnalytics.current.noteCreated();
      if (mounted) showAppFeedback(context, 'Note saved.');
    } catch (e) {
      if (mounted) showAppError(context, e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _edit(QueryDocumentSnapshot<Map<String, dynamic>> doc) async {
    final text = await _editText(
      title: 'Edit note',
      initial: doc.data()['text'] as String? ?? '',
    );
    if (text == null || text.isEmpty) return;
    setState(() => _busy = true);
    try {
      await doc.reference.update({'text': text});
      if (mounted) showAppFeedback(context, 'Note saved.');
    } catch (e) {
      if (mounted) showAppError(context, e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _delete(QueryDocumentSnapshot<Map<String, dynamic>> doc) async {
    final confirmed = await openOnce<bool>(
        'delete-note:${doc.id}',
        () => showDialog<bool>(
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
            ));
    if (confirmed != true) return;
    final data = doc.data();
    setState(() => _busy = true);
    try {
      await doc.reference.delete();
    } catch (e) {
      if (mounted) showAppError(context, e);
      return;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
    await AppAnalytics.current.noteDeleted();
    if (!mounted) return;
    showAppFeedback(
      context,
      'Note deleted.',
      actionLabel: 'Undo',
      onAction: () async {
        setState(() => _busy = true);
        try {
          await _notes.add({
            'text': data['text'],
            'createdAt': data['createdAt'] ?? FieldValue.serverTimestamp(),
          });
          if (mounted) showAppFeedback(context, 'Note restored.');
        } catch (e) {
          if (mounted) showAppError(context, e);
        } finally {
          if (mounted) setState(() => _busy = false);
        }
      },
    );
  }

  List<QueryDocumentSnapshot<Map<String, dynamic>>> _visible(
    List<QueryDocumentSnapshot<Map<String, dynamic>>> docs,
  ) {
    final query = _query.trim().toLowerCase();
    final visible = docs.where((doc) {
      final text = (doc.data()['text'] as String? ?? '').toLowerCase();
      return query.isEmpty || text.contains(query);
    }).toList();
    int millis(QueryDocumentSnapshot<Map<String, dynamic>> doc) =>
        (doc.data()['createdAt'] as Timestamp?)?.millisecondsSinceEpoch ?? 0;
    visible.sort((a, b) => switch (_sort) {
          _NoteSort.newest => millis(b).compareTo(millis(a)),
          _NoteSort.oldest => millis(a).compareTo(millis(b)),
          _NoteSort.alphabetical => (a.data()['text'] as String? ?? '')
              .toLowerCase()
              .compareTo((b.data()['text'] as String? ?? '').toLowerCase()),
        });
    return visible;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _busy ? null : _add,
        icon: const Icon(Icons.add),
        label: const Text('New note'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: SearchBar(
                    controller: _search,
                    hintText: 'Search notes',
                    leading: const Icon(Icons.search),
                    onChanged: (value) => setState(() => _query = value),
                  ),
                ),
                const SizedBox(width: 8),
                PopupMenuButton<_NoteSort>(
                  tooltip: 'Sort notes',
                  icon: const Icon(Icons.sort),
                  initialValue: _sort,
                  onSelected: (value) => setState(() => _sort = value),
                  itemBuilder: (_) => const [
                    PopupMenuItem(
                        value: _NoteSort.newest, child: Text('Newest first')),
                    PopupMenuItem(
                        value: _NoteSort.oldest, child: Text('Oldest first')),
                    PopupMenuItem(
                      value: _NoteSort.alphabetical,
                      child: Text('Alphabetical'),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Expanded(
            child: StreamBuilder<QuerySnapshot<Map<String, dynamic>>>(
              stream: _notes
                  .orderBy('createdAt', descending: true)
                  .limit(50)
                  .snapshots(),
              builder: (context, snapshot) {
                if (snapshot.hasError) {
                  return ErrorState(onRetry: () => setState(() {}));
                }
                if (!snapshot.hasData) return const LoadingSkeleton();
                final docs = _visible(snapshot.data!.docs);
                if (docs.isEmpty) {
                  return EmptyState(
                    title:
                        _query.isEmpty ? 'No notes yet' : 'No matching notes',
                    message: _query.isEmpty
                        ? 'Create your first note to see it here.'
                        : 'Try a different search.',
                    actionLabel: _query.isEmpty ? 'New note' : 'Clear search',
                    onAction: _query.isEmpty
                        ? _add
                        : () => setState(() {
                              _search.clear();
                              _query = '';
                            }),
                  );
                }
                return ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: docs.length,
                  itemBuilder: (context, index) {
                    final doc = docs[index];
                    return Card(
                      child: ListTile(
                        title: Text(
                          doc.data()['text'] as String? ?? '',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                        onTap: () => openOnce(
                            'note:${doc.id}',
                            () => Navigator.pushNamed(
                                context, noteRoute(doc.id))),
                        trailing: PopupMenuButton<String>(
                          tooltip: 'Note actions',
                          onSelected: (value) {
                            if (value == 'edit') _edit(doc);
                            if (value == 'delete') _delete(doc);
                          },
                          itemBuilder: (_) => const [
                            PopupMenuItem(value: 'edit', child: Text('Edit')),
                            PopupMenuItem(
                                value: 'delete', child: Text('Delete')),
                          ],
                        ),
                      ),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
