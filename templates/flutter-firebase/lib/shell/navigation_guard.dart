/// Re-entry guard for navigation/dialog opens.
///
/// A double-tap on a list tile or button must not push the same screen
/// twice or stack dialogs: the second open is dropped while the first
/// is in flight. Key by destination identity (route + entity id) so
/// different destinations still open independently.
///
/// Usage: `onTap: () => openOnce('note:${doc.id}', () =>
/// Navigator.pushNamed(context, noteRoute(doc.id)))`.
final Set<String> _inFlight = <String>{};

Future<T?> openOnce<T>(String key, Future<T?> Function() open) async {
  if (!_inFlight.add(key)) return null;
  try {
    return await open();
  } finally {
    _inFlight.remove(key);
  }
}
