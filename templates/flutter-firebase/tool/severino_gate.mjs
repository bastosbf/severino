#!/usr/bin/env node
// Severino executable gate — fail-closed checks CI can actually prove.
// Boundaries in prose failed in the padaria eval (2026-12-16: analytics
// instrumented but not collecting, admin not delivered, all conditions);
// this script turns the machine-checkable part into a red build.
//
// Usage (from app repo root):
//   node tool/severino_gate.mjs                      static gate (CI, pre-deploy)
//   node tool/severino_gate.mjs --evidence           + require .severino/evidence.json
//   node tool/severino_gate.mjs --evidence-if-present validate evidence only if committed
//   node tool/severino_gate.mjs --completeness       require .severino/completeness.json
//   node tool/severino_gate.mjs --browser-proof      + require full evidence.browserProof
//   node tool/severino_gate.mjs --max-evidence-age-days <N>  smoke age limit (default 7; 0 disables)
//   node tool/severino_gate.mjs --root <dir>         check another directory (tests)
//
// Exit 1 with one line per failure. Secret-scan reports file:line and the
// pattern name only — never the matched value.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { checkCopyGate } from './copy_gate.mjs';
import { checkAiAssistant } from './ai_assistant_gate.mjs';
import { checkSocialIdentity } from './social_identity_gate.mjs';
import { checkDataSafety } from './data_safety_gate.mjs';
import { checkFeedbackGate } from './feedback_gate.mjs';
import { checkReferenceData } from './reference_data_gate.mjs';
import { checkAgentBoundaries } from './agent_boundary_gate.mjs';
import { checkPublicApp } from './public_app_gate.mjs';
import { checkOperationRegistry } from './operation_registry_gate.mjs';
import { stampFailures } from './migration_dry_run.mjs';
import { deriveJudgeScore, RUBRIC_VERSION } from './judge_score.mjs';
import { validateHumanSteps } from './human_steps_gate.mjs';
import { validatePreservation } from './preservation_gate.mjs';
import {
  validateBrowserProof, requiredBrowserProof, BROWSER_PROOF_SECTIONS,
  checkClassicScriptModules,
} from './browser_evidence_gate.mjs';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const rootIdx = args.indexOf('--root');
const root = rootIdx >= 0 ? args[rootIdx + 1] : process.cwd();
const wantEvidence = args.includes('--evidence');
const evidenceIfPresent = args.includes('--evidence-if-present');
const wantCompleteness = args.includes('--completeness');
const wantBrowserProof = args.includes('--browser-proof');
const ageIdx = args.indexOf('--max-evidence-age-days');
const maxEvidenceAgeDays = ageIdx >= 0 ? Number(args[ageIdx + 1]) : 7;

const failures = [];
const fail = (msg) => failures.push(msg);

const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', '.dart_tool', '.firebase']);
const SKIP_FILES = new Set([
  'SETUP.md', 'PREFLIGHT.md', // template docs legitimately name placeholders
  'tool/severino_gate.mjs', 'tool/severino_gate.test.mjs', // pattern definitions
  'tool/copy_gate.mjs', 'tool/copy_gate.test.mjs',
  'tool/ai_assistant_gate.mjs', 'tool/ai_assistant_gate.test.mjs',
  'tool/social_identity_gate.mjs', 'tool/social_identity_gate.test.mjs',
  'tool/data_safety_gate.mjs', 'tool/data_safety_gate.test.mjs',
  'tool/feedback_gate.mjs', 'tool/feedback_gate.test.mjs',
  'tool/judge_score.mjs', 'tool/judge_score.test.mjs',
  'tool/human_steps_gate.mjs', 'tool/human_steps_gate.test.mjs',
  'tool/preservation_gate.mjs', 'tool/preservation_gate.test.mjs',
  'tool/browser_evidence_gate.mjs', 'tool/browser_evidence_gate.test.mjs',
  'tool/reference_data_gate.mjs', 'tool/reference_data_gate.test.mjs',
  'tool/agent_boundary_gate.mjs', 'tool/agent_boundary_gate.test.mjs',
  'tool/public_app_gate.mjs', 'tool/public_app_gate.test.mjs',
  'tool/operation_registry_gate.mjs', 'tool/operation_registry_gate.test.mjs',
  'tool/mcp_smoke.mjs', 'tool/mcp_smoke.test.mjs',
  'tool/migration_dry_run.mjs', 'tool/migration_dry_run.test.mjs',
  'tool/collect_reference_data.mjs', 'tool/collect_reference_data.test.mjs',
]);
const TEXT_EXT = /\.(dart|ya?ml|json|md|html|js|mjs|ts|txt|rules|gradle|properties)$/i;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = existsSync(root) ? walk(root) : [];
const rel = (p) => relative(root, p).split(sep).join('/');
const read = (p) => readFileSync(p, 'utf8');
const textFiles = files.filter(
  (p) => TEXT_EXT.test(p) && !SKIP_FILES.has(rel(p)) && statSync(p).size < 2_000_000,
);

// --- 1. Placeholders / critical-config TODOs -------------------------------
const PLACEHOLDERS = [/\bYOUR_[A-Z0-9_]+\b/, /\bREPLACE_ME\b/, /\bCHANGE_ME\b/];
const CRITICAL_TODO = /\b(TODO|FIXME)\b[^\n]*(config|firebase|analytics|measurement|admin|secret|deploy|rules)/i;
for (const p of textFiles) {
  const lines = read(p).split('\n');
  lines.forEach((line, i) => {
    if (PLACEHOLDERS.some((re) => re.test(line)))
      fail(`placeholder ${rel(p)}:${i + 1} — replace template config before deploy`);
    else if (CRITICAL_TODO.test(line))
      fail(`critical TODO ${rel(p)}:${i + 1} — boundary config unfinished`);
  });
}

// --- 2. Secret scan (names only, never values) ------------------------------
const SECRETS = [
  ['private-key-block', /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['service-account-json', /"private_key"\s*:\s*"-----BEGIN/],
  ['github-token', /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}\b/],
  ['aws-access-key', /\bAKIA[0-9A-Z]{16}\b/],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ['openai-style-key', /\bsk-(proj-)?[A-Za-z0-9_-]{32,}\b/],
];
for (const p of textFiles) {
  const lines = read(p).split('\n');
  lines.forEach((line, i) => {
    for (const [name, re] of SECRETS)
      if (re.test(line))
        fail(`secret-scan ${name} at ${rel(p)}:${i + 1} — revoke/rotate, move to Actions secrets`);
  });
}

// --- 3. Analytics boundary: measurementId + SDK actually initialized -------
const optionsPath = join(root, 'lib/firebase_options.dart');
if (!existsSync(optionsPath)) {
  fail('analytics: lib/firebase_options.dart missing — cannot prove measurementId');
} else {
  const m = read(optionsPath).match(/measurementId:\s*'([^']*)'/);
  if (!m || !/^G-[A-Z0-9]{6,}$/.test(m[1]))
    fail('analytics: measurementId absent/placeholder in lib/firebase_options.dart — enable Analytics in console, regenerate config');
}
const libText = textFiles.filter((p) => rel(p).startsWith('lib/')).map(read).join('\n');
if (!/FirebaseAnalytics\.instance/.test(libText))
  fail('analytics: FirebaseAnalytics.instance never referenced in lib/ — config alone collects nothing');
if (!/logEvent|logAppOpen|FirebaseAnalyticsObserver/.test(libText))
  fail('analytics: no event/observer call in lib/ — instrument 3-5 critical points');
// Presence is not content (mutation protocol, docs/mutation-protocol.md):
// measurementId + SDK + event call all present, collection switched off,
// collects nothing. Literal false only — a variable is a shape this
// static check cannot judge; live collection proof stays the smoke gate.
if (/setAnalyticsCollectionEnabled\(\s*false\s*\)/.test(libText))
  fail('analytics_collection_disabled: setAnalyticsCollectionEnabled(false) in lib/ — instrumented is not collecting; enable collection or record analytics as a non-goal');

