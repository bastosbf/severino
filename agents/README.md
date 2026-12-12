# Agents

Severino's team: seven specialized roles that collaborate like a small software team. Each definition is model-agnostic — mission, inputs, outputs, procedure, anti-patterns, permissions, and stopping criteria — so any model or harness can run them.

| Agent | Role |
|---|---|
| [orchestrator](orchestrator.md) | Tech lead: decomposes, sequences, keeps state, decides done |
| [spec](spec.md) | Product: idea → requirements + testable acceptance criteria |
| [architect](architect.md) | Smallest design that fits the spec and the free tier |
| [implementer](implementer.md) | Code, feature by feature, verified increments |
| [tester](tester.md) | Skeptic: tests, end-to-end verification, findings |
| [reviewer](reviewer.md) | Independent review: correctness, security, simplicity |
| [deploy](deploy.md) | Release: free deploy via Flutter + Firebase + GitHub Actions |

Flow: `Spec → Architect → Orchestrator (plan) → Implementer → Tester → Reviewer → Deploy → live URL`, looping per feature. State lives in repo files, not in context windows.
