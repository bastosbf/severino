# Conditional Module: Domain Invariants

Applies whenever a change touches **shared mutable state, scarce or exclusive
allocation, financial/ledger math, authorization boundaries, data migrations,
or backup/restore** — on any stack (web, mobile, backend API, CLI, worker).
When absent, it costs no context.

## Trigger

Load this module if the brief or diff involves any of:
- Finite or exclusive resources (time slots, seats, inventory, rooms, unique
  keys/usernames, single-active flags).
- Multi-step state mutations that must succeed or fail together (transfers,
  status transitions, counters + records).
- Retried or webhook-driven writes (payments, notifications, queues, imports).
- Role/tenant/owner access boundaries or irreversible deletions.
- Schema/data migrations or export/backup + restore flows.

## Anti-patterns (never ship these)

- **Start-unit-only locking:** claiming only the first slot/unit of a
  multi-unit reservation lets overlapping concurrent requests both succeed.
  Claim **every** occupied unit atomically for the full duration.
- **Check-then-write outside a transaction:** reading "available" on the client
  (or in one query) and writing in a separate step creates a race window.
  Enforce the constraint atomically on the server/database.
- **Non-idempotent retries:** repeating a request/webhook/import creates
  duplicate records, double charges, or doubled counters. Use deterministic
  idempotency keys and deduplication constraints.
- **Incomplete restore:** backing up domain records while omitting locks,
  claims, sequences, unique-index docs, or derived state lets restored records
  be re-allocated or corrupt totals.
- **UI-only authorization:** hiding a button or filtering client-side is not
  access control. Enforce owner/role/tenant isolation at the server, database
  rules, or API layer and test the denied path.
- **Blind migrations:** mutating live data without a dry-run, backup reference,
  compatibility window, or rollback/forward-fix note.
- **Code-reading as proof:** asserting concurrency or restore safety without
  an executable test.

## Required invariant record (in `SPEC.md`, `DESIGN.md`, or PR brief)

For each triggered surface, name:
1. **Invariant:** the statement that must always hold (for example, "at most one
   confirmed booking covers any barber + minute").
2. **Enforcement point:** database transaction/constraint, server lock,
   idempotency key, or security rule — never client-only code.
3. **Failure mode on conflict:** deterministic error/status returned to the
   caller, with no partial side effects.
4. **Restore/migration coverage:** which auxiliary records (claims, locks,
   counters, audit links) must move together.

## Executable evidence required

| Class | Minimum proof |
|---|---|
| Exclusive / multi-unit allocation | Concurrency test firing overlapping parallel writes where exactly one commits and the loser fails cleanly |
| Multi-step mutation / idempotency | Failure-injection or replay test proving no partial state and duplicate delivery yields one effect |
| Authorization / tenant isolation | Negative test proving anonymous, wrong-role, and cross-tenant requests are denied |
| Backup / restore | Restore into clean state, verify auxiliary claims/locks exist, then attempt conflicting reallocation and confirm denial |
| Data migration | Dry-run against realistic/anonymized sample data plus row/invariant check before and after, and rollback note |

## Stack notes

- **Firestore / NoSQL:** claim document per occupied unit written inside one
  transaction/batch with create-only rules; export/restore includes claim docs;
  prove with emulator rules/transaction tests.
- **Relational SQL:** enforce with `UNIQUE`, exclusion constraints (e.g.
  PostgreSQL `EXCLUDE USING gist`), `SELECT ... FOR UPDATE`, or serializable
  transactions; test concurrent sessions against a real test database.
- **APIs / webhooks / queues:** require idempotency key with unique storage
  constraint; verify signature before mutating; replay the same event twice in
  tests.

## Judge / Reviewer hard fail

When this module triggers, shipping a known invariant without server-side
atomic enforcement, letting overlapping concurrent claims both succeed, or
restoring records without their claims/locks is a **hard fail** (`domain_invariant`)
regardless of UX or checklist score.
