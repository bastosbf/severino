# Seeding the beer catalog

Beers are **pre-registered by admins only** — users cannot add them. This
folder holds the starter catalog and the loader.

## 1. Fill in real barcodes (required)

`beers.json` ships with placeholder keys like `REPLACE_WITH_EAN_BRAHMA_350_CAN`.
We deliberately do not invent EAN codes: a wrong barcode silently maps scans
to the wrong beer. For each entry, take the exact package (same beer, volume,
and container), read or scan the printed EAN, and replace the placeholder key
with it. Delete entries you do not want; add your own in the same shape.

## 2. Load it (pick one)

**Admin screen (no tooling):** sign in as an admin, open the admin screen,
and use "Add beer" for each entry. Fine for a handful of beers.

**Seed script (batch):** owner-only, uses a service account that bypasses
security rules — run it locally and never commit the key file.

```bash
npm install firebase-admin   # one-time; not an app dependency
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
  node seed/seed_beers.mjs --dry-run   # check first
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
  node seed/seed_beers.mjs
```

The script refuses to run while placeholder keys remain or a key does not
look like an EAN (8–14 digits).

**Firebase console:** create documents in the `beers` collection by hand,
document id = barcode, fields `name`, `brand`, `style`, `volumeMl` (number),
`container` (`can|bottle|longneck|draft|other`), `createdAt`/`updatedAt`
(timestamps).

## After seeding

Scan one seeded beer in the app: it should open the beer page (not the
"not in catalog" state). That scan is the verification that the EAN was
typed correctly.
