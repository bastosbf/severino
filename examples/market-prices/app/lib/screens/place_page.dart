import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../services.dart';
import 'beer_page.dart';

/// Inside one place: scan a barcode with the camera, or type it manually.
class PlacePage extends StatefulWidget {
  const PlacePage({
    super.key,
    required this.user,
    required this.place,
    required this.nearbyPlaces,
  });

  final User user;
  final Place place;

  /// Places the user could compare against (from the home search).
  final List<Place> nearbyPlaces;

  @override
  State<PlacePage> createState() => _PlacePageState();
}

class _PlacePageState extends State<PlacePage> {
  final _manualCode = TextEditingController();
  bool _navigating = false;

  @override
  void dispose() {
    _manualCode.dispose();
    super.dispose();
  }

  void _openBeer(String barcode) {
    final code = barcode.trim();
    if (code.isEmpty || _navigating) return;
    _navigating = true;
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => BeerPage(
          user: widget.user,
          place: widget.place,
          nearbyPlaces: widget.nearbyPlaces,
          barcode: code,
        ),
      ),
    ).then((_) => _navigating = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.place.name)),
      body: Column(
        children: [
          Expanded(
            child: MobileScanner(
              onDetect: (capture) {
                for (final barcode in capture.barcodes) {
                  final value = barcode.rawValue;
                  if (value != null && value.isNotEmpty) {
                    _openBeer(value);
                    break;
                  }
                }
              },
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _manualCode,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                      labelText: 'Ou digite o código de barras',
                    ),
                    onSubmitted: _openBeer,
                  ),
                ),
                const SizedBox(width: 12),
                FilledButton(
                  onPressed: () => _openBeer(_manualCode.text),
                  child: const Text('Abrir'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
