import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../catalog_sort.dart';
import '../services.dart';
import '../stats.dart';
import '../theme.dart';
import '../widgets.dart';
import 'beer_page.dart';
import 'catalog_page.dart';

/// Inside one place: the beers with prices here, cheapest first by
/// default, with the same search + sort chips as the catalog scoped to
/// this place. Scanning a barcode (camera or manual code) stays one
/// tap away for registering/comparing a price.
class PlacePage extends StatefulWidget {
  const PlacePage({
    super.key,
    this.user,
    required this.place,
    required this.nearbyPlaces,
  });

  final User? user;
  final Place place;

  /// Places the user could compare against (from the home search).
  final List<Place> nearbyPlaces;

  @override
  State<PlacePage> createState() => _PlacePageState();
}

class _PlacePageState extends State<PlacePage> {
  final _service = BeerPricesService();
  final _search = TextEditingController();

  bool _loading = true;
  String? _error;
  List<Beer> _beers = [];
  Map<String, BeerPriceSummary> _summaries = {};

  /// Inside a place the question is "what is cheap here?", so cheapest
  /// first is the default (the catalog defaults to most recent).
  BeerSort _sort = BeerSort.cheapest;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      _summaries = await _service.priceSummaryForPlace(widget.place.id);
      final catalog = await _service.catalog();
      _beers = catalog
          .where((beer) => _summaries.containsKey(beer.barcode))
          .toList();
    } catch (_) {
      _error = 'Não foi possível carregar as cervejas deste lugar. '
          'Confira sua conexão e tente de novo.';
    }
    if (mounted) setState(() => _loading = false);
  }

  List<Beer> get _visible {
    final q = _search.text.trim().toLowerCase();
    final filtered = q.isEmpty
        ? _beers
        : _beers
            .where((beer) =>
                beer.name.toLowerCase().contains(q) ||
                beer.brand.toLowerCase().contains(q) ||
                beer.style.toLowerCase().contains(q))
            .toList();
    return sortBeers(
      filtered,
      sort: _sort,
      nameOf: (beer) => beer.name,
      idOf: (beer) => beer.barcode,
      priceCentsOf: (beer) => _summaries[beer.barcode]?.cheapest.medianCents,
      latestDateKeyOf: (beer) => _summaries[beer.barcode]?.latestDateKey,
      expiredOf: (beer) =>
          _summaries[beer.barcode]?.cheapest.isExpired ?? false,
    );
  }

  void _openBeer(String barcode) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => BeerPage(
          user: widget.user,
          place: widget.place,
          nearbyPlaces: widget.nearbyPlaces,
          barcode: barcode,
        ),
      ),
    );
  }

  void _openScanner() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ScanPage(
          user: widget.user,
          place: widget.place,
          nearbyPlaces: widget.nearbyPlaces,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Scaffold(
      appBar: beerAppBar(context, widget.place.name),
      bottomNavigationBar: const SeverinoFooter(),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openScanner,
        icon: const Icon(Icons.qr_code_scanner),
        label: const Text('Escanear cerveja'),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            PageColumn(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 96),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Cervejas daqui',
                                style: textTheme.headlineSmall,
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Preços registrados neste lugar, '
                                'mais baratas primeiro.',
                                style: textTheme.bodyMedium,
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 12),
                        CategoryChip(category: widget.place.category),
                      ],
                    ),
                    const SizedBox(height: 16),
                    if (_loading)
                      const LoadingState(
                        message: 'Carregando as cervejas daqui...',
                      )
                    else if (_error != null)
                      Card(
                        child: EmptyState(
                          icon: Icons.cloud_off_outlined,
                          title: 'Ops, algo deu errado',
                          message: _error!,
                          actionLabel: 'Tentar de novo',
                          actionIcon: Icons.refresh,
                          onAction: _load,
                        ),
                      )
                    else if (_beers.isEmpty)
                      Card(
                        child: EmptyState(
                          icon: Icons.sports_bar_outlined,
                          title: 'Sem preços aqui ainda',
                          message: 'Nenhum preço registrado neste lugar. '
                              'Escaneie uma cerveja para registrar '
                              'o primeiro.',
                          actionLabel: 'Escanear cerveja',
                          actionIcon: Icons.qr_code_scanner,
                          onAction: _openScanner,
                        ),
                      )
                    else ...[
                      TextField(
                        controller: _search,
                        textInputAction: TextInputAction.search,
                        decoration: const InputDecoration(
                          labelText: 'Buscar cerveja',
                          hintText: 'Ex.: Heineken, IPA, long neck...',
                          prefixIcon: Icon(Icons.search),
                        ),
                        onChanged: (_) => setState(() {}),
                      ),
                      const SizedBox(height: 12),
                      BeerSortSelector(
                        value: _sort,
                        onChanged: (sort) => setState(() => _sort = sort),
                      ),
                      const SizedBox(height: 16),
                      if (_visible.isEmpty)
                        Card(
                          child: EmptyState(
                            icon: Icons.search_off,
                            title: 'Nenhuma cerveja com esse nome aqui',
                            message: 'Confira a grafia ou limpe a busca '
                                'para ver todas as cervejas deste lugar.',
                            actionLabel: 'Limpar busca',
                            actionIcon: Icons.clear,
                            onAction: () => setState(_search.clear),
                          ),
                        )
                      else
                        for (final beer in _visible) ...[
                          _beerCard(context, beer),
                          const SizedBox(height: 12),
                        ],
                    ],
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _beerCard(BuildContext context, Beer beer) {
    final textTheme = Theme.of(context).textTheme;
    final price = _summaries[beer.barcode]?.cheapest;
    return Card(
      child: InkWell(
        onTap: () => _openBeer(beer.barcode),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              BeerImage(imageUrl: beer.imageUrl, size: 64),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      beer.name,
                      style: textTheme.titleMedium,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '${beer.brand} · ${beer.style} · '
                      '${beer.volumeMl} ml · '
                      '${containerLabel(beer.container)}',
                      style: textTheme.bodyMedium,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    if (price != null &&
                        validityLabel(price.validUntil) != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        validityLabel(price.validUntil)!,
                        style: textTheme.bodyMedium?.copyWith(
                          color: price.isExpired
                              ? BeerColors.muted
                              : BeerColors.success,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 10),
              if (price != null)
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      formatCents(price.medianCents),
                      style: textTheme.titleLarge?.copyWith(
                        color: price.isExpired
                            ? BeerColors.muted
                            : BeerColors.success,
                      ),
                    ),
                    Text(
                      price.isExpired ? 'oferta vencida' : 'neste lugar',
                      style: textTheme.bodySmall?.copyWith(
                        color: price.isExpired ? BeerColors.muted : null,
                      ),
                    ),
                  ],
                ),
              const SizedBox(width: 4),
              const Icon(Icons.chevron_right, color: BeerColors.muted),
            ],
          ),
        ),
      ),
    );
  }
}

/// Scan a barcode with the camera, or type it manually. Reached from
/// the place page's "Escanear cerveja" button.
class ScanPage extends StatefulWidget {
  const ScanPage({
    super.key,
    this.user,
    required this.place,
    required this.nearbyPlaces,
  });

  final User? user;
  final Place place;
  final List<Place> nearbyPlaces;

  @override
  State<ScanPage> createState() => _ScanPageState();
}

class _ScanPageState extends State<ScanPage> {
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
  const _ScanFrame();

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
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.qr_code_scanner,
                      size: 18, color: BeerColors.amberPale),
                  const SizedBox(width: 8),
                  const Text(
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
