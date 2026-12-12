import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';

import '../services.dart';
import 'admin_page.dart';
import 'place_page.dart';

/// Home: nearby approved places from GPS, radius selector, manual search
/// fallback, place submission, and the admin queue entry for admins.
class HomePage extends StatefulWidget {
  const HomePage({super.key, required this.user});

  final User user;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  final _service = BeerPricesService();
  final _search = TextEditingController();

  double _radiusKm = 5;
  Position? _position;
  List<Place> _places = [];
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
        _message = 'Localização indisponível. Busque seu lugar pelo nome.';
        _places = await _service.searchPlacesByName('');
      } else {
        _places = await _service.nearbyPlaces(
            _position!.latitude, _position!.longitude, _radiusKm);
        if (_places.isEmpty) {
          _message =
              'Nenhum lugar aprovado num raio de ${_radiusKm.toInt()} km. '
              'Tente um raio maior, busque pelo nome ou cadastre este lugar.';
        }
      }
    } catch (e) {
      _message = 'Não foi possível carregar os lugares: $e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _manualSearch() async {
    setState(() => _loading = true);
    try {
      _places = await _service.searchPlacesByName(_search.text);
      _message = _places.isEmpty ? 'Nenhum lugar encontrado nessa busca.' : null;
    } catch (e) {
      _message = 'A busca falhou: $e';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _submitPlace() async {
    final position = _position ?? await _currentPosition();
    if (!mounted) return;
    if (position == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('O GPS é necessário para cadastrar um lugar, para que a '
            'localização seja capturada onde você está.'),
      ));
      return;
    }
    final nameController = TextEditingController();
    var category = 'bar';
    final name = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Cadastrar este lugar'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameController,
              decoration: const InputDecoration(labelText: 'Nome do lugar'),
              autofocus: true,
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: category,
              decoration: const InputDecoration(labelText: 'Categoria'),
              items: const [
                DropdownMenuItem(value: 'bar', child: Text('Bar')),
                DropdownMenuItem(value: 'market', child: Text('Mercado')),
                DropdownMenuItem(
                    value: 'restaurant', child: Text('Restaurante')),
                DropdownMenuItem(value: 'other', child: Text('Outro')),
              ],
              onChanged: (value) => category = value ?? 'other',
            ),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancelar')),
          FilledButton(
            onPressed: () => Navigator.pop(context, nameController.text),
            child: const Text('Enviar para aprovação'),
          ),
        ],
      ),
    );
    if (name == null || name.trim().isEmpty || !mounted) return;
    await _service.submitPlace(
      name: name,
      category: category,
      lat: position.latitude,
      lng: position.longitude,
      uid: widget.user.uid,
    );
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
      content: Text('Lugar enviado. Ele aparece aqui quando um admin aprovar.'),
    ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('BeerMeUp'),
        actions: [
          if (_isAdmin)
            IconButton(
              icon: const Icon(Icons.admin_panel_settings),
              tooltip: 'Fila do admin',
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(
                    builder: (_) => AdminPage(user: widget.user)),
              ),
            ),
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: 'Sair',
            onPressed: () => FirebaseAuth.instance.signOut(),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _submitPlace,
        icon: const Icon(Icons.add_location_alt),
        label: const Text('Cadastrar lugar'),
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
                          labelText: 'Buscar lugar pelo nome',
                          prefixIcon: Icon(Icons.search),
                        ),
                        onSubmitted: (_) => _manualSearch(),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.my_location),
                      tooltip: 'Usar minha localização',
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
                    itemCount: _places.length,
                    itemBuilder: (context, index) {
                      final place = _places[index];
                      final distance = place.distanceKm;
                      return ListTile(
                        leading: const Icon(Icons.storefront),
                        title: Text(place.name),
                        subtitle: Text(distance == null
                            ? categoryLabel(place.category)
                            : '${categoryLabel(place.category)} · '
                                'a ${distance.toStringAsFixed(1).replaceAll('.', ',')} km'),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => PlacePage(
                              user: widget.user,
                              place: place,
                              nearbyPlaces: _places,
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
