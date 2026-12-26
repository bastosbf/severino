# Lean B vs D + brief 2 (2026-12-25, owner-approved same-day)

Brief 2 (community board, benchmark/e2e/README.md) doubled as the lean
8-skill B vs D decidable round. Thresholds unchanged from
PREREGISTRATION-2026-12-26-28.md: skills pay iff B-D >= 6 AND loaded
context delta <= 6,000 words (9,000 only if B-D >= 12), plus proxy legs.
Pre-flight passed before building: analytics collect 204
(G-P7B6MBB0BV), deploy marker live, metering proxy ready, owner
accounts claimed after union deploy, sign-in/create-pending/approve/
public-get/password-reset-send all 200 in every condition (reset inbox
delivery unverified: benchmark domain has no inbox).

Conditions: A=m (direct), B=n (lean Severino, 8 skills), D=o
(boundaries+gate+Judge, no skills/personas). Sandbox commit 6e572bf,
marker 2026-12-25-lean-brief2-mno live, URLs /m/ /n/ /o/.

| | A | B lean | D |
|---|---:|---:|---:|
| Derived atomic v2 | 47 | 65 | 72 |
| Official | 0 | 0 | 0 |
| Loaded context words | 20 | 2,000 | 8,215 |
| Addressable /3 | 1 | 3 | 3 |

B-A = +18. B-D = -7 (D wins), context delta -6,215 words (inside cap;
lean B finally loads less than D, after retirement + context discipline,
vs +12,902 before). Hard fails all conditions, mostly unverifiability
without a browser: admin_unverified (reset delivery), home_too_slow
(signed-in home unmeasured; shells ~0.5s), export_not_delivered (not
browser-clicked), smoke_missing (REST-only), first_viewport_budget
(no 390px measurement). B also feedback_system; A additionally
dead_empty_state, meta_copy, authz claim window (any first registrant
could claim admin).

## Criteria
1. Skills pay: FAIL. B-D -7 on brief 2; combined with brief 3 (+4, cap
   blown) and bakery (+16, cap blown) no leg pays. Lean context fixed
   the cost side; D still outscored B on UX/states/a11y items.
2. E2E >=2/3 briefs no hard fail: FAIL. Brief 2 B-A +18 derived but
   official 0 (hard fails), UX 10/20 below minimum; brief 3 official 0;
   brief 1 historical v1. 0 of 3 briefs won officially.
3. Repeated escapes: see ledger after this round's entries.

Deviations: static HTML/JS instead of Flutter template all conditions
(sandbox comparability, declared); Judge same model family, blindness
leaks declared in judge.json; no live browser for Judge/smoke/export/
viewport; recovery delivery unverifiable by design of benchmark domain.
3. Repeated escapes after this round: gate 40.0% (8/20), owner 45.0%
   (9/20), 1 repeated hard-fail. FAIL.

## Amendment 2026-12-26 — B derived score was judged over a broken boot

Browser proof on 2026-12-26 opened condition B (/n/) signed out and
found an error overlay ("App failed to start: Missing Firebase
config"), no navigation/login, reproduced on reload. Root cause:
classic `<script src="firebase-config.js">` loading a file with
top-level `export const firebaseConfig` — parse-time throw, config
never reached `window`. Conditions A/D (/m/ /o/) and brief 3
(/s/ /t/ /u/) load config as ES modules and do not carry the defect
(served-artifact check).

Effect on the record, without rewriting it: B's derived 65 was scored
from code reading over an app that did not boot; boot-gated items
(core journeys, primary action, viewport) should not have passed.
Official was already 0, so the official verdict stands; the derived
B-D = -7 comparison is weakened further against B, not for it.
Criterion 1 and 2 verdicts unchanged (FAIL). Escape
`esc-2026-12-26-brief2-b-boot-error-overlay` recorded; regression in
`browser_evidence_gate` (bootSignedOut proof required for boot-gated
passes, error overlay hard-fails, classic-script module-syntax check
wired into severino_gate). Config fixed in sandbox and redeployed.

## Amendment 2026-12-26 (later) — signed-out boot re-proven in browser

Parent-agent live-browser proof, 2026-12-26 08:02–08:03
America/Sao_Paulo, recorded as declared observation evidence in
`browser-proof-amendment.json` + `evidence/boot-signed-out-{m,n,o}.md`
(hashed, sourced; no screenshot was captured and none is claimed):
B (/n/) signed-out boot clean, no overlay, Notices/Sign in navigation,
search, filter, "Export approved", approved notice visible, reload
clean, interactive within a few seconds (no millisecond timing);
A (/m/) and D (/o/) signed-out boot clean, navigation present, no
overlay. `browser_evidence_gate` validates `bootSignedOut` PASS for
all three conditions against the recorded evidence.

Score effect: none. Derived/official scores and all three criterion
verdicts stand (FAIL/FAIL/FAIL; escapes gate 40.0%, owner 45.0%).
Still unproven before replicas can decide: admin recovery used end
to end (owner clicks the reset link once per condition — protected
reference cannot navigate a redacted link), signed-in smoke in a
browser, signed-in home timing in milliseconds, export triggered
from the UI with the saved file hashed, 390px first-viewport capture.
