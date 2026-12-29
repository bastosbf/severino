# Public-app exception — mutation record (2026-12-29)

Owner decision after revalidation with the main gates: "gate ganha
exceção para app público". A public optional-login app with public data
and a simple admin model (last-admin guard) failed the membership-model
accounts checks and the public-read open-rules check; two shape false
positives rode along (localized not-found copy, multi-site hosting
array). Login-optional/public was already canon — the gate simply had
no declared shape for it, so a legitimate app could not enter CI.

## Design

`.severino/public-app.json` (owner-decided, dated, reasoned) declares
`login: optional`, `adminModel: simple`, `anonymousWrite: false`, and
`publicCollections[]` each with `fields`, `personalData: false`, and a
justification. `tool/public_app_gate.mjs` (wired into
`severino_gate.mjs`) then accepts public read only on declared
collections and a simple `admins/{uid}` model; the membership-model
checks are replaced, not skipped. No declaration or an invalid one =
full accounts model, unchanged.

## Mutants (seeded, all fail; clean declared app passes)

| Mutant | Verdict |
|---|---|
| Public read on undeclared collection | `public_read_undeclared` |
| Public write (`allow create, delete: if true`) | `public_write` |
| Anonymous write (auth check dropped) | `anonymous_write` |
| Signed-in unvalidated write into public collection | `public_write_unvalidated` |
| Admin claim reopened (bootstrap guard dropped) | `admin_claim_open` |
| Last-admin guard removed | `last_admin_guard_missing` |
| Role self-escalation via `users/{uid}` update | `privilege_escalation` |
| Declaration without fields/justification | `public_collection_unjustified`, exception does not apply |
| Personal field (`email`) declared public | `public_collection_personal_field` |
| `personalData: true` / `anonymousWrite: true` | fail, exception does not apply |
| Declared collection absent from rules / no public read granted | declaration/rules drift |
| Rules tests without negative cases | fail by name |
| Public read with no declaration at all | `open_rules_path` + full model (integration) |

Validated signed-in contribution to a public collection passes
(authenticated + `keys().hasOnly(...)`), as does admin write.

## False positives fixed, with seeded cases

- Localized not-found copy (pt/es/fr/de/it shapes) counts as the honest
  not-found state; the `exists` check is still required.
- `firebase.json` hosting as a multi-site array: any site rewriting to
  `/index.html` boots deep links; one site must serve `build/web`,
  extra sites may serve other dirs. Array with no rewrite or no
  `build/web` site still fails.

## Limits, declared

Static rules parsing (match blocks + allow statements); a condition
hidden behind a helper other than `isAdmin()`/`signedIn()` is judged by
the emulator rules tests, whose negative cases (last-admin,
anonymous-write, escalation) the gate requires by name. Declared field
lists are checked for personal-data shapes; the Judge verifies live
documents carry nothing more. Custom-claim-only admin (no
`admins/{uid}` block) is not accepted — the last-admin guard must be
visible in rules.

## Ledger / context

Escape `esc-2026-12-29-public-app-gate-no-exception`, repeated for gate
and owner, closed with regression. Rates after entry: gate 55.0%
(11/20), owner 65.0% (13/20), 1 repeated hard-fail — release criterion
still fail. AGENTS.md 1193→1191/1200 words (addition paid with equivalent trim);
`docs/boundaries.md` 3791→3797/3800; judge 1196→1195/1200;
architect 243→249/600. Judge
`auth_matches_data` clarified, same items/points, comparability
declared in `judge_score.mjs`.

## Revalidation in the public app

Copy `tool/public_app_gate.mjs` + updated `tool/severino_gate.mjs` into
the app, add `.severino/public-app.json` from the example naming its
public collections/fields, ensure rules tests name the three negative
cases, run the gate locally (prepush) and in CI. Pass there is the
proof the exception fits the real app; a failure names the exact
collection/verb to fix or declare.
