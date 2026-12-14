import 'package:flutter_test/flutter_test.dart';
import 'package:beer_prices/geo.dart';
import 'package:beer_prices/stats.dart';

void main() {
  group('geohashEncode', () {
    test('known coordinate encodes to the known geohash', () {
      // Reference value from the geohash spec examples.
      expect(geohashEncode(57.64911, 10.40744, precision: 11), 'u4pruydqqvj');
    });

    test('cell bounds contain the encoded point', () {
      const lat = -22.51;
      const lng = -43.18;
      final (latMin, latMax, lngMin, lngMax) =
          geohashCellBounds(geohashEncode(lat, lng, precision: 6));
      expect(lat, inInclusiveRange(latMin, latMax));
      expect(lng, inInclusiveRange(lngMin, lngMax));
    });

    test('nearby points share a geohash prefix', () {
      final a = geohashEncode(-22.5100, -43.1800, precision: 5);
      final b = geohashEncode(-22.5110, -43.1810, precision: 5);
      expect(a, b);
    });
  });

  group('geohashQueryBounds', () {
    test('returns up to 9 centre+neighbour bounds containing the point', () {
      final bounds = geohashQueryBounds(-22.51, -43.18, 5);
      expect(bounds.length, inInclusiveRange(1, 9));
      final own = geohashEncode(-22.51, -43.18);
      final covered =
          bounds.any((b) => own.compareTo(b.$1) >= 0 && own.compareTo(b.$2) <= 0);
      expect(covered, isTrue);
    });

    test('precision coarsens as radius grows', () {
      expect(geohashPrecisionForRadius(1),
          greaterThan(geohashPrecisionForRadius(5)));
      expect(geohashPrecisionForRadius(5),
          greaterThan(geohashPrecisionForRadius(10)));
    });
  });

  group('haversineKm', () {
    test('same point is zero', () {
      expect(haversineKm(-22.51, -43.18, -22.51, -43.18), 0);
    });

    test('one degree of latitude is about 111 km', () {
      expect(haversineKm(0, 0, 1, 0), closeTo(111.2, 0.5));
    });
  });

  group('medianCents', () {
    test('single value is its own median', () {
      expect(medianCents([2499]), 2499);
    });

    test('odd count takes the middle, unsorted input ok', () {
      expect(medianCents([300, 100, 200]), 200);
    });

    test('even count averages the two middle values', () {
      expect(medianCents([100, 201]), 151); // 150.5 rounds to 151
    });

    test('one typo does not move the median', () {
      expect(medianCents([2499, 2499, 24990]), 2499);
    });

    test('empty list throws', () {
      expect(() => medianCents([]), throwsArgumentError);
    });
  });

  group('dateKey and price parsing', () {
    test('dateKey formats YYYY-MM-DD with padding', () {
      expect(dateKey(DateTime(2026, 1, 5)), '2026-01-05');
    });

    test('parsePriceToCents accepts dot, comma and integers', () {
      expect(parsePriceToCents('12.99'), 1299);
      expect(parsePriceToCents('12,99'), 1299);
      expect(parsePriceToCents('7'), 700);
    });

    test('parsePriceToCents rejects junk and non-positive', () {
      expect(parsePriceToCents('abc'), isNull);
      expect(parsePriceToCents('0'), isNull);
      expect(parsePriceToCents('-3'), isNull);
    });

    test('formatCents renders BRL', () {
      expect(formatCents(1299), 'R\$ 12,99');
      expect(formatCents(700), 'R\$ 7,00');
    });
  });

  group('flyer validity', () {
    final now = DateTime(2026, 12, 12);
    test('no validUntil means community price, never expired', () {
      expect(isValidUntilExpired(null, now: now), isFalse);
      expect(validityLabel(null, now: now), isNull);
    });
    test('valid until today is still valid', () {
      expect(isValidUntilExpired('2026-12-12', now: now), isFalse);
      expect(validityLabel('2026-12-13', now: now), 'válido até 13/12');
    });
    test('before today is expired', () {
      expect(isValidUntilExpired('2026-12-11', now: now), isTrue);
      expect(validityLabel('2026-12-11', now: now),
          'oferta vencida (válido até 11/12)');
    });
  });
}
