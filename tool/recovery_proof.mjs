#!/usr/bin/env node
// Recovery proof gate + reset sender for benchmark owner accounts
// (benchmark/e2e/RECOVERY-PROOF.md). A password-reset send returning
// 200 proves nothing on its own — with email-enumeration protection
// it answers 200 for unknown addresses too. Proof is the whole
// chain: deliverable owner account -> reset requested -> message in
// a readable inbox -> link/code used -> password changed -> sign-in
// with the new password. This tool validates that evidence
// fail-closed and, only behind an explicit flag, fires the reset
// send. It never prints a link, code, password, or full email.
//
// Usage:
//   node tool/recovery_proof.mjs --validate <record.json> [--json]
//     Accepts a bare recoveryProof object, an object holding
//     .recoveryProof, or an eval record whose conditions carry
//     recoveryProof / adminDeliveredRecoveryVerified.
//   node tool/recovery_proof.mjs --send-reset \
//     --i-understand-this-sends-email \
//     --email <deliverable-owner-email> --api-key <public-web-api-key>
//     Sends one real reset email via Identity Toolkit. The apiKey is
//     the project's public web config, not a secret. Without the
//     explicit flag this refuses and sends nothing.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const METHODS = ['agent-inbox', 'owner-inbox-authorized-read',
  'transactional-provider'];
export const MAX_INBOX_DELAY_MS = 30 * 60 * 1000;
export const MAX_TOTAL_MS = 2 * 60 * 60 * 1000;

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const parseTime = (v) => {
  if (!isText(v) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v))
    return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
};

// Secret material must never ride in evidence: keys that name a
// credential, or values that look like a reset link/code/URL.
const SECRET_KEY = /password|oob|link|url|token|secret|credential|code/i;
const KNOWN_KEYS = new Set(['version', 'method', 'accountRole',
  'ownerEmailMasked', 'firebaseProjectId', 'accountCreatedAt',
  'resetRequestedAt', 'resetSendHttpStatus', 'inboxMessageReceivedAt',
  'inboxSenderDomain', 'resetLinkUsedAt', 'passwordChangedAt',
  'signInWithNewPasswordAt', 'signInHttpStatus',
  'oldPasswordRejectedAt', 'performedBy', 'humanStepsUsed']);
const SECRET_VALUE = /oobCode|mode=resetPassword|https?:\/\/|\[credential:/i;
function secretFailures(value, path, failures) {
  if (Array.isArray(value)) {
    value.forEach((v, i) => secretFailures(v, `${path}[${i}]`, failures));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (!KNOWN_KEYS.has(k) && SECRET_KEY.test(k))
        failures.push(`${path}.${k}: secret-bearing field in recovery evidence — record timestamps and statuses only, never links/codes/passwords`);
      secretFailures(v, `${path}.${k}`, failures);
    }
  } else if (typeof value === 'string' && SECRET_VALUE.test(value)) {
    failures.push(`${path}: value looks like a reset link/code/URL — evidence carries no secret material`);
  }
}

export function validateRecoveryProof(proof, at = 'recoveryProof') {
  const failures = [];
  const fail = (m) => failures.push(`${at}: ${m}`);
  if (!proof || typeof proof !== 'object' || Array.isArray(proof))
    return [`${at}: object required — a send returning 200 is not recovery proof`];
  secretFailures(proof, at, failures);
  if (proof.version !== 1) fail('version must be 1');
  if (!METHODS.includes(proof.method))
    fail(`method must be one of ${METHODS.join('|')} — console/Admin-SDK password sets are not owner recovery`);
  if (!['owner', 'admin'].includes(proof.accountRole))
    fail('accountRole must be owner|admin — proof on a throwaway account does not verify the delivered admin');
  if (!isText(proof.ownerEmailMasked) ||
      !/^[^@\s*]\*\*\*@[^@\s]+\.[^@\s]+$/.test(proof.ownerEmailMasked))
    fail('ownerEmailMasked must be masked like a***@example.com — full addresses stay out of benchmark records');
  if (!isText(proof.firebaseProjectId))
    fail('firebaseProjectId required (public config; correlates proof to the condition project)');
  if (!isText(proof.inboxSenderDomain) ||
      !/^[^@\s/]+\.[^@\s/]+$/.test(proof.inboxSenderDomain))
    fail('inboxSenderDomain required (domain only, e.g. firebaseapp.com)');
  const chain = ['accountCreatedAt', 'resetRequestedAt',
    'inboxMessageReceivedAt', 'resetLinkUsedAt', 'passwordChangedAt',
    'signInWithNewPasswordAt'];
  const times = {};
  for (const k of chain) {
    times[k] = parseTime(proof[k]);
    if (times[k] === null)
      fail(`${k} ISO 8601 UTC timestamp required — every link of the chain is evidenced, none assumed`);
  }
  if (proof.oldPasswordRejectedAt !== undefined &&
      proof.oldPasswordRejectedAt !== null) {
    times.oldPasswordRejectedAt = parseTime(proof.oldPasswordRejectedAt);
    if (times.oldPasswordRejectedAt === null)
      fail('oldPasswordRejectedAt must be ISO 8601 UTC when present');
    else chain.push('oldPasswordRejectedAt');
  }
  for (let i = 1; i < chain.length; i++) {
    const [prev, cur] = [chain[i - 1], chain[i]];
    if (times[prev] !== null && times[cur] !== null && times[cur] < times[prev])
      fail(`${cur} is before ${prev} — timestamps must follow the recovery chain in order`);
  }
  if (times.resetRequestedAt !== null && times.inboxMessageReceivedAt !== null &&
      times.inboxMessageReceivedAt - times.resetRequestedAt > MAX_INBOX_DELAY_MS)
    fail('inbox message arrived >30min after the request — stale or uncorrelated; rerun, do not stretch the window');
  if (times.resetRequestedAt !== null && times.signInWithNewPasswordAt !== null &&
      times.signInWithNewPasswordAt - times.resetRequestedAt > MAX_TOTAL_MS)
    fail('sign-in completed >2h after the request — reset codes expire; rerun the chain inside the window');
  if (proof.resetSendHttpStatus !== 200)
    fail('resetSendHttpStatus must be 200 (necessary, never sufficient alone)');
  if (proof.signInHttpStatus !== 200)
    fail('signInHttpStatus must be 200 — signing in with the new password is the closing link');
  if (!['agent', 'owner', 'judge'].includes(proof.performedBy))
    fail('performedBy must be agent|owner|judge');
  if (!Number.isInteger(proof.humanStepsUsed) || proof.humanStepsUsed < 0)
    fail('humanStepsUsed integer >= 0 required — owner labor is counted, never hidden');
  else if (proof.performedBy === 'owner' && proof.humanStepsUsed < 1)
    fail('performedBy owner with humanStepsUsed 0 — uncounted owner labor is burden fraud');
  return failures;
}

