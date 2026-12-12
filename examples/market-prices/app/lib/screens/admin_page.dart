import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../services.dart';
import '../theme.dart';
import '../widgets.dart';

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
    } catch (_) {
      _error = 'Não foi possível carregar os dados de admin. '
          'Esta área é só para admins; confira sua conexão e tente de novo.';
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _run(Future<void> Function() action) async {
    try {
      await action();
      await _load();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Não deu certo agora. Tente de novo em instantes.'),
        ));
      }
    }
  }

  void _decide(Place place, String status) {
    _run(() => _service.setPlaceStatus(place.id, status, widget.user.uid));
  }

  Future<void> _confirmDelete(Beer beer) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(24)),
        ),
        icon: const Icon(Icons.delete_outline, color: Color(0xFFB3261E)),
        title: const Text('Excluir do catálogo?'),
        content: Text(
          '"${beer.label}" sai do catálogo e não poderá mais ser '
          'escaneada. Os preços já registrados continuam guardados.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFFB3261E),
            ),
            child: const Text('Excluir'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await _run(() => _service.deleteBeer(beer.barcode));
    }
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
    final imageUrl = TextEditingController(text: beer?.imageUrl ?? '');
    var container = beer?.container ?? 'can';
    final saved = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(24)),
        ),
        title: Text(
            beer == null ? 'Adicionar cerveja ao catálogo' : 'Editar cerveja'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: barcode,
                enabled: beer == null,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Código de barras (EAN)',
                  prefixIcon: Icon(Icons.barcode_reader),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: name,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                  labelText: 'Nome',
                  hintText: 'Ex.: Heineken Long Neck',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: brand,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(labelText: 'Marca'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: style,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                  labelText: 'Estilo',
                  hintText: 'Ex.: Pilsen',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: volume,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Volume (ml)',
                  hintText: 'Ex.: 350',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: imageUrl,
                keyboardType: TextInputType.url,
                decoration: const InputDecoration(
                  labelText: 'Foto da cerveja (URL da imagem, opcional)',
                  hintText: 'https://...',
                  prefixIcon: Icon(Icons.image_outlined),
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: container,
                decoration: const InputDecoration(labelText: 'Embalagem'),
                items: const [
                  DropdownMenuItem(value: 'can', child: Text('Lata')),
                  DropdownMenuItem(value: 'bottle', child: Text('Garrafa')),
                  DropdownMenuItem(
                      value: 'longneck', child: Text('Long neck')),
                  DropdownMenuItem(value: 'draft', child: Text('Chope')),
                  DropdownMenuItem(value: 'other', child: Text('Outro')),
                ],
                onChanged: (value) => container = value ?? 'other',
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Cancelar')),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Salvar'),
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
        content: Text(
            'Código de barras, nome e um volume positivo são obrigatórios.'),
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
          imageUrl: imageUrl.text,
        ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: beerAppBar(context, 'Área do admin'),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _editBeer(),
        icon: const Icon(Icons.add),
        label: const Text('Adicionar cerveja'),
      ),
      body: _loading
          ? const Center(
              child: LoadingState(message: 'Carregando a fila do admin...'),
            )
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                children: [
                  PageColumn(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 12, 20, 96),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (_error != null) ...[
                            InfoBanner(
                              message: _error!,
                              icon: Icons.cloud_off_outlined,
                              isError: true,
                              actionLabel: 'Tentar de novo',
                              onAction: _load,
                            ),
                            const SizedBox(height: 20),
                          ],
                          SectionTitle(
                            icon: Icons.hourglass_top,
                            title: 'Lugares pendentes',
                            trailing: _countChip(_places.length),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Lugares cadastrados pela comunidade, '
                            'esperando sua aprovação.',
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          const SizedBox(height: 14),
                          if (_places.isEmpty)
                            const Card(
                              child: EmptyState(
                                icon: Icons.check_circle_outline,
                                title: 'Tudo em dia!',
                                message: 'Nenhum lugar esperando aprovação. '
                                    'Hora de tomar uma gelada.',
                              ),
                            )
                          else
                            for (final place in _places) ...[
                              _pendingCard(context, place),
                              const SizedBox(height: 12),
                            ],
                          const SizedBox(height: 28),
                          SectionTitle(
                            icon: Icons.sports_bar_outlined,
                            title: 'Catálogo de cervejas',
                            trailing: _countChip(_beers.length),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Só cervejas do catálogo podem ser escaneadas '
                            'e ter preço registrado.',
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          const SizedBox(height: 14),
                          if (_beers.isEmpty)
                            Card(
                              child: EmptyState(
                                icon: Icons.sports_bar_outlined,
                                title: 'Catálogo vazio',
                                message: 'Adicione a primeira cerveja ou '
                                    'carregue o catálogo inicial '
                                    '(veja seed/README.md).',
                                actionLabel: 'Adicionar cerveja',
                                actionIcon: Icons.add,
                                onAction: () => _editBeer(),
                              ),
                            )
                          else
                            for (final beer in _beers) ...[
                              _beerCard(context, beer),
                              const SizedBox(height: 10),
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

  Widget _countChip(int count) {
    return Chip(
      label: Text(count.toString()),
      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
      visualDensity: VisualDensity.compact,
    );
  }

  Widget _pendingCard(BuildContext context, Place place) {
    final textTheme = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    color: BeerColors.amberPale,
                  ),
                  child: Icon(
                    categoryIcon(place.category),
                    size: 24,
                    color: BeerColors.amber,
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(place.name, style: textTheme.titleMedium),
                      const SizedBox(height: 6),
                      CategoryChip(category: place.category),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          const Icon(Icons.place_outlined,
                              size: 16, color: BeerColors.muted),
                          const SizedBox(width: 4),
                          Expanded(
                            child: Text(
                              '${place.lat.toStringAsFixed(5)}, '
                              '${place.lng.toStringAsFixed(5)}',
                              style: textTheme.bodySmall,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () => _decide(place, 'approved'),
                    style: FilledButton.styleFrom(
                      backgroundColor: BeerColors.success,
                    ),
                    icon: const Icon(Icons.check),
                    label: const Text('Aprovar'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _decide(place, 'rejected'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: const Color(0xFFB3261E),
                      side: const BorderSide(
                        color: Color(0xFFB3261E),
                        width: 1.4,
                      ),
                    ),
                    icon: const Icon(Icons.close),
                    label: const Text('Rejeitar'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _beerCard(BuildContext context, Beer beer) {
    final textTheme = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 8, 12),
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                color: BeerColors.amberPale,
              ),
              child: const Icon(
                Icons.sports_bar,
                size: 24,
                color: BeerColors.amber,
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    beer.label,
                    style: textTheme.titleMedium,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 3),
                  Text(
                    '${beer.brand} · ${beer.style} · ${beer.barcode}',
                    style: textTheme.bodySmall,
                  ),
                ],
              ),
            ),
            IconButton(
              icon: const Icon(Icons.edit_outlined),
              tooltip: 'Editar ${beer.name}',
              onPressed: () => _editBeer(beer),
            ),
            IconButton(
              icon: const Icon(Icons.delete_outline),
              tooltip: 'Excluir ${beer.name}',
              color: const Color(0xFFB3261E),
              onPressed: () => _confirmDelete(beer),
            ),
          ],
        ),
      ),
    );
  }
}
