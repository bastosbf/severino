import 'package:cloud_firestore/cloud_firestore.dart';

import 'geo.dart';
import 'stats.dart';

/// Firestore access for Market Prices. All queries are bounded (limit()) —
/// Firestore meters reads per document and this app lives on the free
/// Spark plan. Security rules, not this code, are the authorization layer.

class Market {
  const Market({
    required this.id,
    required this.name,
    required this.lat,
    required this.lng,
    required this.status,
    this.distanceKm,
  });

  final String id;
  final String name;
  final double lat;
  final double lng;
  final String status; // pending | approved | rejected

  /// Set when the market came from a nearby search.
  final double? distanceKm;

  factory Market.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final data = doc.data() ?? {};
    return Market(
      id: doc.id,
      name: (data['name'] as String?) ?? '',
      lat: (data['lat'] as num?)?.toDouble() ?? 0,
      lng: (data['lng'] as num?)?.toDouble() ?? 0,
      status: (data['status'] as String?) ?? 'pending',
    );
  }

  Market withDistance(double km) => Market(
        id: id,
        name: name,
        lat: lat,
        lng: lng,
        status: status,
        distanceKm: km,
      );
}

class Product {
  const Product({
    required this.barcode,
    required this.name,
    required this.brand,
    required this.status,
  });

  final String barcode;
  final String name;
  final String brand;
  final String status;

  factory Product.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final data = doc.data() ?? {};
    return Product(
      barcode: doc.id,
      name: (data['name'] as String?) ?? '',
      brand: (data['brand'] as String?) ?? '',
      status: (data['status'] as String?) ?? 'pending',
    );
  }
}

/// One chart point: the median price of one day in one market.
class DailyPrice {
  const DailyPrice({
    required this.dateKey,
    required this.medianCents,
    required this.recordCount,
  });

  final String dateKey;
  final int medianCents;
  final int recordCount;
}

/// Current price of a product in one market (latest day's median).
class LatestPrice {
  const LatestPrice({
    required this.marketId,
    required this.medianCents,
    required this.dateKey,
    required this.recordCount,
  });

  final String marketId;
  final int medianCents;
  final String dateKey;
  final int recordCount;
}

class MarketPricesService {
  MarketPricesService([FirebaseFirestore? firestore])
      : _db = firestore ?? FirebaseFirestore.instance;

  final FirebaseFirestore _db;

  CollectionReference<Map<String, dynamic>> get _markets =>
      _db.collection('markets');
  CollectionReference<Map<String, dynamic>> get _products =>
      _db.collection('products');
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

