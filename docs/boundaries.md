# Boundaries — index

`AGENTS.md` is the always-loaded index; this file only routes. Load the
section(s) a task triggers, never the whole set. Declared load sets and
the ≤2,500-word per-task cap: `docs/load-map.json` (gate:
`tool/context_budget.mjs`).

| Load when | Section |
|---|---|
| Any change: secrets, gates, preservation, quality, model/MCP pins | `docs/boundaries/core.md` |
| Spec, product critique, day-2 operability | `docs/boundaries/product.md` |
| UX, Judge, smoke, copy | `docs/boundaries/ux-judge.md` |
| Login, autofill, boot, system admin, tenants | `docs/boundaries/identity.md` |
| Retro/learning, tool-first/MCP, conditional modules | `docs/boundaries/learning-toolfirst.md` |
| Delivery, credentials, deploy claim, admin delivery, metrics, public app | `docs/boundaries/execution.md` |

Historical docs live in `docs/archive/` and are never loaded by default.