// --- 4. Severino footer (default; recorded owner opt-out is the only exit) --
// One rule everywhere (AGENTS.md, docs/boundaries.md, docs/change-tiering.md):
// template-scaffolded apps ship the tappable footer by default. An explicit
// owner decision recorded in .severino/footer-opt-out.json
// ({"optOut":true,"decidedBy":"owner","reason":"...","date":"..."}) is
// accepted in place of the footer; silent removal fails. A present but
// invalid record fails even with the footer — stale/ambiguous state is drift.
{
  const optOutPath = join(root, '.severino/footer-opt-out.json');
  let optOutValid = false;
  if (existsSync(optOutPath)) {
    let rec;
    try { rec = JSON.parse(read(optOutPath)); }
    catch { fail('footer: .severino/footer-opt-out.json is not valid JSON'); }
    if (rec) {
      const problems = [];
      if (rec.optOut !== true) problems.push('optOut must be true');
      if (rec.decidedBy !== 'owner') problems.push('decidedBy must be "owner"');
      if (typeof rec.reason !== 'string' || !rec.reason.trim()) problems.push('reason must be a non-empty string');
      if (!rec.date || Number.isNaN(Date.parse(rec.date))) problems.push('date must be a parseable date');
      if (problems.length)
        fail(`footer: .severino/footer-opt-out.json invalid (${problems.join('; ')}) — record the explicit owner decision or restore the footer`);
      else optOutValid = true;
    }
  }
  if (!/(Built with Severino|Criado com Severino|SeverinoFooter)/.test(libText) && !optOutValid)
    fail('footer: Severino attribution not found in lib/ and no valid recorded owner opt-out (.severino/footer-opt-out.json) — restore the footer or record the explicit owner decision');
}

