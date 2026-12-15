import 'package:cloud_firestore/cloud_firestore.dart';

import 'geo.dart';
import 'stats.dart';

/// Firestore access for Beer Prices. All queries are bounded (limit()) —
/// Firestore meters reads per document and this app lives on the free
/// Spark plan. Security rules, not this code, are the authorization layer.

class Place {
  const Place({
    required this.id,
    required this.name,
    required this.category,
    required this.lat,
    required this.lng,
    required this.status,
    this.distanceKm,
  });

  final String id;
  final String name;

  /// bar | market | restaurant | other
  final String category;
  final double lat;
  final double lng;
  final String status; // pending | approved | rejected

  /// Set when the place came from a nearby search.
  final double? distanceKm;

  factory Place.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final data = doc.data() ?? {};
    return Place(
      id: doc.id,
      name: (data['name'] as String?) ?? '',
      category: (data['category'] as String?) ?? 'other',
      lat: (data['lat'] as num?)?.toDouble() ?? 0,
      lng: (data['lng'] as num?)?.toDouble() ?? 0,
      status: (data['status'] as String?) ?? 'pending',
    );
  }

  Place withDistance(double km) => Place(
        id: id,
        name: name,
        category: category,
        lat: lat,
        lng: lng,
        status: status,
        distanceKm: km,
      );
}

class Beer {
  const Beer({
    required this.barcode,
    required this.name,
    required this.brand,
    required this.style,
    required this.volumeMl,
    required this.container,
    this.imageUrl,
  });

  final String barcode;
  final String name;
  final String brand;
  final String style;
  final int volumeMl;

  /// can | bottle | longneck | draft | other
  final String container;

  /// Optional product photo (public URL, set by admins).
  final String? imageUrl;

  /// "Heineken Long Neck 330 ml" style label for lists.
  String get label => '$name · $volumeMl ml · ${containerLabel(container)}';

  factory Beer.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final data = doc.data() ?? {};
    return Beer(
      barcode: doc.id,
      name: (data['name'] as String?) ?? '',
      brand: (data['brand'] as String?) ?? '',
      style: (data['style'] as String?) ?? '',
      volumeMl: (data['volumeMl'] as num?)?.toInt() ?? 0,
      container: (data['container'] as String?) ?? 'other',
      imageUrl: (data['imageUrl'] as String?)?.trim().isEmpty ?? true
          ? null
          : (data['imageUrl'] as String).trim(),
    );
  }
}

/// One chart point: the median price of one day in one place.
class DailyPrice {
  const DailyPrice({
    required this.dateKey,
    required this.medianCents,
    required this.recordCount,
    this.validUntil,
  });

  final String dateKey;
  final int medianCents;
  final int recordCount;

  /// Flyer expiry (`YYYY-MM-DD`) when seeded from a market flyer;
  /// null for community-recorded prices (no expiry).
  final String? validUntil;

  bool get isExpired => isValidUntilExpired(validUntil);
}

/// Current price of a beer in one place (latest day's median).
class LatestPrice {
  const LatestPrice({
    this.barcode = '',
    required this.placeId,
    required this.medianCents,
    required this.dateKey,
    required this.recordCount,
    this.validUntil,
  });

  final String barcode;
  final String placeId;
  final int medianCents;
  final String dateKey;
  final int recordCount;

  /// Flyer expiry (`YYYY-MM-DD`) when seeded from a market flyer;
  /// null for community-recorded prices (no expiry).
  final String? validUntil;

  bool get isExpired => isValidUntilExpired(validUntil);
}

/// Catalog summary for one beer: its cheapest known current price and
/// the most recent day any place updated a price for it (`YYYY-MM-DD`).
/// The two can come from different places — recency is about the beer
/// being fresh in the catalog, not about the cheapest offer's age.
class BeerPriceSummary {
  const BeerPriceSummary({
    required this.cheapest,
    required this.latestDateKey,
  });

  final LatestPrice cheapest;
  final String latestDateKey;
}

/// Parses the optional `validUntil` field; empty/missing means no expiry.
String? _validUntilOf(Map<String, dynamic> data) {
  final value = (data['validUntil'] as String?)?.trim();
  return (value == null || value.isEmpty) ? null : value;
}


/// Picks the cheapest price per place: a valid offer always beats an
/// expired flyer price; within the same expiry status the cheaper wins.
/// Pure, so the places list ordering is unit-testable without Firestore.
Map<String, LatestPrice> cheapestPricePerPlace(Iterable<LatestPrice> prices) {
  final cheapest = <String, LatestPrice>{};
  for (final price in prices) {
    if (price.placeId.isEmpty || price.barcode.isEmpty) continue;
    final current = cheapest[price.placeId];
    if (current == null ||
        (current.isExpired && !price.isExpired) ||
        (current.isExpired == price.isExpired &&
            price.medianCents < current.medianCents)) {
      cheapest[price.placeId] = price;
    }
  }
  return cheapest;
}

