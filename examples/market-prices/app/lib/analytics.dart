import 'dart:async';

import 'package:firebase_analytics/firebase_analytics.dart';

/// Intentional metrics at the product's critical points — not spam.
/// Screen views say someone arrived; these say whether the app works:
/// first value (place beers / comparison), key writes (price, place),
/// and the drop-off point (barcode outside the catalog).
///
/// Event names are snake_case and parameters carry no PII: categories
/// and counts only, never names, e-mails, uids, or free text.
class AppAnalytics {
  AppAnalytics._();

  static const placeBeersOpened = 'place_beers_opened';
  static const beerComparisonOpened = 'beer_comparison_opened';
  static const priceRegistered = 'price_registered';
  static const placeSubmitted = 'place_submitted';
  static const barcodeNotInCatalog = 'barcode_not_in_catalog';

  /// Test seam: when set, events go here instead of Firebase.
  static void Function(String name, Map<String, Object>? parameters)?
      debugLogger;

  /// Fire-and-forget and guarded: analytics must never break UX,
  /// block a journey, or surface an error to the user.
  static void log(String name, [Map<String, Object>? parameters]) {
    try {
      final logger = debugLogger;
      if (logger != null) {
        logger(name, parameters);
        return;
      }
      unawaited(
        FirebaseAnalytics.instance
            .logEvent(name: name, parameters: parameters)
            .catchError((_) {}),
      );
    } catch (_) {
      // Measurement is best-effort by design.
    }
  }
}
