import 'package:cloud_firestore/cloud_firestore.dart';

/// Tool-first operation layer: every note capability is a named
/// operation declared in `.severino/operations.json`
/// (note.create / note.update / note.delete / note.restore).
/// UI and any AI assistant are clients of these operations; neither
/// writes Firestore directly (gate: ui_write_bypasses_operation).
/// Exposure is internal-only: no MCP binding ships by default.
class NoteOperations {
  NoteOperations(this._notes);

  final CollectionReference<Map<String, dynamic>> _notes;

  Future<String> create(String text) async {
    final doc = await _notes.add({
      'text': text,
      'createdAt': FieldValue.serverTimestamp(),
    });
    return doc.id;
  }

  Future<void> update(String id, String text) =>
      _notes.doc(id).update({'text': text});

  Future<void> delete(String id) => _notes.doc(id).delete();

  Future<void> restore(String id, Map<String, dynamic> data) =>
      _notes.doc(id).set(data);

  Future<String> restoreAsNew(Map<String, dynamic> data) async {
    final doc = await _notes.add({
      'text': data['text'],
      'createdAt': data['createdAt'] ?? FieldValue.serverTimestamp(),
    });
    return doc.id;
  }
}
