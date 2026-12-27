// Social-identity gate — fail-closed checks for provider sign-in as an
// alternative identity linked to an existing account, never a loose
// account with access (docs/modules/social-identity.md in Severino).
//
// An app offering sign-in through an external identity provider
// declares it in .severino/social-identity.json; severino_gate.mjs runs
// this check always. The cross-check is the point: provider sign-in
// code without the manifest fails (undeclared capability), and a
// manifest without provider code fails (declared, not implemented) —
// presence of either alone proves nothing. The manifest contract is
// exact-value: linking by verified e-mail unique in scope, unmatched
// sign-up to an approval queue with no access, the system account
// excluded from provider sign-in, existing credential login preserved,
// profile link/unlink with confirmation, e-mail mismatch never
// assuming an account, and console enablement either a prepared human
// step (named in .severino/human-steps.json) or verified automated.
// Whether the live flow actually behaves that way is Judge/smoke
// evidence; this gate makes the weaker shapes unshippable in CI.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

// Provider-flow API shapes only. A comment naming a provider, or phone
// auth via signInWithCredential, is not social identity and must not
// trigger the module.
export const PROVIDER_CODE =
  /\b(?:GoogleAuthProvider|AppleAuthProvider|FacebookAuthProvider|GithubAuthProvider|TwitterAuthProvider|MicrosoftAuthProvider|YahooAuthProvider|OAuthProvider|OIDCProvider|SAMLAuthProvider|GoogleSignIn|google_sign_in|signInWithPopup|signInWithRedirect|signInWithProvider|linkWithPopup|linkWithRedirect)\b/;

const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', '.dart_tool', '.firebase', 'tool', '.severino']);
const CODE_EXT = /\.(dart|js|mjs|ts|html)$/i;

function providerCodeFiles(root) {
  const hits = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      if (SKIP_DIRS.has(name)) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!CODE_EXT.test(name) || /\.test\./.test(name)) continue;
      if (statSync(p).size >= 2_000_000) continue;
      if (PROVIDER_CODE.test(readFileSync(p, 'utf8')))
        hits.push(relative(root, p).split(sep).join('/'));
    }
  };
  if (existsSync(root)) walk(root);
  return hits;
}

function readJson(root, rel, failures) {
  try {
    return JSON.parse(readFileSync(join(root, rel), 'utf8'));
  } catch {
    failures.push(`social-identity: '${rel}' is not valid JSON`);
    return null;
  }
}

// Returns failure strings for the app at root; [] when the capability
// is absent (no provider code, no manifest) or the contract holds.
export function checkSocialIdentity(root) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const codeFiles = providerCodeFiles(root);
  const manifestPath = join(root, '.severino/social-identity.json');

  if (!existsSync(manifestPath)) {
    if (codeFiles.length)
      fail(`social-identity: provider sign-in code in ${codeFiles.join(', ')} but .severino/social-identity.json missing — undeclared capability, linking/approval contract unknown (social_identity_undeclared)`);
    return failures;
  }
  const m = readJson(root, '.severino/social-identity.json', failures);
  if (!m) return failures;

  if (!codeFiles.length)
    fail('social-identity: manifest declares provider sign-in but no provider code found — declared is not implemented (social_identity_unimplemented)');

  const providers = m.providers;
  if (!Array.isArray(providers) || !providers.length ||
      providers.some((p) => typeof p !== 'string' || !p.trim()) ||
      new Set(providers).size !== providers.length)
    fail('social-identity: providers must be a non-empty array of unique provider ids (e.g. ["google.com"])');
  if (m.linking !== 'verified-email-unique-in-scope')
    fail('social-identity: linking must be "verified-email-unique-in-scope" — a provider identity links to the existing account by verified e-mail unique in scope, never by name or unverified e-mail (social_identity_unlinked)');
  if (m.unmatchedSignUp !== 'approval-queue-no-access')
    fail('social-identity: unmatchedSignUp must be "approval-queue-no-access" — a provider sign-up with no matching account waits for approval with no access to personal data, never a loose account (social_identity_unlinked)');
  if (m.systemAccountProviderSignIn !== false)
    fail('social-identity: systemAccountProviderSignIn must be false — the separate system/admin account never signs in through a provider (social_identity_unlinked)');
  if (m.existingLoginPreserved !== true)
    fail('social-identity: existingLoginPreserved must be true — adding a provider never removes or degrades the existing credential login and recovery');
  if (m.linkUnlink !== 'profile-with-confirmation')
    fail('social-identity: linkUnlink must be "profile-with-confirmation" — linking/unlinking happens in the profile with explicit confirmation, never stranding the person without a credential');
  if (m.emailMismatch !== 'never-assume-account')
    fail('social-identity: emailMismatch must be "never-assume-account" — a divergent provider e-mail never signs into or merges with someone else\'s account (social_identity_unlinked)');

  if (m.consoleEnablement === 'prepared-human-step') {
    // Enabling the provider in the auth console can be an irreducible
    // owner act; the manifest must name its recorded human-step card,
    // not just claim one exists.
    if (typeof m.humanStepId !== 'string' || !m.humanStepId.trim())
      fail('social-identity: consoleEnablement "prepared-human-step" requires humanStepId naming the recorded step in .severino/human-steps.json');
    else if (!existsSync(join(root, '.severino/human-steps.json')))
      fail(`social-identity: humanStepId '${m.humanStepId}' but .severino/human-steps.json missing — prepare the human-step card before asking (human_step_surface_not_prepared)`);
    else {
      const steps = readJson(root, '.severino/human-steps.json', failures);
      if (Array.isArray(steps) && !steps.some((s) => s?.id === m.humanStepId))
        fail(`social-identity: humanStepId '${m.humanStepId}' not found in .severino/human-steps.json — the console step is claimed, not recorded`);
    }
  } else if (m.consoleEnablement !== 'automated-verified') {
    fail('social-identity: consoleEnablement must be "prepared-human-step" (with humanStepId) or "automated-verified" — a provider button shipped before the console step is done is not working, and must not be reported as done');
  }
  return failures;
}
