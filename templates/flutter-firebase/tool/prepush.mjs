#!/usr/bin/env node
// Severino pre-push gate — CI must never be the first compiler.
//
// Principle (transferable, stack-agnostic): the workflow file is the
// source of truth for what CI will run, so this gate DISCOVERS the
// repo's workflows and executes the local equivalent of every
// pre-deploy `run:` step, in order, fail-closed, before push. Nothing
// is hardcoded per stack: add a check to CI and it automatically
// becomes a local check; a check that only exists in someone's head
// does not exist.
//
// Usage (from app repo root):
//   node tool/prepush.mjs                 discover + run + write evidence
//   node tool/prepush.mjs --dry-run       print the discovered plan only
//   node tool/prepush.mjs --check         verify evidence matches this tree
//   node tool/prepush.mjs --root <dir>    check another directory (tests)
//
// Classification of workflow steps:
//   run: without secrets/deploy  -> executed locally, exact command
//   run: referencing secrets.*   -> skipped, logged (deploy/credential)
//   run: firebase deploy ...     -> skipped, logged (deploy)
//   uses:                        -> skipped, logged (setup/action); the
//                                   tool it installs must exist locally
//                                   or the step that needs it fails
//   run: with other ${{ }}       -> FAIL: cannot mirror faithfully,
//                                   never silently skip a CI check
// Missing local tool = FAIL with the step named. There is no skip flag;
// waiving is an explicit owner decision recorded outside this script.
//
// Evidence: a green full run writes .severino/prepush.json bound to a
// hash of the working tree. Any file edited after the green run makes
// --check fail: the gate proves the tree you push, not an earlier one.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const args = process.argv.slice(2);
const rootIdx = args.indexOf('--root');
const root = rootIdx >= 0 ? args[rootIdx + 1] : process.cwd();
const dryRun = args.includes('--dry-run');
const checkOnly = args.includes('--check');

const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', '.dart_tool', '.firebase']);
const EVIDENCE = '.severino/prepush.json';

function treeHash() {
  const h = createHash('sha256');
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      if (SKIP_DIRS.has(name)) continue;
      const p = join(dir, name);
      const rel = relative(root, p).split(sep).join('/');
      if (rel === EVIDENCE) continue;
      if (statSync(p).isDirectory()) walk(p);
      else { h.update(rel); h.update(readFileSync(p)); }
    }
  };
  walk(root);
  return h.digest('hex');
}

// --- Discover workflow run: steps -------------------------------------------
// Minimal YAML reader for the step list only: enough for `run:` inline and
// block scalars, `uses:`, and step names. Anything it cannot classify is a
// failure, not a skip.
function discover() {
  const dir = join(root, '.github', 'workflows');
  if (!existsSync(dir)) return { error: 'no .github/workflows/ — nothing to mirror, push would be unverified' };
  const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort();
  if (!files.length) return { error: 'no workflow files in .github/workflows/' };
  const steps = [];
  for (const file of files) {
    const lines = readFileSync(join(dir, file), 'utf8').split('\n');
    let name = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const nameM = line.match(/^\s*-\s+name:\s*(.+)$/);
      if (nameM) name = nameM[1].trim();
      const usesM = line.match(/^(\s*)-?\s*uses:\s*(\S+)/);
      if (usesM) { steps.push({ file, name: name ?? usesM[2], kind: 'uses', cmd: usesM[2] }); name = null; continue; }
      const runM = line.match(/^(\s*)-?\s*run:\s*(.*)$/);
      if (!runM) continue;
      const indent = runM[1].length;
      let cmd = runM[2].trim();
      if (cmd === '|' || cmd === '>' || cmd === '|-' || cmd === '>-') {
        const block = [];
        while (i + 1 < lines.length) {
          const next = lines[i + 1];
          if (next.trim() === '') { block.push(''); i++; continue; }
          if (next.match(/^\s*/)[0].length <= indent) break;
          block.push(next.trim()); i++;
        }
        cmd = block.join('\n').trim();
      }
      steps.push({ file, name: name ?? cmd.split('\n')[0], kind: 'run', cmd });
      name = null;
    }
  }
  return { steps };
}

