# Retro spec: optional contact field becomes immutable; fresh login unproven

- Date: 2026-12-18
- Status: proposed (spec only; implementation needs maintainer approval)
- Source: finished app retro, anonymized; account-based app, personal data, small scale
- Consent: owner approved publishing this anonymized text on 2026-12-18
- Privacy scan: project/client names, URLs, ids, secrets searched; clean
- Dedup search: retro-specs folder; no duplicate

## Problem

A contact field optional at account creation could never be added, changed,
or removed afterward, so an account created quickly lost that recovery
channel forever. Separately, a structural auth change broke fresh sign-in
for the system account while a persisted session kept working, masking the
regression until someone signed out.

## Generic principle + admission

- Principle (domain nouns removed): optional at creation never means
  immutable for life; identity used by the auth provider is decoupled from
  editable contact identifiers; every collected identifier (e.g. phone
  required + email optional) is an alternative unique login to the same
  account/password, username autofill accepts all of them; a system account is not a person; any auth
  change is proven by a fresh sign-in, never by a persisted session.
- Capability trigger: all apps with accounts (near-universal).
- Illustrative example: an admin creates a person with only a phone number;
  adding an email later must be a normal edit, with uniqueness enforced,
  and then email+password and phone+password both sign in.
- Scores: recurrence high | error cost high (lockout, lost recovery) |
  transferability high | executability high (matrix cells + smoke variant) |
  context+burden cost low
- Tier: core boundary — universal, costly, checkable.
- Stack/process prescription: in the Flutter+Firebase template, keep the
  Auth email synthetic and immutable per uid; real email/phone live as
  editable, uniquely indexed contact data; login resolves the identifier
  server-side; system admin verified on its own path.

## Evidence

- Fact: owner found the immutable-optional-field hole after handover;
  fresh sign-in failed after an auth refactor while an old session worked;
  a migrated membership misclassified as a person diverted verification.
- Inference: completeness matrix asked who creates whom, but not the full
  lifecycle of each identifier, nor fresh-login proof after auth changes.
- Opinion: none needed; both failures are observable.

## Escaped defect / friction

- Journey + actor: admin edits a person; system admin signs in fresh.
- Severity + who found it: high; owner.
- Earliest stage that could have caught it: Spec (matrix cells), Tester
  (fresh-login smoke after auth change).
- Cause class: matrix gap; gate accepted proxy (persisted session).

## Proposed change

- `docs/completeness-matrix.md`: mandatory identity/contact lifecycle
  cells — add/change/remove each optional identifier with uniqueness,
  each identifier proven as a working login (same password),
  system-vs-person account distinction, recovery channel changes.
- `agents/tester.md` + smoke gate: after any auth/identity change, smoke
  must include sign-out + fresh sign-in for admin and one person role.
- `agents/judge.md` / `docs/product-judge.md`: optional-but-immutable
  identifier and unproven fresh login are hard fails.

## Alternatives

- Do nothing: recurrence in every account app; lockout risk stays.
- Prose-only reminder: insufficient; both holes survived prose.
- Other: template-only fix; rejected, principle is stack-independent.

## Non-goals

No specific provider migration tooling; no password policy changes.

## Eval experiment

- Retest: next account-app build/evolution; Judge checks lifecycle cells
  and fresh-login evidence.
- Conditions: with vs without the new cells; n=1 directional first.
- Success: edit-contact journey and fresh login pass without owner hole.
  Failure/rollback: cells produce ceremony without catching defects;
  shrink to checklist line.
- Context cost: small matrix/Judge additions, loaded at spec/judge time.
  Burden cost: zero extra owner questions.

## Open questions

None; defaults approved by owner 2026-12-18.