/// Per-beer summaries scoped to one place (cheapest = that place's
/// price), keyed by barcode. Pure companion of
/// [BeerPricesService.priceSummaryForPlace].
Map<String, BeerPriceSummary> summariesForPlace(
    Iterable<LatestPrice> prices, String placeId) {
  return {
    for (final price in prices)
      if (price.placeId == placeId && price.barcode.isNotEmpty)
        price.barcode: BeerPriceSummary(
          cheapest: price,
          latestDateKey: price.dateKey,
        ),
  };
}

class BeerPricesService {
  BeerPricesService([FirebaseFirestore? firestore])
      : _db = firestore ?? FirebaseFirestore.instance;

  final FirebaseFirestore _db;

  CollectionReference<Map<String, dynamic>> get _places =>
      _db.collection('places');
  CollectionReference<Map<String, dynamic>> get _beers =>
      _db.collection('beers');
  CollectionReference<Map<String, dynamic>> get _prices =>
      _db.collection('prices');
  CollectionReference<Map<String, dynamic>> get _dailyPrices =>
      _db.collection('dailyPrices');
  CollectionReference<Map<String, dynamic>> get _latestPrices =>
      _db.collection('latestPrices');

  Future<bool> isAdmin(String uid) async {
    final doc = await _db.collection('admins').doc(uid).get();
    return doc.exists;
  }

  /// Approved places within [radiusKm] of a point, nearest first.
  /// Geohash range queries find candidates; exact distance filters them.
  Future<List<Place>> nearbyPlaces(
      double lat, double lng, double radiusKm) async {
    final found = <String, Place>{};
    for (final (start, end) in geohashQueryBounds(lat, lng, radiusKm)) {
      final snap = await _places
          .where('status', isEqualTo: 'approved')
          .where('geohash', isGreaterThanOrEqualTo: start)
          .where('geohash', isLessThanOrEqualTo: end)
          .limit(50)
          .get();
      for (final doc in snap.docs) {
        found[doc.id] = Place.fromDoc(doc);
      }
    }
    final nearby = found.values
        .map((m) => m.withDistance(haversineKm(lat, lng, m.lat, m.lng)))
        .where((m) => (m.distanceKm ?? double.infinity) <= radiusKm)
        .toList()
      ..sort((a, b) => (a.distanceKm ?? 0).compareTo(b.distanceKm ?? 0));
    return nearby;
  }

  /// Manual fallback when GPS is unavailable. MVP-simple: fetch a bounded
  /// page of approved places and filter by name on the client. Fine while
  /// the place count is small; revisit with a search index later.
  Future<List<Place>> searchPlacesByName(String query) async {
    final snap = await _places
        .where('status', isEqualTo: 'approved')
        .limit(100)
        .get();
    final q = query.trim().toLowerCase();
    return snap.docs
        .map(Place.fromDoc)
        .where((m) => q.isEmpty || m.name.toLowerCase().contains(q))
        .toList()
      ..sort((a, b) => a.name.compareTo(b.name));
  }

  Future<Place?> placeById(String id) async {
    final doc = await _places.doc(id).get();
    return doc.exists ? Place.fromDoc(doc) : null;
  }

