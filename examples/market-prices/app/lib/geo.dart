import 'dart:math' as math;

/// Pure-Dart geo helpers: geohash encoding, radius query bounds and
/// haversine distance. No Flutter or Firebase imports, so this is unit
/// testable with plain `flutter test` (or `dart test`).

const String _base32 = '0123456789bcdefghjkmnpqrstuvwxyz';

/// Encodes [lat]/[lng] as a geohash of [precision] characters (default 9,
/// roughly a 5 m cell; we store 9 and query by prefix).
String geohashEncode(double lat, double lng, {int precision = 9}) {
  var latMin = -90.0, latMax = 90.0;
  var lngMin = -180.0, lngMax = 180.0;
  final buffer = StringBuffer();
  var bit = 0, ch = 0, even = true;
  while (buffer.length < precision) {
    if (even) {
      final mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        ch |= 1 << (4 - bit);
        lngMin = mid;
      } else {
        lngMax = mid;
      }
    } else {
      final mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch |= 1 << (4 - bit);
        latMin = mid;
      } else {
        latMax = mid;
      }
    }
    even = !even;
    if (bit < 4) {
      bit++;
    } else {
      buffer.write(_base32[ch]);
      bit = 0;
      ch = 0;
    }
  }
  return buffer.toString();
}

/// Decodes a geohash to its cell bounding box:
/// (latMin, latMax, lngMin, lngMax).
(double, double, double, double) geohashCellBounds(String hash) {
  var latMin = -90.0, latMax = 90.0;
  var lngMin = -180.0, lngMax = 180.0;
  var even = true;
  for (final char in hash.split('')) {
    final value = _base32.indexOf(char);
    if (value < 0) throw ArgumentError('Invalid geohash character: $char');
    for (var mask = 16; mask > 0; mask >>= 1) {
      if (even) {
        final mid = (lngMin + lngMax) / 2;
        if (value & mask != 0) {
          lngMin = mid;
        } else {
          lngMax = mid;
        }
      } else {
        final mid = (latMin + latMax) / 2;
        if (value & mask != 0) {
          latMin = mid;
        } else {
          latMax = mid;
        }
      }
      even = !even;
    }
  }
  return (latMin, latMax, lngMin, lngMax);
}

/// Geohash prefix length whose cells, with one ring of neighbours, cover a
/// circle of [radiusKm]. Approximate by design: results are always filtered
/// by exact haversine distance afterwards.
int geohashPrecisionForRadius(double radiusKm) {
  if (radiusKm <= 1) return 6; // cells ~1.2 x 0.6 km
  if (radiusKm <= 5) return 5; // cells ~4.9 x 4.9 km
  if (radiusKm <= 20) return 4; // cells ~39 x 20 km
  return 3;
}

/// Firestore range bounds ([start, end] geohash prefixes) covering the
/// centre cell plus its 8 neighbours at the precision for [radiusKm].
/// Query each bound with `geohash >= start && geohash <= end`, merge, then
/// filter by [haversineKm].
List<(String, String)> geohashQueryBounds(
    double lat, double lng, double radiusKm) {
  final precision = geohashPrecisionForRadius(radiusKm);
  final centre = geohashEncode(lat, lng, precision: precision);
  final (latMin, latMax, lngMin, lngMax) = geohashCellBounds(centre);
  final latStep = latMax - latMin;
  final lngStep = lngMax - lngMin;
  final centreLat = (latMin + latMax) / 2;
  final centreLng = (lngMin + lngMax) / 2;

  final prefixes = <String>{};
  for (final dLat in [-latStep, 0.0, latStep]) {
    for (final dLng in [-lngStep, 0.0, lngStep]) {
      final nLat = (centreLat + dLat).clamp(-90.0, 90.0).toDouble();
      var nLng = centreLng + dLng;
      if (nLng > 180) nLng -= 360;
      if (nLng < -180) nLng += 360;
      prefixes.add(geohashEncode(nLat, nLng, precision: precision));
    }
  }
  // '~' sorts after every base32 character, so prefix..prefix~ is the range
  // of all longer geohashes starting with the prefix.
  return prefixes.map((p) => (p, '$p~')).toList();
}

/// Great-circle distance in kilometres.
double haversineKm(double lat1, double lng1, double lat2, double lng2) {
  const earthRadiusKm = 6371.0;
  final dLat = _toRad(lat2 - lat1);
  final dLng = _toRad(lng2 - lng1);
  final a = math.sin(dLat / 2) * math.sin(dLat / 2) +
      math.cos(_toRad(lat1)) *
          math.cos(_toRad(lat2)) *
          math.sin(dLng / 2) *
          math.sin(dLng / 2);
  return earthRadiusKm * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
}

double _toRad(double degrees) => degrees * math.pi / 180;
