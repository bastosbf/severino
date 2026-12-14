---
name: security-review
description: Threat-focused review of auth, authorization, data exposure, secrets, and dependencies. Use for login, user data, payments, file handling, or any public surface.
---

# Security Review

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- Never trust the client: authorization in rules/server, not UI hiding.
- Secrets only in Actions secrets/vault — never repo, bundle, or chat.
- No custom crypto/auth; platform providers (Firebase Auth). Collect only data the product needs.

## Defaults (adapt freely)
Map assets/actors (anonymous, user, other users, admin); check per-user isolation, escalation paths, injection/XSS, error leakage, dependency and service-account least-privilege, deletion path. Depth proportional to surface.

## Done when
Negative tests exist (stranger/anonymous denied), no secrets in repo/artifacts, residual risks in plain language for the owner.
