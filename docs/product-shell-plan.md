# Product Shell Plan

Goal: the template should start as a product shell, not a login wall plus CRUD
skeleton. Agents then spend context on the domain, not reinventing profile,
states, recovery, export, audit, and responsive navigation.

## Implemented first slice

- Responsive shell (`lib/shell/app_shell.dart`): bottom navigation on narrow
  screens, navigation rail on wide screens, footer preserved.
- Theme (`lib/shell/app_theme.dart`): light/dark themes from one seed, larger
  touch targets, consistent inputs/buttons/cards. Replace the seed and
  typography per product identity; default look is still a Judge failure.
- Standard states (`lib/shell/app_states.dart`): skeleton loading, empty
  state with next action, plain-language error with retry. Raw exceptions are
  not user copy.
- Notes journey completed as the reference entity: search, sort, create,
  edit, detail, delete confirmation + undo, empty/search-empty/error states.
- Profile (`lib/profile_page.dart`): account identity, password-recovery
  email trigger, export own notes as JSON to clipboard/dialog for verification,
  sign out. Export is a real triggered artifact, not a preview claim.
- Sign-in recovery action and plain auth errors.
- Gate validates completeness matrix shape and Judge evidence when evidence
  mode is required.

## Planned phases (not implemented yet)

1. **Accounts/admin:** initial-admin bootstrap/claim closure, role model,
   staff invite/create/remove/revoke, last-admin guard, audit entries,
   account indexes for unique contact identity. Needs server-side or rules-safe
   design inside free-tier limits; do not fake admin in client code.
2. **Data modules:** reusable list/detail/form patterns, pagination,
   import/export files, restore drill, retention/deletion, media strategy
   inside free walls, schema version/migrations, dedup/merge helpers.
3. **Operations:** alerts, cost/usage surface, audit viewer, settings/help,
   shutdown/offboarding, `OPERATIONS.md` generated from actual modules.
4. **UX proof:** screenshot harness mobile/desktop/light/dark, accessibility
   checks, task timing/taps, brand-surface QA, cache/version update check.
5. **Integrations:** provider-limit cards, delivery evidence, idempotency and
   abuse controls as reusable patterns, not per-app rediscovery.

Each phase lands only with rules tests, widget tests, gate self-tests where
machine-checkable, live smoke, and Judge review. Until a phase lands, specs
must mark those cells `later` with risk instead of implying the shell has them.

## Experiment

Same brief, current template vs shell slice, blind Judge with
`docs/product-judge.md`. Measure completeness/UX score, escaped defects,
owner interventions, tokens, wall clock, and human steps. Promote shell pieces
only when they reduce escapes or burden without hiding domain work.
