import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';

import 'analytics.dart';
import 'app.dart';
import 'firebase_options.dart';
import 'url_strategy.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Semantics DOM on: canvas-only login defeats password managers,
  // assistive tech, and credential vaults (hidden, uneditable inputs).
  SemanticsBinding.instance.ensureSemantics();
  // /notes/<id> in the path, not /#/notes/<id>: links name the entity.
  usePathUrls();
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  // Metrics are part of done: Analytics on from day one (free on Spark).
  // Needs Analytics enabled in the console + measurementId in
  // firebase_options.dart (SETUP.md step 1/3); without them this no-ops
  // instead of crashing the app. No PII in event names or parameters.
  final analytics = await AppAnalytics.init();
  runApp(SeverinoApp(analytics: analytics.instance));
}
