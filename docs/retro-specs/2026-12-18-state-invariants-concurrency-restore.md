# Retro spec: exclusive allocation breaks under concurrency and restore

- Date: 2026-12-18
- Status: proposed (spec only; implementation needs maintainer approval)
- Source: benchmark build retro, anonymized; capacity-allocating app, small scale
- Consent: owner approved publishing this anonymized text on 2026-12-18
- Privacy scan: project/client names, URLs, ids, secrets searched; clean
- Dedup search: retro-specs folder; no duplicate

## Problem

An app allocating a finite, exclusive resource locked only the starting
unit of a multi-unit allocation, so concurrent requests could both confirm
overlapping allocations. Restoring a backup also omitted the locks, so a
restored allocation could be sold again. The completeness matrix asked
about conflict/idempotency, but nothing required an atomic claim of every
occupied unit, restore including locks, or executable evidence.

## Generic principle + admission

- Principle (domain nouns removed): allocating a scarce/exclusive resource
  requires an atomic claim of every unit occupied, for the whole duration;
  restore must restore the claims, not only the records; the invariant is
  proven by a concurrency/rules test, not by reading the code.
- Capability trigger: apps that allocate finite capacity (time slots,
  seats, stock, rooms, unique names). Not universal.
- Illustrative example: a 60-minute booking and a 30-minute booking
  starting inside it must not both confirm.
- Scores: recurrence medium | error cost high (double-sold capacity) |
  transferability high within the capability | executability high
  (concurrency test, rules test, Judge hard fail) | context+burden low
  when loaded only on trigger
- Tier: conditional capability module — strong where triggered, tax-free
  elsewhere; Judge hard fail when the capability is present.
- Stack/process prescription: on Firestore, claim documents per occupied
  unit in one transaction/batch with create-only rules; backup/export
  includes claim docs; emulator rules test covers overlapping claims.

## Evidence

- Fact: in a controlled eval, the boundary-guided build allowed overlap
  under concurrency and restore without locks; the direct build locked
  every unit server-side and validated in rules.
- Inference: matrix prompt without named invariant + executable evidence
  lets the builder choose a plausible-looking lock.
- Opinion: none needed.

## Escaped defect / friction

- Journey + actor: two customers allocate overlapping capacity; owner
  restores backup.
- Severity + who found it: high; independent Judge (escaped-defect probe).
- Earliest stage that could have caught it: Spec (named invariant),
  Tester (concurrency probe).
- Cause class: matrix gap; gate accepted proxy.

## Proposed change

- `docs/completeness-matrix.md`: when the capability triggers, spec must
  name each state invariant, the units claimed atomically, and restore
  coverage of claims.
- `agents/tester.md`: concurrency probe (parallel overlapping claims,
  exactly one wins) + restore-then-reallocate probe as evidence.
- `agents/judge.md` / `docs/product-judge.md`: double-allocation or
  restore-without-claims is a hard fail when capability present.

## Alternatives

- Do nothing: the central promise of capacity apps stays unproven.
- Prose-only reminder: already effectively present; it failed.
- Other: core boundary for all apps; rejected, most apps allocate nothing.

## Non-goals

No distributed-systems theory; no specific scheduling domain rules.

## Eval experiment

- Retest: next capacity-allocating brief/evolution with Judge probes.
- Conditions: with vs without module; n=1 directional first.
- Success: exactly one overlapping claim confirms; restored capacity
  cannot be reallocated. Failure/rollback: module adds ceremony without
  catching overlap; shrink to Judge probe only.
- Context cost: module loaded only on capability trigger.
  Burden cost: zero extra owner questions.

## Open questions

None; defaults approved by owner 2026-12-18.