// --- 4a. Feedback system (docs/ux-system.md) ------------------------------
// One component per job. Direct SnackBar construction outside the shell
// feedback entry point, and MaterialBanner anywhere in lib/, are how
// transient events become persistent stacked notice walls. Fail closed.
for (const p of textFiles.filter((f) => rel(f).startsWith('lib/'))) {
  const r = rel(p);
  // Strip comments: naming the banned widget in a doc comment is not
  // using it (the template itself failed its own gate on this).
  const text = read(p).replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  if (/\bMaterialBanner\b/.test(text))
    fail(`feedback: MaterialBanner in ${r} — use AppNoticeBar (capped, max 1, dismissible) or showAppFeedback`);
  if (r !== 'lib/shell/app_feedback.dart' && /\bSnackBar\s*\(/.test(text))
    fail(`feedback: direct SnackBar( in ${r} — use showAppFeedback from lib/shell/app_feedback.dart (replaces, never stacks)`);
}

// --- 4b. Accessible/autofillable login (generic boundary) -------------------
// Hints alone fail on web: Flutter canvas/semantics credential inputs
// are created on focus and collapsed unfocused, so Safari/iOS fills one
// field only, not on first tap. Web sign-in must be a real DOM form in
// web/index.html (username + current-password, from first paint) bridged
// to auth; Flutter fields are the sign-up/recovery alternative.
if (/signInWith|createUserWith|AutofillHints\.password/.test(libText)) {
  for (const [re, msg] of [
    [/AutofillGroup/, 'login: AutofillGroup missing — credential fields must be grouped'],
    [/AutofillHints\.username/, 'login: username-first autofill hint missing'],
    [/finishAutofillContext\(\s*shouldSave:\s*true\s*\)/, 'login: finishAutofillContext(shouldSave:true) missing after success'],
    [/ensureSemantics\(\)/, 'login: SemanticsBinding.ensureSemantics() missing — canvas-only fields are unfillable'],
    [/installDomLoginBridge/, 'login: DOM login bridge missing — web sign-in must use the real DOM form'],
  ]) if (!re.test(libText)) fail(msg);
  const indexHtml = existsSync(join(root, 'web/index.html')) ? read(join(root, 'web/index.html')) : '';
  for (const [re, msg] of [
    [/id="dom-login-form"/, 'login: web/index.html real DOM login form missing'],
    [/autocomplete="username"/, 'login: DOM username autocomplete missing'],
    [/autocomplete="current-password"/, 'login: DOM current-password autocomplete missing'],
    [/type="submit"/, 'login: DOM login submit button missing'],
    // Visual parity is part of the boundary: a bare unstyled DOM form
    // that looks like a fallback fails UX even if autofill works.
    [/name="viewport"/, 'login: viewport meta missing — DOM login renders zoomed-out on mobile'],
    [/id="dom-login-toggle"/, 'login: DOM show/hide password toggle missing'],
    [/role="alert"/, 'login: DOM login error must be announced (role=alert)'],
    [/aria-busy/, 'login: DOM login busy state missing'],
    // Boot before login: branded loading while the persisted session
    // restores; login hidden until signed-out is confirmed (no flash),
    // boot timeout with retry instead of an endless spinner.
    [/id="boot"/, 'boot: branded boot/loading overlay missing — first paint must not be the login form'],
    [/id="dom-login"[^>]*\bhidden\b/, 'boot: DOM login must start hidden, shown only after signed-out is confirmed'],
    [/id="boot-retry"/, 'boot: boot timeout/retry missing — loading must never be a dead end'],
  ]) if (!re.test(indexHtml)) fail(msg);
}

// --- 4b1b. Flutter web base href placeholder -----------------------------
// `flutter build web --base-href /path/` fails hard when web/index.html
// hardcodes <base href="/path/"> instead of the $FLUTTER_BASE_HREF
// placeholder (deploy skipped, stale build keeps serving). Any Flutter
// web entry must carry the placeholder; the build substitutes it.
{
  const indexPath = join(root, 'web/index.html');
  if (existsSync(indexPath) && !read(indexPath).includes('<base href="$FLUTTER_BASE_HREF">'))
    fail('build: web/index.html missing <base href="$FLUTTER_BASE_HREF"> placeholder — flutter build web --base-href fails and deploy is skipped');
}

// --- 4b1d. Boot overlay resolves for optional-login home --------------
// Boot overlay resolves only via DOM login show/hide. An optional-login
// app whose home is not AuthGate never resolves it: the boot timeout
// error covers a working home. Such apps must resolve boot on first
// frame (hideDomLogin in a post-frame callback in main.dart).
{
  const appPath = join(root, 'lib/app.dart');
  const mainPath = join(root, 'lib/main.dart');
  if (existsSync(appPath) && existsSync(mainPath)) {
    const app = read(appPath), main = read(mainPath);
    if (!app.includes('AuthGate') &&
        !(main.includes('addPostFrameCallback') && main.includes('hideDomLogin')))
      fail('boot_optional_login: home is not AuthGate and main.dart never resolves the boot overlay on first frame — boot timeout error will cover the signed-out home');
  }
}

// --- 4b1c. CI toolchain versions (Firebase CLI / emulator floors) --------
// firebase-tools current majors require Node >=22 and Java >=25 for the
// Firestore emulator; older pins fail only inside CI, after local checks
// pass, and the deploy is skipped. Any workflow pinning setup-node /
// setup-java below the floor fails here, before push.
{
  const wfDir = join(root, '.github/workflows');
  if (existsSync(wfDir)) {
    for (const name of readdirSync(wfDir).filter((n) => /\.ya?ml$/i.test(n))) {
      const lines = read(join(wfDir, name)).split('\n');
      lines.forEach((line, i) => {
        const node = line.match(/node-version:\s*['"]?(\d+)/);
        if (node && Number(node[1]) < 22)
          fail(`ci-toolchain: .github/workflows/${name}:${i + 1} node-version ${node[1]} < 22 — current firebase-tools requires Node >=22, deploy fails in CI (ci_toolchain_version)`);
        const java = line.match(/java-version:\s*['"]?(\d+)/);
        if (java && Number(java[1]) < 25)
          fail(`ci-toolchain: .github/workflows/${name}:${i + 1} java-version ${java[1]} < 25 — Firestore emulator requires Java >=25, rules job fails in CI (ci_toolchain_version)`);
      });
    }
  }
}

// --- 4b2. Objective copy (meta_copy, docs/ux-system.md "Copy") -----------
// Prose + Judge hard fail did not stop explanatory copy shipping: no CI
// check looked at strings, "pervasive" was undefined, and the seeded
// eval asserted a self-reported boolean. The copy gate extracts visible
// strings from lib/ + web/index.html and enforces per-slot budgets,
// generic meta patterns, repeated-copy and density limits, with a
// justified allowlist for guide/error/destructive-confirm copy.
for (const f of checkCopyGate(root)) fail(f);

// --- 4b3. Conversational AI assistant (conditional module) ----------------
// Model understands every turn; code decides/executes deterministically;
// grounding validated against literal evidence; slow answer beats fast
// error; adversarial eval covering every required class. Enforced when
// .severino/ai-assistant.json declares the capability.
for (const f of checkAiAssistant(root)) fail(f);

// --- 4b3b. Social identity (conditional module) --------------------------
// A provider is an alternative identity linked to an existing account by
// verified e-mail unique in scope, never a loose account: unmatched
// sign-up waits approval with no access, system account never via
// provider, credential login preserved. Provider code without
// .severino/social-identity.json (or the reverse) fails closed.
for (const f of checkSocialIdentity(root)) fail(f);

// --- 4b4. Data safety (escaped-defect regressions, 2026-12-25) -----------
// Error-as-empty, unbounded listeners, silent truncation, offline claims
// without persistence, CSV formula injection, single-batch restore: each
// shipped past prose review; the gate checks the machine-visible shape.
for (const f of checkDataSafety(root)) fail(f);

// --- 4b6. Feedback system (raw provider errors, unlabeled controls) -------
// D beat lean B on UX/a11y/feedback in the 2026-12-25 brief-2 round; B
// shipped raw provider error text. Machine-visible shape: friendly
// mapper only, async writes with feedback, labeled 48dp controls.
for (const f of checkFeedbackGate(root)) fail(f);

// --- 4b5. Reference-data coverage (featured_only_reference_data) ----------
// Seed/reference datasets must declare coverage scope/totalKnown/
// collected; partial collection claimed as full-catalog, or featured-
// only without a reason, fails here in CI/prepush — no separate
// invocation to remember. No seed/ or reference-data/ dir = pass.
// tool/collect_reference_data.mjs generates the manifest at collection
// time (collected derived from items) and refuses failing datasets.
for (const f of checkReferenceData(root)) fail(f);

// --- 4b7. Agent boundaries (quality vs correctness, credential scope,
// model-pin review) -------------------------------------------------------
// Green tests never proved conventions held; a secret in the agent
// sandbox is a secret on a third-party machine; a pinned model ID
// expires on the vendor's schedule. Declared by name in
// .severino/credentials.json / .severino/model-pins.json, fail-closed.
for (const f of checkAgentBoundaries(root)) fail(f);

// --- 4b7b. Public-app exception (declared, narrow) -------------------------
// Optional login + public data + simple admin, declared in
// .severino/public-app.json: public read only on declared collections,
// writes stay admin/validated, claim closed, last-admin guard. A valid
// declaration replaces the membership-model checks in 5/5a below; no
// declaration (or an invalid one) changes nothing.
// --- 4b7c. Gate propagation stamp -------------------------------------------
// Present stamp must be current + undrifted; absent passes (legacy).
// A stale/drifted stamp means gates were copied without the migration
// dry-run that lists new declarations before CI turns red.
for (const f of stampFailures(root, join(root, 'tool'))) fail(f);

const publicApp = checkPublicApp(root);
for (const f of publicApp.failures) fail(f);

// --- 4b5. Deep link by stable ID (addressable entity route) ----------------
// Stable-ID links failed in every condition of the 2026-12-25 evals:
// detail lived in a dialog/list selection, so no URL opened an entity
// after reload. Machine-checkable shape, entity name free: an
// addressable route entry, the ID extracted from the route, the entity
// resolved by that ID (doc(<id>), never picked from a loaded list),
// in-app navigation naming the route with the entity ID, and an honest
// not-found state for a missing ID. A route that ignores its ID fails.
{
  const libFiles = textFiles.filter((p) => rel(p).startsWith('lib/'));
  if (libFiles.length) {
    const routing = /onGenerateRoute|MaterialApp\.router|GoRoute\s*\(|\broutes\s*:/.test(libText);
    if (!routing)
      fail('deep-link: no addressable route entry in lib/ (onGenerateRoute / MaterialApp.router / GoRoute / routes:) — no URL can open an entity by stable ID (deep_link_missing)');
    const idFromRoute =
      /pathSegments\b[\s\S]{0,300}?\b\w+\[\s*1\s*\]|pathParameters|params\s*\[\s*['"]id['"]\s*\]/.test(libText);
    const resolvedById = /\.doc\(\s*\w*[Ii]d\w*\s*\)/.test(libText);
    if (routing && !(idFromRoute && resolvedById))
      fail('deep-link: route ignores its ID — extract the ID from the route (pathSegments[1] / pathParameters) and resolve the entity with doc(<id>), not from a loaded list (deep_link_ignores_id)');
    if (!/pushNamed\s*\([^)]*(\$\{?\w*\.id\b|Route\s*\(\s*\w+\.id\s*\))/.test(libText) &&
        !/\.go\s*\([^)]*\$\{?\w*\.id\b/.test(libText))
      fail('deep-link: in-app navigation never names the entity route with its ID (pushNamed(..., \'/<entity>/${doc.id}\')) — detail is not addressable (deep_link_missing)');
    // Localized not-found copy is the same honest state (app UI ships
    // in the user's language): pt/es/fr/de/it shapes count, the
    // exists check is still required.
    const NOT_FOUND = /not found|n[aã]o encontrad|no encontrado|introuvable|nicht gefunden|non trovato|n[aã]o existe|does ?n[o']t exist/i;
    if (!NOT_FOUND.test(libText) || !/\.exists\b/.test(libText))
      fail('deep-link: no honest not-found state — a missing/deleted ID must render "not found" in the app language (exists check), never a silent redirect home (deep_link_not_found_missing)');
    // Path deep links only boot if hosting rewrites unknown paths to
    // the app entry; without it /<entity>/<id> is a hosting 404.
    const firebaseJson = join(root, 'firebase.json');
    if (existsSync(firebaseJson)) {
      let cfg;
      try { cfg = JSON.parse(read(firebaseJson)); } catch { /* invalid JSON fails elsewhere */ }
      // hosting may be an array (multi-site): any site rewriting to
      // the app entry boots path deep links.
      const sites = Array.isArray(cfg?.hosting) ? cfg.hosting
        : cfg?.hosting ? [cfg.hosting] : [];
      const rewrites = sites.flatMap((h) => h?.rewrites ?? []);
      if (sites.length && !rewrites.some((r) => r?.destination === '/index.html'))
        fail('deep-link: firebase.json hosting has no rewrite to /index.html — /<entity>/<id> cold-loads as a hosting 404 (deep_link_missing)');
    }
  }
}

// --- 4b7. Mutation-experiment regressions (2026-12-26, boot/login) --------
// ACH-style mutants injected into an instantiated template copy; each
// check below kills a mutant that survived every prior gate. Synthetic
// mutants are not escapes — they buy evidence about gate coverage.
{
  const mainPath = join(root, 'lib/main.dart');
  const main = existsSync(mainPath) ? read(mainPath) : '';
  // M1: Firebase used but never initialized boots into the error overlay.
  if (/FirebaseAuth\.instance|FirebaseFirestore\.instance/.test(libText) &&
      !/Firebase\.initializeApp\s*\(/.test(main))
    fail('boot: lib/main.dart never calls Firebase.initializeApp — config not loaded, first FirebaseAuth/Firestore touch throws (boot_config_not_loaded)');
  // M3: auth stream rendered without a waiting state flashes login while
  // the persisted session restores.
  for (const p of textFiles.filter((f) => rel(f).startsWith('lib/'))) {
    const text = read(p);
    const authIdx = text.search(/authStateChanges\s*\(\)/);
    if (authIdx >= 0) {
      const window_ = text.slice(authIdx, authIdx + 800);
      const waitingAt = window_.search(/ConnectionState\.waiting/);
      const signInAt = window_.search(/SignInPage|user == null/);
      if (waitingAt < 0 || (signInAt >= 0 && waitingAt > signInAt))
        fail(`boot: ${rel(p)} renders authStateChanges without a waiting state before the signed-out branch — restored session flashes the login form (login_flash)`);
    }
  }
  // M2: boot error overlay whose retry is never shown is a dead end.
  const indexHtml = existsSync(join(root, 'web/index.html'))
    ? read(join(root, 'web/index.html')) : '';
  if (/id="boot-retry"/.test(indexHtml) &&
      !/boot-retry'\)\.classList\.add\('show'\)|bootRetry[^\n]*classList\.add/.test(indexHtml))
    fail('boot: boot-retry exists but is never shown on boot timeout — error overlay without exit (boot_error_no_exit)');
  // M9: route ID parsed then dropped (page = const AuthGate()) opens
  // home pretending the deep link worked; the global doc(<id>) check
  // above cannot see the discard. The parsed ID variable must be used
  // in a constructor/named argument in the same file.
  for (const p of textFiles.filter((f) => rel(f).startsWith('lib/'))) {
    const text = read(p);
    for (const m of text.matchAll(
        /\bfinal\s+(\w*[Ii]d\w*)\s*=\s*\w*[Ff]romRoute\s*\(/g)) {
      const rest = text.slice(m.index + m[0].length);
      if (!new RegExp(`\\b${m[1]}\\s*:\\s*${m[1]}\\b|\\(\\s*${m[1]}\\s*\\)|\\b\\w+\\(\\s*${m[1]}\\b`).test(rest))
        fail(`deep-link: ${rel(p)} parses ${m[1]} from the route then never passes it on — deep link ignores its ID (deep_link_ignores_id)`);
    }
  }
  // M10: async helper called with an empty success message is export/
  // action without feedback wearing a feedback costume.
  for (const p of textFiles.filter((f) => rel(f).startsWith('lib/'))) {
    const lines = read(p).split('\n');
    lines.forEach((line, i) => {
      if (/\b_run\s*\(/.test(line) || /^\s*\}\s*,\s*''\s*\)\s*;/.test(line))
        if (/,\s*''\s*\)\s*;/.test(line))
          fail(`feedback: ${rel(p)}:${i + 1} async action completes with empty success feedback — user sees nothing (export_no_feedback)`);
    });
  }
  // M5: optional-login declaration. Without a declared auth model no
  // gate can tell mandatory login (PII app) from a public read blocked
  // by an auth gate. Apps declare .severino/auth.json
  // {"login":"optional","publicHome":"lib/<page>.dart"}; the declared
  // public home must not be the AuthGate, and boot must resolve
  // signed-out (hideDomLogin post-frame, checked in 4b1d shape).
  const authDeclPath = join(root, '.severino/auth.json');
  if (existsSync(authDeclPath)) {
    let decl;
    try { decl = JSON.parse(read(authDeclPath)); }
    catch { fail('auth: .severino/auth.json is not valid JSON'); }
    if (decl?.login === 'optional') {
      const app = existsSync(join(root, 'lib/app.dart'))
        ? read(join(root, 'lib/app.dart')) : '';
      if (!decl.publicHome || !existsSync(join(root, decl.publicHome)))
        fail('auth: login optional declared but publicHome missing/not found — declare the signed-out home (optional_login_blocks_public)');
      else if (/home\s*:\s*(?:const\s+)?AuthGate\b/.test(app) ||
               /page\s*=\s*(?:const\s+)?AuthGate\s*\(\s*\)\s*;/.test(app) &&
               !app.includes(decl.publicHome.split('/').pop().replace('.dart', '')))
        fail('auth: login optional declared but home routes through AuthGate — public read blocked by login (optional_login_blocks_public)');
    }
  }
}


// --- 4b8. Mutation round 2 (2026-12-26): lifecycle / workflow / roles ---
// ACH mutants on an instantiated template, one concern at a time
// (completeness-lifecycle, deploy/CI, accounts/roles). Each check
// below kills a mutant that survived every prior gate: presence of
// the dialog/undo/gate-step/role-function was checked, never that it
// still did its job. Synthetic mutants are not escapes.
{
  const spanFrom = (text, openIdx) => {
    let depth = 0;
    for (let i = openIdx; i < text.length; i++) {
      if (text[i] === '(') depth++;
      else if (text[i] === ')' && --depth === 0) return text.slice(openIdx, i + 1);
    }
    return text.slice(openIdx);
  };
  for (const p of textFiles.filter((f) => rel(f).startsWith('lib/'))) {
    const r = rel(p), text = read(p);
    // Dead empty state: action label rendered, handler null — the
    // empty screen names an action that does nothing.
    for (const m of text.matchAll(/\bEmptyState\s*\(/g)) {
      const span = spanFrom(text, text.indexOf('(', m.index));
      if (/actionLabel\s*:/.test(span) && /onAction\s*:\s*null\b/.test(span))
        fail(`lifecycle: ${r} EmptyState shows an action label with onAction: null — dead empty state (dead_empty_state)`);
    }
    // Confirmation ignored: a showDialog<bool> result never checked
    // before a destructive delete in the same file — Cancel deletes.
    if (/\.delete\s*\(\s*\)/.test(text))
      for (const m of text.matchAll(
          /\bfinal\s+(\w+)\s*=\s*await\s+showDialog<bool>/g)) {
        const rest = text.slice(m.index);
        if (!new RegExp(`\\b${m[1]}\\s*(!=|==)\\s*true\\b`).test(rest))
          fail(`lifecycle: ${r} confirmation result '${m[1]}' is never checked before delete — Cancel still deletes (delete_without_confirmation)`);
      }
    // Delete without undo: entity delete + success feedback whose
    // feedback carries no undo action (label + handler together).
    if (/\.delete\s*\(\s*\)/.test(text) && /showAppFeedback\s*\(/.test(text)) {
      const feedbackSpans = [...text.matchAll(/\bshowAppFeedback\s*\(/g)]
        .map((m) => spanFrom(text, text.indexOf('(', m.index)));
      if (!feedbackSpans.some((sp) =>
          /actionLabel\s*:/.test(sp) && /onAction\s*:/.test(sp)))
        fail(`lifecycle: ${r} deletes with feedback but no undo action — inverse flow missing (delete_without_undo)`);
    }
    // Edit that creates: an edit method writing via .add( duplicates
    // the record instead of updating it.
    for (const m of text.matchAll(
        /\bFuture<[^>]*>\s+(_?edit\w*)\s*\([^)]*\)\s*async\s*\{/g)) {
      const rest = text.slice(m.index + m[0].length);
      const next = rest.search(/\n  (?:Future|Widget|void|List|bool)\b/);
      const body = next >= 0 ? rest.slice(0, next) : rest;
      if (/\.add\s*\(/.test(body) && !/\.(update|set)\s*\(/.test(body))
        fail(`lifecycle: ${r} ${m[1]} writes via .add( — editing duplicates the record instead of updating it (edit_creates_duplicate)`);
    }
    // Detail restore under a new ID: a page resolving its entity by
    // route ID must restore under that ID, or shared links die.
    if (/doc\(\s*\w*[Ii]d\w*\s*\)/.test(text) && /\.delete\s*\(\s*\)/.test(text))
      for (const m of text.matchAll(/\bonAction\s*:/g)) {
        const span = text.slice(m.index, m.index + 600);
        if (/\.add\s*\(/.test(span))
          fail(`lifecycle: ${r} undo restores via .add( under a new ID — the deep link to this entity dies (restore_breaks_deep_link)`);
      }
    // Client role shapes: self-management guard and admin destination.
    const cm = text.match(/bool\s+canManageMember\s*\([^)]*\)\s*=>\s*([^;]+);/);
    if (cm && !/!=/.test(cm[1]))
      fail(`accounts: ${r} canManageMember never compares actor and target — self-demote/self-revoke offered in the UI (last_admin_guard_missing)`);
    if (/AdminPage\s*\(/.test(text) && /NavigationBar|NavigationRail/.test(text)) {
      const adminAt = text.search(/AdminPage\s*\(/);
      const before = text.slice(Math.max(0, adminAt - 600), adminAt);
      if (!/if\s*\(\s*\w*[Aa]dmin\w*\s*\)/.test(before))
        fail(`accounts: ${r} Admin destination is not gated on an admin check — every member sees admin (admin_visible_to_member)`);
    }
  }

  // Workflow contract: the deploy pipeline is a boundary, and
  // prepush only mirrors steps that exist — deleting the gate/test/
  // verify step from CI deleted the check everywhere. Job-scoped:
  // a gate step in the firestore job does not cover the hosting job.
  const wfDir = join(root, '.github/workflows');
  if (existsSync(wfDir)) {
    for (const name of readdirSync(wfDir).filter((n) => /\.ya?ml$/i.test(n))) {
      const text = read(join(wfDir, name));
      const at = `.github/workflows/${name}`;
      if (/pull_request/.test(text) && /channelId:\s*live\b/.test(text))
        fail(`deploy: ${at} triggers on pull_request and deploys channelId: live — a PR must never deploy production (preview_deploys_live)`);
      // continue-on-error on a check step turns the gate into advice.
      for (const chunk of text.split(/\n(?=\s*- (?:name|uses|run):)/)) {
        if (/continue-on-error:\s*true/.test(chunk) &&
            /severino_gate|flutter (test|analyze)|test:rules|verify_live_deploy/.test(chunk))
          fail(`deploy: ${at} has continue-on-error: true on a gate/test/verify step — a red check would still deploy (gate_step_optional)`);
      }
      const jobsAt = text.search(/^jobs:\s*$/m);
      if (jobsAt < 0) continue;
      const jobsText = text.slice(jobsAt);
      const jobChunks = jobsText.split(/\n(?=  [\w][\w-]*:\s*$)/m).slice(1);
      for (const job of jobChunks) {
        const jobName = job.match(/^  ([\w][\w-]*):/)?.[1] ?? '?';
        const hostingDeploy = /action-hosting-deploy|firebase deploy[^\n]*hosting/.test(job);
        const firestoreDeploy = /firebase deploy[^\n]*firestore/.test(job);
        if (!hostingDeploy && !firestoreDeploy) continue;
        if (!/run:[^\n]*severino_gate\.mjs/.test(job))
          fail(`deploy: ${at} job '${jobName}' deploys without the Severino gate step in the same job (deploy_without_gate)`);
        if (hostingDeploy && !/run:[^\n]*(flutter test|npm test|node --test)/.test(job))
          fail(`deploy: ${at} job '${jobName}' deploys hosting without a test step in the same job (deploy_without_tests)`);
        if (hostingDeploy && /channelId:\s*live\b/.test(job) &&
            !/run:[^\n]*verify_live_deploy\.mjs[^\n]*--url/.test(job))
          fail(`deploy: ${at} job '${jobName}' deploys live without verify_live_deploy — a green upload is not a live build (deploy_unverified)`);
        if (firestoreDeploy) {
          const rulesAt = job.search(/run:[^\n]*test:rules|npm run test:rules/);
          const deployAt = job.search(/firebase deploy[^\n]*firestore/);
          if (rulesAt < 0 || rulesAt > deployAt)
            fail(`deploy: ${at} job '${jobName}' deploys Firestore rules without rules tests before the deploy in the same job (rules_deploy_untested)`);
        }
      }
    }
  }
  // Hosting public dir: a Flutter app serves build/web; pointing
  // hosting at the source web/ dir ships an unbuilt shell.
  const firebaseJsonPath = join(root, 'firebase.json');
  if (existsSync(firebaseJsonPath) && existsSync(join(root, 'pubspec.yaml'))) {
    let cfg;
    try { cfg = JSON.parse(read(firebaseJsonPath)); } catch { /* elsewhere */ }
    // Multi-site array: one site must serve the Flutter build; extra
    // sites may serve other dirs. No build/web site at all fails.
    const sites = Array.isArray(cfg?.hosting) ? cfg.hosting
      : cfg?.hosting ? [cfg.hosting] : [];
    const pubs = sites.map((h) => h?.public).filter(Boolean);
    if (pubs.length && !pubs.includes('build/web'))
      fail(`deploy: firebase.json hosting.public '${pubs.join(', ')}' is not build/web — hosting would serve the source shell, not the Flutter build (hosting_public_not_build)`);
  }
}

// --- 4c. Context budget (always-loaded prose caps, fail-closed) ------------
// AGENTS.md < 1,200 words, each skills/*/SKILL.md < 600, when present.
// Detail belongs in docs/ loaded on demand.
{
  const words = (text) => text.split(/\s+/).filter(Boolean).length;
  const agentsPath = join(root, 'AGENTS.md');
  if (existsSync(agentsPath) && words(read(agentsPath)) >= 1200)
    fail(`context-budget: AGENTS.md ${words(read(agentsPath))} words >= 1200 — move detail to docs/`);
  const skillsDir = join(root, 'skills');
  if (existsSync(skillsDir))
    for (const name of readdirSync(skillsDir)) {
      const sp = join(skillsDir, name, 'SKILL.md');
      if (existsSync(sp) && words(read(sp)) >= 600)
        fail(`context-budget: skills/${name}/SKILL.md ${words(read(sp))} words >= 600 — move detail to docs/`);
    }
}

// --- 5. Rules tests must exist and deny --------------------------------------
if (existsSync(join(root, 'firestore.rules'))) {
  const rulesTest = join(root, 'test/rules.test.mjs');
  if (!existsSync(rulesTest))
    fail('rules: firestore.rules exists but test/rules.test.mjs missing — CI must run rules tests');
  else if (!/assertFails/.test(read(rulesTest)))
    fail('rules: test/rules.test.mjs has no assertFails — deny cases unproven');
  const rules = read(join(root, 'firestore.rules'));
  // Any unconditional allow, any verb set, any path (mutation
  // 2026-12-26: `allow read: if true` on one collection survived the
  // exact-shape regex). Public-by-design data needs the declared
  // public-app exception (tool/public_app_gate.mjs), not an open rule.
  // With a valid public-app declaration, public_app_gate judges each
  // unconditional allow in context (declared public read passes, the
  // rest fails there); without one, any unconditional allow is open.
  if (!publicApp.applies)
    for (const m of rules.matchAll(/\ballow\s+[\w,\s]+:\s*if\s+true\s*;/g))
      fail(`rules: firestore.rules has an unconditional allow (${m[0].trim()}) — deny-by-default, test mode must never ship (open_rules_path)`);
  // A match segment is a literal OR one wildcard ({id} / {rest=**}),
  // never a mix: /foo_{id=**} does not compile, and rules that do not
  // compile must fail here, not silently hold back a deploy in CI.
  for (const [, path] of rules.matchAll(/\bmatch\s+(\/[^\s{]*(?:\{[^}]*\}[^\s{]*)*)\s*\{/g)) {
    const segments = path.split('/').filter(Boolean);
    segments.forEach((seg, i) => {
      if (seg.includes('{') && !/^\{[A-Za-z_]\w*(=\*\*)?\}$/.test(seg))
        fail(`rules: invalid match segment "${seg}" in "${path}" — a segment is a literal or a single wildcard ({id} or {rest=**}), never a prefix+wildcard mix`);
      if (seg.endsWith('=**}') && i !== segments.length - 1)
        fail(`rules: recursive wildcard "${seg}" in "${path}" must be the last segment`);
    });
  }
}


// --- 5a. Accounts/admin boundary -------------------------------------------
// Initial admin, roles, revocation, and audit are boundaries, not a later
// phase: an app whose rules have no membership model hands over a locked
// or unmanageable product. Machine-checkable part: the account model is
// present in rules + lib, and the rules tests name the negative cases
// (member escalation, revoked access, last-admin guard). The emulator
// run in CI proves the behavior; this gate proves it was not deleted.
// A valid public-app declaration replaces this model with the simple-
// admin checks in public_app_gate.mjs (last-admin guard, closed claim,
// escalation negatives still required).
if (!publicApp.applies && existsSync(join(root, 'firestore.rules'))) {
  const rules = read(join(root, 'firestore.rules'));
  for (const [re, msg] of [
    [/match \/memberships\//, 'accounts: firestore.rules has no memberships/{uid} role model'],
    [/match \/setup\/bootstrap/, 'accounts: firestore.rules has no one-time setup/bootstrap admin claim'],
    [/match \/invites\//, 'accounts: firestore.rules has no invites — sign-up alone must grant nothing'],
    [/match \/auditLogs\//, 'accounts: firestore.rules has no auditLogs collection'],
    [/auditLogs[\s\S]{0,4000}allow update, delete: if false/,
      'accounts: auditLogs must be immutable (allow update, delete: if false)'],
    // Mutation 2026-12-26: dropping the bootstrap locks from the admin
    // branch reopens first-registrant claim forever; presence checks
    // passed. The one-time guard must be in the rules text.
    [/!exists\(\/databases\/\$\(database\)\/documents\/setup\/bootstrap\)/,
      'accounts: admin claim has no one-time bootstrap guard (!exists setup/bootstrap) — first registrant can claim admin after setup (admin_claim_open)'],
  ]) if (!re.test(rules)) fail(msg);
  for (const [re, msg] of [
    [/'memberships'/, "accounts: lib/ never reads 'memberships' — roles exist only on paper"],
    [/claimAdmin|admin_claimed/, 'accounts: lib/ has no first-admin claim flow'],
    [/'auditLogs'|watchAudit/, 'accounts: lib/ never reads the audit log — admins cannot see it'],
  ]) if (!re.test(libText)) fail(msg);
  // Mutation round 2 (accounts/roles): the role model was present
  // while its load-bearing comparisons were deleted one at a time —
  // isAdmin without the role check, membership update without the
  // self-guard, invite join without email_verified, auditAfter
  // without the actor check, notes without uid ownership. Each shape
  // is checked where it lives, scoped so a differently-shaped rules
  // file without that function/match is judged by the emulator tests.
  const fnBody = (name) => {
    const m = rules.match(new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{([\\s\\S]*?)\\n    \\}`));
    return m?.[1] ?? null;
  };
  const isAdminBody = fnBody('isAdmin');
  if (isAdminBody !== null && !/\.role\s*==\s*'admin'/.test(isAdminBody))
    fail("accounts: isAdmin() never checks role == 'admin' — every active member is admin (role_check_missing)");
  const isActiveBody = fnBody('isActiveMember');
  if (isActiveBody !== null && !/\.status\s*==\s*'active'/.test(isActiveBody))
    fail("accounts: isActiveMember() never checks status == 'active' — revoked members keep access (revocation_ignored)");
  const auditBody = fnBody('auditAfter');
  if (auditBody !== null &&
      !(/actorUid\s*==\s*request\.auth\.uid/.test(auditBody) &&
        /\.action\s*==/.test(auditBody) && /\.target\s*==/.test(auditBody)))
    fail('accounts: auditAfter() does not bind actor+action+target — an audit entry for someone else covers the change (audit_unbound)');
  const matchBlock = (pathRe) => {
    const m = rules.match(pathRe);
    if (!m) return null;
    let depth = 0;
    // Block brace, not a path wildcard ({uid}): the opening brace is
    // the one followed by a newline.
    const openMatch = rules.slice(m.index).match(/\{\s*\n/);
    if (!openMatch) return null;
    const open = m.index + openMatch.index;
    for (let i = open; i < rules.length; i++) {
      if (rules[i] === '{') depth++;
      else if (rules[i] === '}' && --depth === 0)
        return rules.slice(open, i + 1);
    }
    return rules.slice(open);
  };
  const membershipsBlock = matchBlock(/match \/memberships\/\{uid\}/);
  if (membershipsBlock && /allow update:/.test(membershipsBlock) &&
      !/uid\s*!=\s*request\.auth\.uid/.test(membershipsBlock))
    fail('accounts: memberships update has no uid != request.auth.uid self-guard — last admin can demote/revoke themselves (last_admin_guard_missing)');
  if (membershipsBlock && /invites\//.test(membershipsBlock) &&
      !/email_verified\s*==\s*true/.test(membershipsBlock))
    fail('accounts: invite join in memberships create never checks email_verified — an unverified signup takes the invited role (invite_unverified_join)');
  const userBlock = matchBlock(/match \/users\/\{uid\}\//);
  if (userBlock)
    for (const allow of userBlock.matchAll(/allow [^;]+;/g))
      if (/if false/.test(allow[0])) continue;
      else if (!/request\.auth\.uid\s*==\s*uid/.test(allow[0]))
        fail(`accounts: user-owned match allows without request.auth.uid == uid (${allow[0].trim().slice(0, 80)}…) — any member reaches another member's data (ownership_check_missing)`);
  const rulesTestPath = join(root, 'test/rules.test.mjs');
  if (existsSync(rulesTestPath)) {
    const rulesTest = read(rulesTestPath);
    for (const [re, msg] of [
      [/member cannot become admin/i, 'accounts: rules tests lack the member-escalation negative case'],
      [/revoked member cannot/i, 'accounts: rules tests lack the revoked-access negative case'],
      [/last admin/i, 'accounts: rules tests lack the last-admin guard case'],
    ]) if (!re.test(rulesTest)) fail(msg);
  }
}

// --- 5b. Completeness matrix (entity x actor x action x state x evidence) ---
const completenessPath = join(root, '.severino/completeness.json');
if (wantCompleteness || existsSync(completenessPath)) {
  if (!existsSync(completenessPath)) {
    fail('completeness: .severino/completeness.json missing — spec must ship the matrix');
  } else {
    let matrix;
    try { matrix = JSON.parse(read(completenessPath)); }
    catch { fail('completeness: .severino/completeness.json is not valid JSON'); }
    if (matrix) {
      const cells = Array.isArray(matrix.cells) ? matrix.cells : [];
      if (!cells.length) fail('completeness: cells must be a non-empty array');
      // Declared entities/actors with zero cells are omitted cells,
      // not non-goals (mutation round 2: dropping every account cell
      // passed while "account" stayed declared).
      for (const entity of matrix.entities ?? [])
        if (!cells.some((c) => c?.entity === entity))
          fail(`completeness: declared entity '${entity}' has no cells — decide it explicitly, omission is not a non-goal`);
      for (const actor of matrix.actors ?? [])
        if (!cells.some((c) => c?.actor === actor))
          fail(`completeness: declared actor '${actor}' has no cells — decide it explicitly, omission is not a non-goal`);
      // Diagnosis/design lines before effort: hints buy correctness,
      // not quality — a vague brief with no recorded diagnosis,
      // constraints, classified unknowns, or design decision with its
      // rejected alternative is underspecification shipped as a spec.
      const dg = matrix.diagnosis;
      if (!dg || typeof dg !== 'object')
        fail('completeness: diagnosis missing — record problem, constraints, classified unknowns, and design decisions before building (spec_without_diagnosis)');
      else {
        if (typeof dg.problem !== 'string' || dg.problem.trim().length < 20)
          fail('completeness: diagnosis.problem missing/vague — name the diagnosed problem in a sentence');
        if (!Array.isArray(dg.constraints) || !dg.constraints.some((c) => String(c).trim().length >= 10))
          fail('completeness: diagnosis.constraints needs at least one real constraint — the constraint that changes design');
        if (!Array.isArray(dg.unknowns))
          fail('completeness: diagnosis.unknowns must be an array (empty claims none) — unknowns are classified, not discovered mid-build');
        for (const u of Array.isArray(dg.unknowns) ? dg.unknowns : []) {
          if (!u?.question || !['ask', 'decide', 'non-goal'].includes(u.classification))
            fail('completeness: each diagnosis unknown needs question + classification ask|decide|non-goal');
          if (u?.classification === 'ask' && !u.owner)
            fail(`completeness: unknown '${u.question}' classified ask with no owner — an unowned question blocks silently`);
        }
        if (!Array.isArray(dg.decisions) || !dg.decisions.length)
          fail('completeness: diagnosis.decisions needs at least one design decision with rejected alternative — design lines before effort');
        for (const d of Array.isArray(dg.decisions) ? dg.decisions : [])
          if (!d?.decision || !d?.alternative || !d?.reason ||
              !['reversible', 'expensive', 'irreversible'].includes(d.reversibility))
            fail('completeness: each diagnosis decision needs decision + alternative + reason + reversibility reversible|expensive|irreversible');
      }
      const statuses = new Set(['included', 'non-goal', 'later']);
      cells.forEach((cell, i) => {
        const at = `completeness cell ${i + 1}`;
        for (const field of ['entity', 'actor', 'action', 'status'])
          if (!cell?.[field]) fail(`${at}: missing ${field}`);
        if (!Array.isArray(cell?.states) || !cell.states.length)
          fail(`${at}: states must be a non-empty array`);
        if (cell?.status && !statuses.has(cell.status))
          fail(`${at}: status must be included, non-goal, or later`);
        if (cell?.status === 'included' && !cell.evidence)
          fail(`${at}: included cell needs evidence`);
        // Mutation round 2: evidence was any non-empty string — a
        // pointer at a nonexistent file, or "works", passed. Path-like
        // evidence must exist; vague evidence is invalid per
        // docs/completeness-matrix.md.
        if (cell?.status === 'included' && cell.evidence) {
          const ev = String(cell.evidence).trim();
          if (ev.length < 20 || /^(works|tested|done|ok|pass(ed)?)\.?$/i.test(ev))
            fail(`${at}: evidence '${ev}' is vague — name the test, live journey, screenshot, or artifact`);
          else if (/^[\w./-]+\.(png|jpe?g|json|csv|md|mjs|dart|txt|pdf)$/.test(ev)
              && !existsSync(join(root, ev)))
            fail(`${at}: evidence '${ev}' does not exist in repo — included cell without its artifact`);
        }
        // Post-action trajectory (owner escape 2026-12-31): a write
        // cell declares where success lands. A declared natural next
        // action must be landed on directly — intermediate home/list
        // is a dead screen (post_success_dead_end, feedback gate).
        // No next action is a decision with a reason, not an omission.
        if (cell?.status === 'included' &&
            /create|register|add|save|submit|record|invite|approve/i
              .test(cell.action ?? '')) {
          const ps = cell.postSuccess;
          if (!ps || typeof ps !== 'object')
            fail(`${at}: write cell needs postSuccess {nextAction, landing} or {nextAction: null, reason} — where success lands is designed, not discovered (post_success_undeclared)`);
          else if (ps.nextAction) {
            if (ps.landing !== 'next-action')
              fail(`${at}: postSuccess.nextAction '${ps.nextAction}' with landing '${ps.landing}' — declared next action is landed on directly, no intermediate screen (post_success_dead_end)`);
          } else if (typeof ps.reason !== 'string' || ps.reason.trim().length < 10)
            fail(`${at}: postSuccess.nextAction null needs a reason — no next step is a decision (post_success_undeclared)`);
        }
        if (cell?.status === 'non-goal' && !cell.reason)
          fail(`${at}: non-goal cell needs reason`);
        if (cell?.status === 'later' && (!cell.reason || !cell.risk))
          fail(`${at}: later cell needs reason and risk`);
      });
      // Tool-first: included capability -> named operation shared by
      // UI and AI; MCP declared-only is incomplete, served proof required.
      checkOperationRegistry(root, fail, { matrix });
    }
  }
} else if (existsSync(join(root, '.severino/operations.json'))) {
  checkOperationRegistry(root, fail, {});
}

// --- 5c. Human steps: autonomy contract, fail-closed when recorded --------
// .severino/human-steps.json (or evidence.humanSteps below): every step
// asked of the owner must be an irreducible act with the surface prepared
// before asking, and work resumed after it without a new order.
const humanStepsPath = join(root, '.severino/human-steps.json');
if (existsSync(humanStepsPath)) {
  let hs;
  try { hs = JSON.parse(read(humanStepsPath)); }
  catch { fail('humanSteps: .severino/human-steps.json is not valid JSON'); }
  if (hs) for (const f of validateHumanSteps(hs.steps ?? hs))
    fail(`humanSteps: ${f}`);
}

// --- 5d. Preservation: an overwriting operation preserves ------------------
// .severino/preservation.json (or evidence.preservation below): deploy/
// seed/reset/migration declares expected config/bindings, checks them
// after landing fail-closed, and never deletes/rotates owner-registered
// credentials or config (overwrite_drops_binding / seed_deletes_credential).
const preservationPath = join(root, '.severino/preservation.json');
if (existsSync(preservationPath)) {
  let pr;
  try { pr = JSON.parse(read(preservationPath)); }
  catch { fail('preservation: .severino/preservation.json is not valid JSON'); }
  if (pr) for (const f of validatePreservation(pr)) fail(f);
}

// --- 6. Evidence (smoke/admin/analytics) — no passwords, ever ----------------
const evidencePath = join(root, '.severino/evidence.json');
if (wantEvidence || wantBrowserProof ||
    (evidenceIfPresent && existsSync(evidencePath))) {
  if (!existsSync(evidencePath)) {
    fail('evidence: .severino/evidence.json missing — record smoke/admin/analytics evidence (see PREFLIGHT.md)');
  } else {
    let ev;
    try { ev = JSON.parse(read(evidencePath)); }
    catch { fail('evidence: .severino/evidence.json is not valid JSON'); }
    if (ev) {
      const raw = JSON.stringify(ev).toLowerCase();
      if (/"(password|senha|token|secret)"/.test(raw))
        fail('evidence: contains a password/token/secret field — evidence never carries credentials');
      if (ev.adminDelivered !== true)
        fail('evidence: adminDelivered !== true — initial admin must be delivered + login verified');
      if (ev.analyticsCollecting !== true)
        fail('evidence: analyticsCollecting !== true — verify in Realtime/DebugView, instrumented is not collecting');
      const s = ev.smoke ?? {};
      if (s.result !== 'pass') fail('evidence: smoke.result !== "pass"');
      if (!s.url || !s.commit || !s.timestamp || !s.role)
        fail('evidence: smoke needs url, commit, timestamp, role (never password)');
      if (typeof s.homeInteractiveMs !== 'number' || s.homeInteractiveMs > 10_000)
        fail('evidence: smoke.homeInteractiveMs missing or >10000 — home gate failed/unrecorded');
      // Per-route performance budget: home was the only timed route, so
      // a touched route could hang past any budget unrecorded. Smoke
      // records interactiveMs per touched route; every route must be
      // within budget — smoke.routeBudgetMs (default 10000), overridable
      // per route with budgetMs for a route with a declared reason to
      // be slower. Missing routeTimings = unmeasured, which fails:
      // silence about a touched route is not a pass.
      const routeBudget = s.routeBudgetMs ?? 10_000;
      if (!(typeof routeBudget === 'number' && Number.isFinite(routeBudget) && routeBudget > 0))
        fail('evidence: smoke.routeBudgetMs must be a positive number when declared');
      if (!Array.isArray(s.routeTimings) || s.routeTimings.length === 0) {
        fail('evidence: smoke.routeTimings missing/empty — record interactiveMs per touched route (route_perf_budget)');
      } else {
        s.routeTimings.forEach((rt, i) => {
          const at = `evidence: smoke.routeTimings[${i}] (${rt?.route ?? '?'})`;
          if (typeof rt?.route !== 'string' || !rt.route.trim())
            fail(`${at}: route must be a non-empty string (route_perf_budget)`);
          if (!(typeof rt?.interactiveMs === 'number' &&
              Number.isFinite(rt.interactiveMs) && rt.interactiveMs >= 0)) {
            fail(`${at}: interactiveMs missing/invalid — touched route unmeasured (route_perf_budget)`);
            return;
          }
          const budget = rt.budgetMs ?? routeBudget;
          if (!(typeof budget === 'number' && Number.isFinite(budget) && budget > 0))
            fail(`${at}: budgetMs must be a positive number when declared (route_perf_budget)`);
          else if (rt.interactiveMs > budget)
            fail(`${at}: interactiveMs ${rt.interactiveMs} > budget ${budget} — route over performance budget (route_perf_budget)`);
        });
      }
      const age = Date.now() - Date.parse(s.timestamp ?? '');
      if (!Number.isFinite(maxEvidenceAgeDays) || maxEvidenceAgeDays < 0)
        fail('evidence: --max-evidence-age-days must be a non-negative number');
      else if (!(age >= 0))
        fail('evidence: smoke timestamp missing, invalid, or in the future — re-run smoke');
      else if (maxEvidenceAgeDays > 0 && age >= maxEvidenceAgeDays * 24 * 3600 * 1000)
        fail(`evidence: smoke timestamp older than ${maxEvidenceAgeDays} days — re-run smoke or pass --max-evidence-age-days`);
      if ('humanSteps' in ev)
        for (const f of validateHumanSteps(ev.humanSteps)) fail(`evidence: ${f}`);
      if (!('preservation' in ev) && !existsSync(preservationPath))
        fail('evidence: preservation declaration missing — overwriting operations declare expected config/bindings and post-check them (overwrite_drops_binding)');
      else if ('preservation' in ev)
        for (const f of validatePreservation(ev.preservation)) fail(`evidence: ${f}`);
      const judge = ev.judge ?? {};
      // Autonomy items judged pass need the recorded steps behind them:
      // a prepared-surface/resume pass with no humanSteps record is a claim.
      const autonomyPass = (judge.items ?? []).some((it) =>
        ['human_surface_prepared', 'resume_without_order'].includes(it?.id) &&
        it?.result === 'pass');
      if (autonomyPass && !(ev.humanSteps?.length) &&
          !existsSync(humanStepsPath))
        fail('evidence: autonomy item pass without humanSteps record — prepared surface/resume must be recorded, not claimed');
      // Browser proof (tool/browser_evidence_gate.mjs): items only a
      // real browser can prove — smoke_signed_in, home_interactive_
      // measured, export_triggered, first_viewport_budget — declared
      // pass must carry evidence.browserProof (fresh, files present,
      // sha256 matching, home <=10s, viewport exactly 390px, boot->
      // login->home trajectory, signed-out boot without error overlay).
      // --browser-proof requires all
      // sections regardless of item results. Honest fail/na needs none.
      // Signed-out boot artifact check: classic script loading an
      // ES-module file boots into the error overlay (boot_error_overlay).
      for (const html of ['index.html', 'public/index.html', 'web/index.html'])
        for (const f of checkClassicScriptModules(root, html))
          fail(`evidence: ${f}`);
      for (const f of validateBrowserProof(ev.browserProof, {
        root,
        required: wantBrowserProof
          ? new Set(BROWSER_PROOF_SECTIONS)
          : requiredBrowserProof(judge.items),
        maxAgeDays: maxEvidenceAgeDays,
      })) fail(`evidence: ${f}`);
      if (judge.verdict !== 'pass')
        fail('evidence: judge.verdict !== "pass" — independent product/UX Judge must pass');
      // Atomic Judge (docs/product-judge.md): binary items with evidence
      // pointers; scores/total/hardFails are derived by rule
      // (tool/judge_score.mjs), never typed by the model. Declared values
      // that diverge from the derivation fail. Local evidence pointers
      // must exist; a declared sha256 must match the file.
      const checkPointer = (ptr, sha, at) => {
        if (typeof ptr !== 'string' || !ptr.trim()) return;
        if (/^https:\/\//.test(ptr)) return;
        const fp = join(root, ptr);
        if (!existsSync(fp)) { fail(`evidence: ${at} '${ptr}' does not exist in repo (visual_evidence_missing)`); return; }
        if (sha && createHash('sha256').update(readFileSync(fp)).digest('hex') !== sha)
          fail(`evidence: ${at} '${ptr}' sha256 mismatch — evidence changed after judging`);
      };
      if (judge.rubricVersion !== RUBRIC_VERSION)
        fail(`evidence: judge.rubricVersion must be ${RUBRIC_VERSION} (atomic items, derived score)`);
      // Blind first pass (anchoring): a prior verdict/reasoning seen
      // before judging collapses independent verification. The Judge
      // records its first pass before exposure to builder/Tester/
      // Reviewer verdicts; retries carry answer + error only, never
      // prior reasoning.
      const ind = judge.independence ?? {};
      if (ind.blindFirstPass !== true ||
          ind.sawPriorVerdictBeforeFirstPass !== false ||
          !Number.isFinite(Date.parse(ind.firstPassRecordedAt ?? '')))
        fail('evidence: judge.independence must record blindFirstPass true, sawPriorVerdictBeforeFirstPass false, firstPassRecordedAt — verdict recorded before exposure to builder/Tester/Reviewer conclusions (judge_anchored)');
      if (ind.firstPassEvidence)
        checkPointer(ind.firstPassEvidence, ind.firstPassEvidenceSha256,
          'judge.independence.firstPassEvidence');
      if ((judge.retries ?? 0) > 0 && ind.retryContext !== 'answer-and-error-only')
        fail('evidence: judge retry must declare independence.retryContext answer-and-error-only — prior reasoning in a retry anchors the correction (retry_carries_reasoning)');
      if (!judge.modelFamily || !judge.builderModelFamily)
        fail('evidence: judge.modelFamily and judge.builderModelFamily required — Judge calibration needs both families recorded');
      const derived = deriveJudgeScore(judge.items);
      for (const f of derived.failures) fail(`evidence: ${f}`);
      (judge.items ?? []).forEach((it) =>
        checkPointer(it?.evidence, it?.evidenceSha256, `judge.items '${it?.id}' evidence`));
      if (judge.total !== derived.total)
        fail(`evidence: judge.total ${judge.total} != derived ${derived.total} from atomic items — score is derived, not declared`);
      for (const [cat, v] of Object.entries(derived.scores))
        if (judge.scores?.[cat] !== v)
          fail(`evidence: judge.scores.${cat} ${judge.scores?.[cat]} != derived ${v} from atomic items`);
      const declaredHf = [...(judge.hardFails ?? [])].sort();
      if (JSON.stringify(declaredHf) !== JSON.stringify(derived.hardFails))
        fail(`evidence: judge.hardFails ${JSON.stringify(declaredHf)} != derived ${JSON.stringify(derived.hardFails)} from atomic items`);
      if (derived.total < 80) fail('evidence: judge derived total <80');
      if (!(derived.scores.completeness >= 18)) fail('evidence: judge completeness <18/25');
      if (!(derived.scores.ux >= 14)) fail('evidence: judge ux <14/20');
      if (!(derived.scores.securityData >= 12)) fail('evidence: judge securityData <12/15');
      if (derived.hardFails.length)
        fail('evidence: judge hard fails derived from atomic items — no pass');
      (judge.journeys ?? []).forEach((j, i) =>
        checkPointer(j?.evidence, j?.evidenceSha256, `judge.journeys[${i}] evidence`));
      if (!Array.isArray(judge.journeys) || !judge.journeys.length ||
          judge.journeys.some((j) => !j?.role || !j?.viewport || !j?.evidence))
        fail('evidence: judge.journeys need role, viewport, and evidence references');
      if (!Array.isArray(judge.escapedDefects))
        fail('evidence: judge.escapedDefects must be an array (empty is valid)');
      (judge.escapedDefects ?? []).forEach((d, i) => {
        if (!d?.severity || !d?.journey || !d?.causeClass)
          fail(`evidence: judge.escapedDefects[${i}] needs severity, journey, causeClass — escapes are a process FAIL, logged not anecdotal`);
        // Repeated-escape measurement (docs/repeated-escape-rate.md in
        // Severino): escapeClass names the failure shape; priorGate names
        // the gate/regression/eval case that already existed to catch this
        // class before the delivery started, or null when the class is
        // novel. priorGate non-null = repeated escape. Absent field =
        // unmeasured, which fails: the rate must never be uncomputable.
        if (typeof d?.escapeClass !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/.test(d.escapeClass))
          fail(`evidence: judge.escapedDefects[${i}] needs escapeClass slug naming the failure shape (repeated-escape measurement)`);
        if (!('priorGate' in (d ?? {})) || (d.priorGate !== null &&
            (typeof d.priorGate !== 'string' || !d.priorGate.trim())))
          fail(`evidence: judge.escapedDefects[${i}] needs priorGate: existing gate/regression name, or null for a novel class (repeated-escape measurement)`);
        if (typeof d?.ownerNamedBefore !== 'boolean')
          fail(`evidence: judge.escapedDefects[${i}] needs ownerNamedBefore boolean (repeated-for-owner rate)`);
        // Escape -> regression boundary: an escaped defect closes only
        // with an executable regression in the same change. Prose
        // lessons do not close escapes. regressionTest names an
        // existing test/gate file in this repo.
        const reg = typeof d?.regressionTest === 'string' ? d.regressionTest : d?.regressionTest?.path;
        if (!reg)
          fail(`evidence: judge.escapedDefects[${i}] has no regressionTest — escape closes only with an executable regression in the same change (escape_without_regression)`);
        else if (!existsSync(join(root, reg)))
          fail(`evidence: judge.escapedDefects[${i}].regressionTest '${reg}' does not exist in repo (escape_without_regression)`);
      });
      // Visual evidence (docs/ux-system.md): no screenshots + measured
      // first-viewport budgets, no pass. Budgets: mobile notices <=12%,
      // chrome <=35%, content >=50%; desktop notices <=8%, chrome <=25%,
      // content >=60%; max 1 stacked persistent notice; primary action
      // present, visible in first viewport, working for the role.
      const ve = judge.visualEvidence;
      if (!Array.isArray(ve) || !ve.length) {
        fail('evidence: judge.visualEvidence missing/empty — core screens need mobile+desktop screenshots with measured first-viewport budgets (visual_evidence_missing)');
      } else {
        const viewports = new Set(ve.map((v) => String(v?.viewport ?? '')));
        const hasMobile = [...viewports].some((v) => parseInt(v) > 0 && parseInt(v) <= 480);
        const hasDesktop = [...viewports].some((v) => parseInt(v) >= 1024);
        if (!hasMobile) fail('evidence: visualEvidence has no mobile (~390px) capture');
        if (!hasDesktop) fail('evidence: visualEvidence has no desktop capture');
        const states = new Set(ve.map((v) => v?.state));
        for (const st of ['empty', 'loading', 'error'])
          if (!states.has(st)) fail(`evidence: visualEvidence missing '${st}' state capture`);
        ve.forEach((v, i) => {
          const at = `evidence: visualEvidence[${i}] (${v?.screen ?? '?'} ${v?.viewport ?? '?'})`;
          if (!v?.screen || !v?.role || !v?.viewport || !v?.state || !v?.screenshot)
            fail(`${at}: needs screen, role, viewport, state, screenshot`);
          checkPointer(v?.screenshot, v?.screenshotSha256, `${at} screenshot`);
          const fv = v?.firstViewport ?? {};
          const mobile = parseInt(v?.viewport) <= 480;
          const cap = mobile
            ? { notice: 12, chrome: 35, content: 50 }
            : { notice: 8, chrome: 25, content: 60 };
          if (typeof fv.noticePct !== 'number' || fv.noticePct > cap.notice)
            fail(`${at}: noticePct ${fv.noticePct} over ${cap.notice}% budget — notice wall (first_viewport_budget)`);
          if (typeof fv.chromePct !== 'number' || fv.chromePct > cap.chrome)
            fail(`${at}: chromePct ${fv.chromePct} over ${cap.chrome}% budget — chrome dominates first viewport (first_viewport_budget)`);
          if (typeof fv.primaryContentPct !== 'number' || fv.primaryContentPct < cap.content)
            fail(`${at}: primaryContentPct ${fv.primaryContentPct} under ${cap.content}% floor (first_viewport_budget)`);
          if (fv.primaryActionVisible !== true)
            fail(`${at}: primary action not visible in first viewport (primary_action_missing)`);
          const fb = v?.feedback ?? {};
          if (typeof fb.maxStackedNotices !== 'number' || fb.maxStackedNotices > 1)
            fail(`${at}: maxStackedNotices ${fb.maxStackedNotices} — at most 1 persistent notice (feedback_system)`);
          if (fb.transientAsBanner === true)
            fail(`${at}: transient event rendered as persistent banner (feedback_system)`);
          const pa = v?.primaryAction ?? {};
          if (pa.present !== true || pa.visibleInFirstViewport !== true)
            fail(`${at}: primaryAction missing/hidden (primary_action_missing)`);
          if (pa.worksForRole !== true)
            fail(`${at}: primaryAction visible but refused for role (visible_action_refused)`);
          if (mobile && pa.thumbReachable !== true)
            fail(`${at}: primaryAction not in thumb reach on mobile (desktop_first)`);
        });
      }
      if (judge.aiAssistant === true &&
          !existsSync(join(root, '.severino/ai-assistant.json')))
        fail('evidence: judge.aiAssistant true but .severino/ai-assistant.json missing — assistant contract undeclared (ai_assistant_undeclared)');
      if (judge.aiFirst === true) {
        const ai = judge.aiUx ?? {};
        for (const field of ['contextualIntent', 'dismissibleSuggestions',
          'confirmationBeforeConsequential', 'undo', 'confidenceShown',
          'manualFallback', 'humanHandoffDelivered', 'channelParity'])
          if (ai[field] !== true)
            fail(`evidence: judge.aiUx.${field} !== true — AI-first product with decorative AI / no fallback (ai_decorative)`);
      }
    }
  }
}

if (failures.length) {
  console.error(`Severino gate: FAIL (${failures.length})`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Severino gate: PASS');
