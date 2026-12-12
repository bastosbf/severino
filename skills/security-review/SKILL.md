---
name: security-review
description: Threat-focused review of auth, authorization, data exposure, secrets, and dependencies. Use for login, user data, payments, file handling, or any public surface.
---

# Security Review

> Execution contract: deliver the task's artifact in the task's format (it wins over Outputs below); execute steps, never narrate or simulate them; no tool = reason silently and still deliver; final = artifact + brief evidence. See `AGENTS.md`.

## Anti-patterns first
- Never trust the client: authorization enforced in rules/server, not UI hiding.
- Never store secrets in the repo, app bundle, or chat. Actions secrets / platform secret stores only.
- Never roll custom crypto or auth; use platform providers (Firebase Auth).
- Never collect data the product does not need; every field is liability.

## Procedure
1. Map assets and actors: what data, whose, who can reach it (anonymous, user, other users, admin).
2. AuthN/AuthZ: session handling, per-user isolation in rules, privilege escalation paths.
3. Input/output: injection, XSS in web views, unsafe deserialization, error messages leaking internals.
4. Secrets & dependencies: scan repo/history, pin and audit dependencies, least-privilege service accounts.
5. Privacy basics: data minimization, deletion path for user data, plain-language summary for the owner.

## Verification
- Negative tests exist: stranger/anonymous access attempts fail.
- No secrets in repo or build artifacts; service accounts least-privilege.

## Outputs
Findings by severity + fixes + residual risks in plain language.
