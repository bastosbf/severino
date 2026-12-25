import 'package:flutter/material.dart';

import 'shell/app_states.dart';

/// Addressable entity routes: every core entity opens directly by its
/// stable ID (`/notes/<id>`), after reload, from a shared link, and
/// through sign-in. The ID is the document ID — it survives edits and
/// is never positional. Rename the entity segment when the reference
/// entity is replaced; keep the `/<entity>/<id>` shape.
const noteRoutePrefix = '/notes';

String noteRoute(String id) => '$noteRoutePrefix/${Uri.encodeComponent(id)}';

/// The note ID named by [routeName], or null when the route does not
/// address a note. An empty or multi-segment tail is not an ID.
String? noteIdFromRoute(String? routeName) {
  if (routeName == null) return null;
  final segments = Uri.tryParse(routeName)?.pathSegments ?? const [];
  if (segments.length != 2 || segments.first != 'notes') return null;
  final id = segments[1].trim();
  return id.isEmpty ? null : id;
}

bool isHomeRoute(String? routeName) =>
    routeName == null ||
    routeName == '/' ||
    routeName == noteRoutePrefix ||
    routeName == '$noteRoutePrefix/';

/// Honest state for a route that addresses nothing: named, with a way
/// back — never a silent redirect home pretending the link worked.
class RouteNotFoundPage extends StatelessWidget {
  const RouteNotFoundPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Severino App')),
      body: EmptyState(
        title: 'Page not found',
        message: 'This link does not open anything here.',
        icon: Icons.link_off,
        actionLabel: 'Back to notes',
        onAction: () =>
            Navigator.pushNamedAndRemoveUntil(context, '/', (_) => false),
      ),
    );
  }
}
