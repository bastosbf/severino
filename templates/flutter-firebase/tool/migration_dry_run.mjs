#!/usr/bin/env node
// Gate propagation: version stamp + migration dry-run (audit 2026-12-30
// proposal 1). Gates are copied into each app repo; a new gate on main
// does not run in an app until copied, and when copied it fails closed
// until the app declares what it now requires. Without a stamp nobody
// can tell which gate generation an app enforces, and the first signal
// of a new declaration was a red CI (the 2026-12-29 escape shape).
//
//   node tool/migration_dry_run.mjs [--root <app>] [--json]
//     Read-only. Reports: stamp state (absent/stale/drifted/current),
//     every .severino declaration the current gates know about as
//     present / present-invalid / missing-required /
//     missing-conditional (trigger seen in code) / absent-ok (no
//     trigger), and gate files missing or drifted vs the stamp.
//     Writes nothing; exit 0 always (it is a report, not a gate).
//   node tool/migration_dry_run.mjs --stamp [--root <app>]
//     The only writing mode, explicit: writes
//     .severino/gate-version.json {gateVersion, stampedAt, files}
//     with a sha256 per gate file present in tool/. Run it after a
//     migration dry-run is clean, never instead of one.
//
// severino_gate.mjs enforces the stamp when present: stale version or
// a gate file whose hash drifted from the stamp fails closed with the
// dry-run command. Absent stamp passes (legacy app) — breaking every
// existing app on copy is the escape this exists to prevent; the
// dry-run is how an absent stamp gets noticed and fixed.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Bump on any gate change that adds/renames a required declaration or
// changes what a declaration must contain. Date + sequence.
export const GATE_VERSION = '2027-01-02.1';
export const STAMP_FILE = '.severino/gate-version.json';

// Every .severino/*.json the gates read. `required: true` = the gate
// fails without it in a scaffolded app. Conditional ones carry a
// trigger regex over app text: trigger seen + declaration missing is
// the likely-false-positive / new-requirement list a migration must
// resolve before copying gates. The test suite fails if a gate source
// references a .severino file missing from this list (anti-drift).
export const DECLARATIONS = [
  { file: 'operations.json', required: true, why: 'tool-first operation registry' },
  { file: 'analytics.json', required: false, trigger: /FirebaseAnalytics|logEvent|analytics/i, why: 'declared collection, no PII' },
  { file: 'credentials.json', required: false, trigger: /secrets\./, why: 'credential scope by name' },
  { file: 'model-pins.json', required: false, trigger: /\b(gemini|gpt|claude|grok|deepseek|qwen|mistral|llama)-[\w.]+/i, why: 'model pin reviewBy + price basis' },
  { file: 'mcp-evidence.json', required: false, trigger: /"mcp"\s*:\s*\{[^}]*"enabled"\s*:\s*true/, why: 'MCP served proof, declared-only incomplete' },
  { file: 'mcp-servers.json', required: false, trigger: /mcpServers|"mcp"/, why: 'consumed MCP declared + pinned' },
  { file: 'ai-assistant.json', required: false, trigger: /generateContent|ChatSession|chatCompletion/i, why: 'conversational assistant contract' },
  { file: 'social-identity.json', required: false, trigger: /GoogleAuthProvider|signInWithPopup|signInWithRedirect/, why: 'social identity linking' },
  { file: 'public-app.json', required: false, trigger: /allow read:\s*if true/, why: 'public-read exception, declared collections only' },
  { file: 'auth.json', required: false, trigger: /login.{0,20}optional|optional.{0,20}login/i, why: 'optional-login model + public home' },
  { file: 'completeness.json', required: false, trigger: null, why: 'completeness matrix (required with --completeness)' },
  { file: 'evidence.json', required: false, trigger: null, why: 'delivery evidence (required with --evidence)' },
  { file: 'human-steps.json', required: false, trigger: null, why: 'human steps, autonomy-measured' },
  { file: 'preservation.json', required: false, trigger: null, why: 'overwriting-op preservation declaration' },
  { file: 'footer-opt-out.json', required: false, trigger: null, why: 'owner footer opt-out decision' },
  { file: 'copy-allowlist.json', required: false, trigger: null, why: 'objective-copy allowlist with reasons' },
  { file: 'gate-version.json', required: false, trigger: null, why: 'gate generation stamp (this file)' },
  { file: 'publication.json', required: false, trigger: /auto[-_]?publish|agent[-_]?publish/i, why: 'agent publication destinations/review/kill-switch/incident route' },
  { file: 'prepush.json', required: false, trigger: null, why: 'prepush evidence bound to tree hash' },
];

const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', '.dart_tool', '.firebase']);
const TEXT_EXT = /\.(dart|ya?ml|json|md|html|js|mjs|ts|txt|rules)$/i;

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

export function gateFiles(toolDir) {
  if (!existsSync(toolDir)) return [];
  return readdirSync(toolDir)
    .filter((n) => n.endsWith('.mjs') && !n.endsWith('.test.mjs'))
    .sort();
}

export function hashGateFiles(toolDir) {
  const files = {};
  for (const name of gateFiles(toolDir))
    files[name] = createHash('sha256')
      .update(readFileSync(join(toolDir, name))).digest('hex');
  return files;
}

export function readStamp(root) {
  const p = join(root, STAMP_FILE);
  if (!existsSync(p)) return { state: 'absent' };
  let stamp;
  try { stamp = JSON.parse(readFileSync(p, 'utf8')); }
  catch { return { state: 'invalid', reason: `${STAMP_FILE} is not valid JSON` }; }
  if (typeof stamp?.gateVersion !== 'string' || !stamp.files ||
      typeof stamp.files !== 'object')
    return { state: 'invalid', reason: `${STAMP_FILE} needs {gateVersion, files}` };
  return { state: 'present', stamp };
}