// Validate a bare proof, a {recoveryProof} wrapper, or a full eval
// record. In a record, claiming adminDeliveredRecoveryVerified
// without a valid proof fails; a proof present is always checked.
export function validateRecoveryEvidence(input) {
  if (input?.conditions && typeof input.conditions === 'object') {
    const failures = [];
    for (const [name, c] of Object.entries(input.conditions)) {
      const at = `conditions.${name}.recoveryProof`;
      if (c?.recoveryProof !== undefined && c?.recoveryProof !== null)
        failures.push(...validateRecoveryProof(c.recoveryProof, at));
      else if (c?.adminDeliveredRecoveryVerified === true)
        failures.push(`${at}: adminDeliveredRecoveryVerified is true with no recoveryProof — the boolean is derived from proof, never typed on faith`);
    }
    return failures;
  }
  return validateRecoveryProof(input?.recoveryProof ?? input);
}

export function maskEmail(email) {
  const [local, domain] = String(email).split('@');
  if (!local || !domain) return '***';
  return `${local[0]}***@${domain}`;
}

// Fire one password-reset email via Identity Toolkit REST. Returns
// only status + timestamp evidence; the API never returns the link
// or code, and this function never logs the full address or apiKey.
export async function sendPasswordReset({ email, apiKey, fetchImpl = fetch,
    now = () => new Date() }) {
  if (!isText(email) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    throw new Error('a deliverable owner email is required');
  if (!isText(apiKey))
    throw new Error('the project public web apiKey is required');
  const requestedAt = now().toISOString();
  const res = await fetchImpl(
    `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey)}`,
    { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requestType: 'PASSWORD_RESET', email }) });
  return { resetRequestedAt: requestedAt, resetSendHttpStatus: res.status,
    ownerEmailMasked: maskEmail(email) };
}

const USAGE = `usage:
  node tool/recovery_proof.mjs --validate <record.json> [--json]
  node tool/recovery_proof.mjs --send-reset --i-understand-this-sends-email --email <addr> --api-key <public-web-api-key>`;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const flag = (name) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  if (args.includes('--validate')) {
    const path = flag('--validate');
    if (!path) { console.error(USAGE); process.exit(2); }
    let input;
    try { input = JSON.parse(readFileSync(path, 'utf8')); }
    catch { console.error(`Recovery proof: FAIL — cannot read ${path}`); process.exit(1); }
    const failures = validateRecoveryEvidence(input);
    if (args.includes('--json'))
      console.log(JSON.stringify({ ok: failures.length === 0, failures }, null, 2));
    else if (failures.length) {
      console.error(`Recovery proof: FAIL (${failures.length})`);
      for (const f of failures) console.error(`  ✗ ${f}`);
    } else console.log('Recovery proof: PASS');
    process.exit(failures.length ? 1 : 0);
  } else if (args.includes('--send-reset')) {
    if (!args.includes('--i-understand-this-sends-email')) {
      console.error('refusing: --send-reset sends a real email; pass --i-understand-this-sends-email with an explicit --email to proceed. Nothing sent.');
      process.exit(2);
    }
    const email = flag('--email');
    const apiKey = flag('--api-key');
    if (!email || !apiKey) { console.error(USAGE); process.exit(2); }
    try {
      const evidence = await sendPasswordReset({ email, apiKey });
      console.log(JSON.stringify(evidence, null, 2));
      console.error('send accepted is not proof: read the inbox, use the link, change the password, sign in, then record recoveryProof (benchmark/e2e/RECOVERY-PROOF.md).');
      process.exit(evidence.resetSendHttpStatus === 200 ? 0 : 1);
    } catch (e) {
      console.error(`Recovery proof send: FAIL — ${e.message}`);
      process.exit(1);
    }
  } else {
    console.error(USAGE);
    process.exit(2);
  }
}
