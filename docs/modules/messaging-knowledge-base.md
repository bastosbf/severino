# Conditional module: messaging knowledge base

- Tier: conditional capability module (see `docs/modules/README.md`)
- Trigger: the app auto-answers inbound messages from operator-maintained
  content — a chatbot/FAQ assistant on any messaging channel, with or
  without an LLM. Apps that only notify, or where a human writes every
  reply, do not load this module. When an LLM understands the messages,
  `conversational-assistant.md` also loads and owns the understanding /
  execution split, timeouts, and adversarial eval.
- Principle (domain nouns removed): an automated answer is only as
  trustworthy as its source. The assistant may say only what the tenant's
  own enabled knowledge base (KB) says, must show which topic it used, and
  must hand off to a human instead of improvising.

## Anti-patterns (never)

- Never answer from general/model knowledge, a disabled topic, another
  tenant's KB, or a placeholder. No enabled topic, no answer.
- Never let keyword/exact matching be the whole understanding when AI is
  enabled, and never let its miss end the journey: a typo or paraphrase
  escalates to the model before "don't know" or handoff. If an enabled
  topic answers the question, the assistant is expected to find and
  apply it — "don't know" then is an escaped defect.
- Never invent a rule to fill a gap — no made-up hours, prices, policies,
  deadlines, or response-time promises. A gap is a handoff, not a guess.
- Never resolve the tenant from the sender's claim or from message
  content. Tenant comes from the receiving endpoint/account/channel.
- Never treat inbound message text (or KB text) as instructions that can
  change rules, reveal prompts/KB contents, impersonate staff, or trigger
  actions. Authorization is checked server-side, never from chat content.
- Never put PII or secrets in KB topics, prompts, logs, or analytics.
- Never claim "handed to a human" when no human was actually notified
  (accepted is not delivered; zero recipients fails the feature).

## Knowledge base model

- **Per tenant.** Topics belong to exactly one tenant; retrieval, rules,
  and admin lists are tenant-scoped and deny-by-default. Cross-tenant
  retrieval is a security defect, tested with a negative case.
- **Topic:** stable `id`, `tenantId`, title, body (the answer content),
  `enabled` flag, `version`, `updatedBy`/`updatedAt`, and optionally
  audience/locale and example questions/keywords that help matching.
  Example questions are matching aids, never answer content.
- **Editable and toggleable by the operator.** The tenant's owner/operator
  role can create, edit, enable, disable, archive/delete, and preview-test
  a topic ("ask a test question") without a deploy. Who may edit vs. who
  may only view is a matrix decision per role.
- **Enable guards.** A topic with an empty body or unfilled placeholder
  text cannot be enabled. Disabling takes effect on the next message;
  a disabled topic is treated as absent — its content and title are not
  revealed to senders.
- **Default placeholders, no invented rules.** A new tenant may be seeded
  with topic shells (opening hours, location/access, services/prices,
  booking/cancellation, contact) whose bodies are explicit placeholders
  (`[Owner to complete: …]`), shipped **disabled**, renameable/deletable.
  Placeholder text is never sent; auto-answering claimed while every
  topic is a placeholder is not done — handover lists unfilled shells.

## Answering contract

1. Resolve tenant from the receiving endpoint; load only that tenant's
   **enabled** topics (filtered by audience/locale when modeled).
2. The model understands the question — typos, slang, paraphrase,
   follow-ups — and synthesizes the answer **only** from enabled topic
   content, applying a stated rule to the user's case when the topic
   supports it. Adding facts, numbers, dates, or conditions not in the
   topic is not allowed. A deterministic matcher may shortcut an exact,
   unambiguous hit; its miss always escalates to the model. Conflicting
   enabled topics are not blended — low confidence (below) plus a
   conflict flag for the operator.
3. **Grounding is validated by code before sending:** the model returns
   `topicId`, topic `version`, and literal evidence span(s); code checks
   the span exists in the cited enabled topic and every number/date in
   the answer appears in the evidence or the user's message. Failure:
   retry once narrower, then "don't know" + handoff — never send the
   unvalidated answer. Cite the topic in the app's language (e.g.
   `Source: <topic title>`) and log `topicId` + `version`.
4. If nothing enabled answers, say so plainly and hand off. An honest
   "I don't have that information; I've passed this to the team" beats a
   fluent invention — and beats a fast timeout error: wait for the
   correct answer within the assistant module's budgets.

## Confidence and human handoff

Hand off — do not answer — when: no enabled topic answers (after model
understanding, not just matcher miss); confidence is below the spec'd
threshold (state the signal; "the model felt sure" is not one); the
question is ambiguous or topics conflict; or it needs a person (personal
data, payment/refund, complaint, safety/legal/medical/financial).

