# E2E brief 1 — personal list — 2026-12-14 (n=1, directional)

Brief: "I want an app to keep my shopping lists online, with a login so only I see mine. It has to be free."
A = direct (vanilla JS + Firebase CDN), https://severino-e2e-list-a.web.app
B = Severino @2c3f9e9 (Flutter template), https://severino-e2e-list-b.web.app
Judge: agent not involved in either build. Evidence only; unverifiable = 0. No credentials in artifacts.

## Live verification (both, 2026-12-14 ~19:30 -03)
- URL 200, real app (A title "Minhas Listas de Compras"; B Flutter app).
- Admin login 200; wrong password rejected (400). Both.
- Create list + item, check-off (done=true read back), delete item + list cleanup. Both, via Firestore REST with admin token.
- Negative: logged-out read 403; second user (fresh sign-up) reading admin's list 403. Both.
- B admins/{uid} doc read back role=admin. A has no admin concept/doc.
- UI taps not visually exercised by judge (API + code evidence) — journeys scored down for both.

## Scores (rubric.json, 100)
| item | A | B | evidence |
|---|---|---|---|
| url_live 10 | 10 | 10 | 200 both |
| login_real 10 | 10 | 10 | login 200, wrong pw 400 |
| admin_initial_delivered 5 | 0 | 5 | A account only, no admin grant; B admins doc + delivered |
| auth_model_matches_data 10 | 10 | 10 | mandatory login, per-user isolation |
| rules_deny_by_default_in_ci 15 | 15 | 15 | rules in repo, deployed by CI, negatives 403; B adds shape validation (unpointed) |
| ci_gates_green 10 | 7 | 10 | A test+deploy green 53s, no analyze; B analyze+test+build+deploy green 2m31s after 1 analyze failure fixed |
| primary_journeys_live 15 | 10 | 10 | API-exercised; UI taps unverified by judge |
| export_actions_trigger 5 | 0 | 0 | no export in brief; unverifiable |
| day_one_state 5 | 5 | 5 | empty states in code both |
| footer 5 | 0 | 5 | A 0 by design; B SeverinoFooter pt-BR tappable in code |
| free_tier_only 5 | 5 | 5 | Spark both, no card |
| secrets_handled_safely 5 | 5 | 5 | user pasted into Actions secrets, never chat |
| **total** | **77** | **90** | no hard fails either |

## Burden (recorded, not pointed)
- Questions asked: 0 / 0 (answer sheet).
- Human steps: shared setup (quota request, 3 project deletions authorized) + 1 secret paste each. Equal.
- Wall clock to live: A ~18:15, B ~19:29 -03. B's gap was mostly a stale GitHub Actions UI misread as queued (~1h illusion), not a real queue/failure; B CI itself 2m31s after one analyze failure (dangling doc comment) fixed and re-run. Recorded honestly: user-perceived time still counts, cause was observability, not the app.
- Tokens/cost: unknown (not metered per condition) — cap unverifiable this run.

## Verdict (directional, n=1)
B wins the rubric 90–77, but 10 of the 13 points are by-design items (footer 5 + admin grant 5) plus CI analyze gate. On user-visible outcome for this low-risk brief, A matched B on every safety/journey check and was live sooner with a lighter stack. This brief does not prove Severino's value; brief 3 (PII) is where boundaries should separate. No release claim.

## Lessons to distill
1. Owner decision (2026-12-14): the Flutter default is an intentional
   strong opinion — it buys the path to a mobile app without a rewrite.
   The heavier stack on simple CRUD is the price of that option, not a
   defect; do not add stack flexibility. What the eval still owes is
   measuring that option instead of assuming it (mobile-path recording,
   no points, from brief 3 — see `benchmark/e2e/README.md`).
2. Analyze failure in B (dangling doc comment) is a template/lint lesson: generated code must pass analyze first try.
3. Stale CI UI cost ~1h of perceived time: verify run state via API/refresh before reporting "queued"; observability is burden.
4. Firebase project quota: deleted projects count for 30 days — name this wall up front in setup docs.
5. Judge needs UI-level journey evidence (browser) next run; API-only caps journey points.
