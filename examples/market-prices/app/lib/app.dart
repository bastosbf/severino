import 'package:flutter/material.dart';

import 'auth_gate.dart';

class BeerPricesApp extends StatelessWidget {
  const BeerPricesApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Beer Prices',
      theme: ThemeData(colorSchemeSeed: Colors.green, useMaterial3: true),
      home: const AuthGate(),
    );
  }
}
