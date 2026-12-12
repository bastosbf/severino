import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../services.dart';
import 'product_page.dart';

/// Inside one market: scan a barcode with the camera, or type it manually.
class MarketPage extends StatefulWidget {
  const MarketPage({
    super.key,
    required this.user,
    required this.market,
    required this.nearbyMarkets,
  });

  final User user;
  final Market market;

  /// Markets the shopper could compare against (from the home search).
  final List<Market> nearbyMarkets;

  @override
  State<MarketPage> createState() => _MarketPageState();
}

class _MarketPageState extends State<MarketPage> {
  final _manualCode = TextEditingController();
  bool _navigating = false;

  @override
  void dispose() {
    _manualCode.dispose();
    super.dispose();
  }

  void _openProduct(String barcode) {
    final code = barcode.trim();
    if (code.isEmpty || _navigating) return;
    _navigating = true;
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ProductPage(
          user: widget.user,
          market: widget.market,
          nearbyMarkets: widget.nearbyMarkets,
          barcode: code,
        ),
      ),
    ).then((_) => _navigating = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.market.name)),
      body: Column(
        children: [
          Expanded(
            child: MobileScanner(
              onDetect: (capture) {
                for (final barcode in capture.barcodes) {
                  final value = barcode.rawValue;
                  if (value != null && value.isNotEmpty) {
                    _openProduct(value);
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
                      labelText: 'Or type the barcode',
                    ),
                    onSubmitted: _openProduct,
                  ),
                ),
                const SizedBox(width: 12),
                FilledButton(
                  onPressed: () => _openProduct(_manualCode.text),
                  child: const Text('Open'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
