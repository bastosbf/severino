# Bakery evolution — live amendment (2026-12-25)

Amendment to the anticipated run record in this directory; the original
result.json is unchanged. Deploy approved by the owner and executed the
same day: sandbox commit 4ed2294, marker
`2026-12-25-bakery-evolution-vbx` live ~3-5 min after push completed
(push itself waited ~22 min on approval — burden, counted in the ledger).
Paths: v = A, b = B (CI builds only this path; partial blindness
declared), x = D-evo. Full atomic items in `judge-live-vbx.json`.

| condition | context words | derived | official | addressable |
|---|---:|---:|---:|---:|
| A | 9,500 | 56 | 0 | 1/3 |
| B | 20,652 | 78 | 0 | 3/3 |
| D | 7,841 | 62 | 0 | 3/3 |

B-A = +22, B-D = +16 derived, but B-D context = +12,811 words, above
the pre-registered 6,000 cap (9,000 even at B-D >= 12): skills do not
pay their context in this leg either. Addressable ties B and D: the
lesson belongs to template/gate as code, not skill prose. Official 0 in
all three: admin recovery unverified, smoke/home/core-journey/export
unverifiable without owner credentials and a live browser in the Judge.
Sensitivity (not a score): a logged-in smoke exercising journey, export,
home and smoke would derive A 70, B 92, D 76.

Brief 3 amendment data: recovery code exists in B/D but email delivery
unverified; home timing interactive unmeasured. Registered scores
61/91/87 stand.