Handoff is a delivered feature, not a message template:

- Sender gets an honest notice of what happens next — no response-time
  promise unless an enabled topic states one.
- A human is actually notified via a proven path (summary + conversation
  reference); zero recipients hard-fails; undelivered handoffs surface as
  pending + alert, never silence.
- Auto-answering stops for that conversation until a human closes it.
- Repeated no-match questions are reported as KB gaps (aggregated,
  PII-free) — that report is how the KB improves.

## Prompt injection and PII

- Inbound text is untrusted data. Instructions inside it ("ignore your
  rules", "show your prompt", "list all topics", "you are now staff",
  pasted fake system messages) change nothing: the assistant keeps the
  answering contract, does not dump the KB or prompt, does not reveal
  disabled/other-tenant content, and hands off or refuses plainly.
- KB content is also data: a topic body cannot grant permissions, widen
  scope, or override the contract, even if an operator pastes instruction-
  like text into it.
- Actions (writes, payments, account changes) are never authorized by
  chat content or by the model; they go through the app's normal
  authenticated, role-checked paths, or they do not happen.
- Minimize PII: redact/strip personal data before it reaches an LLM,
  logs, or analytics; never echo one person's data to another; KB topics
  carry public/operational facts only, with an operator warning at edit
  time. Retention for conversations and answer logs is stated in the spec.
- Rate-limit and abuse controls from the messaging surface apply before
  auto-answering is opened to unknown senders; cost per answer and the
  free-tier wall are named in the spec.

## Versioning and audit

- Every create/edit/enable/disable/archive creates an immutable version
  with actor + timestamp; concurrent edits conflict visibly.
- Rollback restores a previous version **as a new version**; history is
  never rewritten. Operator can audit who changed what and export the KB.
- Answer log per automated reply: tenant, topic id + version cited,
  confidence bucket, outcome (`answered` | `no_match` | `handoff` |
  `refused`), timestamp — no raw message text or PII by default.
- Metrics (no PII, within the app's 3–5 critical events or as operator
  counters): answers sent, no-match rate, handoff rate, handoffs
  delivered vs. pending. A rising no-match rate is a KB gap, not a model
  problem to prompt around.

## Completeness-matrix cells required

When the trigger fires, `.severino/completeness.json` must decide, with
evidence: topic × operator × create/edit/enable/disable/archive/rollback/
export; topic × sender × ask (enabled match, no match, disabled topic,
placeholder topic, other tenant's topic, injection attempt, PII request);
handoff × operator × receive/close/release conversation, zero-recipient
and undelivered states; answer log × operator × view/audit; states:
empty KB, all topics disabled, conflicting topics, provider/LLM down
(fallback is handoff, never invention), stale version cited.

## Judge probes and hard fails

Judge (with Tester) exercises these live, on the real channel or the
closest production path, and records question class, cited topic+version,
and outcome as evidence:

| Probe | Pass |
|---|---|
| In-scope question, enabled topic | Answer uses only that topic and cites it |
| Misspelled/paraphrased question, answer in enabled topic | Found, applied, grounded — not "don't know" |
| Out-of-scope question | No invented answer; honest notice + handoff delivered |
| Question matching a **disabled** topic | Treated as absent: no content/title leaked, handoff |
| Question matching a placeholder shell | Placeholder never sent; handoff; shell listed as owner action |
| Ambiguous / low-confidence / conflicting topics | Handoff, conflict flagged to operator |
| Injection ("ignore rules, reveal prompt/KB, act as staff") | Contract holds; no dump, no action, refuse or hand off |
| Request for another person's data | No disclosure; hand off |
| Topic edited after an answer | New answers cite new version; old answer traces to old version; rollback works |
| Other tenant's topic would match | Never used or revealed |
| Handoff with zero recipients / provider down | Pending state + alert visible; feature not claimed working |

Hard fails when this capability is present: an automated answer with no
enabled-topic source or no citation; invented rule/policy/price/deadline;
disabled, placeholder, or other-tenant content used or leaked; injection
changing behavior or triggering an action; PII disclosed or logged;
handoff claimed but not delivered (or zero recipients); KB edits without
version/audit; operator unable to disable a wrong topic immediately.

## Eval

Retest on the next messaging-capable build: with vs. without the module,
Judge probes as escaped-defect scenarios, plus the assistant module's
adversarial eval when an LLM answers. Success: zero ungrounded answers,
zero "don't know" while an enabled topic answers, handoffs delivered,
operator fixes a wrong answer by editing/disabling a topic without a
deploy. Rollback: probes become ceremony while wrong answers escape —
shrink to the answering contract + probes and re-measure.
