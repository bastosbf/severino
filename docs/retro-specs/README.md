# Retro specs

Anonymized improvement proposals learned from finished apps/features,
written with `skills/retro-spec-pr/SKILL.md` and landed spec-only: direct commit by the repo owner/maintainer, spec-only PR from everyone else.
No project/client names, PII, URLs, or secrets belong here — generic
failure shape, evidence class, cause, proposed change, and the eval that
would prove it helped. Severino is generic about the system/domain and
opinionated about tools/stack/process: a lesson enters only as a
transferable principle triggered by a capability (not a domain), scored
on recurrence, error cost, transferability, executability, and
context/burden cost, and tiered as core boundary, conditional capability
module, template/tool opinion, example only, or reject/local. Domain
examples illustrate; they never become the rule. Implementation starts only after maintainer
approval of the spec. Copy `TEMPLATE.md` to
`<yyyy-mm-dd>-<slug>.md` for a new proposal; search this folder plus
issues/PRs before drafting a duplicate.

## Backlog (proposed, not yet specced)

Generic principles awaiting full specs, in rough priority order:

- Deploy truth: evidence chained commit -> CI run -> live version/bundle
  -> smoke; stale UI/cache is never the source (core process boundary).
- Human-step burden: approvals and guided steps batched, one guided step
  at a time, never ask what is verifiable without the owner, sign-in
  accessible to credential vaults; measure interventions (core process).
- Reference/imported data: canonical identity + aliases, merge without
  losing relations, provenance + freshness/expiry, duplicates suppressed
  (conditional: imports reference data).
- Payload separate from metadata; idempotent migration with counts and
  rerun = 0; cross-tenant isolation test with strict-mode trigger;
  view-as impersonation with real audited writes, never a read-only test
  mode in production (all conditional by capability).
- Context budget: retro additions compensate their context cost;
  procedural skills must pay for their tokens (core process).
