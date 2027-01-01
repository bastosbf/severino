# Gate propagation: version stamp + migration dry-run (2027-01-01)

Daily evolution loop, standing owner approval, no tag/release.
Queue item `evo-gate-propagation` (audit 2026-12-30 proposal 1,
awaiting-owner) was the highest-leverage unlockable item: S-tier
resume (run 205) and trigger-model are quota-blocked (429 hard stop
today, no retry), e2e briefs wait on owner H1, phase-3 retirement
waits on n=3 data. Briefing of 2027-01-01 was already validated and
published earlier today; no new candidate arrived.

## What entered (executable)

- `templates/flutter-firebase/tool/migration_dry_run.mjs`:
  `GATE_VERSION 2027-01-01.1`; read-only dry-run reporting stamp
  state, every known `.severino/*.json` declaration as present /
  present-invalid / missing-required / missing-conditional (trigger
  seen in app code) / absent-ok, and drifted/missing/unstamped gate
  files. `--stamp` is the only writing mode, explicit, writes
  `.severino/gate-version.json` {gateVersion, stampedAt, sha256 per
  gate file}.
- `severino_gate.mjs` enforces a present stamp fail-closed:
  `gate_stamp_stale`, `gate_file_drifted`, `gate_file_missing`,
  `gate_stamp_invalid`, each naming the dry-run. Absent stamp passes
  (legacy app) — breaking every existing app on copy is the escape
  this prevents; the dry-run surfaces it instead.
- Template ships stamped and current; severinify skill runs the
  dry-run before copying gates, stamps after. Plugin 0.2.4.

## Proof

- Fixture tests (7): legacy absent-stamp passes + gaps listed,
  trigger-without-declaration = missing-conditional, dry-run writes
  nothing, stamp clean then drifted gate file fails, missing stamped
  file / stale version / invalid stamp fail, invalid declaration
  reported, anti-drift (every `.severino/*.json` read by a gate must
  be in the migration report), template stamp current/undrifted.
- Dry-run on the template itself: no declaration action needed
  (one false positive found and fixed while proving: ai-assistant
  trigger narrowed from the word "assistant" to code shapes).
- Full `npm run check` green before publication (see sync record).

## Limits, declared

- Trigger heuristics are textual; a conditional declaration can be
  missed when the capability is reached indirectly. The gate itself
  still fails closed once copied — the dry-run reduces surprise, it
  does not replace the gate.
- Stamp hashes prove "same files as stamped", not "latest upstream";
  staleness is version-vs-current-gates, and GATE_VERSION must be
  bumped when a declaration requirement changes (anti-drift test
  forces new declarations into the report, not the bump).
- Existing apps are not migrated by this lot; each adopts via
  severinify dry-run in its own repo.

## Queue after today

Published: tier-routing/continuous, gate-propagation. Blocked:
S-tier at run 205 (quota), trigger-model (quota), e2e briefs
(owner H1 + recovery + browser proof). Evaluating: phase-3
retirement (needs n=3). Next unlockable: S-tier resume next quota
window, order unchanged.
