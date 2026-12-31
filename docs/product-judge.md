# Product/UX Judge — index

Load the section(s) a task triggers, never the whole set. A full Judge
pass loads all three (declared in `docs/load-map.json`, ≤2,500 words
with UX evidence). Gate: `tool/context_budget.mjs`.

| Load when | Section |
|---|---|
| Scoring, atomic items | `docs/judge/rubric.md` |
| Hard-fail catalog | `docs/judge/hard-fails.md` |
| Evidence, escaped defects | `docs/judge/evidence.md` |
