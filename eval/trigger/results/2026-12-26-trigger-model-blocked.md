# Trigger-model attempt — 2026-12-26 (Frente B)

## Verdict: NOT RUN — blocked by HTTP 429 on the first chat call

- Quota check before the attempt (helper `key`): `is_free_tier: true`,
  `free_model_daily_requests: used 0 / limit 50 / remaining 50`. The
  post-429 window was plausible: daily quota had reset.
- Free models listed via helper `models` (14 `:free` IDs). Pinned plan:
  `google/gemma-4-31b-it:free` + `z-ai/glm-5.3:free`, temperature 0.
- Protocol deviation, declared up front: 64 cases x 2 arms x 2 models
  individually = 256 calls, and even one model both arms = 128 — neither
  fits the 50/day free quota. Plan was batched chunks of 8 shuffled cases
  (seed 20261226, same order both arms/models) = 16 calls/model, 32 total.
  Cross-case context inside a chunk is a confound: directional evidence,
  not decision-grade alone under `eval/trigger/README.md` (which wants
  per-case calls, full set, both arms, >= 2 independent runs).
- Attempt: 1 chat call (`google/gemma-4-31b-it:free`, arm `on`, chunk 0)
  -> `HTTP Error 429: Too Many Requests`. Despite daily quota 50/50
  remaining, so this is an upstream/model rate limit, not quota exhaustion.
- Action per pre-registered rule: stopped immediately, no retry, second
  model not tried (429 = hard stop for the provider in this task).
- Raw record: `2026-12-26-trigger-model-batched.json` (same folder).

## Numbers that exist today

- Structural (re-run 2026-12-26): PASS — 8 skills, 64 cases
  (32 should + 32 near-miss, 18 expect-none), lint overlap 30 consistent.
- Listing cost (est. tokens, chars/4): on ~515, off ~40, descriptions
  ~475/session. Inside the README ratchet (<= 950 total, <= 90/description;
  priciest: author-agent-skill ~87, retro-spec-pr ~79, severinify-project ~73).
- On/off accuracy, per-skill recall/precision/F1: **no data**. The
  pre-registered criteria (on >= off + 10pp; review if recall/precision/F1
  < 0.75) remain untested against a model.
- Skill bodies on the current tree: 2,983 words total excl. frontmatter
  (author-agent-skill 434, demo-video 396, deploy-flutter-firebase 377,
  firebase-security-rules 173, flutter-firebase-setup 284, retro-spec-pr
  446, severinify-project 486, write-spec 387). The -37% recommendation
  quoted 3,314 -> 2,104 words; that baseline does not reproduce on this
  tree (maybe an older snapshot or a different counting rule), so the
  target needs re-deriving before any diff.

## Does existing B x D evidence sustain the -37% body shrink? No.

- Brief 3 decidable: B 91 / D 87, B-D +4 (tie inside margin), context
  delta +12,902 words over cap, official 0 (hard fails).
- Bakery: B-D +16 local, context delta +12,811, official 0.
- Lean brief 2: B-D -7 (D wins), official 0.
- Skills are not currently paying their context in outcome evals; that
  argues the bodies are too expensive, but it does not show a specific
  -37% cut preserves outcomes. Trigger eval measures descriptions
  (listing), not body quality, so even a passing trigger run would not
  by itself validate cutting bodies. No diff prepared.

## Decision pending Bruno — recommendation

1. Do not apply the body shrink yet. Re-derive the baseline/target on the
   current tree first (2,983 words, not 3,314).
2. Retry trigger-model when the upstream free limit clears (next day is
   the honest window; do not hammer). Approve one protocol:
   (a) batched chunk-8 x 2 models = 32 calls, directional; or
   (b) chunk-4 x 1 model/day = 32 calls/day over 2 days, finer-grained;
   (c) per-case harness split across >= 3 days (date/model-drift confound);
   (d) paid pinned model (spends money — needs explicit approval).
   Recommendation: (b) — closest to harness protocol that fits free quota
   with two independent models.
3. Validate any lean-body diff with a decidable B x D outcome run
   (lean vs current bodies), not trigger data alone, before publishing.
