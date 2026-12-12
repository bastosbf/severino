import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../services.dart';

/// Admin queue: pending markets and products, approve or reject.
/// Security rules enforce admin-only status changes; this screen is just UI.
class AdminPage extends StatefulWidget {
  const AdminPage({super.key, required this.user});

  final User user;

  @override
  State<AdminPage> createState() => _AdminPageState();
}

class _AdminPageState extends State<AdminPage> {
  final _service = MarketPricesService();
  bool _loading = true;
  List<Market> _markets = [];
  List<Product> _products = [];
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      _markets = await _service.pendingMarkets();
      _products = await _service.pendingProducts();
    } catch (e) {
      _error = 'Could not load the queue (admins only): $e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _decide(Future<void> Function() action) async {
    try {
      await action();
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Failed: $e')));
      }
    }
  }

  Widget _decisionButtons(void Function(String status) onDecide) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          icon: const Icon(Icons.check_circle, color: Colors.green),
          tooltip: 'Approve',
          onPressed: () => onDecide('approved'),
        ),
        IconButton(
          icon: const Icon(Icons.cancel, color: Colors.red),
          tooltip: 'Reject',
          onPressed: () => onDecide('rejected'),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Admin queue')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (_error != null) Text(_error!),
                Text('Pending markets',
                    style: Theme.of(context).textTheme.titleMedium),
                if (_markets.isEmpty) const Text('None.'),
                for (final market in _markets)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.storefront),
                    title: Text(market.name),
                    subtitle: Text(
                        '${market.lat.toStringAsFixed(5)}, ${market.lng.toStringAsFixed(5)}'),
                    trailing: _decisionButtons((status) => _decide(() =>
                        _service.setMarketStatus(
                            market.id, status, widget.user.uid))),
                  ),
                const SizedBox(height: 24),
                Text('Pending products',
                    style: Theme.of(context).textTheme.titleMedium),
                if (_products.isEmpty) const Text('None.'),
                for (final product in _products)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.qr_code_2),
                    title: Text(product.name),
                    subtitle: Text('${product.brand} · ${product.barcode}'),
                    trailing: _decisionButtons((status) => _decide(() =>
                        _service.setProductStatus(
                            product.barcode, status, widget.user.uid))),
                  ),
              ],
            ),
    );
  }
}
