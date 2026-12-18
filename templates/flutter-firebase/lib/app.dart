import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:flutter/material.dart';

import 'auth_gate.dart';
import 'shell/app_theme.dart';

class SeverinoApp extends StatelessWidget {
  const SeverinoApp({super.key, this.analytics});

  /// Null in tests / when Analytics is not enabled; screen views are
  /// logged only when provided (see main.dart). Never log PII in events.
  final FirebaseAnalytics? analytics;

  @override
  Widget build(BuildContext context) {
    final analytics = this.analytics;
    return MaterialApp(
      title: 'Severino App',
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: ThemeMode.system,
      navigatorObservers: [
        if (analytics != null)
          FirebaseAnalyticsObserver(analytics: analytics),
      ],
      home: const AuthGate(),
    );
  }
}
