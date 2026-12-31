#!/usr/bin/env node
// Browser-proof evidence gate: a Judge item that only a real browser can
// prove (signed-in home measured, export actually triggered, 390px
// first viewport, boot->login->home trajectory) must carry the recorded
// browser proof behind it. REST checks, CI green, and a typed "pass"
// zeroed the official eval score by unverifiability; this gate makes the
// claim fail closed unless the structured record exists, is fresh, and
// every referenced file is present with a matching sha256.
//
// Record shape (evidence.browserProof; see benchmark/e2e/BROWSER-PROOF.md
// in Severino for the executable browser-task script that produces it):
//   bootSignedOut:   {url, errorOverlay: false, navigationVisible: true,
//                     screenshotPath, sha256, measuredAt}
//                     — or a declared browser observation instead of a
//                     screenshot: {observationPath, sha256, source,
//                     measuredAt}; the observation file states what was
//                     seen, by whom, and that no screenshot exists.
//   smokeSignedIn:   {url, accountRole, homeInteractiveMs, measuredAt}
//   exportTriggered: {fileName, bytes, sha256, measuredAt}
//   viewport390:     {width: 390, height?, screenshotPath, sha256, measuredAt}
//   stateCaptures:   {width: 390, measuredAt, states: {selected, error,
//                     loading, success, doubleTap, fieldEmpty,
//                     fieldFilled, postAction}} — each state a screenshotPath
//                     or declared observationPath + sha256 (+ source
//                     for observations), captured in the first mobile
//                     viewport. Selected-tab truncation, off-screen
//                     errors, missing loading and success-as-error
//                     shipped because evidence proved one happy state;
//                     doubleTap (same action tapped twice opens once)
//                     and fieldEmpty/fieldFilled (label persists, hint
//                     exemplifies, value is real) shipped the same day
//                     because trajectory/field semantics were unproven.
//                     postAction (2026-12-31): the seconds after the
//                     primary action — transition, intermediate state,
//                     natural next action landed on directly, timed
//                     observation/screenshot sequence; a dead
//                     intermediate home/list shipped unjudged.
//   trajectory:      {measuredAt, steps: [{name: boot|login|home,
//                      durationMs, screenshotPath, sha256}]}
// fileName/screenshotPath are repo-relative; absolute paths and paths
// escaping the repo root fail. Never record credentials in the record.
//
// Standalone: node tool/browser_evidence_gate.mjs [--root <dir>]
//   [--evidence <path>] [--max-age-days <N>]   (all four sections required)
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BROWSER_PROOF_SECTIONS = [
  'bootSignedOut', 'smokeSignedIn', 'exportTriggered', 'viewport390',
  'stateCaptures', 'trajectory',
];
export const STATE_CAPTURE_STATES = ['selected', 'error', 'loading', 'success',
  'doubleTap', 'fieldEmpty', 'fieldFilled', 'postAction'];
export const HOME_INTERACTIVE_BUDGET_MS = 10_000;
export const DEFAULT_MAX_AGE_DAYS = 7;

// Judge atomic item (tool/judge_score.mjs) -> browser-proof sections a
// "pass" on that item must be backed by. export_triggered is na-allowed
// in the rubric; na requires no proof, pass does.
export const JUDGE_ITEM_PROOF = {
  // A signed-out boot that was never opened in a browser cannot carry a
  // pass on anything the boot gates: an app scored from code reading
  // shipped an error overlay on first load while derived items passed.
  core_journeys_live: ['bootSignedOut'],
  primary_action_visible_works: ['bootSignedOut'],
  smoke_signed_in: ['bootSignedOut', 'smokeSignedIn', 'trajectory'],
  home_interactive_measured: ['bootSignedOut', 'smokeSignedIn'],
  export_triggered: ['exportTriggered'],
  first_viewport_budget: ['bootSignedOut', 'viewport390', 'stateCaptures'],
  feedback_system: ['stateCaptures'],
  loading_error_retry: ['stateCaptures'],
};

