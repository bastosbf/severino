# Contributing to Severino

Severino is MIT-licensed and free to use. Contributions are welcome — with
one house rule that shapes everything else: **claims need evidence.**

## Language

English only in repo content (agents, skills, docs, templates, code
comments). Apps built *with* Severino speak their users' language; Severino
itself stays English.

## Proposing an agent or a skill

Skills are hypotheses, not assets. A skill costs context on every run; it
must earn that cost. Load `skills/author-agent-skill/SKILL.md` when
creating/editing an agent or skill; `node tool/agent_lint.mjs` enforces
the machine-checkable parts fail-closed in CI (agent/doc word caps,
duplicated paragraphs, trigger test cases in `eval/trigger-cases.json`,
catalog drift).

- **New/changed skill:** include A/B evidence — the same benchmark task(s)
  run with and without the skill, n ≥ 3 per condition where quota allows,
  results in `benchmark/results/` (see `benchmark/README.md`). A skill that
  only narrates procedure, or that makes a weaker model worse, does not
  merge as default; it may merge labeled experimental with the data attached.
- **Anti-patterns first.** "Never do X, because Y failed on <date>" beats
  examples and tutorials. Ground rules in a real failure when you can.
- **Execution contract is mandatory.** Every agent and skill carries it:
  deliver the artifact in the task's format, execute procedure instead of
  narrating it, final answer = artifact + brief evidence. Copy the wording
  from an existing skill; do not paraphrase it weaker.
- **New agent:** justify why an existing role cannot own the work, define
  its gate (what "done" requires from it), and wire it into
  `agents/orchestrator.md`, `agents/README.md`, and
  `docs/agents-and-skills.md` in the same PR. Catalog drift is a bug.
- Keep prompts model-agnostic. No vendor-specific tricks in core files.

## Retro specs from real builds

Finished an app/feature with Severino and saw what it should learn? Run
`skills/retro-spec-pr/SKILL.md`: anonymize project/client/PII/secrets,
separate fact/inference/opinion, name the escaped defect and cause,
search duplicates, get explicit owner consent to publish, and land a
**spec-only** `docs/retro-specs/<yyyy-mm-dd>-<slug>.md` (from
`docs/retro-specs/TEMPLATE.md`) with alternatives, eval experiment, and
context/burden cost. Severino is generic about the system/domain and
opinionated about tools/stack/process: propose the transferable
principle triggered by a capability, not a domain workflow — scored on
recurrence, error cost, transferability, executability, and
context/burden cost, tiered core boundary / conditional capability
module / template-tool opinion / example only / reject-local. Repo owner/maintainers with write access commit the
spec directly (no PR, no tag/release unless asked); everyone else opens a
spec-only PR. Implementation follows only after maintainer approval of
the spec; a retro change that also changes agents/skills/template will be
asked to split.

## Template changes

Templates are promises to strangers. A template change must keep the
clean-room path accurate:

- If you change setup steps, secrets, IAM roles, placeholders, or workflow
  behavior, update `templates/flutter-firebase/SETUP.md`,
  `templates/flutter-firebase/PREFLIGHT.md`, and
  `docs/human-steps-card.md` in the same PR.
- Docs must never claim CI does something it does not (e.g. deploying
  Firestore rules). If the workflow changes, every doc that describes it
  changes too — grep for the claim.
- Stay inside the free tier by default (Firebase Spark: Auth, Firestore,
  Hosting; no Functions/Storage). Anything requiring Blaze is opt-in,
  flagged before it is built, and documented with its wall.
- Security rules deny by default; rules changes need rules tests.
- Cache headers: `main.dart.js`, `index.html`, and
  `flutter_service_worker.js` are `no-cache` (no content hash in the
  filename — immutable caching there serves stale apps). Do not regress.

## Docs and lessons

- When a real run teaches something, add it to `docs/lessons-<date>.md`
  **and** encode it where it will be read at the right moment: agent file,
  skill, SETUP, or PREFLIGHT. A lesson that lives only in a lessons file
  will be re-learned the hard way.
- Honest status over marketing: unverified is labeled unverified, n=1 is
  labeled n=1.

## Benchmark

Hidden tests never enter this public repo. Free models first; budget runs
against free-tier quotas and record rate-limit failures as results, not
excuses.

## Pull requests

Small, one concern each, with evidence in the description: what was run,
what passed, what remains unverified. If your change affects the stranger
path (README quickstart, SETUP, PREFLIGHT, human-steps card), say how you
checked it still reads true end to end.
