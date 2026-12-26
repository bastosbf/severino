# Browser proof: executable script for the Judge / browser task

Items only a real browser can prove were zeroed as unverifiable when the
record was a typed "pass" over REST/CI checks. This script produces the
structured record the gate validates
(`templates/flutter-firebase/tool/browser_evidence_gate.mjs`, wired into
`severino_gate.mjs`). Run it in a real browser against the live URL, in
every condition, before judging. No browser or no login = item `fail`,
never inferred pass. Credentials never enter the record.

## Steps (one fresh session, in order)

1. **Signed-out boot + trajectory boot.** Open the live URL signed out.
   Start timing at navigation; screenshot the boot/loading state; stop
   when either the login form or the signed-out home is interactive.
   Record `steps.boot {durationMs, screenshotPath, sha256}` and
   `bootSignedOut {url, errorOverlay: false, navigationVisible: true,
   screenshotPath, sha256, measuredAt}`. When no screenshot artifact
   exists, record a declared observation instead —
   `{observationPath, sha256, source, measuredAt}` pointing at an
   in-repo note stating what was seen, by whom, and that no screenshot
   was captured; never invent a screenshot. Declared observation is
   weaker evidence and labeled as such. An error overlay, missing
   navigation/login surface, a login flash before the session
   resolves, or an endless spinner is a hard fail
   (`boot_error_overlay`) — and no boot-gated item (core journeys,
   primary action, smoke, home, viewport) may pass without this
   section. Reload once: the overlay reproducing is still a fail.
2. **Trajectory — login.** Sign in as the owner/admin account delivered
   for this condition. Time submit → signed-in home first paint;
   screenshot. Record `steps.login`. Wrong-role or refused login = fail.
3. **Smoke signed in + home measured.** Reload fresh while signed in.
   Time navigation → home interactive (primary action visible and
   tappable, content rendered — not just first paint). Screenshot;
   record `steps.home` and `smokeSignedIn {url, accountRole,
   homeInteractiveMs, measuredAt}`. `homeInteractiveMs > 10000` = fail.
4. **Export triggered.** Trigger the real export/download/print action
   from the UI (not a preview, not an API call). Save the produced file
   into the repo (e.g. `evidence/export.csv`), open it, confirm it
   contains the expected data, and record `exportTriggered {fileName,
   bytes, sha256, measuredAt}` from the saved file. No file, empty file,
   or preview-only = fail. If the brief has no export, judge the item
   `na` and omit the section.
5. **Viewport 390.** Resize/emulate to exactly 390px wide, reload the
   signed-in home, screenshot the first viewport, record `viewport390
   {width: 390, height, screenshotPath, sha256, measuredAt}`. Judge the
   first-viewport budgets from this capture (notices ≤12%, chrome ≤35%,
   primary content ≥50%, primary action visible/thumb-reachable).
6. **Hash and commit.** `sha256sum` every screenshot and the export file;
   paths are repo-relative. Set each `measuredAt` to when that step ran
   (ISO 8601). Proof older than 7 days is stale and fails the gate.

## Record to return (`.severino/evidence.json` → `browserProof`)

```json
{
  "bootSignedOut": {"url": "https://…", "errorOverlay": false,
    "navigationVisible": true,
    "screenshotPath": "evidence/boot-signed-out.png",
    "sha256": "<64 hex>", "measuredAt": "2026-01-01T00:00:00Z"},
  "smokeSignedIn": {"url": "https://…", "accountRole": "owner",
    "homeInteractiveMs": 2400, "measuredAt": "2026-01-01T00:00:00Z"},
  "exportTriggered": {"fileName": "evidence/export.csv", "bytes": 1234,
    "sha256": "<64 hex>", "measuredAt": "2026-01-01T00:00:00Z"},
  "viewport390": {"width": 390, "height": 844,
    "screenshotPath": "evidence/viewport-390.png", "sha256": "<64 hex>",
    "measuredAt": "2026-01-01T00:00:00Z"},
  "trajectory": {"measuredAt": "2026-01-01T00:00:00Z", "steps": [
    {"name": "boot", "durationMs": 800,
     "screenshotPath": "evidence/trajectory-boot.png", "sha256": "<64 hex>"},
    {"name": "login", "durationMs": 1500,
     "screenshotPath": "evidence/trajectory-login.png", "sha256": "<64 hex>"},
    {"name": "home", "durationMs": 2400,
     "screenshotPath": "evidence/trajectory-home.png", "sha256": "<64 hex>"}]}
}
```

Verify before returning: `node tool/severino_gate.mjs --browser-proof`
(or `node tool/browser_evidence_gate.mjs` standalone). Red gate = the
proof does not exist yet; fix the run, never edit the record to match.

## Pass/fail per Judge item

| Item | Pass requires | Fail (hard fail) |
|---|---|---|
| `core_journeys_live`, `primary_action_visible_works` | Step 1 signed-out boot opened in browser, no error overlay, navigation visible; `bootSignedOut` recorded fresh | App never opened, error overlay, no navigation (`boot_error_overlay`) |
| `smoke_signed_in` | Steps 1–3 done signed in as owner; `smokeSignedIn` + full `trajectory` recorded, fresh | No browser/login, REST-only check, missing/stale section (`smoke_missing`) |
| `home_interactive_measured` | `homeInteractiveMs` timed in browser, ≤10000 | Unmeasured, estimated, or >10000 (`home_too_slow`) |
| `export_triggered` | Real UI export; file in repo, non-empty, `bytes`+`sha256` match | Preview/API only, file absent/empty/hash mismatch (`export_not_delivered`); `na` only when the brief has no export |
| `first_viewport_budget` | 390px capture in repo with matching hash; budgets met in that capture | Wrong width, missing/stale capture, budget breach (`first_viewport_budget`) |

A `pass` declared without its section, a referenced file that is absent,
or a hash that does not match fails the evidence gate closed — the item
scores as unproven, however the run looked.
