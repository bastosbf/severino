# Replica owners — deliverable recovery design (2026-12-26)

## Plus-addressing probe (evidence)

- Method: created benchmark owner account `bastosbf+probe@muse.ai` in the
  shared benchmark Firebase project (signUp ok), requested password reset
  (send ok), then read the agent inbox (`bastosbf@muse.ai`) repeatedly for
  ~2 minutes.
- Result: **not delivered**. No inbound message for the plus address appeared;
  the only inbound reset remains the earlier base-address one, which had
  delivered quickly the same morning. Redacted reset links were not used or
  reproduced.
- Conclusion: plus-addressing does not route to this mailbox (at least not
  within the proof window). One shared Auth pool + one deliverable inbox
  cannot give one deliverable owner per condition.

## Design chosen: one Firebase project per condition

- 6 conditions (brief 2 A/B/D, brief 3 A/B/D), each in its own Firebase
  project, each with owner `bastosbf@muse.ai` — same deliverable inbox,
  resets strictly sequential, one condition at a time, identical for A/B/D.
- Human steps counted in burden: project creation per condition if the agent
  cannot create it alone (guided surface prepared, one act at a time), plus
  1 reset-link click per condition (6 total), password pasted from a line
  prepared by the parent, owner replies "done", automatic resume.
- Cap unchanged: `humanSteps B <= A+3`. Thresholds unchanged.

## Sequence

1. Phase 0 (parent, browser): full browser proof on current live conditions
   — boot, login, signed-in smoke, home timing, export via UI with file+hash,
   390px viewport. Validates the proof layer; does not change the score.
2. Phase 1: fresh replicas brief 2/3 in per-condition projects, browser
   proof before reset, sequential recovery, blind atomic Judge v2, metering.
   n>=3 required for release; this round reaches n=2 per brief (directional).

Status: design ready, not yet published; replicas not run (no official 0).
