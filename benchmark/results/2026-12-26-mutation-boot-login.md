# Mutation experiment — boot/login (2026-12-26)

ACH-style: generate the bug first, then ask whether existing gates
kill it. One concern only: boot/login, after a benchmark condition
scored 65 with the Judge while broken at boot (error overlay, fixed
2026-12-26, `bootSignedOut` regression). Not a new skill; a
Tester/Judge experiment. Metric: real holes per review hour, not
coverage.

Method: 11 plausible one-line/block mutants injected as isolated
diffs into an instantiated copy of `templates/flutter-firebase`
(placeholders filled), static gate run per mutant, new failures vs
baseline counted. Plus one structural mutant (M5) needing a declared
auth model. Live-browser proof is the parent agent's; mutants below
are servable from the template but were not browser-proven here.

## Baseline finding

The instantiated template failed its own gate once: `MaterialBanner`
named in a doc comment. Fixed by stripping comments in that check —
baseline is now clean, so every mutant verdict is a true delta.

## Results

Killed by pre-existing gates (2/11):
- M4b catch-all `allow read, write: if true` — exact-shape rules regex.
- M8 home listener without `.limit(50)` — data-safety unbounded listener.

Survived every pre-existing gate (9/11), each now a regression:
- M1 `Firebase.initializeApp` deleted — nothing required init.
  → `boot_config_not_loaded` (severino_gate).
- M2 boot-retry never shown — presence of ID was checked, not behavior.
  → `boot_error_no_exit`.
- M3 waiting skeleton dropped — login flash on session restore; a
  second `ConnectionState.waiting` elsewhere masked a naive check,
  so the regression scopes to the auth builder window. → `login_flash`.
- M4 `allow read: if true` on one collection — regex only knew the
  catch-all shape. → any unconditional allow fails (`open_rules_path`).
- M6 admin-claim bootstrap locks removed — presence checks passed.
  → one-time `!exists(setup/bootstrap)` guard required (`admin_claim_open`).
- M7 `return e.message` from the DOM-login bridge catch — sinks were
  checked, returns were not. → feedback gate raw-return check.
- M7b `showError(e.message)` in DOM form JS — feedback gate scanned
  Dart only. → `web/index.html` scan.
- M9 deep-link ID parsed then dropped (`page = const AuthGate()`) —
  global `doc(<id>)` conjunction was satisfied by other code.
  → parsed-ID-must-be-passed check (`deep_link_ignores_id`).
- M10 export dialog + success message removed — empty success string
  wore a feedback costume. → `export_no_feedback`.

Structural (1): M5 optional login blocking public read. The template
is mandatory-login by design, so no diff is a defect there; the hole
is that no gate could tell. Regression: declared auth model
`.severino/auth.json` `{"login":"optional","publicHome":...}` — gate
fails when home routes through `AuthGate`
(`optional_login_blocks_public`). Verified against the instantiated
template with the declaration added.

After regressions: 11/11 mutants killed, baseline clean, seeded
tests in `severino_gate.test.mjs` + `feedback_gate.test.mjs`,
`npm run check` green.

## Ledger distinction

Synthetic mutants are not escapes and do not enter
`benchmark/escapes.json` or the repeated-escape rate. They are
evidence about gate coverage bought before an owner finds the hole.
The one real defect found (comment false-positive) is a gate bug,
fixed in the same change, not an owner escape.

## Metric

~1 review hour (mapping + harness + regressions): 9 real gate holes
+ 1 structural hole + 1 gate false-positive. Coverage would have
reported the gates as tested; mutation reported them as porous in
exactly the boot/login concern that already escaped once.

## Still needs live browser (parent)

Static kills prove shape, not trajectory. Browser proof still owes:
signed-out boot, login flash on restored session (M3 shape),
export triggered with feedback visible, 390px viewport — sequenced
after the pending recovery click, not competing with it.
