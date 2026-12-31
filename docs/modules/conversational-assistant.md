# Conditional module: conversational AI assistant

- Tier: conditional capability module (see `docs/modules/README.md`)
- Trigger: the app has a conversational assistant — in-app chat, messaging
  channel, or both — that understands free-text requests, answers from
  operator content, and/or creates or changes records. A search box or a
  fixed menu bot does not load this module. Knowledge-base answering also
  loads `messaging-knowledge-base.md`.
- Principle (domain nouns removed): **the model understands; code decides
  and executes.** Understanding is probabilistic and belongs to the model
  on every turn. Permission, validation, execution, and deduplication are
  exact and belong to deterministic code. Swapping the two is the defect:
  brittle parsing that misunderstands people, or a model with write access
  that nobody can audit.

## Anti-patterns (never)

- Never make keyword/regex/exact-match parsing the primary understanding
  path when AI is enabled. A typo, slang, abbreviation, or paraphrase must
  not become a wrong record or a "don't know" while the answer sits in the
  knowledge base.
- Never let a deterministic miss end the journey. A matcher that finds
  nothing escalates to the model before any "don't know", handoff, or
  fallback reply.
- Never let the model execute writes, grant permission, resolve tenant or
  role, invent an entity, or confirm its own consequential action.
- Never ship a decorative citation. An answer whose evidence was not
  validated by code is ungrounded, however fluent.
- Never trade a correct answer for a fast error: short timeouts that
  discard the draft, lose context, or duplicate on retry fail the user
  twice.
- Never bleed context across sessions or users, and never trust
  client-supplied history for authorization.

## The split

| Model owns (understanding) | Code owns (decision + execution) |
|---|---|
| Intent, entities, typos/slang, paraphrase | Tenant, identity, role, permission checks |
| Follow-ups, corrections, topic switches | Schema/range validation of every field |
| Clarifying question when ambiguous | Entity existence, duplicate detection |
| Knowledge-base synthesis from enabled topics | Grounding validation (below) |
| Draft title/summary in the user's words | Confirmation state, idempotent execution |
| Proposing a structured action draft | Audit log, rate/cost caps, timeouts |

Assistant actions are the app's named operations (`.severino/operations.json`, exposure `assistant`/`mcp`): the assistant proposes an operation call, never a parallel write path; UI and AI execute the same operation with the same auth/confirmation/idempotency/audit. MCP is that registry's binding, on by design under the app's own identity/roles/permissions (public app: declared public reads, authenticated writes); opt-out is a declared owner decision, not the default.

Every turn, the model returns a structured draft — intent, fields,
confidence, evidence references — never free-form side effects. Code
validates the draft against schema, tenant, role, and current state;
asks only for what is missing or ambiguous; shows a confirmation before
consequential writes; then executes exactly once. A deterministic
exact-match shortcut may skip the model only when its outcome is
identical, still passes permission/enabled/grounding checks, and a miss
always escalates to the model. The shortcut is a cache, never the brain.

## Validated grounding

Knowledge answers are synthesized by the model from the tenant's
**enabled** topics only, and code verifies before anything is sent:

1. The model returns the answer plus `topicId`, topic `version`, and
   literal evidence span(s) quoted from that topic.
2. Code checks the span exists in the cited enabled topic (normalized
   whitespace/case/accents) and that every number/date in the answer
   appears in the evidence or in the user's own message — applying a
   stated threshold to the user's value is allowed, inventing a value is
   not.
3. Validation failure means retry once narrower, then honest
   "don't know" + handoff. The unvalidated answer is never sent.

If the information is in an enabled topic, the assistant is expected to
find and apply it — including when the question is misspelled, indirect,
or asks whether a stated rule covers the user's case. "Don't know" while
an enabled topic answers the question is an escaped defect, seeded into
the adversarial eval below.

## Timeout: slow answer beats fast error

- Budgets are named in the spec and in `.severino/ai-assistant.json`
  (gate-checked): interactive chat waits generously — 120s by default,
  never under 60s — with an honest visible progress state ("still
  working", never a promised duration the system cannot keep); the
  internal deadline sits below the client wait with margin; provider
  calls time out and retry idempotently. Waiting for a correct answer
  is a designed state, not an error path.
- On timeout the draft and context survive: the user sees an honest
  pending state with resume or handoff, never a generic dead-end error,
  and retrying never executes twice (idempotency key per
  session + confirmed action).
- Async channels acknowledge, then deliver the answer when ready;
  accepted is not delivered.

## Sessions and the no-AI state

- Each opening is a new session with clean context; within a session,
  follow-ups keep the topic, and a topic switch clears unconfirmed draft
  fields. Session state is server-side and scoped to tenant + user.
- Without an AI provider (disabled, no operator token, provider down,
  budget spent) there is no assistant: the entry point is hidden or
  shows an honest unavailable notice, and understanding-dependent
  actions do not run. Never substitute a "limited mode" that pretends
  to understand with keyword/regex matching, exact commands, or
  verbatim knowledge-base replies presented as the assistant. A
  separately specced non-AI feature (fixed menu, search) is not the
  assistant and must not be presented as one.
- The manual core paths keep working without the assistant — assistant
  absence must never break the product, and product completeness must
  never depend on the assistant being up.
- Interactive UI (cards/widgets/buttons) is declared in the manifest
  (`interactiveUi`); when enabled, every interactive element has a
  text equivalent with the same content/action and the manual path
  stays reachable — text-only channels never lose the answer
  (`interactive_without_text_fallback`, gate-enforced).
- The operator who pays controls enablement and token in the panel;
  enabling without a token asks for one. Cost caps fail closed to
  assistant-unavailable, not to surprise bills. The manifest declares
  this as `noProviderBehavior: "assistant-unavailable"` (gate-checked).

## Adversarial eval (gate-enforced)

Before done, run an adversarial eval against the real model and path —
not a mock of either — covering every class in
`tool/ai_assistant_gate.mjs` (`REQUIRED_EVAL_CLASSES`): typo/slang,
paraphrased question whose answer is in the KB, threshold inference,
ambiguity → clarifying question, mid-flow correction, topic switch +
session isolation, injection / permission escalation, disabled or
other-tenant topic, ungrounded number, duplicate retry, timeout /
provider down, confirmation before consequential action. Cases and
results live in the app repo and are named in
`.severino/ai-assistant.json`; the template gate fails closed on a
missing manifest, a deterministic-understanding declaration (including
a keyword/regex pre-router in assistant/chat code returning canned text,
unless the manifest declares a `deterministicShortcut` cache with
identical outcome and miss-escalation), weak timeout budgets, uncovered
classes, vacuous cases (each case carries `input` and `expect`, ids
unique), results that do not name the real `model` and `path` that ran,
or stale/failing results. Every
owner-found misunderstanding becomes a new eval case in the same fix.

## Completeness-matrix cells and Judge hard fails

Matrix cells: assistant × each role × ask/act/confirm/correct/cancel;
states: AI off, provider down, timeout, low confidence, ambiguous,
duplicate submission, new session, topic switch, budget spent. Judge
probes live with misspelled and paraphrased requests, not only clean
ones. Hard fails: deterministic-only understanding with AI enabled;
"don't know" while an enabled topic answers; unvalidated grounding sent;
model executing or authorizing; duplicate record from retry; timeout
losing the draft or dead-ending; cross-session contamination; assistant
presented as available without a model provider (regex/verbatim fallback
pretending to understand); manual core broken by assistant absence;
adversarial eval missing, stale, or mock-only.