  /// Submits a place (bar/market/restaurant/other) at the user's GPS point. It stays pending
  /// (invisible to other users) until an admin approves it.
  Future<void> submitPlace({
    required String name,
    required String category,
    required double lat,
    required double lng,
    required String uid,
  }) {
    return _places.add({
      'name': name.trim(),
      'category': category,
      'lat': lat,
      'lng': lng,
      'geohash': geohashEncode(lat, lng),
      'status': 'pending',
      'submittedBy': uid,
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  Future<Beer?> beerByBarcode(String barcode) async {
    final doc = await _beers.doc(barcode).get();
    return doc.exists ? Beer.fromDoc(doc) : null;
  }

  /// The pre-registered catalog, name order. Bounded; the catalog is
  /// curated by admins and expected to stay small in v1.
  Future<List<Beer>> catalog({int limit = 200}) async {
    final snap = await _beers.orderBy('name').limit(limit).get();
    return snap.docs.map(Beer.fromDoc).toList();
  }

  /// Admin-only by security rules: add or edit a catalog beer. The barcode
  /// is the document id, so the same beer can never be registered twice.
  Future<void> upsertBeer({
    required String barcode,
    required String name,
    required String brand,
    required String style,
    required int volumeMl,
    required String container,
    String? imageUrl,
  }) {
    return _beers.doc(barcode).set({
      'name': name.trim(),
      'brand': brand.trim(),
      'style': style.trim(),
      'volumeMl': volumeMl,
      'container': container,
      'imageUrl': (imageUrl ?? '').trim(),
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    }, SetOptions(merge: true));
  }

  /// Admin-only by security rules.
  Future<void> deleteBeer(String barcode) => _beers.doc(barcode).delete();

  /// Records one shelf price, then refreshes the denormalized daily and
  /// latest median documents. Multiple records per day are expected; the
  /// median absorbs typos. See ARCHITECTURE.md for the client-computed
  /// median trade-off (no Cloud Functions on the free plan).
  Future<void> recordPrice({
    required String barcode,
    required String placeId,
    required int priceCents,
    required String uid,
    DateTime? now,
  }) async {
    final day = dateKey(now ?? DateTime.now());
    await _prices.add({
      'barcode': barcode,
      'placeId': placeId,
      'priceCents': priceCents,
      'currency': 'BRL',
      'userId': uid,
      'dateKey': day,
      'createdAt': FieldValue.serverTimestamp(),
    });

    final daySnap = await _prices
        .where('barcode', isEqualTo: barcode)
        .where('placeId', isEqualTo: placeId)
        .where('dateKey', isEqualTo: day)
        .limit(200)
        .get();
    final cents = daySnap.docs
        .map((d) => (d.data()['priceCents'] as num).toInt())
        .toList();
    final median = medianCents(cents);
    // The user's own record has no expiry, but if flyer records fed this
    // day's median, keep the earliest flyer expiry on the denormalized
    // docs so an expired offer never poses as a fresh community price.
    final expiries = daySnap.docs
        .map((d) => _validUntilOf(d.data()))
        .whereType<String>()
        .toList()
      ..sort();
    final validUntil = expiries.isEmpty ? null : expiries.first;

    await _dailyPrices.doc('${barcode}_${placeId}_$day').set({
      'barcode': barcode,
      'placeId': placeId,
      'dateKey': day,
      'medianCents': median,
      'recordCount': cents.length,
      if (validUntil != null) 'validUntil': validUntil,
      'updatedAt': FieldValue.serverTimestamp(),
    });

    final latestRef = _latestPrices.doc('${barcode}_$placeId');
    final latest = await latestRef.get();
    final latestDay = latest.data()?['dateKey'] as String?;
    if (latestDay == null || day.compareTo(latestDay) >= 0) {
      await latestRef.set({
        'barcode': barcode,
        'placeId': placeId,
        'dateKey': day,
        'medianCents': median,
        'recordCount': cents.length,
        if (validUntil != null) 'validUntil': validUntil,
        'updatedAt': FieldValue.serverTimestamp(),
      });
    }
  }

  /// Current price of a beer across places (latest day's median each).
  Future<List<LatestPrice>> latestPricesFor(String barcode) async {
    final snap = await _latestPrices
        .where('barcode', isEqualTo: barcode)
        .limit(50)
        .get();
    return snap.docs.map((doc) {
      final data = doc.data();
      return LatestPrice(
        barcode: (data['barcode'] as String?) ?? '',
        placeId: (data['placeId'] as String?) ?? '',
        medianCents: (data['medianCents'] as num?)?.toInt() ?? 0,
        dateKey: (data['dateKey'] as String?) ?? '',
        recordCount: (data['recordCount'] as num?)?.toInt() ?? 0,
        validUntil: _validUntilOf(data),
      );
    }).toList()
      // Cheapest valid offer first; expired flyer prices sink to the
      // bottom (still shown, muted) so they never win "mais barato"
      // while a non-expired alternative exists.
      ..sort((a, b) {
        if (a.isExpired != b.isExpired) return a.isExpired ? 1 : -1;
        return a.medianCents.compareTo(b.medianCents);
      });
  }

  /// Cheapest known current price per beer plus the most recent
  /// price-update day across places, keyed by barcode. One bounded read
  /// of latestPrices so the catalog can show "a partir de R$ X" and sort
  /// by recency without a query per beer.
  Future<Map<String, BeerPriceSummary>> priceSummaryByBeer(
      {int limit = 500}) async {
    final snap = await _latestPrices.limit(limit).get();
    final cheapest = <String, LatestPrice>{};
    final latestDateKey = <String, String>{};
    for (final doc in snap.docs) {
      final data = doc.data();
      final barcode = (data['barcode'] as String?) ?? '';
      if (barcode.isEmpty) continue;
      final price = LatestPrice(
        barcode: barcode,
        placeId: (data['placeId'] as String?) ?? '',
        medianCents: (data['medianCents'] as num?)?.toInt() ?? 0,
        dateKey: (data['dateKey'] as String?) ?? '',
        recordCount: (data['recordCount'] as num?)?.toInt() ?? 0,
        validUntil: _validUntilOf(data),
      );
      if (price.dateKey.compareTo(latestDateKey[barcode] ?? '') > 0) {
        latestDateKey[barcode] = price.dateKey;
      }
      final current = cheapest[barcode];
      // A non-expired price always beats an expired flyer price; within
      // the same expiry status the cheaper one wins. If every price is
      // expired, the cheapest expired one is kept (shown with warning).
      if (current == null ||
          (current.isExpired && !price.isExpired) ||
          (current.isExpired == price.isExpired &&
              price.medianCents < current.medianCents)) {
        cheapest[barcode] = price;
      }
    }
    return {
      for (final entry in cheapest.entries)
        entry.key: BeerPriceSummary(
          cheapest: entry.value,
          latestDateKey: latestDateKey[entry.key] ?? entry.value.dateKey,
        ),
    };
  }


  /// Cheapest known beer per place, keyed by placeId, for the places
  /// list ("Mais barata: X R$ Y"). One bounded read of latestPrices.
  Future<Map<String, LatestPrice>> cheapestByPlace({int limit = 500}) async {
    final snap = await _latestPrices.limit(limit).get();
    return cheapestPricePerPlace(snap.docs.map((doc) {
      final data = doc.data();
      return LatestPrice(
        barcode: (data['barcode'] as String?) ?? '',
        placeId: (data['placeId'] as String?) ?? '',
        medianCents: (data['medianCents'] as num?)?.toInt() ?? 0,
        dateKey: (data['dateKey'] as String?) ?? '',
        recordCount: (data['recordCount'] as num?)?.toInt() ?? 0,
        validUntil: _validUntilOf(data),
      );
    }));
  }

  /// Price summaries for the beers sold at one place, keyed by barcode.
  Future<Map<String, BeerPriceSummary>> priceSummaryForPlace(
      String placeId) async {
    final snap = await _latestPrices
        .where('placeId', isEqualTo: placeId)
        .limit(500)
        .get();
    return summariesForPlace(
      snap.docs.map((doc) {
        final data = doc.data();
        return LatestPrice(
          barcode: (data['barcode'] as String?) ?? '',
          placeId: (data['placeId'] as String?) ?? '',
          medianCents: (data['medianCents'] as num?)?.toInt() ?? 0,
          dateKey: (data['dateKey'] as String?) ?? '',
          recordCount: (data['recordCount'] as num?)?.toInt() ?? 0,
          validUntil: _validUntilOf(data),
        );
      }),
      placeId,
    );
  }

  /// Price history for the chart: one point per day, oldest first.
  Future<List<DailyPrice>> priceHistory(String barcode, String placeId,
      {int maxDays = 90}) async {
    final snap = await _dailyPrices
        .where('barcode', isEqualTo: barcode)
        .where('placeId', isEqualTo: placeId)
        .orderBy('dateKey', descending: true)
        .limit(maxDays)
        .get();
    return snap.docs.reversed.map((doc) {
      final data = doc.data();
      return DailyPrice(
        dateKey: (data['dateKey'] as String?) ?? '',
        medianCents: (data['medianCents'] as num?)?.toInt() ?? 0,
        recordCount: (data['recordCount'] as num?)?.toInt() ?? 0,
        validUntil: _validUntilOf(data),
      );
    }).toList();
  }

  // --- Admin ---------------------------------------------------------------

  Future<List<Place>> pendingPlaces() async {
    final snap = await _places
        .where('status', isEqualTo: 'pending')
        .orderBy('createdAt')
        .limit(50)
        .get();
    return snap.docs.map(Place.fromDoc).toList();
  }


  /// Admin-only by security rules; a user calling this gets denied.
  Future<void> setPlaceStatus(String placeId, String status, String uid) {
    return _places.doc(placeId).update({
      'status': status,
      'approvedBy': uid,
    });
  }

}


/// pt-BR display label for a place category value.
String categoryLabel(String category) => switch (category) {
      'bar' => 'Bar',
      'market' => 'Mercado',
      'restaurant' => 'Restaurante',
      _ => 'Outro',
    };

/// pt-BR display label for a beer container value.
String containerLabel(String container) => switch (container) {
      'can' => 'Lata',
      'bottle' => 'Garrafa',
      'longneck' => 'Long neck',
      'draft' => 'Chope',
      _ => 'Outro',
    };
