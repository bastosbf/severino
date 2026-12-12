import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../services.dart';
import '../theme.dart';
import '../widgets.dart';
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
    final textTheme = Theme.of(context).textTheme;
    return Scaffold(
      appBar: beerAppBar(context, widget.place.name),
      body: PageColumn(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 14),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Escaneie a cerveja',
                          style: textTheme.headlineSmall,
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Aponte a câmera para o código de barras '
                          'da lata ou garrafa.',
                          style: textTheme.bodyMedium,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  CategoryChip(category: widget.place.category),
                ],
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: ClipRRect(
                  borderRadius:
                      const BorderRadius.all(Radius.circular(24)),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      MobileScanner(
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
                      const IgnorePointer(child: _ScanFrame()),
                    ],
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Não conseguiu escanear?',
                        style: textTheme.titleMedium,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Digite os números do código de barras.',
                        style: textTheme.bodyMedium,
                      ),
                      const SizedBox(height: 12),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _manualCode,
                              keyboardType: TextInputType.number,
                              textInputAction: TextInputAction.go,
                              decoration: const InputDecoration(
                                labelText: 'Código de barras',
                                hintText: 'Ex.: 7891991010856',
                                prefixIcon: Icon(Icons.barcode_reader),
                              ),
                              onSubmitted: _openBeer,
                            ),
                          ),
                          const SizedBox(width: 12),
                          OutlinedButton(
                            onPressed: () => _openBeer(_manualCode.text),
                            child: const Text('Abrir'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Amber viewfinder frame with a hint pill over the camera preview.
class _ScanFrame extends StatelessWidget {
  const _ScanFrame({super.key});

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        Center(
          child: Container(
            width: 272,
            height: 176,
            decoration: BoxDecoration(
              border: Border.all(color: BeerColors.amberBright, width: 3),
              borderRadius: const BorderRadius.all(Radius.circular(20)),
            ),
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: 16,
          child: Center(
            child: Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: const BoxDecoration(
                color: Color(0xCC2A1708),
                borderRadius: BorderRadius.all(Radius.circular(999)),
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.qr_code_scanner,
                      size: 18, color: BeerColors.amberPale),
                  SizedBox(width: 8),
                  Text(
                    'Procurando o código...',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
