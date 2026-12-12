// Pure-Dart helpers for prices and dates. Money is always integer cents.

/// Median of [values] (cents). For an even count, the average of the two
/// middle values, rounded to the nearest cent. Throws on an empty list:
/// a day with no records has no daily price, it is not zero.
int medianCents(List<int> values) {
  if (values.isEmpty) {
    throw ArgumentError('medianCents needs at least one value');
  }
  final sorted = [...values]..sort();
  final mid = sorted.length ~/ 2;
  if (sorted.length.isOdd) return sorted[mid];
  return ((sorted[mid - 1] + sorted[mid]) / 2).round();
}

/// Local calendar day key, `YYYY-MM-DD`. Price records group by the
/// user's local day, so this deliberately uses local time, not UTC.
String dateKey(DateTime dateTime) {
  final local = dateTime.toLocal();
  final y = local.year.toString().padLeft(4, '0');
  final m = local.month.toString().padLeft(2, '0');
  final d = local.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

/// Parses a user-typed price like `12.99`, `12,99` or `7` into cents.
/// Returns null when the input is not a positive amount.
int? parsePriceToCents(String input) {
  final normalized = input.trim().replaceAll(',', '.');
  final value = double.tryParse(normalized);
  if (value == null || value <= 0) return null;
  final cents = (value * 100).round();
  return cents > 0 ? cents : null;
}

/// Formats cents as `R$ 12,99` (BRL is the v1 currency).
String formatCents(int cents) {
  final reais = cents ~/ 100;
  final rest = (cents % 100).toString().padLeft(2, '0');
  return 'R\$ $reais,$rest';
}

/// True when a flyer price's [validUntil] (`YYYY-MM-DD`) is before today.
/// No [validUntil] means a community-recorded shelf price: no expiry.
/// A price valid *until* today is still valid today.
bool isValidUntilExpired(String? validUntil, {DateTime? now}) {
  if (validUntil == null || validUntil.isEmpty) return false;
  return validUntil.compareTo(dateKey(now ?? DateTime.now())) < 0;
}

/// `2026-12-13` -> `13/12`; anything unexpected passes through.
String formatDayMonth(String dateKeyValue) {
  final parts = dateKeyValue.split('-');
  if (parts.length != 3) return dateKeyValue;
  return '${parts[2]}/${parts[1]}';
}

/// pt-BR validity label for a price row, or null for community prices
/// (no [validUntil], nothing to warn about).
String? validityLabel(String? validUntil, {DateTime? now}) {
  if (validUntil == null || validUntil.isEmpty) return null;
  return isValidUntilExpired(validUntil, now: now)
      ? 'oferta vencida (válido até ${formatDayMonth(validUntil)})'
      : 'válido até ${formatDayMonth(validUntil)}';
}
