# Simplification proposal — invest in boundaries, cut prose (2026-12-31)

Status: phases 1-2 owner-approved and executed 2026-12-31 (record:
`2026-12-31-simplification-phases-1-2.md`). Phase 3 not executed;
experiment below still pre-registered, no claim from it yet.

## Why

Measured utility vs pure agent (last decidable rounds, 2026-12-25):
derived completeness +38%/+49%/+39% (mean +43%), official 0-0 on hard
fails, skills ~100% (tie at higher context cost: B-D -7 in one brief,
context cap blown in two). Value sits in executable boundaries, template,
gates and Judge. Repeated-escape owner rate 70% (2026-12-31): the owner
is still first QA, mostly on UX trajectory. Conclusion: spend on
boundaries that catch defects before the owner; cut prose that only
restates model competence.

## Where context/time goes today (measured 2026-12-31)

- Always loaded: `AGENTS.md` 1,198/1,200 words + skill listing ~515
  est. tokens/session (descriptions ~475). Listing is NOT the problem.
- On-demand prose stack per substantial task: `docs/boundaries.md` 3,757w
  + `docs/ux-system.md` 2,775w + `docs/product-judge.md` 1,585w = 8,117w,
  plus agents (Judge 1,168w, UX Designer 1,268w, others 224-586w; 9
  agents, 4,933w excl. README) and one skill (204-537w). A judged UX task
  can load >11,000 words of prose before code. This is the spend.
- Skills: 8 files, 3,356w total; only the triggered one loads. Three are
  meta/conditional (author-agent-skill, retro-spec-pr, demo-video) yet
  pay listing in every app session.
- Agents: implementer/architect/reviewer/spec/orchestrator/deploy are
  largely identity + procedure the model already has; Judge, UX Designer
  and Tester carry boundary + evidence duties.
- Gates: template `tool/` 34 files, ~48.6k words incl. tests; root
  `tool/` ~13.5k. Runtime cost is time, not tokens: full `npm run check`
  31s wall (2026-12-31, green). Gate output only costs tokens on failure.
- Docs: 29 files, 27,288w on demand, incl. historical lessons/audits
  that no task should load whole.

## Keep / invest (boundaries)

Executable gates (feedback/UX trajectory, operation registry + MCP
same-auth, preservation, autonomy/human-steps, public-app, credential
scope, model pin, analytics declaration, quality separate from tests),
template, blind Judge + atomic rubric, escape ledger, mutation protocol.
Invest next, in order: (1) gate propagation/migration into existing apps
(copies do not update themselves); (2) runtime MCP transport proving the
declared registry, not just declaration; (3) automated browser evidence
(state/post-action captures) so Judge evidence is captured, not declared;
(4) mutation rounds on UX trajectory shapes.

## Simplify (concrete cuts, phased, each reversible)

Phase 1 — prose diet, no behavior change:
- `AGENTS.md` 1,198w -> <=800w (-33% always-loaded): one line per boundary
  + pointer; detail stays in docs/gates. Proof: budget gate new cap,
  check green, trigger eval unchanged.
- Skill descriptions: listing ~515 -> <=300 est. tokens (-42%): shorten
  author-agent-skill/retro-spec-pr/severinify descriptions; meta skills
  (author, retro, demo-video) leave the app-session listing, load by
  explicit trigger only. Proof: trigger structural + model trigger when
  rate limit clears; near-miss cases unchanged.
- Remove repeated boilerplate line in 9 agents and 7 skills (~25w each,
  ~400w total loaded across a full pipeline): pointer once in AGENTS.md.
  Proof: agent_lint updated, check green.

Phase 2 — on-demand loading cap:
- Split boundaries/ux-system/product-judge into indexed sections; a task
  loads only sections its tier/module triggers. Target: doc load per task
  <=2,500w vs 8,117w today (-69%). Gate: context_budget counts declared
  section loads in evidence; loading a whole doc fails review.
- Historical docs (lessons, flow-critique, clean-room, retirement) move
  to `docs/archive/` with index-only pointers; never loaded by default.

Phase 3 — roles/skills retirement candidates (only via experiment):
- Agents 9 -> 5: keep Orchestrator, UX Designer, Judge, Tester,
  Deploy. Spec+Architect fold into write-spec skill + orchestrator;
  Implementer is the default model, no file; Reviewer folds into Tester
  (independence preserved: never own code, blind first pass).
- Skills 8 -> 5 in app sessions: write-spec, severinify-project,
  flutter-firebase-setup, deploy-flutter-firebase,
  firebase-security-rules. Meta three conditional as above.
- Criterion: any role/skill whose removal does not drop derived score
  >3 points or raise burden in the experiment retires; one that does
  stays, with the measurement recorded.

Targets: always-loaded -33% words, listing -42% tokens, per-task prose
load -50% minimum (phase 1+2), no gate removed, no mutant reopened:
every phase re-runs check + UX eval (26 cases) + trigger structural, and
the mutant set for any touched gate.

## Pre-registered experiment

Conditions, same briefs, blind Judge, fresh sandboxes:
- A: pure agent, direct prompt.
- D: boundaries + template + gates + Judge, no skills, no agent prose.
- S: simplified Severino (phases 1-3 applied).
Briefs: community board (public, optional login), personal-data brief,
bakery evolution. n>=3 per condition per brief before any claim.
Metrics: official score (hard fails zero it), derived atomic score,
input/output tokens, wall time, context words loaded, owner burden
(ordered doable steps, confirmation asks, human steps), escapes found
by Judge vs owner, gate failures caught pre-delivery.
Kill criteria: if S does not (a) score >= D-3 derived and >= A+15, and
(b) spend >=30% fewer input tokens than current full Severino (B) at
equal-or-better score, simplification failed: revert phase 3, keep
phase 1-2 only if they alone meet (b) without score loss. If D >= S on
score and spend, skills/agent prose retire permanently; boundaries are
the product. No release claim from n<3 or undecidable runs.

## Risks

- Cutting prose that secretly carries a boundary: mitigated by gate-first
  rule — a boundary without a gate gets one before its prose shrinks.
- Judge/UX independence diluted by role merges: Judge and UX Designer
  never merge with builder roles.
- Trigger regressions from shorter descriptions: structural eval plus
  model trigger before phase 1 lands.
- Apps on old gate copies diverge further: propagation (invest #1) lands
  before or with phase 2.
