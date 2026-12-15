
import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

import 'app.dart';
import 'firebase_options.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  // Analytics starts collecting from this release (measurementId in
  // firebase_options); no retroactive data. app_open + screen views
  // via the observer in app.dart.
  await FirebaseAnalytics.instance.logAppOpen();
  runApp(const BeerPricesApp());
}
