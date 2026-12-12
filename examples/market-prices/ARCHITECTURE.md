# Architecture - Beer Prices

Stack: Flutter Web + Firebase Auth + Firestore + Hosting (Spark, free),
deployed by GitHub Actions from `templates/flutter-firebase`.

## Data model (Firestore)

```
users/{uid}                 profile; role is NOT stored here for authz
admins/{uid}                presence = admin; writable only by admins/owner
places/{placeId}            name, category(bar|market|restaurant|other),
                            lat, lng, geohash, status(pending|approved|rejected),
                            submittedBy, createdAt, approvedBy?
beers/{barcode}             name, brand, style, volumeMl,
                            container(can|bottle|longneck|draft|other),
                            createdAt, updatedAt   (admin-written only)
prices/{priceId}            barcode, placeId, priceCents, currency, userId,
                            dateKey (YYYY-MM-DD, local), createdAt
dailyPrices/{barcode}_{placeId}_{dateKey}
                            medianCents, recordCount, updatedAt  (denormalized)
latestPrices/{barcode}_{placeId}
                            medianCents, dateKey, recordCount, updatedAt
```

- `beers` is a curated catalog: pre-registered by admins (seed file in
  `app/seed/`, then the admin screen). Users only read it.
- `prices` is the append-only source of truth. `dailyPrices`/`latestPrices`
  are denormalized read models so charts and comparisons cost few reads.
- v1 computes the daily median on the client after writing a price (read that
  day's records for the beer/place, write the median doc). Rules validate
  shape and ranges; a dishonest median is corrected by the next honest write
  and is auditable against `prices`. Moving this to a trusted function means
  Blaze, so it is a documented v1 trade-off, not an oversight.

## Nearby places
Firestore has no radius query. Store a geohash on each place and query the
geohash ranges covering the radius (standard geohash bounds technique), then
filter by exact distance on the client. Approved places only.

## Security model (rules are the authorization layer)
- Anonymous: no reads in v1 (keeps abuse and read cost down); revisit if a
  public landing page is wanted.
- Signed-in users: read the beer catalog, read approved places, read prices,
  create price records (own uid, sane price range, valid dateKey), submit
  places as `pending` only, with a valid category.
- Beers: read for signed-in users, write admin-only. There is no user path
  to create or edit a catalog entry.
- Nobody can approve their own place submission: status transitions to
  `approved`/`rejected` require `admins/{uid}` to exist.
- Admins: approve/reject places, manage the catalog and `admins` (owner
  bootstraps the first admin in the Firebase console).
- Price records are immutable; corrections are new records (median absorbs them).

## Free-tier budget (Spark)
- Reads: place list (geohash query, tens of docs), beer page (1 beer +
  latestPrices per nearby place + dailyPrices range for the chart, bounded
  by days shown), catalog list for admins (bounded). No unbounded listeners.
- Writes: 1 price + up to 2 denormalized docs per recording.
- No Storage, no Functions, no phone auth: all Blaze-only, all excluded.

## Client pieces
- `mobile_scanner` for barcode scanning on web, manual entry fallback.
- `geolocator` for GPS; permission-denied path leads to manual place search.
- Chart: simple line chart from `dailyPrices` (one point per day by design).
