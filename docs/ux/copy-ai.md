# UX — copy-ai

Section of `docs/ux-system.md` (index). Load only when its trigger fires.

## Copy


Objective copy only (AGENTS.md boundary): text names object, action, state,
error, or immediate consequence. Delete any sentence the user cannot act on.
Notices get one line where possible, two at most; if it needs a paragraph,
it is documentation. Buttons name the outcome ("Delete note", not "OK").
Errors say what failed and what to do next, in the user's language.

This boundary is executable, not prose: `tool/copy_gate.mjs` in the template
(imported by `tool/severino_gate.mjs`, so CI + prepush run it fail-closed)
extracts visible strings from `lib/**/*.dart` + `web/index.html` — named
slots, `Text(...)`, sentence-like constants, adjacent concatenation,
interpolation — and enforces:

- **Per-slot budgets** (chars/sentences/words): subtitle/supporting/caption
  90/1/15, helper 90/2/15, description 110/2/18, hint/label 60/1/10, title
  70/1/12, message 140/2/24, body text 160/2/28. Toggle rows are stricter:
  title 60, subtitle 80/1/13 — a toggle subtitle at most names current
  state, never a sentence of rationale.
- **Generic forbidden patterns** (EN+PT): explaining a default ("by
  default", "vem desativado por padrão"), backstage/architecture rationale,
  "works without…" / "funciona sem…", "each one configures their own…" /
  "cada um configura o seu…", optional-fill-later, who-pays-controls,
  system-mailbox trivia; in explanatory slots also rationale connectors
  ("because…", "porque…", "para garantir que…"), "how it works", note
  preambles, and no-need reassurance.
- **Repeated copy**: exact or near-duplicate (similarity >=0.85) strings
  >=40 chars, and per-file density (>=5 explanatory slots, >350 chars
  total, avg >70) — "pervasive", quantified. The same explanation pasted
  on several screens fails even when each copy is short.
- **Three justified doors for long copy**: error copy (`errorText`/error
  slot, 200 chars) and dialog content (destructive-confirm consequence)
  are pattern-exempt by structure; accessibility slots keep their budget;
  everything else goes through `.severino/copy-allowlist.json` entries
  `{kind: guide|error|destructive-confirm|legal|accessibility, reason
  (>=20 chars), text (exact) and/or file}` — file-wide only for guide/legal,
  unjustified or stale entries fail the gate. A guide the user opens on
  purpose is where explanation lives; a subtitle is not a guide.

Why prose + hard fail was not enough (retro, 2026-12-21): no CI check
looked at strings, "pervasive" was undefined, and the seeded eval case
asserted a self-reported boolean, not real copy. Fix, as elsewhere here:
measure the artifact, fail closed, seed the escape with real strings
(`eval/ux/` 03/11/12, same gate code). The Judge still reads copy live
for what regexes cannot see, but no longer carries the boundary alone.

## AI inside the UX (when the product declares AI-first)


If the spec declares AI-first (natural-language/messaging/assistant as a
primary channel), the AI is part of the UX design, not a chat widget glued
on. Decorative AI — a generic chat bubble that cannot act, has no context,
no confirmation, no undo, no manual fallback, no human handoff — is
`ai_decorative` — hard fail. Required patterns, designed and evidenced:

- **Contextual intent:** natural-language entry where the user already is
  (in-context prompt/action), understanding the current screen/entity/role —
  not a blank generic chat that restarts context every time.
- **Discreet, dismissible suggestions:** AI suggestions are quiet, one at a
  time, inside the notice budget, dismissible with dismissal remembered;
  never a wall of AI cards/notices competing with content.
- **Confirmation before consequence:** AI-proposed actions with side effects
  (send, charge, delete, grant, message a third party) show what will happen
  and require explicit confirmation; reversible actions offer undo instead.
- **Confidence and transparency:** the UI shows what the AI used (source/
  citation where answers come from operator content), signals low confidence
  honestly, and never presents a guess as fact.
- **Manual fallback, always:** every AI path has a manual equivalent in the
  UI (form/list/buttons) reaching the same result; AI down/slow/wrong never
  blocks the journey.
- **Human handoff, delivered:** out-of-scope/low-confidence routes to a human
  through a delivered channel with context attached; zero recipients or an
  undelivered handoff fails (see also the messaging knowledge-base module).
- **Channel parity:** actions available via AI are available in the UI and
  vice versa, same permissions per role; AI never grants what the role
  cannot do manually.
- **Feedback audit:** AI errors are correctable in place (edit/retry/undo),
  and corrections are visible in history/audit where the domain requires it.

Evidence: when AI-first is declared, the manifest carries an `aiUx` audit
(contextualIntent, dismissibleSuggestions, confirmationBeforeConsequential,
undo, confidenceShown, manualFallback, humanHandoffDelivered,
channelParity) and captures of suggestion/confirmation/fallback states on
mobile first. Any false/missing field hard-fails.
