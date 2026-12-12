import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../services.dart';

/// Admin: pending place approvals and the pre-registered beer catalog
/// (add/edit/delete). Security rules enforce admin-only writes; this
/// screen is just UI.
class AdminPage extends StatefulWidget {
  const AdminPage({super.key, required this.user});

  final User user;

  @override
  State<AdminPage> createState() => _AdminPageState();
}

class _AdminPageState extends State<AdminPage> {
  final _service = BeerPricesService();
  bool _loading = true;
  List<Place> _places = [];
  List<Beer> _beers = [];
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
      _places = await _service.pendingPlaces();
      _beers = await _service.catalog();
    } catch (e) {
      _error = 'Could not load admin data (admins only): $e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _run(Future<void> Function() action) async {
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

  /// Add (beer == null) or edit a catalog entry. Barcode is the identity,
  /// so it is fixed when editing.
  Future<void> _editBeer([Beer? beer]) async {
    final barcode = TextEditingController(text: beer?.barcode ?? '');
    final name = TextEditingController(text: beer?.name ?? '');
    final brand = TextEditingController(text: beer?.brand ?? '');
    final style = TextEditingController(text: beer?.style ?? '');
    final volume =
        TextEditingController(text: beer == null ? '350' : '${beer.volumeMl}');
    var container = beer?.container ?? 'can';
    final saved = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(beer == null ? 'Add beer to catalog' : 'Edit beer'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: barcode,
                enabled: beer == null,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Barcode (EAN)'),
              ),
              TextField(
                controller: name,
                decoration: const InputDecoration(labelText: 'Name'),
              ),
              TextField(
                controller: brand,
                decoration: const InputDecoration(labelText: 'Brand'),
              ),
              TextField(
                controller: style,
                decoration:
                    const InputDecoration(labelText: 'Style (e.g. Pilsen)'),
              ),
              TextField(
                controller: volume,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Volume (ml)'),
              ),
              DropdownButtonFormField<String>(
                value: container,
                decoration: const InputDecoration(labelText: 'Container'),
                items: const [
                  DropdownMenuItem(value: 'can', child: Text('Can')),
                  DropdownMenuItem(value: 'bottle', child: Text('Bottle')),
                  DropdownMenuItem(
                      value: 'longneck', child: Text('Long neck')),
                  DropdownMenuItem(value: 'draft', child: Text('Draft')),
                  DropdownMenuItem(value: 'other', child: Text('Other')),
                ],
                onChanged: (value) => container = value ?? 'other',
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    if (saved != true || !mounted) return;
    final volumeMl = int.tryParse(volume.text.trim()) ?? 0;
    if (barcode.text.trim().isEmpty ||
        name.text.trim().isEmpty ||
        volumeMl <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Barcode, name, and a positive volume are required.'),
      ));
      return;
    }
    await _run(() => _service.upsertBeer(
          barcode: barcode.text.trim(),
          name: name.text,
          brand: brand.text,
          style: style.text,
          volumeMl: volumeMl,
          container: container,
        ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Admin')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _editBeer(),
        icon: const Icon(Icons.add),
        label: const Text('Add beer'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (_error != null) Text(_error!),
                Text('Pending places',
                    style: Theme.of(context).textTheme.titleMedium),
                if (_places.isEmpty) const Text('None.'),
                for (final place in _places)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.storefront),
                    title: Text(place.name),
                    subtitle: Text('${place.category} · '
                        '${place.lat.toStringAsFixed(5)}, '
                        '${place.lng.toStringAsFixed(5)}'),
                    trailing: _decisionButtons((status) => _run(() =>
                        _service.setPlaceStatus(
                            place.id, status, widget.user.uid))),
                  ),
                const SizedBox(height: 24),
                Text('Beer catalog (${_beers.length})',
                    style: Theme.of(context).textTheme.titleMedium),
                if (_beers.isEmpty)
                  const Text('Empty. Add the first beer or seed it '
                      '(see seed/README.md).'),
                for (final beer in _beers)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.sports_bar),
                    title: Text(beer.label),
                    subtitle: Text('${beer.brand} · ${beer.style} · '
                        '${beer.barcode}'),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          icon: const Icon(Icons.edit),
                          tooltip: 'Edit',
                          onPressed: () => _editBeer(beer),
                        ),
                        IconButton(
                          icon: const Icon(Icons.delete_outline),
                          tooltip: 'Delete',
                          onPressed: () =>
                              _run(() => _service.deleteBeer(beer.barcode)),
                        ),
                      ],
                    ),
                  ),
                const SizedBox(height: 80),
              ],
            ),
    );
  }
}
