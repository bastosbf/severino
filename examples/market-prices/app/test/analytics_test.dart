import 'package:beer_prices/analytics.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  tearDown(() => AppAnalytics.debugLogger = null);

  test('critical event names are the agreed snake_case set', () {
    expect(
      [
        AppAnalytics.placeBeersOpened,
        AppAnalytics.beerComparisonOpened,
        AppAnalytics.priceRegistered,
        AppAnalytics.placeSubmitted,
        AppAnalytics.barcodeNotInCatalog,
      ],
      [
        'place_beers_opened',
        'beer_comparison_opened',
        'price_registered',
        'place_submitted',
        'barcode_not_in_catalog',
      ],
    );
  });

  test('log forwards name and parameters to the logger', () {
    final events = <(String, Map<String, Object>?)>[];
    AppAnalytics.debugLogger = (name, params) => events.add((name, params));

    AppAnalytics.log(
        AppAnalytics.placeBeersOpened, {'category': 'market'});
    AppAnalytics.log(AppAnalytics.barcodeNotInCatalog);

    expect(events, [
      ('place_beers_opened', {'category': 'market'}),
      ('barcode_not_in_catalog', null),
    ]);
  });

  test('a throwing logger never breaks the caller', () {
    AppAnalytics.debugLogger = (_, __) => throw StateError('boom');
    expect(() => AppAnalytics.log(AppAnalytics.priceRegistered),
        returnsNormally);
  });
}
