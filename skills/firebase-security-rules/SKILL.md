---
name: firebase-security-rules
description: Write and test deny-by-default Cloud Firestore security rules with per-user data isolation. Use for any feature that reads or writes Firestore, or when reviewing Firebase security.
---

# Firebase Security Rules

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- No server on the free path: **rules are the authorization layer.**
- Never `allow read, write: if true` or test-mode rules. Start deny-all, open the minimum.
- Owner checked in rules against `request.auth.uid`, never client-supplied fields. Validate types, required fields, size limits, immutable fields in rules — not only client.
- Rules are not filters: queries must match the rules' shape or they fail entirely.
- Rules versioned in repo, deployed by CI, tested (owner/stranger/anonymous, malformed writes) in the emulator.

## Defaults (adapt freely)
`users/{uid}/...` for private data, explicit paths for truly public data; public reads only where the product requires, writes authenticated + owner-checked. Document shapes are yours within the security model.

## Done when
Rules tests pass incl. negative cases; no world-writable path; normal flows get no permission-denied. Summarize who can access what in plain language.
