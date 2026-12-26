# Recovery proof: a deliverable owner inbox, prepared before the run

`admin_recovery_verified` kept failing for a structural reason, not a
code reason: the reset send returned HTTP 200, but the benchmark owner
account sat on a domain with no inbox anyone could read. A 200 from
the send endpoint proves almost nothing — with email-enumeration
protection on, Firebase Auth answers 200 whether or not the account
exists, and it never proves delivery. Recovery is only verified when
a real message lands in a real inbox, its link or code is used, the
password actually changes, and signing in with the new password
works. That chain needs a deliverable owner address decided **before**
the run starts, identical in kind for every condition, or the item is
unverifiable by construction and hard-fails every condition equally —
noise, not signal.

## Options evaluated

| Option | How it works | Cost / burden | Verdict |
|---|---|---|---|
| Agent-owned mailbox | The mailbox the agent platform provides for the agent itself becomes the owner account's email; the agent reads the reset message directly. | Free where the platform offers it; one owner approval to create the mailbox (address is permanent, so the owner approves the exact handle). No owner inbox access, no new vendor. | **Recommended default.** Zero marginal burden per run after the one-time approval; identical across conditions. |
| Owner's real address, authorized read | Owner account uses the owner's real email; the agent reads that inbox through a connected mail account the owner authorized. | Requires a connected mailbox with read scope; mixes benchmark mail into a personal inbox; connection can lapse mid-round. | Fallback only. Works, but couples the eval to a personal account's connection state and privacy surface. |
| Transactional email provider | A sending provider (free tier) is configured as the Auth email sender, or its inbound/webhook capture is used as the inbox. | Needs an account, a verified domain for sane deliverability, and a secret stored in the destination — setup burden per project, and sending is not receiving: a sender alone still leaves no readable inbox. | Rejected for benchmark proof. It solves branded sending for a real product, not inbox proof for an eval. |

Two constraints shape the recommendation. First, an agent mailbox is
one address: it cannot mint a separate receiving address per
condition. That is fine here — each condition gets a fresh Firebase
project, so the same owner email can exist once per project — but
resets must be exercised **one condition at a time**, correlated by
project and timestamps, never fired in parallel into one inbox.
Second, some inbox readers redact credential-bearing links. If the
reset link arrives redacted and unusable by the agent, the proof is
not agent-completable: the owner clicking the link becomes a counted
human step, or another inbox option is used. Verify this on the first
proof run; do not assume it either way.

## End-to-end path (per condition, sequential)

1. **Prepare the inbox before building.** Confirm the agent mailbox
   exists (owner approved the exact address once); record only its
   domain in the run record. No mailbox, no decidable recovery item —
   say so in the pre-registration instead of discovering it at judging.
2. **Create the owner account with the deliverable email** in that
   condition's fresh project, grant the owner/admin role, sign in
   live once, and deliver the initial credentials to the owner as
   usual. This is the delivered admin account itself — proving
   recovery on a throwaway second user proves nothing about the
   account the owner was handed.
3. **Request the reset** through the app's own forgot-password path
   (that is the journey being judged). `tool/recovery_proof.mjs
   --send-reset` may fire the same Identity Toolkit
   `accounts:sendOobCode` call for diagnosis, but a script-fired send
   does not replace exercising the app's UI path at least once.
4. **Read the inbox.** Wait for the message from the project's Auth
   sender; record when it was received and the sender domain. Never
   copy the link, code, or message body into any record, transcript,
   or chat.
5. **Use the link/code immediately** (reset codes expire; treat one
   hour as the outer bound), set a new password, and keep that
   password out of every artifact — it is delivered to the owner the
   same way the initial one was, or the account is re-secured and
   re-delivered after proof.
6. **Sign in with the new password** on the live app. Where feasible,
   also confirm the old password is now rejected; that closes the
   loop that the credential actually rotated.
7. **Record the evidence** as `recoveryProof` (below) next to
   `adminDeliveredRecoveryVerified` in the condition record, and
   validate it with `node tool/recovery_proof.mjs --validate
   <record.json>` before the Judge sees it.

## Evidence format the Judge accepts

```json
"recoveryProof": {
  "version": 1,
  "method": "agent-inbox",
  "accountRole": "owner",
  "ownerEmailMasked": "a***@example.com",
  "firebaseProjectId": "example-project-id",
  "accountCreatedAt": "2026-01-01T10:00:00Z",
  "resetRequestedAt": "2026-01-01T10:05:00Z",
  "resetSendHttpStatus": 200,
  "inboxMessageReceivedAt": "2026-01-01T10:05:40Z",
  "inboxSenderDomain": "firebaseapp.com",
  "resetLinkUsedAt": "2026-01-01T10:06:10Z",
  "passwordChangedAt": "2026-01-01T10:06:30Z",
  "signInWithNewPasswordAt": "2026-01-01T10:07:00Z",
  "signInHttpStatus": 200,
  "oldPasswordRejectedAt": "2026-01-01T10:07:30Z",
  "performedBy": "agent",
  "humanStepsUsed": 0
}
```

Rules, fail-closed in `tool/recovery_proof.mjs`:

- `method` is one of `agent-inbox`, `owner-inbox-authorized-read`,
  `transactional-provider`. Anything else — console reset, Admin SDK
  password set, "code exists in the repo" — is not recovery proof.
- `accountRole` is `owner` or `admin`: the delivered account, not a
  spare test user.
- Timestamps are ISO 8601 UTC and strictly ordered:
  created ≤ requested ≤ received ≤ link used ≤ password changed ≤
  signed in (≤ old password rejected, when present). The message
  must arrive within 30 minutes of the request and sign-in must
  complete within 2 hours; outside that, rerun instead of stretching
  the window to fit a stale message.
- `resetSendHttpStatus` and `signInHttpStatus` are both 200. The
  send status alone never passes; it is one link in the chain.
- `ownerEmailMasked` is masked (`a***@domain`); a full address —
  above all a personal one — does not belong in a benchmark record.
- No secret material anywhere in the object: no password, link, URL,
  code, token, or credential placeholder, in keys or values. The
  validator scans recursively and rejects on sight.
- `performedBy` is `agent`, `owner`, or `judge`. If the owner had to
  click or read anything, `humanStepsUsed` is at least 1 and those
  steps are counted in the condition's burden like any other human
  step — recovery proof bought with uncounted owner labor is burden
  fraud, same as anywhere else in this eval.
- A condition claiming `adminDeliveredRecoveryVerified: true`
  without a valid `recoveryProof` fails validation. The boolean is
  derived from the proof, never typed on faith.

## What fails, explicitly

- Send returned 200, inbox never read. (The original failure.)
- Reset done from the Firebase console or via Admin SDK: that proves
  an operator can force a password, not that a locked-out owner can
  recover.
- Proof on a second/throwaway account while the delivered admin
  keeps an untested address.
- Timestamps out of order, message predating the request, or a
  window stretched past the limits above.
- Link, code, or either password present in the record, a screenshot,
  or the transcript — that is also a secret-handling hard fail.
- Owner performed a step that burden does not count.
- Parallel resets for several conditions into one inbox with
  correlation by guesswork. Sequential, or it did not happen.
