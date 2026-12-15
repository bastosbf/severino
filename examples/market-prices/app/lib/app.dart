import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:flutter/material.dart';

import 'auth_gate.dart';
import 'theme.dart';

class BeerPricesApp extends StatelessWidget {
  const BeerPricesApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'BeerMeUp',
      debugShowCheckedModeBanner: false,
      theme: BeerTheme.light(),
      navigatorObservers: [
        FirebaseAnalyticsObserver(analytics: FirebaseAnalytics.instance),
      ],
      home: const AuthGate(),
    );
  }
}
