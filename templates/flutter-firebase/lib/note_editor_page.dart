import 'package:flutter/material.dart';

/// Create/edit form as a full screen, never a dialog: the mobile
/// keyboard, labels, and the submit action need a page surface
/// (docs/ux-system.md in Severino — dialogs only confirm). Pops with
/// the trimmed text, or null when the user backs out.
class NoteEditorPage extends StatefulWidget {
  const NoteEditorPage({super.key, required this.title, this.initial = ''});

  final String title;
  final String initial;

  @override
  State<NoteEditorPage> createState() => _NoteEditorPageState();
}

class _NoteEditorPageState extends State<NoteEditorPage> {
  late final _controller = TextEditingController(text: widget.initial);

  @override
  void initState() {
    super.initState();
    _controller.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _save() {
    final text = _controller.text.trim();
    if (text.isEmpty) return;
    Navigator.pop(context, text);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: TextField(
          controller: _controller,
          autofocus: true,
          maxLength: 2000,
          maxLines: null,
          expands: true,
          textAlignVertical: TextAlignVertical.top,
          decoration: const InputDecoration(
            labelText: 'Note',
            hintText: 'Write something...',
            alignLabelWithHint: true,
          ),
        ),
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.all(16),
        child: SizedBox(
          width: double.infinity,
          child: FilledButton(
            onPressed: _controller.text.trim().isEmpty ? null : _save,
            child: const Text('Save'),
          ),
        ),
      ),
    );
  }
}
