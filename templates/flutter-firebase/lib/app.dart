import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:flutter/material.dart';

import 'auth_gate.dart';
import 'deep_link.dart';
import 'shell/app_theme.dart';

class SeverinoApp extends StatelessWidget {
  const SeverinoApp({super.key, this.analytics});

  /// Null in tests / when Analytics is not enabled; screen views are
  /// logged only when provided (see main.dart). Never log PII in events.
  final FirebaseAnalytics? analytics;

  /// Addressable routes: `/` is the shell, `/notes/<id>` opens that
  /// note by stable ID (through sign-in — the route survives login),
  /// anything else is an honest not-found page.
  static Route<dynamic> _route(RouteSettings settings) {
    final noteId = noteIdFromRoute(settings.name);
    final Widget page;
    if (noteId != null) {
      page = AuthGate(noteId: noteId);
    } else if (isHomeRoute(settings.name)) {
      page = const AuthGate();
    } else {
      page = const RouteNotFoundPage();
    }
    return MaterialPageRoute<dynamic>(settings: settings, builder: (_) => page);
  }

  @override
  Widget build(BuildContext context) {
    final analytics = this.analytics;
    return MaterialApp(
      title: 'Severino App',
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: ThemeMode.system,
      navigatorObservers: [
        if (analytics != null) FirebaseAnalyticsObserver(analytics: analytics),
      ],
      // No `home:` — the initial route comes from the URL, so a cold
      // load of /notes/<id> resolves that note instead of the shell.
      onGenerateRoute: _route,
      onGenerateInitialRoutes: (initialRoute) =>
          [_route(RouteSettings(name: initialRoute))],
    );
  }
}
