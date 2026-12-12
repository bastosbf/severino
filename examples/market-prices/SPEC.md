# Spec - Market Prices

## Problem
Shoppers cannot tell whether a product is cheaper at the market nearby or the
one across town, and prices change weekly. The community collects prices by
scanning barcodes in-store; the app shows current prices per market and the
price history as a chart.

## Users and roles
- **Shopper** (signed in): finds nearby markets, scans products, records prices,
  submits new markets and products for approval.
- **Admin**: approves or rejects market and product submissions. Admin is
  granted by an existing admin or the project owner, never self-service.

## Core flows
1. **Find my market.** On open, the app asks for GPS location and lists
   approved markets within a radius (default 5 km, adjustable). If more than
   one is in range, the shopper picks the one they are in. Manual search by
   name is the fallback when GPS is denied or no market is in range.
2. **Submit a market.** A shopper submits a market name with their current GPS
   coordinates captured at submission time. It stays `pending` and invisible
   to others until an admin approves it.
3. **Scan a product.** In a selected market, the shopper scans a barcode with
   the camera (manual code entry as fallback). If the product exists and is
   approved, its current price in this market and in nearby markets is shown,
   plus the history chart. If it does not exist, the shopper submits it
   (barcode, name, brand) for admin approval.
4. **Record a price.** The shopper enters the shelf price. Multiple price
   records per product/market/day are allowed (different shoppers, price
   corrections). Each record keeps author and timestamp.
5. **Price chart.** History shows exactly one point per day per market: the
   **median** of that day's records (robust against one wrong entry; a single
   record is its own median). Current price shown is the latest day's median,
   with the record count and last update time for trust.
6. **Admin queue.** Admins see pending markets and products, approve or
   reject with one tap. Rejected items never become visible.

## Decisions (assumptions, changeable)
- One point per day = median, not last: one typo should not move the chart.
- Barcode (EAN) is the product identity; same barcode = same product.
- Prices are integer cents. Currency: BRL in v1, stored as cents + currency code.
- Radius default 5 km. Markets store the submitter's GPS point as their location.
- Web-first (PWA): camera and GPS via browser APIs, no app store.

## Out of scope for v1
- Photos of products/shelves (Cloud Storage is not on the free Spark plan).
- Shopping lists, alerts, promotions, OCR of price tags.
- Reputation/points for contributors.

## Acceptance criteria
See `acceptance.json`. The build is done when every item passes with evidence
(tests, rules tests, live URL), not when the code merely exists.
