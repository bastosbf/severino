import 'package:flutter_test/flutter_test.dart';
import 'package:beer_prices/services.dart';

LatestPrice _price({
  required String barcode,
  required String placeId,
  required int cents,
  String dateKey = '2026-12-15',
  String? validUntil,
}) =>
    LatestPrice(
      barcode: barcode,
      placeId: placeId,
      medianCents: cents,
      dateKey: dateKey,
      recordCount: 1,
      validUntil: validUntil,
    );

void main() {
  group('cheapestPricePerPlace', () {
    test('cheapest beer wins per place', () {
      final result = cheapestPricePerPlace([
        _price(barcode: 'a', placeId: 'p1', cents: 599),
        _price(barcode: 'b', placeId: 'p1', cents: 399),
        _price(barcode: 'c', placeId: 'p2', cents: 899),
      ]);
      expect(result['p1']?.barcode, 'b');
      expect(result['p1']?.medianCents, 399);
      expect(result['p2']?.barcode, 'c');
    });

    test('valid offer beats cheaper expired flyer price', () {
      final result = cheapestPricePerPlace([
        _price(
            barcode: 'vencida',
            placeId: 'p1',
            cents: 199,
            validUntil: '2020-01-01'),
        _price(barcode: 'valida', placeId: 'p1', cents: 499),
      ]);
      expect(result['p1']?.barcode, 'valida');
    });

    test('all expired: cheapest expired is kept', () {
      final result = cheapestPricePerPlace([
        _price(
            barcode: 'a',
            placeId: 'p1',
            cents: 499,
            validUntil: '2020-01-01'),
        _price(
            barcode: 'b',
            placeId: 'p1',
            cents: 299,
            validUntil: '2020-01-02'),
      ]);
      expect(result['p1']?.barcode, 'b');
    });

    test('place without prices is absent (sem preços ainda)', () {
      final result = cheapestPricePerPlace([
        _price(barcode: 'a', placeId: 'p1', cents: 399),
      ]);
      expect(result.containsKey('p2'), isFalse);
      expect(cheapestPricePerPlace(const []), isEmpty);
    });
  });

  group('summariesForPlace', () {
    test('only that place, keyed by barcode', () {
      final result = summariesForPlace([
        _price(barcode: 'a', placeId: 'p1', cents: 399),
        _price(barcode: 'b', placeId: 'p2', cents: 299),
        _price(barcode: 'c', placeId: 'p1', cents: 599),
      ], 'p1');
      expect(result.keys, containsAll(['a', 'c']));
      expect(result.containsKey('b'), isFalse);
      expect(result['a']?.cheapest.medianCents, 399);
      expect(result['a']?.latestDateKey, '2026-12-15');
    });
  });
}
