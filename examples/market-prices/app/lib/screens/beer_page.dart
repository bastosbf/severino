import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../services.dart';
import '../stats.dart';
import 'price_chart.dart';

/// One catalog beer in one place: current prices across nearby places, the
/// daily-median history chart, and the record-price form. Unknown barcodes
/// show a not-in-catalog state; beers are pre-registered by admins only.
class BeerPage extends StatefulWidget {
  const BeerPage({
    super.key,
    required this.user,
    required this.place,
    required this.nearbyPlaces,
    required this.barcode,
  });

  final User user;
  final Place place;
  final List<Place> nearbyPlaces;
  final String barcode;

  @override
  State<BeerPage> createState() => _BeerPageState();
}

class _BeerPageState extends State<BeerPage> {
  final _service = BeerPricesService();
  final _priceInput = TextEditingController();

  bool _loading = true;
  bool _busy = false;
  Beer? _beer;
  List<LatestPrice> _latest = [];
  List<DailyPrice> _history = [];
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _priceInput.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      _beer = await _service.beerByBarcode(widget.barcode);
      if (_beer != null) {
        _latest = await _service.latestPricesFor(widget.barcode);
        _history =
            await _service.priceHistory(widget.barcode, widget.place.id);
      }
    } catch (e) {
      _error = 'Não foi possível carregar esta cerveja: $e';
    }
    if (mounted) setState(() => _loading = false);
  }

  String _placeName(String placeId) {
    for (final place in widget.nearbyPlaces) {
      if (place.id == placeId) return place.name;
    }
    return placeId == widget.place.id ? widget.place.name : 'Outro lugar';
  }

  Future<void> _recordPrice() async {
    final cents = parsePriceToCents(_priceInput.text);
    if (cents == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Digite um preço válido, por exemplo 12,99.'),
      ));
      return;
    }
    setState(() => _busy = true);
    try {
      await _service.recordPrice(
        barcode: widget.barcode,
        placeId: widget.place.id,
        priceCents: cents,
        uid: widget.user.uid,
      );
      _priceInput.clear();
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Preço registrado. Valeu por ajudar outros caçadores de cerveja!'),
        ));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Não foi possível registrar: $e')));
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final beer = _beer;
    return Scaffold(
      appBar: AppBar(title: Text('Código ${widget.barcode}')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (_error != null) Text(_error!),
                if (beer == null) ..._notInCatalog(),
                if (beer != null) ..._catalogBeer(beer),
              ],
            ),
    );
  }

  List<Widget> _notInCatalog() {
    return [
      const Icon(Icons.search_off, size: 48),
      const SizedBox(height: 16),
      const Text('Esta cerveja ainda não está no catálogo.'),
      const SizedBox(height: 8),
      Text('As cervejas são pré-cadastradas pelos admins. Passe este código '
          'para um admin e ele pode adicioná-la: ${widget.barcode}'),
    ];
  }

  List<Widget> _catalogBeer(Beer beer) {
    return [
      Text(beer.name, style: Theme.of(context).textTheme.headlineSmall),
      Text('${beer.brand} · ${beer.style} · ${beer.volumeMl} ml · '
          '${containerLabel(beer.container)}'),
      const SizedBox(height: 20),
      Text('Preços atuais', style: Theme.of(context).textTheme.titleMedium),
      if (_latest.isEmpty)
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 8),
          child: Text('Nenhum preço registrado ainda. Seja o primeiro abaixo.'),
        ),
      for (final price in _latest)
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Icon(price.placeId == widget.place.id
              ? Icons.storefront
              : Icons.storefront_outlined),
          title: Text(_placeName(price.placeId)),
          subtitle: Text(
              '${price.dateKey} · ${price.recordCount} registro(s) naquele dia'),
          trailing: Text(formatCents(price.medianCents),
              style: Theme.of(context).textTheme.titleMedium),
        ),
      const SizedBox(height: 20),
      Text('Histórico em ${widget.place.name} (um ponto por dia)',
          style: Theme.of(context).textTheme.titleMedium),
      const SizedBox(height: 8),
      PriceChart(points: _history),
      const SizedBox(height: 24),
      Text('Registre o preço da prateleira aqui',
          style: Theme.of(context).textTheme.titleMedium),
      const SizedBox(height: 8),
      Row(
        children: [
          Expanded(
            child: TextField(
              controller: _priceInput,
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
              decoration: const InputDecoration(
                labelText: 'Preço (R\$)',
                hintText: '12,99',
              ),
              onSubmitted: (_) => _busy ? null : _recordPrice(),
            ),
          ),
          const SizedBox(width: 12),
          FilledButton(
            onPressed: _busy ? null : _recordPrice,
            child: const Text('Registrar'),
          ),
        ],
      ),
    ];
  }
}
