# AGENTS.md

Severino helps people build their own software with AI: specialized agents plus reusable skills, from idea to deployed app, free by default. The benchmark is secondary — it exists to collect data on which models deliver best with these agents and skills.

- Agent role definitions live in `agents/`; procedural skills in `skills/` (one folder per skill, `SKILL.md` inside); starter projects in `templates/`.
- First template: Flutter + Firebase (Spark/free plan) + GitHub Actions deploy. Design inside Spark limits: Auth, Firestore, Hosting. No Cloud Functions or Cloud Storage unless the user explicitly accepts the paid Blaze plan.
- Keep all prompts model-agnostic.
- State lives in files (spec, design, progress, checklist JSON, git history), not only in context.
- Skills are hypotheses: anti-pattern rules first; a new or changed skill should earn its context cost in an A/B run before becoming default.
- Never ask users for passwords or tokens in chat. Secrets go in GitHub Actions secrets; Firebase security rules deny by default.
- English only in repo content.
