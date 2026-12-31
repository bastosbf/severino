# UX Judge Eval (seeded)

Regression suite for the Judge's UX hard fails (`docs/ux-system.md`,
`docs/product-judge.md`). Each case in `cases/` is a measured screen — the
same signals the visual-evidence manifest carries — with the verdict the
Judge must reach:

| Case | Must fail with |
|---|---|
| `01-notice-wall` | `first_viewport_budget`, `feedback_system` |
| `02-login-flash` | `login_flash` |
| `03-meta-copy` | `meta_copy` (real strings: toggle/helper/subtitle explaining default, rationale, optional-later) |
| `04-giant-card` | `first_viewport_budget`, `primary_action_missing` |
| `05-dead-empty-state` | `dead_empty_state` |
| `06-visible-but-refused` | `visible_action_refused` |
| `07-primary-action-missing-in-menu` | `primary_action_missing` |
| `08-desktop-first` | `desktop_first`, `first_viewport_budget` |
| `09-ai-decorative-no-fallback` | `ai_decorative` |
| `10-good-mobile-ai-first` | — (must pass) |
| `11-objective-copy-good` | — (must pass: short slots, error + destructive-confirm explanation, justified guide allowlist) |
| `12-repeated-explanatory-copy` | `meta_copy` (same long helper repeated across screens) |
| `13-form-in-dialog` | `form_in_dialog` (real Dart: multi-field form in an `AlertDialog`) |
| `14-form-on-page` | — (must pass: same form on a page, dialog only confirms) |
| `15-tab-label-breaks` | `truncated_label` (real Dart) |
| `16-error-offscreen` | `error_offscreen` (real Dart) |
| `17-button-no-loading` | `async_without_loading` (real Dart) |
| `18-success-as-error` | `feedback_kind_mismatch` (real Dart) |
| `19-form-bottom-sheet` | `form_in_dialog` (real Dart: `showBottomSheet` variant) |
| `20-double-tap-navigation` | `duplicate_navigation` (real Dart) |
| `21-placeholder-as-value` | `placeholder_as_value` (real Dart) |
| `22-post-success-dead-end` | `post_success_dead_end` (real Dart + declared next action) |
| `23-collection-without-loading` | `collection_without_loading` (real Dart) |
| `24-voice-without-dictation` | `voice_without_dictation` (real Dart) |
| `25-prefilled-unneeded-name` | `prefilled_unneeded_value` (real Dart) |
| `26-post-action-trajectory-good` | — (must pass: direct next action, skeleton, dictation) |

Copy cases carry the actual `copyStrings` (slot + text) and are judged
by `templates/flutter-firebase/tool/copy_gate.mjs` — the same code the
template gate runs in CI/prepush. A self-reported
`metaCopyPervasive` boolean is not evidence and is no longer read.
Form cases likewise carry real `dartSource`, judged by
`templates/flutter-firebase/tool/feedback_gate.mjs` (form, label fit,
error visibility, loading, feedback-kind shapes).

Run: `node eval/ux/run_ux_eval.mjs` (exit 1 on any mismatch).

This is the deterministic floor of the Judge's UX rules, not a replacement
for the independent Judge walking the live app with screenshots. Its job:
prove the rules catch the seeded failure shapes. Every owner-found UX escape
adds a case here in the same change that fixes it — an escaped defect is a
process FAIL, and once seeded it can never silently pass again.
