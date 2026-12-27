# Conditional Module: Social Identity

Applies whenever an app offers sign-in through an external identity
provider (Google, Apple, or any OAuth/OIDC provider) alongside or instead
of its own credentials. When absent, it costs no context.

## Trigger

Load this module if the brief or diff adds a provider sign-in button, an
OAuth/OIDC flow, account linking, or a provider enablement step in the
auth console.

## Principle: an alternative identity, never a loose account

A social provider is an **alternative identity linked to an existing
person/account** — the same first-class treatment as any collected login
identifier (unique in scope, editable, resolves to the same account).
It is never a shortcut that mints an account with access on its own.

## Anti-patterns (never ship these)

- **Loose social account:** provider sign-up silently creates an account
  with access, bypassing the approval/invitation everyone else needs.
- **Unverified-email matching:** linking by an e-mail the provider did
  not verify, or by display name/photo.
- **Assumed takeover:** a divergent provider e-mail, or one matching a
  different account, signing into that account anyway.
- **System account via provider:** the separate system/admin account
  resolving through a social provider.
- **Replacing existing login:** removing/degrading e-mail/phone +
  password, or unlinking that strands the person with no credential.
- **Pretend enablement:** shipping the button before the provider is
  enabled in the auth console, or claiming it works before a real
  provider sign-in completed live.

## Required behavior

1. **Link by verified e-mail, unique in scope.** A provider identity
   whose verified e-mail matches exactly one existing account in scope
   links to that account and signs in as that person, with that
   account's roles — no new account, no extra access.
2. **No match = approval queue, no access.** A provider sign-up with no
   matching account lands in the same pending-approval / pre-registration
   state as any unapproved registration: it can see its own pending
   state and nothing personal until approved/linked by whoever approves
   registrations. Approval links it to the account created or chosen
   then; rejection leaves no access and no orphan data.
3. **System/admin stays separate.** Provider sign-in never resolves to
   the system/admin account, even on e-mail match; that account's
   recovery contact is not a provider login either.
4. **Existing login keeps working.** E-mail/phone + password sign-in,
   recovery, and password change are unchanged. Linking and unlinking
   happen in the profile, with explicit confirmation, showing which
   provider identity is linked; unlinking is refused (or requires
   setting a password first) when it would leave no credential.
5. **Mismatch is an objective error.** Divergent e-mail, already-linked
   provider identity, or unverified provider e-mail produce a plain
   error naming the state and the next step — never a silent merge,
   never a hint about whether another account exists beyond what the
   app already reveals at sign-in.
6. **Console enablement is a prepared human step when irreducible.**
   Enabling the provider in the auth console may be an act only the
   owner can perform. Ship code + objective error for the
   not-yet-enabled state first, prepare the human-step card
   (`docs/human-steps-card.md`: exact console destination, field named,
   one-line ask), and resume verification after it without a new order.
   Until a live provider sign-in succeeds, the feature is reported as
   pending that step — never as done.

## Matrix cells and evidence

Completeness cells: provider identity × matched account / no match /
divergent e-mail / unverified e-mail / already linked to another
account / system-account e-mail / other scope (tenant) / provider not
enabled in console / provider unavailable; link and unlink from the
profile with confirmation; pending-approval state visible to approver
and to the waiting person; existing credential login and recovery
unchanged. Evidence is live: sign in through the real provider as a
matched person, as an unmatched person (lands pending, sees no personal
data), and the system account refused via provider.

## Gate

Apps with provider sign-in declare `.severino/social-identity.json`;
the template gate (`tool/social_identity_gate.mjs`) fails closed when
provider sign-in code exists without the manifest, or the manifest
declares anything weaker than: linking by verified e-mail unique in
scope, unmatched sign-up to approval queue with no access, system
account excluded, existing login preserved, profile link/unlink with
confirmation, mismatch never assuming an account, and console
enablement declared as a prepared human step (named by `humanStepId`
in `.severino/human-steps.json`) or verified automated.

## Judge hard fail

When this module triggers, a provider sign-in that creates an
unapproved account with access, links on unverified/divergent e-mail,
resolves to the system account, breaks the existing credential path,
or is claimed working before a live provider sign-in is a **hard fail**
(`social_identity_unlinked`) regardless of UX or checklist score.
