# Agents

Severino's team: nine specialized roles that collaborate like a small software team. Each definition is model-agnostic — mission, inputs, outputs, procedure, anti-patterns, permissions, and stopping criteria — so any model or harness can run them.

| Agent | Role |
|---|---|
| [orchestrator](orchestrator.md) | Tech lead: decomposes, sequences, keeps state, decides done |
| [spec](spec.md) | Product: idea → requirements + testable acceptance criteria |
| [architect](architect.md) | Smallest design that fits the spec and the free tier |
| [ux-designer](ux-designer.md) | Design: journeys, screens, feedback system, measured visual evidence vs hard budgets (mobile-first, AI-in-UX) |
| [implementer](implementer.md) | Code, feature by feature, verified increments |
| [tester](tester.md) | Skeptic: tests, end-to-end verification, findings |
| [reviewer](reviewer.md) | Independent review: correctness, security, simplicity |
| [judge](judge.md) | Independent product/UX verdict: action completeness, budgets, visual evidence, hard fails, escaped defects = process FAIL |
| [deploy](deploy.md) | Release: free deploy via Flutter + Firebase + GitHub Actions |

Each agent is a stage identity: what it receives already decided, what it owns, what is not its problem yet, and the artifact it hands off — so no stage solves later stages' problems early.

Flow: `Spec (+ completeness matrix) → Architect → UX Designer → Orchestrator (plan) → Implementer → Tester (live-app E2E gate) → Reviewer → Judge (product/UX verdict) → Deploy → live URL`, looping per feature. Judge can fail a green checklist. State lives in repo files, not in context windows.
