# Retro spec: objective copy was prose, so explanatory copy kept shipping

- Date: 2026-12-21
- Status: implemented in the same change (maintainer-approved, no tag/release)
- Source: repeated owner complaints about unnecessary explanatory UI text
  in apps built with Severino, anonymized; category only, no project named
- Consent: owner approved publishing this anonymized lesson and the gate
- Privacy scan: no project/client names, URLs, ids, or secrets in this file
  or the accompanying change; examples are generic shapes
- Dedup search: objective-copy boundary already existed in `AGENTS.md`,
  `docs/boundaries.md`, `docs/ux-system.md`, UX Designer, and Judge
  (`meta_copy` hard fail) — this retro is about why that was not enough

## Problem

The boundary was written in four places and the Judge could hard-fail
`meta_copy`, yet subtitles/helpers explaining defaults, backstage
rationale, and setup trivia kept shipping, repeated across screens. The
owner remained the first detector of a defect class the system claimed to
hard-fail.

## Why prose + hard fail did not catch it

- Fact: no CI/prepush check looked at copy strings. The executable gate
  checked placeholders, secrets, analytics, footer, feedback components,
  context budget, evidence — never a subtitle. Nothing failed at commit
  time, so the boundary depended on an agent remembering prose while
  writing UI and another agent scoring taste afterwards.
- Fact: "pervasive" was undefined. Each helper looked defensible in
  isolation ("this one explains a real default"); only the aggregate —
  long explanatory slots on every screen, the same explanation repeated —
  was the defect. An undefined threshold is a threshold that never fires.
- Fact: the seeded eval case was tautological. `eval/ux/cases/03` carried
  `metaCopyPervasive: true` and the runner failed it for being `true`. It
  proved the runner could read a boolean, not that real copy was caught,
  so the regression suite gave false confidence.
- Inference: explanatory copy is what a language model produces by
  default when it knows the rationale from the conversation. A boundary
  that fights the generator's default needs a mechanical check at the
  artifact, not stronger adjectives in the prompt.

## Generic principle + admission

- Principle (domain nouns removed): a boundary the generator violates by
  default must be checked on the artifact, fail-closed, with quantified
  thresholds; a seeded eval must carry the real artifact shape, never a
  self-reported verdict boolean.
- Capability trigger: all apps (visible UI copy is universal)
- Illustrative example (anonymized, non-normative): a toggle subtitle
  explaining that the feature works without X, each user configures their
  own Y, and it starts disabled by default — three rationale clauses where
  the current state belonged.
- Scores: recurrence high | error cost medium (owner burden, UX density) |
  transferability high | executability high (static string extraction) |
  context+burden cost low (one index line; detail in docs on demand)
- Tier: core boundary + template/tool opinion — the principle is core;
  budgets/patterns are Severino's opinionated implementation, tuned by
  escapes
- Stack/process prescription: template `tool/copy_gate.mjs`, imported by
  `tool/severino_gate.mjs` so CI + prepush run it; seeded eval cases carry
  real strings judged by the same code

## Escaped defect / friction

- Journey + actor: owner testing a delivered app, reading explanatory
  subtitles/helpers instead of operating the product
- Severity + who found it: process FAIL, owner-found, repeated
- Earliest stage that could have caught it: commit/CI, before deploy
- Cause class: gate accepted proxy (prose + boolean eval stood in for a
  check on the artifact)

## Proposed change (implemented)

- `templates/flutter-firebase/tool/copy_gate.mjs` + self-tests: extract
  visible strings from `lib/**/*.dart` + `web/index.html` (named slots,
  `Text(...)`, sentence-like constants, concatenation, interpolation);
  per-slot char/sentence/word budgets (subtitle/helper 90, toggle
  subtitle 80/1 sentence); generic EN+PT meta patterns (default,
  backstage, "works without", "each one…", optional-later,
  who-pays-controls, system-mailbox, rationale connectors in explanatory
  slots); exact/near-duplicate repeated copy and per-file density limits.
- Justified doors for long copy: structural exemption for error and
  destructive-confirm dialog copy; `.severino/copy-allowlist.json` with
  kind (guide|error|destructive-confirm|legal|accessibility) + reason,
  exact text and/or file (file-wide only guide/legal); unjustified or
  stale entries fail.
- Wired into `tool/severino_gate.mjs` (CI + prepush), `npm run test:gate`.
- Eval: `03` reworked to real strings, `11` good objective copy (incl.
  error/confirm/guide allowlist) must pass, `12` repeated explanatory
  copy must fail; runner no longer reads a self-reported boolean.
- UX Designer/Judge updated within word budget (net fewer words);
  `docs/ux-system.md` "Copy" carries budgets, patterns, allowlist, retro.
- The gate immediately caught the template itself repeating one long
  error string in two code paths; extracted to a named constant.

## Alternatives

- Stronger prose / more Judge emphasis: rejected — that was the failing
  mechanism; it also spends context budget every session.
- LLM-as-judge copy review in CI: rejected as the floor (nondeterministic,
  cost, still taste); the Judge keeps the semantic residue live.
- Ban all subtitles/helpers: rejected — state-bearing subtitles are good
  UX; budgets + patterns target explanation, not the slot.