// Stamp enforcement shared by severino_gate.mjs. Absent passes (legacy);
// present must be current and undrifted, else fail closed naming the
// dry-run that explains the migration before anything is re-stamped.
export function stampFailures(root, toolDir) {
  const { state, stamp, reason } = readStamp(root);
  if (state === 'absent') return [];
  if (state === 'invalid')
    return [`gate-version: ${reason} (gate_stamp_invalid) — run node tool/migration_dry_run.mjs`];
  const failures = [];
  if (stamp.gateVersion !== GATE_VERSION)
    failures.push(
      `gate-version: stamp ${stamp.gateVersion} != current gates ${GATE_VERSION} ` +
      `(gate_stamp_stale) — run node tool/migration_dry_run.mjs, resolve what it ` +
      `lists, then node tool/migration_dry_run.mjs --stamp`);
  const current = hashGateFiles(toolDir);
  for (const [name, hash] of Object.entries(stamp.files)) {
    if (!(name in current))
      failures.push(`gate-version: stamped gate tool/${name} missing (gate_file_missing) — partial gate copy; restore it or re-run the migration dry-run`);
    else if (current[name] !== hash)
      failures.push(`gate-version: tool/${name} drifted from stamp (gate_file_drifted) — local edit or partial copy; run node tool/migration_dry_run.mjs before re-stamping`);
  }
  return failures;
}

export function dryRun(root, toolDir) {
  const files = walk(root);
  const rel = (p) => relative(root, p).split(sep).join('/');
  // App text for triggers: exclude tool/ (gate sources name every
  // trigger by construction) and .severino/ itself.
  const appText = files
    .filter((p) => TEXT_EXT.test(p) && !rel(p).startsWith('tool/') &&
      !rel(p).startsWith('.severino/') && statSync(p).size < 2_000_000)
    .map((p) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } })
    .join('\n');

  const declarations = DECLARATIONS.map((d) => {
    const p = join(root, '.severino', d.file);
    if (existsSync(p)) {
      try { JSON.parse(readFileSync(p, 'utf8')); }
      catch { return { file: d.file, status: 'present-invalid', why: d.why }; }
      return { file: d.file, status: 'present', why: d.why };
    }
    if (d.required) return { file: d.file, status: 'missing-required', why: d.why };
    if (d.trigger && d.trigger.test(appText))
      return { file: d.file, status: 'missing-conditional', why: d.why };
    return { file: d.file, status: 'absent-ok', why: d.why };
  });

  const { state, stamp } = readStamp(root);
  const current = hashGateFiles(toolDir);
  const drifted = state === 'present'
    ? Object.keys(stamp.files).filter((n) => n in current && current[n] !== stamp.files[n])
    : [];
  const missingGateFiles = state === 'present'
    ? Object.keys(stamp.files).filter((n) => !(n in current))
    : [];
  const unstampedGateFiles = state === 'present'
    ? Object.keys(current).filter((n) => !(n in stamp.files))
    : Object.keys(current);

  return {
    gateVersion: GATE_VERSION,
    stamp: state === 'present'
      ? { state, gateVersion: stamp.gateVersion, stampedAt: stamp.stampedAt ?? null,
          current: stamp.gateVersion === GATE_VERSION }
      : { state },
    declarations,
    gateFiles: { present: Object.keys(current), drifted, missing: missingGateFiles,
      unstamped: unstampedGateFiles },
    actionNeeded: declarations.filter(
      (d) => d.status.startsWith('missing') || d.status === 'present-invalid'),
  };
}

export function writeStamp(root, toolDir, date = new Date().toISOString().slice(0, 10)) {
  const stamp = { gateVersion: GATE_VERSION, stampedAt: date, files: hashGateFiles(toolDir) };
  mkdirSync(join(root, '.severino'), { recursive: true });
  writeFileSync(join(root, STAMP_FILE), JSON.stringify(stamp, null, 2) + '\n');
  return stamp;
}

const isMain = process.argv[1] &&
  fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const args = process.argv.slice(2);
  const rootIdx = args.indexOf('--root');
  const root = rootIdx >= 0 ? args[rootIdx + 1] : process.cwd();
  const toolDir = join(root, 'tool');
  if (args.includes('--stamp')) {
    const stamp = writeStamp(root, toolDir);
    console.log(`stamped ${STAMP_FILE}: gateVersion ${stamp.gateVersion}, ` +
      `${Object.keys(stamp.files).length} gate files hashed`);
  } else {
    const report = dryRun(root, toolDir);
    if (args.includes('--json')) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`gate migration dry-run (read-only) — current gates ${report.gateVersion}`);
      console.log(report.stamp.state === 'present'
        ? `stamp: ${report.stamp.gateVersion}${report.stamp.current ? ' (current)' : ' (STALE)'}`
        : `stamp: ${report.stamp.state} — legacy app, stamp after a clean dry-run`);
      for (const d of report.declarations)
        if (d.status !== 'absent-ok')
          console.log(`  ${d.status.padEnd(19)} .severino/${d.file} — ${d.why}`);
      const absentOk = report.declarations.filter((d) => d.status === 'absent-ok').length;
      console.log(`  absent-ok           ${absentOk} conditional declaration(s), no trigger in code`);
      for (const n of report.gateFiles.drifted) console.log(`  drifted             tool/${n}`);
      for (const n of report.gateFiles.missing) console.log(`  missing             tool/${n}`);
      console.log(report.actionNeeded.length
        ? `action needed: ${report.actionNeeded.length} declaration(s) above — resolve, copy gates, then --stamp`
        : 'no declaration action needed — copy gates, then --stamp');
    }
  }
}
