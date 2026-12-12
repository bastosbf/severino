import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../services.dart';
import '../stats.dart';
import 'price_chart.dart';

/// One product in one market: current prices across nearby markets, the
/// daily-median history chart, and the record-price form. Unknown barcodes
/// get the submit-product form instead.
class ProductPage extends StatefulWidget {
  const ProductPage({
    super.key,
    required this.user,
    required this.market,
    required this.nearbyMarkets,
    required this.barcode,
  });

  final User user;
  final Market market;
  final List<Market> nearbyMarkets;
  final String barcode;

  @override
  State<ProductPage> createState() => _ProductPageState();
}

class _ProductPageState extends State<ProductPage> {
  final _service = MarketPricesService();
  final _priceInput = TextEditingController();
  final _nameInput = TextEditingController();
  final _brandInput = TextEditingController();

  bool _loading = true;
  bool _busy = false;
  Product? _product;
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
    _nameInput.dispose();
    _brandInput.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      _product = await _service.productByBarcode(widget.barcode);
      if (_product != null && _product!.status == 'approved') {
        _latest = await _service.latestPricesFor(widget.barcode);
        _history =
            await _service.priceHistory(widget.barcode, widget.market.id);
      }
    } catch (e) {
      _error = 'Could not load this product: $e';
    }
    if (mounted) setState(() => _loading = false);
  }

  String _marketName(String marketId) {
    for (final market in widget.nearbyMarkets) {
      if (market.id == marketId) return market.name;
    }
    return marketId == widget.market.id ? widget.market.name : 'Another market';
  }

  Future<void> _recordPrice() async {
    final cents = parsePriceToCents(_priceInput.text);
    if (cents == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Type a valid price, for example 12,99.'),
      ));
      return;
    }
    setState(() => _busy = true);
    try {
      await _service.recordPrice(
        barcode: widget.barcode,
        marketId: widget.market.id,
        priceCents: cents,
        uid: widget.user.uid,
      );
      _priceInput.clear();
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Price recorded. Thanks for helping other shoppers!'),
        ));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Could not record: $e')));
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _submitProduct() async {
    if (_nameInput.text.trim().isEmpty) return;
    setState(() => _busy = true);
    try {
      await _service.submitProduct(
        barcode: widget.barcode,
        name: _nameInput.text,
        brand: _brandInput.text,
        uid: widget.user.uid,
      );
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Could not submit: $e')));
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final product = _product;
    return Scaffold(
      appBar: AppBar(title: Text('Barcode ${widget.barcode}')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (_error != null) Text(_error!),
                if (product == null) ..._submitProductForm(),
                if (product != null && product.status != 'approved')
                  Text(
                    product.status == 'pending'
                        ? '${product.name} was submitted and is waiting for '
                            'admin approval.'
                        : 'This product submission was rejected.',
                  ),
                if (product != null && product.status == 'approved')
                  ..._approvedProduct(product),
              ],
            ),
    );
  }

  List<Widget> _submitProductForm() {
    return [
      const Text('This product is not registered yet. '
          'Submit it and an admin will approve it.'),
      const SizedBox(height: 16),
      TextField(
        controller: _nameInput,
        decoration: const InputDecoration(labelText: 'Product name'),
      ),
      const SizedBox(height: 12),
      TextField(
        controller: _brandInput,
        decoration: const InputDecoration(labelText: 'Brand'),
      ),
      const SizedBox(height: 20),
      FilledButton(
        onPressed: _busy ? null : _submitProduct,
        child: const Text('Submit for approval'),
      ),
    ];
  }

  List<Widget> _approvedProduct(Product product) {
    return [
      Text(product.name, style: Theme.of(context).textTheme.headlineSmall),
      if (product.brand.isNotEmpty) Text(product.brand),
      const SizedBox(height: 20),
      Text('Current prices', style: Theme.of(context).textTheme.titleMedium),
      if (_latest.isEmpty)
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 8),
          child: Text('No prices recorded yet. Be the first below.'),
        ),
      for (final price in _latest)
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Icon(price.marketId == widget.market.id
              ? Icons.storefront
              : Icons.storefront_outlined),
          title: Text(_marketName(price.marketId)),
          subtitle: Text(
              '${price.dateKey} · ${price.recordCount} record(s) that day'),
          trailing: Text(formatCents(price.medianCents),
              style: Theme.of(context).textTheme.titleMedium),
        ),
      const SizedBox(height: 20),
      Text('History in ${widget.market.name} (one point per day)',
          style: Theme.of(context).textTheme.titleMedium),
      const SizedBox(height: 8),
      PriceChart(points: _history),
      const SizedBox(height: 24),
      Text('Record the shelf price here',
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
                labelText: 'Price (R\$)',
                hintText: '12,99',
              ),
              onSubmitted: (_) => _busy ? null : _recordPrice(),
            ),
          ),
          const SizedBox(width: 12),
          FilledButton(
            onPressed: _busy ? null : _recordPrice,
            child: const Text('Record'),
          ),
        ],
      ),
    ];
  }
}
