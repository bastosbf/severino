import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

import 'analytics.dart';
import 'app.dart';
import 'firebase_options.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  // Metrics are part of done: Analytics on from day one (free on Spark).
  // Needs Analytics enabled in the console + measurementId in
  // firebase_options.dart (SETUP.md step 1/3); without them this no-ops
  // instead of crashing the app. No PII in event names or parameters.
  final analytics = await AppAnalytics.init();
  runApp(SeverinoApp(analytics: analytics.instance));
}