function classify(step) {
  if (step.kind === 'uses') return { action: 'skip', why: 'setup/action step; tool must exist locally' };
  if (/secrets\./.test(step.cmd)) return { action: 'skip', why: 'references secrets (deploy/credential step)' };
  if (/(^|\n)\s*firebase\s+deploy\b/.test(step.cmd)) return { action: 'skip', why: 'deploy step' };
  if (/verify_live_deploy\.mjs/.test(step.cmd)) return { action: 'skip', why: 'post-deploy live verification; needs the deployed commit marker (CI-only)' };
  if (/\$\{\{/.test(step.cmd)) return { action: 'fail', why: 'unresolvable ${{ }} expression — cannot mirror faithfully' };
  // Global installs are setup, not checks: never mutate the machine to
  // mirror CI. The installed tool must already exist or its step fails.
  const kept = step.cmd.split('\n').filter((l) => !/\b(npm|yarn|pnpm)\s+(install|add)\s+(-g|--global)\b/.test(l));
  if (!kept.join('').trim()) return { action: 'skip', why: 'global install (setup); tool must exist locally' };
  step.cmd = kept.join('\n');
  return { action: 'run' };
}

const { steps, error } = discover();
if (error) { console.error(`prepush FAIL: ${error}`); process.exit(1); }

// Dedupe identical commands across workflows (live + preview share gates);
// first occurrence wins so order stays workflow order.
const seen = new Set();
const plan = [];
for (const s of steps) {
  const c = classify(s);
  if (c.action === 'run') {
    if (seen.has(s.cmd)) continue;
    seen.add(s.cmd);
  }
  plan.push({ ...s, ...c });
}

if (checkOnly) {
  const p = join(root, EVIDENCE);
  if (!existsSync(p)) { console.error('prepush FAIL: no evidence — run node tool/prepush.mjs first'); process.exit(1); }
  const ev = JSON.parse(readFileSync(p, 'utf8'));
  if (ev.treeHash !== treeHash()) {
    console.error('prepush FAIL: tree changed after the green run — rerun node tool/prepush.mjs');
    process.exit(1);
  }
  console.log(`prepush evidence OK (${ev.steps} steps, ${ev.at})`);
  process.exit(0);
}

for (const s of plan) {
  const label = s.action === 'run' ? 'RUN ' : s.action === 'skip' ? 'SKIP' : 'FAIL';
  console.log(`${label} [${s.file}] ${s.name}${s.why ? ` — ${s.why}` : ''}`);
  if (s.action === 'run') console.log(s.cmd.split('\n').map((l) => `     $ ${l}`).join('\n'));
}
if (plan.some((s) => s.action === 'fail')) {
  console.error('prepush FAIL: workflow step cannot be mirrored locally (see FAIL above)');
  process.exit(1);
}
if (!plan.some((s) => s.action === 'run')) {
  console.error('prepush FAIL: workflow has no runnable pre-deploy steps — CI checks nothing, fix the workflow');
  process.exit(1);
}
if (dryRun) process.exit(0);

const before = treeHash();
let ran = 0;
for (const s of plan.filter((x) => x.action === 'run')) {
  const t0 = Date.now();
  console.log(`\n== ${s.name} ==`);
  const r = spawnSync(s.cmd, { cwd: root, shell: true, stdio: 'inherit', env: process.env });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (r.status !== 0) {
    console.error(`\nprepush FAIL at "${s.name}" (${secs}s, exit ${r.status ?? r.signal}). Fix locally; do not push red.`);
    process.exit(1);
  }
  console.log(`-- ok (${secs}s)`);
  ran++;
}
if (treeHash() !== before) {
  console.error('\nprepush FAIL: a step modified the tree — rerun so evidence binds the final tree');
  process.exit(1);
}
mkdirSync(join(root, '.severino'), { recursive: true });
writeFileSync(join(root, EVIDENCE), JSON.stringify(
  { treeHash: before, steps: ran, at: new Date().toISOString() }, null, 2) + '\n');
console.log(`\nprepush PASS: ${ran} CI steps mirrored locally, evidence in ${EVIDENCE}`);
