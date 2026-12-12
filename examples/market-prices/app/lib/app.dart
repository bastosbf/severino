import 'package:flutter/material.dart';

import 'auth_gate.dart';

class MarketPricesApp extends StatelessWidget {
  const MarketPricesApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Market Prices',
      theme: ThemeData(colorSchemeSeed: Colors.green, useMaterial3: true),
      home: const AuthGate(),
    );
  }
}
