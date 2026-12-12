# Spec - Beer Prices

## Problem
The same beer costs very different amounts at a bar, a market, and a
restaurant, and prices change often. The community collects beer prices by
scanning barcodes wherever they are; the app shows current prices per place
and the price history as a chart.

## Users and roles
- **User** (signed in): finds nearby places, scans beers from the catalog,
  records prices, submits new places for approval. Users cannot add beers.
- **Admin**: approves or rejects place submissions and owns the beer catalog
  (pre-registers and edits beers). Admin is granted by an existing admin or
  the project owner, never self-service.

## Core flows
1. **Find my place.** On open, the app asks for GPS location and lists
   approved places within a radius (default 5 km, adjustable), each with its
   category (bar, market, restaurant, other). If more than one is in range,
   the user picks the one they are in. Manual search by name is the fallback
   when GPS is denied or no place is in range.
2. **Submit a place.** A user submits a place name and category with their
   current GPS coordinates captured at submission time. It stays `pending`
   and invisible to others until an admin approves it.
3. **Scan a beer.** In a selected place, the user scans a barcode with the
   camera (manual code entry as fallback). Beers are pre-registered by admins
   only. If the beer is in the catalog, its current price in this place and in
   nearby places is shown, plus the history chart. If it is not in the
   catalog, the app says so and shows the barcode so the user can tell an
   admin — there is no user submission for beers.
4. **Record a price.** The user enters the price. Multiple price records per
   beer/place/day are allowed (different users, corrections). Each record
   keeps author and timestamp.
5. **Price chart.** History shows exactly one point per day per place: the
   **median** of that day's records (robust against one wrong entry; a single
   record is its own median). Current price shown is the latest day's median,
   with the record count and last update time for trust.
6. **Admin.** Admins see pending places and approve or reject with one tap,
   and manage the beer catalog (add/edit beers: barcode, name, brand, style,
   volume, container). Rejected places never become visible.

## Decisions (assumptions, changeable)
- Beer-only, place-agnostic: any place that sells beer counts, categorized as
  bar | market | restaurant | other.
- The catalog is curated: only admins add beers, so entries stay clean and
  comparable (same beer + volume + container = same catalog entry).
- One point per day = median, not last: one typo should not move the chart.
- Barcode (EAN) is the beer identity; same barcode = same catalog entry.
  Draft beer has no barcode, so v1 covers packaged beer (can/bottle/longneck);
  draft is a catalog container value reserved for a later manual-pick flow.
- Prices are integer cents. Currency: BRL in v1, stored as cents + currency code.
- Radius default 5 km. Places store the submitter's GPS point as their location.
- Web-first (PWA): camera and GPS via browser APIs, no app store.

## Out of scope for v1
- User-submitted beers (deliberately: catalog is admin-curated).
- Photos (Cloud Storage is not on the free Spark plan).
- Shopping lists, alerts, promotions, OCR of price tags.
- Reputation/points for contributors.

## Acceptance criteria
See `acceptance.json`. The build is done when every item passes with evidence
(tests, rules tests, live URL), not when the code merely exists.
