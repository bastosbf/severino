---
name: firebase-security-rules
description: Write and test deny-by-default Cloud Firestore security rules with per-user data isolation. Use for any feature that reads or writes Firestore, or when reviewing Firebase security.
---

# Firebase Security Rules

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

On the free path there is no server: **security rules are the backend's authorization layer.** Treat them with the same rigor as API code.

## Anti-patterns first

- Never deploy `allow read, write: if true` or time-boxed test-mode rules.
- Never trust client-supplied ownership fields: the document's owner must equal `request.auth.uid`, checked in rules, not in app code.
- Never validate only in the client. Rules must enforce types, required fields, and size limits on writes.
- Never use rules as a query filter: rules are not filters — a query that could return forbidden documents fails entirely. Queries must match the rules' shape.

## Procedure

1. Model data per user: `users/{uid}/...` for private data; a separate, explicit path for truly public data.
2. Start from deny-all, then open the minimum:
   - `allow read, write: if request.auth != null && request.auth.uid == uid;` on the user's subtree.
   - Public reads only where the product requires them; writes still authenticated and owner-checked.
3. Add write validation: required keys, types, string lengths, immutable fields (e.g. `createdAt`, owner id cannot change on update).
4. Write rules tests with `@firebase/rules-unit-testing` against the emulator: owner can, stranger cannot, anonymous cannot, malformed writes rejected.
5. Deploy rules through CI (`firebase deploy --only firestore:rules`) so rule changes are reviewed like code.

## Verification

- Rules tests pass in emulator, including negative cases.
- No path in the database is world-writable; every public-read path is intentional and documented.
- App queries succeed under the rules (no "permission-denied" in normal flows).

## Outputs

`firestore.rules`, rules tests, and a one-paragraph summary of who can access what, in plain language for the app owner.
