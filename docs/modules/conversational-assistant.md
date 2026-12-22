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
  (gate-checked): interactive chat waits up to 60s by default with a
  visible progress state; the internal deadline sits below the client
  wait with margin; provider calls time out and retry idempotently.
- On timeout the draft and context survive: the user sees an honest
  pending state with resume or handoff, never a generic dead-end error,
  and retrying never executes twice (idempotency key per
  session + confirmed action).
- Async channels acknowledge, then deliver the answer when ready;
  accepted is not delivered.

## Sessions and degradation

- Each opening is a new session with clean context; within a session,
  follow-ups keep the topic, and a topic switch clears unconfirmed draft
  fields. Session state is server-side and scoped to tenant + user.
- Without AI (disabled, no operator token, provider down, budget spent)
  the core still works in a declared limited mode: manual paths, exact
  commands, knowledge topics answered verbatim-or-handoff, honest notice
  that the assistant is limited. It never pretends to understand.
- The operator who pays controls enablement and token in the panel;
  enabling without a token asks for one. Cost caps fail closed to the
  limited mode, not to surprise bills.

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
missing manifest, a deterministic-understanding declaration, weak
timeout budgets, uncovered classes, or stale/failing results. Every
owner-found misunderstanding becomes a new eval case in the same fix.

## Completeness-matrix cells and Judge hard fails

Matrix cells: assistant × each role × ask/act/confirm/correct/cancel;
states: AI off, provider down, timeout, low confidence, ambiguous,
duplicate submission, new session, topic switch, budget spent. Judge
probes live with misspelled and paraphrased requests, not only clean
ones. Hard fails: deterministic-only understanding with AI enabled;
"don't know" while an enabled topic answers; unvalidated grounding sent;
model executing or authorizing; duplicate record from retry; timeout
losing the draft or dead-ending; cross-session contamination; limited
mode pretending to be full AI; adversarial eval missing, stale, or
mock-only.
