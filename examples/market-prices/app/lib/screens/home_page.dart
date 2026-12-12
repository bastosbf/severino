import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';

import '../services.dart';
import 'admin_page.dart';
import 'market_page.dart';

/// Home: nearby approved markets from GPS, radius selector, manual search
/// fallback, market submission, and the admin queue entry for admins.
class HomePage extends StatefulWidget {
  const HomePage({super.key, required this.user});

  final User user;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  final _service = MarketPricesService();
  final _search = TextEditingController();

  double _radiusKm = 5;
  Position? _position;
  List<Market> _markets = [];
  bool _loading = true;
  bool _isAdmin = false;
  String? _message;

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

  Future<Position?> _currentPosition() async {
    if (!await Geolocator.isLocationServiceEnabled()) return null;
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied ||
        permission == LocationPermission.deniedForever) {
      return null;
    }
    return Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
    );
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _message = null;
    });
    try {
      _isAdmin = await _service.isAdmin(widget.user.uid);
      _position = await _currentPosition();
      if (_position == null) {
        _message = 'Location unavailable. Search for your market by name.';
        _markets = await _service.searchMarketsByName('');
      } else {
        _markets = await _service.nearbyMarkets(
            _position!.latitude, _position!.longitude, _radiusKm);
        if (_markets.isEmpty) {
          _message =
              'No approved markets within ${_radiusKm.toInt()} km. '
              'Try a larger radius, search by name, or submit this market.';
        }
      }
    } catch (e) {
      _message = 'Could not load markets: $e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _manualSearch() async {
    setState(() => _loading = true);
    try {
      _markets = await _service.searchMarketsByName(_search.text);
      _message = _markets.isEmpty ? 'No markets match that search.' : null;
    } catch (e) {
      _message = 'Search failed: $e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _submitMarket() async {
    final position = _position ?? await _currentPosition();
    if (!mounted) return;
    if (position == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('GPS is required to submit a market, so its '
            'location is captured where you are standing.'),
      ));
      return;
    }
    final nameController = TextEditingController();
    final name = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Submit this market'),
        content: TextField(
          controller: nameController,
          decoration: const InputDecoration(labelText: 'Market name'),
          autofocus: true,
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.pop(context, nameController.text),
            child: const Text('Submit for approval'),
          ),
        ],
      ),
    );
    if (name == null || name.trim().isEmpty || !mounted) return;
    await _service.submitMarket(
      name: name,
      lat: position.latitude,
      lng: position.longitude,
      uid: widget.user.uid,
    );
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
      content: Text('Market submitted. It appears here once an admin approves it.'),
    ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Market Prices'),
        actions: [
          if (_isAdmin)
            IconButton(
              icon: const Icon(Icons.admin_panel_settings),
              tooltip: 'Admin queue',
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(
                    builder: (_) => AdminPage(user: widget.user)),
              ),
            ),
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: 'Sign out',
            onPressed: () => FirebaseAuth.instance.signOut(),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _submitMarket,
        icon: const Icon(Icons.add_location_alt),
        label: const Text('Submit market'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SegmentedButton<double>(
                  segments: const [
                    ButtonSegment(value: 2, label: Text('2 km')),
                    ButtonSegment(value: 5, label: Text('5 km')),
                    ButtonSegment(value: 10, label: Text('10 km')),
                  ],
                  selected: {_radiusKm},
                  onSelectionChanged: (selection) {
                    _radiusKm = selection.first;
                    _load();
                  },
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _search,
                        decoration: const InputDecoration(
                          labelText: 'Search market by name',
                          prefixIcon: Icon(Icons.search),
                        ),
                        onSubmitted: (_) => _manualSearch(),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.my_location),
                      tooltip: 'Use my location',
                      onPressed: _load,
                    ),
                  ],
                ),
                if (_message != null) ...[
                  const SizedBox(height: 12),
                  Text(_message!),
                ],
              ],
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : ListView.builder(
                    itemCount: _markets.length,
                    itemBuilder: (context, index) {
                      final market = _markets[index];
                      final distance = market.distanceKm;
                      return ListTile(
                        leading: const Icon(Icons.storefront),
                        title: Text(market.name),
                        subtitle: distance == null
                            ? null
                            : Text('${distance.toStringAsFixed(1)} km away'),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => MarketPage(
                              user: widget.user,
                              market: market,
                              nearbyMarkets: _markets,
                            ),
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