export function requiredBrowserProof(judgeItems) {
  const required = new Set();
  for (const it of judgeItems ?? [])
    if (it?.result === 'pass')
      for (const section of JUDGE_ITEM_PROOF[it.id] ?? []) required.add(section);
  return required;
}

// Validate evidence.browserProof. `required` = sections that must be
// present and valid (declared pass / --browser-proof); any section that
// is present is validated even when not required — a malformed or stale
// record is drift, not a pass. Absent proof + nothing required = pass
// (items honestly fail/na need no browser record).
export function validateBrowserProof(proof, {
  root = process.cwd(),
  required = new Set(),
  maxAgeDays = DEFAULT_MAX_AGE_DAYS,
  now = Date.now(),
} = {}) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const req = new Set(required);

  if (proof == null) {
    for (const section of req)
      fail(`browserProof.${section} missing — item declared pass without browser evidence (browser_proof_missing)`);
    return failures;
  }
  if (typeof proof !== 'object' || Array.isArray(proof)) {
    fail('browserProof must be an object with bootSignedOut/smokeSignedIn/exportTriggered/viewport390/trajectory sections (browser_proof_missing)');
    return failures;
  }
  for (const key of Object.keys(proof))
    if (!BROWSER_PROOF_SECTIONS.includes(key))
      fail(`browserProof.${key} unknown section — typo means the real section is unverified (browser_proof_missing)`);
  for (const section of req)
    if (proof[section] == null)
      fail(`browserProof.${section} missing — item declared pass without browser evidence (browser_proof_missing)`);

  const checkFresh = (at, measuredAt) => {
    const t = Date.parse(measuredAt ?? '');
    if (!Number.isFinite(t)) {
      fail(`${at}: measuredAt missing/invalid — undated browser proof is unverifiable (browser_proof_stale)`);
      return;
    }
    if (t > now) fail(`${at}: measuredAt is in the future — re-run the browser proof (browser_proof_stale)`);
    else if (maxAgeDays > 0 && now - t >= maxAgeDays * 24 * 3600 * 1000)
      fail(`${at}: measuredAt older than ${maxAgeDays} days — re-run the browser proof (browser_proof_stale)`);
  };

  // Referenced file must exist under root and match its declared sha256
  // (same pattern as judge evidence pointers in severino_gate.mjs).
  const checkFile = (at, relPath, sha256, bytes) => {
    if (typeof relPath !== 'string' || !relPath.trim()) {
      fail(`${at}: file path missing — declared pass without the artifact (browser_proof_missing)`);
      return;
    }
    const abs = resolve(root, relPath);
    if (abs !== resolve(root) && !abs.startsWith(resolve(root) + sep)) {
      fail(`${at}: '${relPath}' escapes the repo root — evidence must be committed in-repo (browser_proof_missing)`);
      return;
    }
    if (!existsSync(abs) || !statSync(abs).isFile()) {
      fail(`${at}: '${relPath}' does not exist in repo (browser_proof_missing)`);
      return;
    }
    const content = readFileSync(abs);
    if (bytes !== undefined &&
        !(Number.isInteger(bytes) && bytes > 0 && bytes === content.length))
      fail(`${at}: bytes ${bytes} != actual ${content.length} for '${relPath}' — export artifact changed or empty (browser_proof_mismatch)`);
    if (!/^[0-9a-f]{64}$/i.test(sha256 ?? ''))
      fail(`${at}: sha256 missing/malformed — unhashed evidence can be swapped after judging (browser_proof_mismatch)`);
    else if (createHash('sha256').update(content).digest('hex') !== sha256.toLowerCase())
      fail(`${at}: '${relPath}' sha256 mismatch — evidence changed after the browser run (browser_proof_mismatch)`);
  };

  const b = proof.bootSignedOut;
  if (b != null) {
    const at = 'browserProof.bootSignedOut';
    if (!/^https:\/\//.test(b.url ?? ''))
      fail(`${at}: url must be the live https URL that was opened signed out (browser_proof_missing)`);
    if (b.errorOverlay !== false)
      fail(`${at}: errorOverlay must be explicitly false — an error overlay on signed-out boot is a hard fail (boot_error_overlay)`);
    if (b.navigationVisible !== true)
      fail(`${at}: navigationVisible must be true — boot without navigation/login surface is a hard fail (boot_error_overlay)`);
    if (b.screenshotPath != null) checkFile(at, b.screenshotPath, b.sha256);
    else if (b.observationPath != null) {
      // Declared observation: hashed in-repo record with a named source.
      // Weaker than a screenshot and labeled as such — never a fake one.
      if (typeof b.source !== 'string' || !b.source.trim())
        fail(`${at}: observation evidence needs a named source — anonymous declared proof is unverifiable (browser_proof_missing)`);
      checkFile(at, b.observationPath, b.sha256);
    } else
      fail(`${at}: screenshotPath or observationPath required — declared pass without the artifact (browser_proof_missing)`);
    checkFresh(at, b.measuredAt);
  }

  const s = proof.smokeSignedIn;
  if (s != null) {
    const at = 'browserProof.smokeSignedIn';
    if (!/^https:\/\//.test(s.url ?? ''))
      fail(`${at}: url must be the live https URL that was opened (browser_proof_missing)`);
    if (typeof s.accountRole !== 'string' || !s.accountRole.trim())
      fail(`${at}: accountRole missing — signed-in as whom is part of the proof (browser_proof_missing)`);
    if (!(typeof s.homeInteractiveMs === 'number' &&
        Number.isFinite(s.homeInteractiveMs) && s.homeInteractiveMs >= 0))
      fail(`${at}: homeInteractiveMs missing/invalid — home unmeasured in a browser (home_too_slow)`);
    else if (s.homeInteractiveMs > HOME_INTERACTIVE_BUDGET_MS)
      fail(`${at}: homeInteractiveMs ${s.homeInteractiveMs} > ${HOME_INTERACTIVE_BUDGET_MS} — home gate failed (home_too_slow)`);
    checkFresh(at, s.measuredAt);
  }

  const e = proof.exportTriggered;
  if (e != null) {
    const at = 'browserProof.exportTriggered';
    checkFile(at, e.fileName, e.sha256, e.bytes);
    checkFresh(at, e.measuredAt);
  }

  const v = proof.viewport390;
  if (v != null) {
    const at = 'browserProof.viewport390';
    if (v.width !== 390)
      fail(`${at}: width ${v.width} !== 390 — first-viewport proof must be captured at 390px (first_viewport_budget)`);
    if (v.height !== undefined &&
        !(typeof v.height === 'number' && v.height > 0))
      fail(`${at}: height must be a positive number when declared (first_viewport_budget)`);
    checkFile(at, v.screenshotPath, v.sha256);
    checkFresh(at, v.measuredAt);
  }

  const sc = proof.stateCaptures;
  if (sc != null) {
    const at = 'browserProof.stateCaptures';
    if (sc.width !== 390)
      fail(`${at}: width ${sc.width} !== 390 — state evidence is captured in the first mobile viewport (state_evidence_missing)`);
    checkFresh(at, sc.measuredAt);
    for (const state of STATE_CAPTURE_STATES) {
      const cap = sc.states?.[state];
      const sat = `${at}.states.${state}`;
      if (cap == null) {
        fail(`${sat} missing — selected/error/loading/success/doubleTap/fieldEmpty/fieldFilled/postAction states are each proven, not inferred from the happy path (state_evidence_missing)`);
        continue;
      }
      if (cap.screenshotPath != null) checkFile(sat, cap.screenshotPath, cap.sha256);
      else if (cap.observationPath != null) {
        if (typeof cap.source !== 'string' || !cap.source.trim())
          fail(`${sat}: observation evidence needs a named source (state_evidence_missing)`);
        checkFile(sat, cap.observationPath, cap.sha256);
      } else
        fail(`${sat}: screenshotPath or observationPath required (state_evidence_missing)`);
    }
    for (const key of Object.keys(sc.states ?? {}))
      if (!STATE_CAPTURE_STATES.includes(key))
        fail(`${at}.states.${key} unknown state — typo means a required state is unverified (state_evidence_missing)`);
  }

  const tr = proof.trajectory;
  if (tr != null) {
    const at = 'browserProof.trajectory';
    checkFresh(at, tr.measuredAt);
    const names = Array.isArray(tr.steps) ? tr.steps.map((st) => st?.name) : [];
    if (JSON.stringify(names) !== JSON.stringify(['boot', 'login', 'home']))
      fail(`${at}: steps must be exactly boot, login, home in order — trajectory judged, not final screen (browser_proof_missing)`);
    else tr.steps.forEach((st) => {
      const sat = `${at}.steps.${st.name}`;
      if (!(typeof st.durationMs === 'number' &&
          Number.isFinite(st.durationMs) && st.durationMs >= 0))
        fail(`${sat}: durationMs missing/invalid — step untimed (browser_proof_missing)`);
      checkFile(sat, st.screenshotPath, st.sha256);
    });
  }

  return failures;
}

// Static-artifact boot check: a classic <script src> that loads a file
// using ES-module syntax (top-level export/import) throws at parse time
// in the browser, so config never lands on window and the app boots
// into its error overlay while REST/code checks stay green. Scan the
// served HTML's local classic scripts; module scripts are exempt.
export function checkClassicScriptModules(root, htmlRelPath = 'index.html') {
  const failures = [];
  const htmlPath = join(root, htmlRelPath);
  if (!existsSync(htmlPath)) return failures;
  const html = readFileSync(htmlPath, 'utf8');
  for (const m of html.matchAll(/<script\b([^>]*)>/gi)) {
    const attrs = m[1];
    if (/type\s*=\s*["']module["']/i.test(attrs)) continue;
    const src = attrs.match(/src\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!src || /^https?:\/\//.test(src)) continue;
    const file = join(root, dirname(htmlRelPath), src.replace(/^\.\//, ''));
    // flutter_bootstrap.js is generated by `flutter build web` into
    // build/web; it never exists in the source tree, and the gate runs
    // before the build in CI. Its absence in source is not a boot
    // defect (mutation round 2 baseline: the instantiated template
    // failed its own evidence gate on exactly this). A present copy is
    // still checked below; any other missing classic script fails.
    if (!existsSync(file) && src.replace(/^\.\//, '') === 'flutter_bootstrap.js')
      continue;
    if (!existsSync(file)) {
      failures.push(`${htmlRelPath}: classic script '${src}' missing on disk (boot_error_overlay)`);
      continue;
    }
    const code = readFileSync(file, 'utf8');
    if (/^\s*(export|import)\s/m.test(code))
      failures.push(`${htmlRelPath}: classic script '${src}' uses ES-module syntax — browser throws at parse, boot config never loads (boot_error_overlay)`);
  }
  return failures;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (name, fallback) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : fallback;
  };
  const root = opt('--root', process.cwd());
  const evidencePath = opt('--evidence', join(root, '.severino/evidence.json'));
  const maxAgeDays = Number(opt('--max-age-days', DEFAULT_MAX_AGE_DAYS));
  let proof;
  try {
    proof = JSON.parse(readFileSync(evidencePath, 'utf8')).browserProof;
  } catch {
    console.error(`Browser proof gate: FAIL — cannot read evidence at ${evidencePath}`);
    process.exit(1);
  }
  const failures = validateBrowserProof(proof, {
    root, required: new Set(BROWSER_PROOF_SECTIONS), maxAgeDays,
  });
  if (failures.length) {
    console.error(`Browser proof gate: FAIL (${failures.length})`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }
  console.log('Browser proof gate: PASS');
}
