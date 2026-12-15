
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'analytics.dart';
import 'severino_footer.dart';

/// Per-user notes stored at users/{uid}/notes/{noteId}.
/// Security rules guarantee a user only ever sees their own notes.
/// Reads are paginated (limit) to stay inside free-tier quotas.
class NotesPage extends StatelessWidget {
  const NotesPage({super.key, required this.user});

  final User user;

  CollectionReference<Map<String, dynamic>> get _notes => FirebaseFirestore.instance
      .collection('users')
      .doc(user.uid)
      .collection('notes');

  Future<void> _addNote(BuildContext context) async {
    final controller = TextEditingController();
    final text = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('New note'),
        content: TextField(
          controller: controller,
          autofocus: true,
          maxLength: 2000,
          decoration: const InputDecoration(hintText: 'Write something...'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text.trim()),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    if (text != null && text.isNotEmpty) {
      await _notes.add({'text': text, 'createdAt': FieldValue.serverTimestamp()});
      // Critical-point event (key write) — see analytics.dart.
      await AppAnalytics.current.noteCreated();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('My notes'),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: 'Sign out',
            onPressed: () => FirebaseAuth.instance.signOut(),
          ),
        ],
      ),
      bottomNavigationBar: const SeverinoFooter(),
      floatingActionButton: FloatingActionButton(
        onPressed: () => _addNote(context),
        tooltip: 'New note',
        child: const Icon(Icons.add),
      ),
      body: StreamBuilder<QuerySnapshot<Map<String, dynamic>>>(
        stream: _notes.orderBy('createdAt', descending: true).limit(50).snapshots(),
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Center(child: Text('Something went wrong: ${snapshot.error}'));
          }
          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          final docs = snapshot.data!.docs;
          if (docs.isEmpty) {
            return const Center(child: Text('No notes yet. Tap + to add one.'));
          }
          return ListView.builder(
            itemCount: docs.length,
            itemBuilder: (context, index) {
              final doc = docs[index];
              return ListTile(
                title: Text(doc.data()['text'] as String? ?? ''),
                trailing: IconButton(
                  icon: const Icon(Icons.delete_outline),
                  tooltip: 'Delete note',
                  onPressed: () => doc.reference.delete(),
                ),
              );
            },
          );
        },
      ),
    );
  }
}
