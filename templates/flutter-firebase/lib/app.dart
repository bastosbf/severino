
import 'package:flutter/material.dart';

import 'auth_gate.dart';

class SeverinoApp extends StatelessWidget {
  const SeverinoApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Severino App',
      theme: ThemeData(colorSchemeSeed: Colors.teal, useMaterial3: true),
      home: const AuthGate(),
    );
  }
}
