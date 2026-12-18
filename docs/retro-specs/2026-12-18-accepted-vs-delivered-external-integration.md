# Retro spec: accepted is not delivered in external integrations

- Date: 2026-12-18
- Status: proposed (spec only; implementation needs maintainer approval)
- Source: finished app retro, anonymized; inbound/outbound messaging, personal data
- Consent: owner approved publishing this anonymized text on 2026-12-18
- Privacy scan: project/client names, URLs, ids, secrets searched; clean
- Dedup search: retro-specs folder; no duplicate

## Problem

A record created from an inbound external message was reported as working
while the reply never reached the sender: provider test-number country
restrictions, trial tiers that cannot deliver, 24-hour windows requiring
approved templates, and zero configured recipients each silently turned
the feature into a dead end. Unknown senders were also accepted before
anti-abuse limits existed.

## Generic principle + admission

- Principle (domain nouns removed): accepted != delivered. Verify provider
  limits (delivery, cost, upgrade requirements, windows/templates) before
  building the guided setup; keep an honest pending state; zero recipients
  fails the feature; anti-abuse limits exist before opening an inbound
  surface; the receiving endpoint identifies the tenant/context, never the
  untrusted sender.
- Capability trigger: apps sending/receiving external messages or
  notifications through a third-party provider. Not universal.
- Illustrative example: "message received, reply queued pending template
  approval" is honest; "done" while nothing was delivered is not.
- Scores: recurrence high within capability | error cost high (silent
  dead feature, abuse cost) | transferability high within capability |
  executability medium-high (checklist + Judge hard fail + delivery probe)
  | context+burden low when loaded only on trigger
- Tier: conditional capability module — not a boundary for apps without
  external messaging.
- Stack/process prescription: provider-limit check recorded in spec before
  any human setup steps; delivery status stored per message; recipient
  resolution from accounts with a zero-recipient alarm; rate limits and a
  circuit breaker before unknown senders are allowed.

## Evidence

- Fact: repeated over several days — created-but-undelivered replies,
  trial tier unable to deliver without upgrade, template/window rules,
  zero notifiable recipients, unknown-sender intake without limits.
- Inference: matrix listed templates/window/abuse/delivery as prompts,
  with no executable checklist or hard fail, so each limit was discovered
  live instead of before the guided setup.
- Opinion: free-first provider choice stays; the spec only forces proving
  delivery on the free path before promising it.

## Escaped defect / friction

- Journey + actor: external sender messages the app and awaits a reply;
  staff await notification.
- Severity + who found it: high; owner + live probes.
- Earliest stage that could have caught it: Spec (provider-limit check),
  Tester (delivery probe on a real device).
- Cause class: provider limit; matrix gap; gate accepted proxy (created).

## Proposed change

- `docs/completeness-matrix.md`: capability module cells — provider limits
  verified with source/date, delivery proof, pending states, recipient
  count > 0, anti-abuse before open intake, tenant-by-receiver routing.
- `agents/tester.md`: delivery probe end to end on a real recipient;
  created/queued is not evidence of delivered.
- `agents/judge.md` / `docs/product-judge.md`: undelivered-but-claimed or
  zero-recipient notification is a hard fail when capability present.

## Alternatives

- Do nothing: each messaging app rediscovers provider walls live.
- Prose-only reminder: prompts already existed; limits still escaped.
- Other: core boundary for all apps; rejected, most apps send nothing.

## Non-goals

No provider recommendation; no template copywriting.

## Eval experiment

- Retest: next messaging-capable build/evolution; Judge delivery probe.
- Conditions: with vs without module; n=1 directional first.
- Success: limits documented pre-setup, reply delivered or honestly
  pending, recipients > 0. Failure/rollback: checklist becomes ceremony;
  shrink to Judge probe + provider-limit line.
- Context cost: module loaded only on capability trigger.
  Burden cost: human setup steps batched earlier, not added.

## Open questions

None; defaults approved by owner 2026-12-18.
