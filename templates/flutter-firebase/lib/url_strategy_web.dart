import 'package:flutter_web_plugins/url_strategy.dart';

/// Path URLs (`/notes/<id>`), not hash URLs (`/#/notes/<id>`): a shared
/// or reloaded link must name the entity in the path itself. Hosting
/// rewrites every path to index.html (firebase.json), so the app boots
/// and the route resolves the ID.
void usePathUrls() => usePathUrlStrategy();
