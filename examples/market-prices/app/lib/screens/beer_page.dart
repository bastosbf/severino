import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../analytics.dart';
import '../services.dart';
import '../sign_in_page.dart';
import '../stats.dart';
import '../theme.dart';
import '../widgets.dart';
import 'price_chart.dart';

/// One catalog beer: cheapest place highlighted, current prices across
/// places, and the daily-median history chart (tap a place to see its
/// history). [place] is optional - opened from the catalog there is no
/// place context, so no record-price form; opened inside a place, the
/// form records there. Unknown barcodes show a not-in-catalog state;
/// beers are pre-registered by admins only.
class BeerPage extends StatefulWidget {
  const BeerPage({
    super.key,
    this.user,
    this.place,
    this.nearbyPlaces = const [],
    required this.barcode,
  });

  final User? user;

  /// Place the user is standing in, when opened from a place page.
  final Place? place;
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
  final _placeNames = <String, String>{};

  /// Place whose history the chart shows (defaults to the current place,
  /// or the cheapest place when browsing from the catalog).
  String? _historyPlaceId;
  bool _historyLoading = false;
  bool _comparisonLogged = false;
  bool _notInCatalogLogged = false;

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
      if (_beer == null && !_notInCatalogLogged) {
        _notInCatalogLogged = true;
        AppAnalytics.log(AppAnalytics.barcodeNotInCatalog);
      }
      if (_beer != null) {
        if (!_comparisonLogged) {
          _comparisonLogged = true;
          AppAnalytics.log(AppAnalytics.beerComparisonOpened,
              {'from_place': widget.place != null ? 1 : 0});
        }
        _latest = await _service.latestPricesFor(widget.barcode);
        for (final price in _latest) {
          if (_placeName(price.placeId) == 'Outro lugar') {
            final place = await _service.placeById(price.placeId);
            if (place != null) _placeNames[place.id] = place.name;
          }
        }
        _historyPlaceId ??= widget.place?.id ??
            (_latest.isEmpty ? null : _latest.first.placeId);
        _history = _historyPlaceId == null
            ? []
            : await _service.priceHistory(widget.barcode, _historyPlaceId!);
      }
    } catch (_) {
      _error = 'Não foi possível carregar esta cerveja. '
          'Confira sua conexão e tente de novo.';
    }
    if (mounted) setState(() => _loading = false);
  }

  String _placeName(String placeId) {
    for (final place in widget.nearbyPlaces) {
      if (place.id == placeId) return place.name;
    }
    if (placeId == widget.place?.id) return widget.place!.name;
    return _placeNames[placeId] ?? 'Outro lugar';
  }

  Future<void> _selectHistory(String placeId) async {
    if (placeId == _historyPlaceId || _historyLoading) return;
    setState(() {
      _historyPlaceId = placeId;
      _historyLoading = true;
    });
    try {
      _history = await _service.priceHistory(widget.barcode, placeId);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Não foi possível carregar o histórico desse lugar.'),
        ));
      }
    }
    if (mounted) setState(() => _historyLoading = false);
  }

  Future<void> _recordPrice() async {
    final place = widget.place;
    if (place == null) return;
    if (FirebaseAuth.instance.currentUser == null) {
      await promptSignIn(context);
      return;
    }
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
        placeId: place.id,
        priceCents: cents,
        uid: FirebaseAuth.instance.currentUser!.uid,
      );
      AppAnalytics.log(
          AppAnalytics.priceRegistered, {'category': place.category});
      _priceInput.clear();
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              'Preço registrado. Valeu por ajudar outros caçadores de cerveja!'),
        ));
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Não foi possível registrar agora. Tente de novo.'),
        ));
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final beer = _beer;
    return Scaffold(
      appBar: beerAppBar(context, beer?.name ?? 'Cerveja'),
      body: _loading
          ? const Center(
              child: LoadingState(message: 'Buscando os preços...'),
            )
          : ListView(
              children: [
                PageColumn(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(20, 12, 20, 40),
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
                          const SizedBox(height: 16),
                        ],
                        if (beer == null && _error == null)
                          ..._notInCatalog(context),
                        if (beer != null) ..._catalogBeer(context, beer),
                      ],
                    ),
                  ),
                ),
              ],
            ),
    );
  }

  List<Widget> _notInCatalog(BuildContext context) {
    return [
      Card(
        child: EmptyState(
          icon: Icons.search_off,
          title: 'Ainda não está no catálogo',
          message: 'As cervejas são pré-cadastradas pelos admins. '
              'Passe este código para um admin e ele adiciona para você:',
          actionLabel: 'Voltar e escanear outra',
          actionIcon: Icons.qr_code_scanner,
          onAction: () => Navigator.pop(context),
        ),
      ),
      const SizedBox(height: 16),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              const Icon(Icons.barcode_reader, color: BeerColors.amber),
              const SizedBox(width: 12),
              Expanded(
                child: SelectableText(
                  widget.barcode,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
            ],
          ),
        ),
      ),
    ];
  }

  List<Widget> _catalogBeer(BuildContext context, Beer beer) {
    // latestPricesFor returns cheapest valid first, expired flyer prices
    // last; so first is the highlight, or the cheapest expired offer
    // (shown with a vencida warning) when everything has expired.
    final cheapest = _latest.isEmpty ? null : _latest.first;
    return [
      _beerHeader(context, beer),
      const SizedBox(height: 20),
      if (cheapest != null) ...[
        _cheapestCard(context, cheapest),
        const SizedBox(height: 24),
      ],
      const SectionTitle(icon: Icons.sell_outlined, title: 'Preços atuais'),
      const SizedBox(height: 4),
      Text(
        'Mediana do dia mais recente em cada lugar, do mais barato '
        'para o mais caro.',
        style: Theme.of(context).textTheme.bodyMedium,
      ),
      const SizedBox(height: 14),
      if (_latest.isEmpty)
        Card(
          child: EmptyState(
            icon: Icons.sell_outlined,
            title: 'Nenhum preço ainda',
            message: widget.place == null
                ? 'Ninguém registrou esta cerveja ainda. '
                    'Entre num lugar e registre o primeiro preço!'
                : 'Ninguém registrou esta cerveja por aqui. '
                    'Seja o primeiro no formulário abaixo!',
          ),
        )
      else
        for (final price in _latest) ...[
          _priceCard(context, price, isCheapest: price == cheapest),
          const SizedBox(height: 10),
        ],
      const SizedBox(height: 14),
      if (_historyPlaceId != null) ...[
        SectionTitle(
          icon: Icons.show_chart,
          title: 'Histórico em ${_placeName(_historyPlaceId!)}',
        ),
        const SizedBox(height: 4),
        Text(
          'Um ponto por dia: a mediana dos preços registrados naquele dia. '
          'Toque num lugar acima para ver o histórico dele.',
          style: Theme.of(context).textTheme.bodyMedium,
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 16, 16, 12),
            child: _historyLoading
                ? const LoadingState(message: 'Carregando o histórico...')
                : PriceChart(points: _history),
          ),
        ),
        const SizedBox(height: 24),
      ],
      if (widget.place != null)
        StreamBuilder<User?>(
          stream: FirebaseAuth.instance.authStateChanges(),
          initialData: FirebaseAuth.instance.currentUser,
          builder: (context, snapshot) => snapshot.data == null
              ? _signInPromptCard(context)
              : _recordForm(context),
        )
      else
        _pickPlacePrompt(context),
    ];
  }

  Widget _beerHeader(BuildContext context, Beer beer) {
    final textTheme = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            BeerImage(imageUrl: beer.imageUrl, size: 88),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(beer.name, style: textTheme.headlineSmall),
                  const SizedBox(height: 3),
                  Text(
                    '${beer.brand} · ${beer.style}',
                    style: textTheme.bodyLarge,
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      Chip(
                        avatar: const Icon(Icons.local_drink_outlined,
                            size: 18),
                        label: Text(
                            '${beer.volumeMl} ml · '
                            '${containerLabel(beer.container)}'),
                        materialTapTargetSize:
                            MaterialTapTargetSize.shrinkWrap,
                        visualDensity: VisualDensity.compact,
                      ),
                      Chip(
                        avatar:
                            const Icon(Icons.barcode_reader, size: 18),
                        label: Text(widget.barcode),
                        materialTapTargetSize:
                            MaterialTapTargetSize.shrinkWrap,
                        visualDensity: VisualDensity.compact,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _cheapestCard(BuildContext context, LatestPrice cheapest) {
    final textTheme = Theme.of(context).textTheme;
    final isHere = cheapest.placeId == widget.place?.id;
    LatestPrice? here;
    for (final price in _latest) {
      if (price.placeId == widget.place?.id) here = price;
    }
    final saving =
        here == null ? 0 : here.medianCents - cheapest.medianCents;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: BeerColors.heroGradient,
        borderRadius: const BorderRadius.all(Radius.circular(20)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const InfoBadge(
                icon: Icons.emoji_events_outlined,
                label: 'Mais barato',
              ),
              const Spacer(),
              if (isHere)
                const InfoBadge(
                  icon: Icons.place,
                  label: 'É aqui!',
                  background: BeerColors.amberPale,
                  foreground: Color(0xFF5C3A08),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Semantics(
            label: 'Menor preço: ${formatCents(cheapest.medianCents)} '
                'em ${_placeName(cheapest.placeId)}',
            child: ExcludeSemantics(
              child: Text(
                formatCents(cheapest.medianCents),
                style: textTheme.displaySmall?.copyWith(
                  color: Colors.white,
                  fontSize: 44,
                ),
              ),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            isHere
                ? 'Mais barato: ${_placeName(cheapest.placeId)}, '
                    'onde você está. Pode pegar sem culpa!'
                : 'Mais barato: ${_placeName(cheapest.placeId)}'
                    '${saving > 0 ? ' — você economiza '
                        '${formatCents(saving)} em relação a '
                        '${widget.place!.name}.' : '.'}',
            style: textTheme.bodyLarge
                ?.copyWith(color: const Color(0xFFFFE9C7)),
          ),
          if (validityLabel(cheapest.validUntil) != null) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                Icon(
                  cheapest.isExpired
                      ? Icons.event_busy_outlined
                      : Icons.event_available_outlined,
                  size: 18,
                  color: const Color(0xFFFFE9C7),
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    cheapest.isExpired
                        ? 'Oferta vencida — ${validityLabel(cheapest.validUntil)}. '
                            'Confira o preço atual na loja.'
                        : 'Oferta de folheto, '
                            '${validityLabel(cheapest.validUntil)}.',
                    style: textTheme.bodyMedium
                        ?.copyWith(color: const Color(0xFFFFE9C7)),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _priceCard(
    BuildContext context,
    LatestPrice price, {
    required bool isCheapest,
  }) {
    final textTheme = Theme.of(context).textTheme;
    final isHere = price.placeId == widget.place?.id;
    final isSelected = price.placeId == _historyPlaceId;
    final expired = price.isExpired;
    final validity = validityLabel(price.validUntil);
    return Card(
      shape: RoundedRectangleBorder(
        borderRadius: const BorderRadius.all(Radius.circular(20)),
        side: BorderSide(
          color: isCheapest
              ? BeerColors.success
              : isSelected
                  ? BeerColors.amber
                  : BeerColors.outline,
          width: isCheapest || isSelected ? 2 : 1,
        ),
      ),
      child: InkWell(
        onTap: () => _selectHistory(price.placeId),
        child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: expired
                    ? const Color(0xFFF0E6D8)
                    : isCheapest
                        ? BeerColors.successPale
                        : const Color(0xFFFFF0D6),
              ),
              child: Icon(
                isHere ? Icons.place : Icons.storefront_outlined,
                size: 24,
                color: expired
                    ? BeerColors.muted
                    : isCheapest
                        ? BeerColors.success
                        : BeerColors.amber,
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _placeName(price.placeId),
                    style: textTheme.titleMedium?.copyWith(
                      color: expired ? BeerColors.muted : null,
                    ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 3),
                  Text(
                    '${formatDateKey(price.dateKey)} · '
                    '${price.recordCount} '
                    '${price.recordCount == 1 ? 'registro' : 'registros'} '
                    'naquele dia'
                    '${validity == null ? '' : ' · $validity'}',
                    style: textTheme.bodySmall?.copyWith(
                      color: expired ? BeerColors.muted : null,
                    ),
                  ),
                  if (isCheapest || isHere || expired) ...[
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        if (isCheapest)
                          const InfoBadge(
                            icon: Icons.savings_outlined,
                            label: 'Mais barato',
                          ),
                        if (isHere)
                          const InfoBadge(
                            icon: Icons.place,
                            label: 'Você está aqui',
                            background: BeerColors.amberPale,
                            foreground: Color(0xFF5C3A08),
                          ),
                        if (expired)
                          const InfoBadge(
                            icon: Icons.event_busy_outlined,
                            label: 'Oferta vencida',
                            background: Color(0xFFF0E6D8),
                            foreground: BeerColors.muted,
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  formatCents(price.medianCents),
                  style: textTheme.headlineSmall?.copyWith(
                    color: expired
                        ? BeerColors.muted
                        : isCheapest
                            ? BeerColors.success
                            : BeerColors.ink,
                  ),
                ),
                if (isSelected) ...[
                  const SizedBox(height: 4),
                  const InfoBadge(
                    icon: Icons.show_chart,
                    label: 'No gráfico',
                    background: BeerColors.amberPale,
                    foreground: Color(0xFF5C3A08),
                  ),
                ],
              ],
            ),
          ],
        ),
        ),
      ),
    );
  }

  Widget _signInPromptCard(BuildContext context) {
    return Card(
      child: EmptyState(
        icon: Icons.login,
        title: 'Entre para registrar preços',
        message: 'Navegar é livre, sem conta. Para registrar o preço '
            'que você viu na prateleira, entre rapidinho.',
        actionLabel: 'Entrar',
        actionIcon: Icons.login,
        onAction: () => promptSignIn(context),
      ),
    );
  }

  Widget _pickPlacePrompt(BuildContext context) {
    return Card(
      child: EmptyState(
        icon: Icons.storefront_outlined,
        title: 'Viu essa cerveja por aí?',
        message: 'Para registrar um preço, escolha primeiro o lugar '
            'onde você está, na aba Lugares.',
        actionLabel: 'Ver lugares',
        actionIcon: Icons.near_me_outlined,
        onAction: () => Navigator.pop(context),
      ),
    );
  }

  Widget _recordForm(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(Icons.edit_note, color: BeerColors.amber, size: 26),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Viu o preço na prateleira?',
                    style: textTheme.titleLarge,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Registre quanto está custando aqui em ${widget.place!.name} '
              'e ajude o próximo caçador de cerveja.',
              style: textTheme.bodyMedium,
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _priceInput,
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
              textInputAction: TextInputAction.done,
              style: textTheme.titleLarge,
              decoration: const InputDecoration(
                labelText: 'Preço na prateleira',
                hintText: '12,99',
                prefixText: 'R\$ ',
                helperText: 'Use vírgula para os centavos: 12,99.',
              ),
              onSubmitted: (_) => _busy ? null : _recordPrice(),
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _busy ? null : _recordPrice,
              icon: _busy
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.5,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.check),
              label: Text(_busy ? 'Registrando...' : 'Registrar preço'),
            ),
          ],
        ),
      ),
    );
  }
}
