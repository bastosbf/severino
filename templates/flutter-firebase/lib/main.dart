import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'app.dart';
import 'firebase_options.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  // Metrics are part of done: Analytics on from day one (free on Spark).
  // Needs Analytics enabled in the console + measurementId in
  // firebase_options.dart (SETUP.md step 1/3); without them this no-ops
  // instead of crashing the app. No PII in event names or parameters.
  FirebaseAnalytics? analytics;
  try {
    analytics = FirebaseAnalytics.instance;
    await analytics.logAppOpen();
  } catch (e) {
    debugPrint('Analytics unavailable: $e');
  }
  runApp(SeverinoApp(analytics: analytics));
}