  /// Approved markets within [radiusKm] of a point, nearest first.
  /// Geohash range queries find candidates; exact distance filters them.
  Future<List<Market>> nearbyMarkets(
      double lat, double lng, double radiusKm) async {
    final found = <String, Market>{};
    for (final (start, end) in geohashQueryBounds(lat, lng, radiusKm)) {
      final snap = await _markets
          .where('status', isEqualTo: 'approved')
          .where('geohash', isGreaterThanOrEqualTo: start)
          .where('geohash', isLessThanOrEqualTo: end)
          .limit(50)
          .get();
      for (final doc in snap.docs) {
        found[doc.id] = Market.fromDoc(doc);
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
  /// page of approved markets and filter by name on the client. Fine while
  /// the market count is small; revisit with a search index later.
  Future<List<Market>> searchMarketsByName(String query) async {
    final snap = await _markets
        .where('status', isEqualTo: 'approved')
        .limit(100)
        .get();
    final q = query.trim().toLowerCase();
    return snap.docs
        .map(Market.fromDoc)
        .where((m) => q.isEmpty || m.name.toLowerCase().contains(q))
        .toList()
      ..sort((a, b) => a.name.compareTo(b.name));
  }

  /// Submits a market at the shopper's current GPS point. It stays pending
  /// (invisible to other shoppers) until an admin approves it.
  Future<void> submitMarket({
    required String name,
    required double lat,
    required double lng,
    required String uid,
  }) {
    return _markets.add({
      'name': name.trim(),
      'lat': lat,
      'lng': lng,
      'geohash': geohashEncode(lat, lng),
      'status': 'pending',
      'submittedBy': uid,
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  Future<Product?> productByBarcode(String barcode) async {
    final doc = await _products.doc(barcode).get();
    return doc.exists ? Product.fromDoc(doc) : null;
  }

  /// Submits an unknown product for approval. The barcode is the document
  /// id, so the same product can never be registered twice.
  Future<void> submitProduct({
    required String barcode,
    required String name,
    required String brand,
    required String uid,
  }) {
    return _products.doc(barcode).set({
      'name': name.trim(),
      'brand': brand.trim(),
      'status': 'pending',
      'submittedBy': uid,
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  /// Records one shelf price, then refreshes the denormalized daily and
  /// latest median documents. Multiple records per day are expected; the
  /// median absorbs typos. See ARCHITECTURE.md for the client-computed
  /// median trade-off (no Cloud Functions on the free plan).
  Future<void> recordPrice({
    required String barcode,
    required String marketId,
    required int priceCents,
    required String uid,
    DateTime? now,
  }) async {
    final day = dateKey(now ?? DateTime.now());
    await _prices.add({
      'barcode': barcode,
      'marketId': marketId,
      'priceCents': priceCents,
      'currency': 'BRL',
      'userId': uid,
      'dateKey': day,
      'createdAt': FieldValue.serverTimestamp(),
    });

    final daySnap = await _prices
        .where('barcode', isEqualTo: barcode)
        .where('marketId', isEqualTo: marketId)
        .where('dateKey', isEqualTo: day)
        .limit(200)
        .get();
    final cents = daySnap.docs
        .map((d) => (d.data()['priceCents'] as num).toInt())
        .toList();
    final median = medianCents(cents);

    await _dailyPrices.doc('${barcode}_${marketId}_$day').set({
      'barcode': barcode,
      'marketId': marketId,
      'dateKey': day,
      'medianCents': median,
      'recordCount': cents.length,
      'updatedAt': FieldValue.serverTimestamp(),
    });

    final latestRef = _latestPrices.doc('${barcode}_$marketId');
    final latest = await latestRef.get();
    final latestDay = latest.data()?['dateKey'] as String?;
    if (latestDay == null || day.compareTo(latestDay) >= 0) {
      await latestRef.set({
        'barcode': barcode,
        'marketId': marketId,
        'dateKey': day,
        'medianCents': median,
        'recordCount': cents.length,
        'updatedAt': FieldValue.serverTimestamp(),
      });
    }
  }

  /// Current price of a product across markets (latest day's median each).
  Future<List<LatestPrice>> latestPricesFor(String barcode) async {
    final snap = await _latestPrices
        .where('barcode', isEqualTo: barcode)
        .limit(50)
        .get();
    return snap.docs.map((doc) {
      final data = doc.data();
      return LatestPrice(
        marketId: (data['marketId'] as String?) ?? '',
        medianCents: (data['medianCents'] as num?)?.toInt() ?? 0,
        dateKey: (data['dateKey'] as String?) ?? '',
        recordCount: (data['recordCount'] as num?)?.toInt() ?? 0,
      );
    }).toList()
      ..sort((a, b) => a.medianCents.compareTo(b.medianCents));
  }

  /// Price history for the chart: one point per day, oldest first.
  Future<List<DailyPrice>> priceHistory(String barcode, String marketId,
      {int maxDays = 90}) async {
    final snap = await _dailyPrices
        .where('barcode', isEqualTo: barcode)
        .where('marketId', isEqualTo: marketId)
        .orderBy('dateKey', descending: true)
        .limit(maxDays)
        .get();
    return snap.docs.reversed.map((doc) {
      final data = doc.data();
      return DailyPrice(
        dateKey: (data['dateKey'] as String?) ?? '',
        medianCents: (data['medianCents'] as num?)?.toInt() ?? 0,
        recordCount: (data['recordCount'] as num?)?.toInt() ?? 0,
      );
    }).toList();
  }

  // --- Admin ---------------------------------------------------------------

  Future<List<Market>> pendingMarkets() async {
    final snap = await _markets
        .where('status', isEqualTo: 'pending')
        .orderBy('createdAt')
        .limit(50)
        .get();
    return snap.docs.map(Market.fromDoc).toList();
  }

  Future<List<Product>> pendingProducts() async {
    final snap = await _products
        .where('status', isEqualTo: 'pending')
        .orderBy('createdAt')
        .limit(50)
        .get();
    return snap.docs.map(Product.fromDoc).toList();
  }

  /// Admin-only by security rules; a shopper calling this gets denied.
  Future<void> setMarketStatus(String marketId, String status, String uid) {
    return _markets.doc(marketId).update({
      'status': status,
      'approvedBy': uid,
    });
  }

  Future<void> setProductStatus(String barcode, String status, String uid) {
    return _products.doc(barcode).update({
      'status': status,
      'approvedBy': uid,
    });
  }
}
