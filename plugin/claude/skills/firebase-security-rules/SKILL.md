---
name: firebase-security-rules
description: Write/test deny-by-default Firestore rules with per-user isolation. Use for Firestore features or security review.
---

# Firebase Security Rules

> Execution contract: `AGENTS.md`.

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
