import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';

import '../analytics.dart';
import '../services.dart';
import '../stats.dart';
import '../sign_in_page.dart';
import '../theme.dart';
import '../widgets.dart';
import 'admin_page.dart';
import 'catalog_page.dart';
import 'place_page.dart';

/// Home with two tabs: Lugares (nearby approved places from GPS, radius
/// selector, manual search, place submission) and Cervejas (browse the
/// catalog, cheapest price per beer, comparison + history chart).
class HomePage extends StatefulWidget {
  const HomePage({super.key, this.user});

  final User? user;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  final _service = BeerPricesService();
  final _search = TextEditingController();

  double _radiusKm = 5;
  Position? _position;
  List<Place> _places = [];
  Map<String, LatestPrice> _cheapestByPlace = {};
  Map<String, String> _beerNames = {};
  bool _loading = true;
  bool _isAdmin = false;
  int _tab = 0; // 0 = Lugares, 1 = Cervejas
  String? _message;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(HomePage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.user?.uid != widget.user?.uid) _load();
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
      _isAdmin = widget.user != null &&
          await _service.isAdmin(widget.user!.uid);
      _position = await _currentPosition();
      if (_position == null) {
        _message = 'Não conseguimos usar sua localização. '
            'Sem problema: busque o lugar pelo nome aqui embaixo.';
        _places = await _service.searchPlacesByName('');
      } else {
        _places = await _service.nearbyPlaces(
            _position!.latitude, _position!.longitude, _radiusKm);
        if (_places.isEmpty) {
          _message =
              'Nenhum lugar aprovado num raio de ${_radiusKm.toInt()} km. '
              'Tente um raio maior, busque pelo nome ou cadastre o lugar '
              'onde você está.';
        }
      }
    } catch (_) {
      _message = 'Não foi possível carregar os lugares. '
          'Confira sua conexão e tente de novo.';
    }
    await _loadCheapest();
    if (mounted) setState(() => _loading = false);
  }

  /// Cheapest beer per place for the place cards; failure here must
  /// not break the places list itself.
  Future<void> _loadCheapest() async {
    try {
      _cheapestByPlace = await _service.cheapestByPlace();
      final catalog = await _service.catalog();
      _beerNames = {for (final beer in catalog) beer.barcode: beer.name};
    } catch (_) {
      _cheapestByPlace = {};
      _beerNames = {};
    }
  }

  Future<void> _manualSearch() async {
    setState(() => _loading = true);
    try {
      _places = await _service.searchPlacesByName(_search.text);
      _message = _places.isEmpty
          ? 'Nenhum lugar com esse nome por aqui. '
              'Confira a grafia ou cadastre o lugar onde você está.'
          : null;
      await _loadCheapest();
    } catch (_) {
      _message = 'A busca não funcionou agora. Tente de novo em instantes.';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _submitPlace() async {
    if (FirebaseAuth.instance.currentUser == null) {
      final signedIn = await promptSignIn(context,
          message: 'Entre para cadastrar lugares.');
      if (!signedIn || !mounted) return;
    }
    final position = _position ?? await _currentPosition();
    if (!mounted) return;
    if (position == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Precisamos do GPS para cadastrar um lugar: '
            'a localização é capturada onde você está.'),
      ));
      return;
    }
    final nameController = TextEditingController();
    var category = 'bar';
    final name = await showDialog<String>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(24)),
          ),
          title: const Text('Cadastrar este lugar'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Você está aqui agora, então a localização já vai junto. '
                'Um admin aprova antes de aparecer para todo mundo.',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 16),
              TextField(
                controller: nameController,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                  labelText: 'Nome do lugar',
                  hintText: 'Ex.: Bar do Zé',
                  prefixIcon: Icon(Icons.storefront_outlined),
                ),
                autofocus: true,
              ),
              const SizedBox(height: 16),
              Text(
                'Que tipo de lugar é?',
                style: Theme.of(context).textTheme.titleSmall,
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final value in ['bar', 'market', 'restaurant', 'other'])
                    ChoiceChip(
                      avatar: Icon(categoryIcon(value), size: 18),
                      label: Text(categoryLabel(value)),
                      selected: category == value,
                      onSelected: (_) =>
                          setDialogState(() => category = value),
                    ),
                ],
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
      ),
    );
    if (name == null || name.trim().isEmpty || !mounted) return;
    await _service.submitPlace(
      name: name,
      category: category,
      lat: position.latitude,
      lng: position.longitude,
      uid: FirebaseAuth.instance.currentUser!.uid,
    );
    AppAnalytics.log(AppAnalytics.placeSubmitted, {'category': category});
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
      content: Text('Lugar enviado! Ele aparece aqui quando um admin aprovar.'),
    ));
  }

  void _openPlace(Place place) {
    AppAnalytics.log(
        AppAnalytics.placeBeersOpened, {'category': place.category});
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => PlacePage(
          user: widget.user,
          place: place,
          nearbyPlaces: _places,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      bottomNavigationBar: const SeverinoFooter(),
      floatingActionButton: _tab == 0
          ? FloatingActionButton.extended(
              onPressed: _submitPlace,
              icon: const Icon(Icons.add_location_alt),
              label: const Text('Cadastrar lugar'),
            )
          : null,
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            BeerHero(
              tagline: 'Onde a cerveja está mais barata hoje?',
              actions: [
                if (_isAdmin)
                  TextButton.icon(
                    onPressed: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                          builder: (_) => AdminPage(user: widget.user!)),
                    ),
                    style: TextButton.styleFrom(
                      foregroundColor: Colors.white,
                      backgroundColor: Colors.white.withValues(alpha: 0.16),
                    ),
                    icon: const Icon(Icons.admin_panel_settings, size: 20),
                    label: const Text('Admin'),
                  ),
                if (widget.user == null)
                  TextButton.icon(
                    onPressed: () => Navigator.push(
                      context,
                      MaterialPageRoute(
                          builder: (_) => const SignInPage()),
                    ),
                    style: TextButton.styleFrom(
                      foregroundColor: Colors.white,
                      backgroundColor: Colors.white.withValues(alpha: 0.16),
                    ),
                    icon: const Icon(Icons.login, size: 20),
                    label: const Text('Entrar'),
                  )
                else
                IconButton(
                  icon: const Icon(Icons.logout),
                  tooltip: 'Sair',
                  style: IconButton.styleFrom(
                    foregroundColor: Colors.white,
                    backgroundColor: Colors.white.withValues(alpha: 0.16),
                  ),
                  onPressed: () => FirebaseAuth.instance.signOut(),
                ),
              ],
            ),
            PageColumn(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 20, 20, 96),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SegmentedButton<int>(
                      segments: const [
                        ButtonSegment(
                          value: 0,
                          icon: Icon(Icons.storefront_outlined),
                          label: Text('Lugares'),
                        ),
                        ButtonSegment(
                          value: 1,
                          icon: Icon(Icons.sports_bar_outlined),
                          label: Text('Cervejas'),
                        ),
                      ],
                      selected: {_tab},
                      onSelectionChanged: (selection) =>
                          setState(() => _tab = selection.first),
                    ),
                    const SizedBox(height: 20),
                    if (_tab == 1) ...[
                      const SectionTitle(
                        icon: Icons.sports_bar_outlined,
                        title: 'Ver cervejas',
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Toque numa cerveja para ver em que lugar ela '
                        'está mais barata e o gráfico de preços.',
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                      const SizedBox(height: 16),
                      BeerCatalogView(user: widget.user),
                    ] else ...[
                    _controls(context),
                    if (_message != null && _places.isNotEmpty) ...[
                      const SizedBox(height: 16),
                      InfoBanner(
                        message: _message!,
                        icon: Icons.location_off_outlined,
                      ),
                    ],
                    const SizedBox(height: 28),
                    SectionTitle(
                      icon: Icons.near_me_outlined,
                      title: _position == null ? 'Lugares' : 'Perto de você',
                      trailing: _loading || _places.isEmpty
                          ? null
                          : Chip(
                              label: Text(_places.length == 1
                                  ? '1 lugar'
                                  : '${_places.length} lugares'),
                              materialTapTargetSize:
                                  MaterialTapTargetSize.shrinkWrap,
                              visualDensity: VisualDensity.compact,
                            ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Toque num lugar para ver as cervejas de lá, '
                      'mais baratas primeiro.',
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 16),
                    if (_loading)
                      const LoadingState(
                        message: 'Procurando lugares perto de você...',
                      )
                    else if (_places.isEmpty)
                      Card(
                        child: EmptyState(
                          icon: Icons.storefront_outlined,
                          title: 'Nada por aqui ainda',
                          message: _message ??
                              'Nenhum lugar encontrado. Que tal cadastrar '
                                  'o primeiro?',
                          actionLabel: 'Cadastrar este lugar',
                          onAction: _submitPlace,
                          secondaryLabel: 'Tentar de novo',
                          onSecondary: _load,
                        ),
                      )
                    else
                      for (final place in _places) ...[
                        _placeCard(context, place),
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

  Widget _controls(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Num raio de até',
              style: Theme.of(context).textTheme.titleSmall,
            ),
            const SizedBox(height: 8),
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
            const SizedBox(height: 14),
            TextField(
              controller: _search,
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                labelText: 'Buscar lugar pelo nome',
                hintText: 'Ex.: mercado, bar, restaurante...',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: IconButton(
                  icon: const Icon(Icons.arrow_forward),
                  tooltip: 'Buscar',
                  onPressed: _manualSearch,
                ),
              ),
              onSubmitted: (_) => _manualSearch(),
            ),
            const SizedBox(height: 6),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: _load,
                icon: const Icon(Icons.my_location, size: 20),
                label: const Text('Usar minha localização'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _placeCard(BuildContext context, Place place) {
    final textTheme = Theme.of(context).textTheme;
    final distance = place.distanceKm;
    return Card(
      child: InkWell(
        onTap: () => _openPlace(place),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Container(
                width: 54,
                height: 54,
                decoration: const BoxDecoration(
                  shape: BoxShape.circle,
                  color: BeerColors.amberPale,
                ),
                child: Icon(
                  categoryIcon(place.category),
                  size: 27,
                  color: BeerColors.amber,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      place.name,
                      style: textTheme.titleMedium,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 6),
                    CategoryChip(category: place.category),
                    const SizedBox(height: 6),
                    _cheapestLine(context, place),
                  ],
                ),
              ),
              const SizedBox(width: 10),
              if (distance != null)
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      formatDistanceKm(distance),
                      style: textTheme.titleLarge
                          ?.copyWith(color: BeerColors.amber),
                    ),
                    Text('de você', style: textTheme.bodySmall),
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
  Widget _cheapestLine(BuildContext context, Place place) {
    final textTheme = Theme.of(context).textTheme;
    final cheapest = _cheapestByPlace[place.id];
    if (cheapest == null) {
      return Text(
        'Sem preços ainda',
        style: textTheme.bodySmall?.copyWith(color: BeerColors.muted),
      );
    }
    final beerName = _beerNames[cheapest.barcode];
    final validity = validityLabel(cheapest.validUntil);
    return Text(
      'Mais barata: ${beerName ?? 'cerveja'} '
      '${formatCents(cheapest.medianCents)}'
      '${validity == null ? '' : ' · $validity'}',
      style: textTheme.bodyMedium?.copyWith(
        color: cheapest.isExpired ? BeerColors.muted : BeerColors.success,
        fontWeight: FontWeight.w600,
      ),
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
    );
  }
}
