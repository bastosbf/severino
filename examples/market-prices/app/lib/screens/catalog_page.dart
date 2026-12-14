import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../catalog_sort.dart';
import '../services.dart';
import '../stats.dart';
import '../theme.dart';
import '../widgets.dart';
import 'beer_page.dart';

/// Sort selector for the catalog: "Mais recentes" (default), "Menor
/// preço" or "Nome (A–Z)".
class BeerSortSelector extends StatelessWidget {
  const BeerSortSelector({
    super.key,
    required this.value,
    required this.onChanged,
  });

  final BeerSort value;
  final ValueChanged<BeerSort> onChanged;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Text(
          'Ordenar:',
          style: Theme.of(context).textTheme.labelLarge,
        ),
        for (final sort in BeerSort.values)
          ChoiceChip(
            label: Text(sort.label),
            selected: value == sort,
            onSelected: (_) => onChanged(sort),
          ),
      ],
    );
  }
}

/// Catalog browsing: every pre-registered beer, with the cheapest known
/// price. Tapping a beer opens its comparison (cheapest place, prices per
/// place, history chart) without needing a place or a barcode scan first.
class BeerCatalogView extends StatefulWidget {
  const BeerCatalogView({super.key, this.user});

  final User? user;

  @override
  State<BeerCatalogView> createState() => _BeerCatalogViewState();
}

class _BeerCatalogViewState extends State<BeerCatalogView> {
  final _service = BeerPricesService();
  final _search = TextEditingController();

  bool _loading = true;
  String? _error;
  List<Beer> _beers = [];
  Map<String, BeerPriceSummary> _summaries = {};
  Map<String, String> _cheapestPlaceNames = {};

  /// Default: freshest prices first, cheapest first within the day, so
  /// the cheapest recent beer is right at the top.
  BeerSort _sort = BeerSort.recent;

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
      _beers = await _service.catalog();
      _summaries = await _service.priceSummaryByBeer();
      final names = <String, String>{};
      for (final summary in _summaries.values) {
        final price = summary.cheapest;
        if (names.containsKey(price.placeId)) continue;
        final place = await _service.placeById(price.placeId);
        if (place != null) names[place.id] = place.name;
      }
      _cheapestPlaceNames = names;
    } catch (_) {
      _error = 'Não foi possível carregar as cervejas. '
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

  void _openBeer(Beer beer) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => BeerPage(user: widget.user, barcode: beer.barcode),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const LoadingState(message: 'Carregando as cervejas...');
    }
    if (_error != null) {
      return Card(
        child: EmptyState(
          icon: Icons.cloud_off_outlined,
          title: 'Ops, algo deu errado',
          message: _error!,
          actionLabel: 'Tentar de novo',
          actionIcon: Icons.refresh,
          onAction: _load,
        ),
      );
    }
    if (_beers.isEmpty) {
      return const Card(
        child: EmptyState(
          icon: Icons.sports_bar_outlined,
          title: 'Nenhuma cerveja no catálogo ainda',
          message: 'As cervejas são pré-cadastradas pelos admins. '
              'Assim que a primeira entrar, ela aparece aqui com '
              'o menor preço e o gráfico de histórico.',
        ),
      );
    }
    final visible = _visible;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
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
        if (visible.isEmpty)
          Card(
            child: EmptyState(
              icon: Icons.search_off,
              title: 'Nenhuma cerveja com esse nome',
              message: 'Confira a grafia ou limpe a busca para ver '
                  'o catálogo inteiro.',
              actionLabel: 'Limpar busca',
              actionIcon: Icons.clear,
              onAction: () => setState(_search.clear),
            ),
          )
        else
          for (final beer in visible) ...[
            _beerCard(context, beer),
            const SizedBox(height: 12),
          ],
      ],
    );
  }

  Widget _beerCard(BuildContext context, Beer beer) {
    final textTheme = Theme.of(context).textTheme;
    final cheapest = _summaries[beer.barcode]?.cheapest;
    final cheapestPlace =
        cheapest == null ? null : _cheapestPlaceNames[cheapest.placeId];
    return Card(
      child: InkWell(
        onTap: () => _openBeer(beer),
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
                    const SizedBox(height: 6),
                    if (cheapest == null)
                      Text(
                        'Sem preço registrado ainda',
                        style: textTheme.bodySmall
                            ?.copyWith(color: BeerColors.muted),
                      )
                    else
                      Text(
                        '${cheapestPlace == null ? 'Mais barato: '
                                '${formatCents(cheapest.medianCents)}' : 'Mais barato: '
                                '${formatCents(cheapest.medianCents)} '
                                'em $cheapestPlace'}'
                        '${validityLabel(cheapest.validUntil) == null ? '' : ' · ${validityLabel(cheapest.validUntil)}'}',
                        style: textTheme.bodyMedium?.copyWith(
                          color: cheapest.isExpired
                              ? BeerColors.muted
                              : BeerColors.success,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: 10),
              if (cheapest != null)
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      formatCents(cheapest.medianCents),
                      style: textTheme.titleLarge?.copyWith(
                        color: cheapest.isExpired
                            ? BeerColors.muted
                            : BeerColors.success,
                      ),
                    ),
                    Text(
                      cheapest.isExpired ? 'oferta vencida' : 'menor preço',
                      style: textTheme.bodySmall?.copyWith(
                        color: cheapest.isExpired ? BeerColors.muted : null,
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
