/// Ordering options for the beer catalog list.
enum BeerSort {
  /// Most recently updated price first; within the same day, cheapest
  /// first, so the cheapest fresh offers sit at the top.
  recent,

  /// Cheapest current price first (valid offers before expired ones).
  cheapest,

  /// Alphabetical by name (the original catalog order).
  name,
}

extension BeerSortLabel on BeerSort {
  String get label => switch (this) {
        BeerSort.recent => 'Mais recentes',
        BeerSort.cheapest => 'Menor preço',
        BeerSort.name => 'Nome (A–Z)',
      };
}

/// Returns a new list with [beers] ordered by [sort].
///
/// Price data comes from the caller (the catalog's cheapest known price
/// per beer): [priceCentsOf] returns null for beers with no price yet,
/// [latestDateKeyOf] the most recent price-update day (`YYYY-MM-DD`,
/// lexicographically sortable) across places, and [expiredOf] whether
/// the cheapest known offer is an expired flyer price.
///
/// Beers without a price always sink to the end of the price/recency
/// orderings, alphabetical among themselves. Name is the final
/// tie-breaker everywhere so the order is deterministic.
List<T> sortBeers<T>(
  List<T> beers, {
  required BeerSort sort,
  required String Function(T beer) nameOf,
  required String Function(T beer) idOf,
  required int? Function(T beer) priceCentsOf,
  required String? Function(T beer) latestDateKeyOf,
  required bool Function(T beer) expiredOf,
}) {
  int byName(T a, T b) {
    final byName =
        nameOf(a).toLowerCase().compareTo(nameOf(b).toLowerCase());
    return byName != 0 ? byName : idOf(a).compareTo(idOf(b));
  }

  int byPriceThenName(T a, T b) {
    final priceA = priceCentsOf(a);
    final priceB = priceCentsOf(b);
    if (priceA == null && priceB == null) return byName(a, b);
    if (priceA == null) return 1;
    if (priceB == null) return -1;
    final byPrice = priceA.compareTo(priceB);
    return byPrice != 0 ? byPrice : byName(a, b);
  }

  final sorted = [...beers];
  switch (sort) {
    case BeerSort.name:
      sorted.sort(byName);
    case BeerSort.cheapest:
      sorted.sort((a, b) {
        final priceA = priceCentsOf(a);
        final priceB = priceCentsOf(b);
        if (priceA == null && priceB == null) return byName(a, b);
        if (priceA == null) return 1;
        if (priceB == null) return -1;
        // A valid offer always beats an expired flyer price.
        if (expiredOf(a) != expiredOf(b)) return expiredOf(a) ? 1 : -1;
        final byPrice = priceA.compareTo(priceB);
        if (byPrice != 0) return byPrice;
        final byDate = (latestDateKeyOf(b) ?? '')
            .compareTo(latestDateKeyOf(a) ?? '');
        return byDate != 0 ? byDate : byName(a, b);
      });
    case BeerSort.recent:
      sorted.sort((a, b) {
        final priceA = priceCentsOf(a);
        final priceB = priceCentsOf(b);
        if (priceA == null && priceB == null) return byName(a, b);
        if (priceA == null) return 1;
        if (priceB == null) return -1;
        // Newest update day first; same day, valid before expired and
        // cheapest first so fresh bargains lead the list.
        final byDate = (latestDateKeyOf(b) ?? '')
            .compareTo(latestDateKeyOf(a) ?? '');
        if (byDate != 0) return byDate;
        if (expiredOf(a) != expiredOf(b)) return expiredOf(a) ? 1 : -1;
        return byPriceThenName(a, b);
      });
  }
  return sorted;
}
