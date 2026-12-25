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
//   node tool/severino_gate.mjs --max-evidence-age-days <N>  smoke age limit (default 7; 0 disables)
//   node tool/severino_gate.mjs --root <dir>         check another directory (tests)
//
// Exit 1 with one line per failure. Secret-scan reports file:line and the
// pattern name only — never the matched value.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { checkCopyGate } from './copy_gate.mjs';
import { checkAiAssistant } from './ai_assistant_gate.mjs';
import { checkDataSafety } from './data_safety_gate.mjs';
import { deriveJudgeScore, RUBRIC_VERSION } from './judge_score.mjs';
import { validateHumanSteps } from './human_steps_gate.mjs';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const rootIdx = args.indexOf('--root');
const root = rootIdx >= 0 ? args[rootIdx + 1] : process.cwd();
const wantEvidence = args.includes('--evidence');
const evidenceIfPresent = args.includes('--evidence-if-present');
const wantCompleteness = args.includes('--completeness');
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
  'tool/data_safety_gate.mjs', 'tool/data_safety_gate.test.mjs',
  'tool/judge_score.mjs', 'tool/judge_score.test.mjs',
  'tool/human_steps_gate.mjs', 'tool/human_steps_gate.test.mjs',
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
  const text = read(p);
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

// --- 4b4. Data safety (escaped-defect regressions, 2026-12-25) -----------
// Error-as-empty, unbounded listeners, silent truncation, offline claims
// without persistence, CSV formula injection, single-batch restore: each
// shipped past prose review; the gate checks the machine-visible shape.
for (const f of checkDataSafety(root)) fail(f);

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
  if (/allow\s+read,\s*write:\s*if\s+true/.test(rules))
    fail('rules: firestore.rules is open (allow read, write: if true) — test mode must never ship');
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
if (existsSync(join(root, 'firestore.rules'))) {
  const rules = read(join(root, 'firestore.rules'));
  for (const [re, msg] of [
    [/match \/memberships\//, 'accounts: firestore.rules has no memberships/{uid} role model'],
    [/match \/setup\/bootstrap/, 'accounts: firestore.rules has no one-time setup/bootstrap admin claim'],
    [/match \/invites\//, 'accounts: firestore.rules has no invites — sign-up alone must grant nothing'],
    [/match \/auditLogs\//, 'accounts: firestore.rules has no auditLogs collection'],
    [/auditLogs[\s\S]{0,4000}allow update, delete: if false/,
      'accounts: auditLogs must be immutable (allow update, delete: if false)'],
  ]) if (!re.test(rules)) fail(msg);
  for (const [re, msg] of [
    [/'memberships'/, "accounts: lib/ never reads 'memberships' — roles exist only on paper"],
    [/claimAdmin|admin_claimed/, 'accounts: lib/ has no first-admin claim flow'],
    [/'auditLogs'|watchAudit/, 'accounts: lib/ never reads the audit log — admins cannot see it'],
  ]) if (!re.test(libText)) fail(msg);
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
        if (cell?.status === 'non-goal' && !cell.reason)
          fail(`${at}: non-goal cell needs reason`);
        if (cell?.status === 'later' && (!cell.reason || !cell.risk))
          fail(`${at}: later cell needs reason and risk`);
      });
    }
  }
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

// --- 6. Evidence (smoke/admin/analytics) — no passwords, ever ----------------
const evidencePath = join(root, '.severino/evidence.json');
if (wantEvidence || (evidenceIfPresent && existsSync(evidencePath))) {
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
      const age = Date.now() - Date.parse(s.timestamp ?? '');
      if (!Number.isFinite(maxEvidenceAgeDays) || maxEvidenceAgeDays < 0)
        fail('evidence: --max-evidence-age-days must be a non-negative number');
      else if (!(age >= 0))
        fail('evidence: smoke timestamp missing, invalid, or in the future — re-run smoke');
      else if (maxEvidenceAgeDays > 0 && age >= maxEvidenceAgeDays * 24 * 3600 * 1000)
        fail(`evidence: smoke timestamp older than ${maxEvidenceAgeDays} days — re-run smoke or pass --max-evidence-age-days`);
      if ('humanSteps' in ev)
        for (const f of validateHumanSteps(ev.humanSteps)) fail(`evidence: ${f}`);
      const judge = ev.judge ?? {};
      // Autonomy items judged pass need the recorded steps behind them:
      // a prepared-surface/resume pass with no humanSteps record is a claim.
      const autonomyPass = (judge.items ?? []).some((it) =>
        ['human_surface_prepared', 'resume_without_order'].includes(it?.id) &&
        it?.result === 'pass');
      if (autonomyPass && !(ev.humanSteps?.length) &&
          !existsSync(humanStepsPath))
        fail('evidence: autonomy item pass without humanSteps record — prepared surface/resume must be recorded, not claimed');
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
