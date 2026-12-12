# Architecture - Market Prices

Stack: Flutter Web + Firebase Auth + Firestore + Hosting (Spark, free),
deployed by GitHub Actions from `templates/flutter-firebase`.

## Data model (Firestore)

```
users/{uid}                 profile; role is NOT stored here for authz
admins/{uid}                presence = admin; writable only by admins/owner
markets/{marketId}          name, lat, lng, geohash, status(pending|approved|rejected),
                            submittedBy, createdAt, approvedBy?
products/{barcode}          name, brand, status, submittedBy, createdAt
prices/{priceId}            barcode, marketId, priceCents, currency, userId,
                            dateKey (YYYY-MM-DD, local), createdAt
dailyPrices/{barcode}_{marketId}_{dateKey}
                            medianCents, recordCount, updatedAt  (denormalized)
latestPrices/{barcode}_{marketId}
                            medianCents, dateKey, recordCount, updatedAt
```

- `prices` is the append-only source of truth. `dailyPrices`/`latestPrices`
  are denormalized read models so charts and comparisons cost few reads.
- v1 computes the daily median on the client after writing a price (read that
  day's records for the product/market, write the median doc). Rules validate
  shape and ranges; a dishonest median is corrected by the next honest write
  and is auditable against `prices`. Moving this to a trusted function means
  Blaze, so it is a documented v1 trade-off, not an oversight.

## Nearby markets
Firestore has no radius query. Store a geohash on each market and query the
geohash ranges covering the radius (standard geohash bounds technique), then
filter by exact distance on the client. Approved markets only.

## Security model (rules are the authorization layer)
- Anonymous: no reads of prices/markets in v1 (keeps abuse and read cost down);
  revisit if a public landing page is wanted.
- Signed-in shoppers: read approved markets/products, read prices, create
  price records (own uid, sane price range, valid dateKey), submit markets and
  products as `pending` only.
- Nobody can approve their own submission: status transitions to
  `approved`/`rejected` require `admins/{uid}` to exist.
- Admins: approve/reject, manage `admins` (owner bootstraps the first admin
  in the Firebase console).
- Price records are immutable; corrections are new records (median absorbs them).

## Free-tier budget (Spark)
- Reads: market list (geohash query, tens of docs), product page (1 product +
  latestPrices per nearby market + dailyPrices range for the chart, bounded
  by days shown). No unbounded listeners.
- Writes: 1 price + up to 2 denormalized docs per recording.
- No Storage, no Functions, no phone auth: all Blaze-only, all excluded.

## Client pieces
- `mobile_scanner` for barcode scanning on web, manual entry fallback.
- `geolocator` for GPS; permission-denied path leads to manual market search.
- Chart: simple line chart from `dailyPrices` (one point per day by design).
