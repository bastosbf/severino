import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:beer_prices/catalog_sort.dart';
import 'package:beer_prices/screens/catalog_page.dart';

class _Beer {
  const _Beer(this.name, {this.cents, this.dateKey, this.expired = false});

  final String name;
  final int? cents;
  final String? dateKey;
  final bool expired;
}

List<String> _names(List<_Beer> beers, BeerSort sort) => sortBeers(
      beers,
      sort: sort,
      nameOf: (beer) => beer.name,
      idOf: (beer) => beer.name,
      priceCentsOf: (beer) => beer.cents,
      latestDateKeyOf: (beer) => beer.dateKey,
      expiredOf: (beer) => beer.expired,
    ).map((beer) => beer.name).toList();

void main() {
  group('BeerSort labels', () {
    test('selector options in pt-BR, recent first (the default)', () {
      expect(BeerSort.values.first, BeerSort.recent);
      expect(BeerSort.recent.label, 'Mais recentes');
      expect(BeerSort.cheapest.label, 'Menor preço');
      expect(BeerSort.name.label, 'Nome (A–Z)');
    });
  });

  group('sortBeers recent (default)', () {
    test('newest day first, cheapest first within the day', () {
      final beers = [
        const _Beer('Cara de ontem', cents: 300, dateKey: '2026-12-13'),
        const _Beer('Cara de hoje', cents: 900, dateKey: '2026-12-14'),
        const _Beer('Barata de hoje', cents: 399, dateKey: '2026-12-14'),
        const _Beer('Barata antiga', cents: 199, dateKey: '2026-12-01'),
      ];
      expect(_names(beers, BeerSort.recent), [
        'Barata de hoje',
        'Cara de hoje',
        'Cara de ontem',
        'Barata antiga',
      ]);
    });

    test('expired sinks below valid offers from the same day', () {
      final beers = [
        const _Beer('Vencida barata',
            cents: 100, dateKey: '2026-12-14', expired: true),
        const _Beer('Válida', cents: 500, dateKey: '2026-12-14'),
      ];
      expect(_names(beers, BeerSort.recent), ['Válida', 'Vencida barata']);
    });

    test('no price goes last, alphabetical among themselves', () {
      final beers = [
        const _Beer('Zulu sem preço'),
        const _Beer('Com preço', cents: 999, dateKey: '2026-12-01'),
        const _Beer('Alfa sem preço'),
      ];
      expect(_names(beers, BeerSort.recent),
          ['Com preço', 'Alfa sem preço', 'Zulu sem preço']);
    });
  });

  group('sortBeers cheapest', () {
    test('price ascending, valid before expired, no price last', () {
      final beers = [
        const _Beer('Sem preço'),
        const _Beer('Vencida barata',
            cents: 100, dateKey: '2026-12-14', expired: true),
        const _Beer('Cara', cents: 900, dateKey: '2026-12-14'),
        const _Beer('Barata', cents: 399, dateKey: '2026-12-10'),
      ];
      expect(_names(beers, BeerSort.cheapest),
          ['Barata', 'Cara', 'Vencida barata', 'Sem preço']);
    });

    test('same price: most recently updated first', () {
      final beers = [
        const _Beer('Antiga', cents: 499, dateKey: '2026-12-01'),
        const _Beer('Nova', cents: 499, dateKey: '2026-12-14'),
      ];
      expect(_names(beers, BeerSort.cheapest), ['Nova', 'Antiga']);
    });
  });

  group('sortBeers name', () {
    test('alphabetical, case-insensitive, ignoring price', () {
      final beers = [
        const _Beer('brahma', cents: 100, dateKey: '2026-12-14'),
        const _Beer('Antarctica'),
        const _Beer('Corona', cents: 999, dateKey: '2026-12-14'),
      ];
      expect(
          _names(beers, BeerSort.name), ['Antarctica', 'brahma', 'Corona']);
    });
  });

  testWidgets('selector shows the three options, recent selected',
      (tester) async {
    BeerSort? picked;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: BeerSortSelector(
            value: BeerSort.recent,
            onChanged: (sort) => picked = sort,
          ),
        ),
      ),
    );
    expect(find.text('Ordenar:'), findsOneWidget);
    expect(find.text('Mais recentes'), findsOneWidget);
    expect(find.text('Menor preço'), findsOneWidget);
    expect(find.text('Nome (A–Z)'), findsOneWidget);
    final chips = tester
        .widgetList<ChoiceChip>(find.byType(ChoiceChip))
        .toList();
    expect(chips.map((chip) => chip.selected), [true, false, false]);

    await tester.tap(find.text('Menor preço'));
    expect(picked, BeerSort.cheapest);
  });

  test('does not mutate the input list', () {
    final beers = [
      const _Beer('B', cents: 200, dateKey: '2026-12-14'),
      const _Beer('A', cents: 100, dateKey: '2026-12-14'),
    ];
    _names(beers, BeerSort.cheapest);
    expect(beers.map((beer) => beer.name), ['B', 'A']);
  });
}
