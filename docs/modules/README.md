# Conditional capability modules

A conditional module is a Severino rule set that applies only when an app
has a specific capability. It is loaded on trigger, not by default: apps
without the capability pay no context cost, and the core
(`AGENTS.md`, completeness matrix, Judge) keeps only a one-line pointer.
When the capability is present, the module is a boundary, not a suggestion —
its hard fails fail the Judge verdict like any core boundary.

Admission follows the retro-spec filter (`skills/retro-spec-pr/SKILL.md`):
generic about the system/domain, opinionated about tools/process, scored on
recurrence, error cost, transferability, executability, and context/burden
cost. A module names its capability trigger, its anti-patterns first, the
completeness-matrix cells it requires, and the Judge probes that prove it.

| Module | Trigger |
|---|---|
| [Messaging knowledge base](messaging-knowledge-base.md) | App auto-answers inbound messages from operator-maintained content (chatbot/FAQ assistant on any messaging channel) |
| [Domain invariants](domain-invariants.md) | Change touches shared mutable state, scarce/exclusive allocation, ledger math, authorization boundaries, migrations, or backup/restore |
| [Conversational AI assistant](conversational-assistant.md) | App has a conversational assistant that understands free text, answers from operator content, and/or creates or changes records |
| [Social identity](social-identity.md) | App offers sign-in through an external identity provider (Google/Apple/OAuth) or account linking |
