# Simplification experiment, round 1 — decidable slice only (2026-12-31)

Pre-registered in `2026-12-31-simplification-proposal.md`: A pure agent x
D boundaries+template+gates+Judge (no skills/agent prose) x S simplified
Severino; 3 briefs; n>=3/condition/brief; blind Judge; kill criteria
S >= D-3 and >= A+15 derived, >=30% fewer input tokens than pre-
simplification B; D >= S on score and spend retires skills/agent prose.

## What ran today

1. **Context spend, deterministic (words loaded, judged-UX task):**
   - B pre-simplification: ~12,151w (AGENTS 1,198 + doc stack 8,117 +
     Judge 1,168 + UX 1,268 + one skill ~400).
   - S current main: 5,671w (AGENTS 767 + ux-design load set 2,483 +
     Judge/UX agents 2,421) = **-53% words vs B**. Criterion (b) passes
     on declared load, not yet on observed run tokens.
   - D: 3,783w (judge-pass 2,001 + core-change 1,782, no skills, no
     agent prose). S loads **+50% more words than D** — that delta is
     exactly what phase 3 must justify with score.
   - A: brief only.
   Load sets gate-enforced <=2,500w (`docs/load-map.json`); listing
   260 est. tokens, 167 in app sessions.
2. **Gate cost:** full `npm run check` green, 30s wall, 326 tests,
   UX eval 26/26, trigger structural PASS. Gates cost time, not tokens.
3. **Harness directional run (n=1, S-tier bugfix, free model
   `nvidia/nemotron-3.5-lightning:free`):** A = 10/11 hidden tests,
   41,627 tokens, 78s, 13 tool calls. B/S condition **could not run**:
   harness `skills_b` still names retired skills (debug-failure,
   implement-feature, write-tests, retired 2026-12-25) and crashes
   before the first model call. The harness has been stale since
   retirement — recorded as a defect, not patched silently mid-round.

## What did not run, and the exact unblock

The 27-build e2e round (3 briefs x A/D/S x n=3) is **undecidable
today**, same blockers as the release eval: (1) H1 — owner Firebase
login to create per-condition projects (shared Auth pool cannot
isolate owners); (2) recovery delivery proof — reset link arrives
redacted, needs owner click or protected flow; (3) browser proof —
logged-in smoke/home timing/390px captures need the live browser;
(4) harness conditions D/S do not exist yet and B references retired
skills. No score, burden, or Judge-vs-owner escape number is claimed
from this round.

## Verdict

- Kill criterion (b) spend: **passes on declared load (-53% words)**,
  unproven on observed tokens.
- Kill criterion (a) score S vs D/A: **undecidable** — no new build
  scores; last decidable remains 2026-12-25 (B-A +18/+30/+22 derived,
  B-D -7/+4/+16 with context cap blown twice, official 0-0).
- **Phase 3 (agents 9->5, skills 8->5): not justified yet.** D loads
  33% fewer words than S; whether S's extra prose buys >=3 points is
  exactly the unrun experiment. Retiring now would be the prose-era
  mistake in reverse.
- Next decidable step, in order: fix harness conditions (D/S, current
  skills), run S-tier n>=3 A/D/S for token/score direction; e2e briefs
  wait on H1 + recovery + browser proof. No release claim from n<3.

Publication: none. This record is local, awaiting owner approval.
