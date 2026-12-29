// Agent-boundary gate — three machine-checkable holes a green build
// used to hide (validated 2026-12-29 against external evidence that
// functional correctness and convention/quality diverge, that a
// secret inside an agent sandbox is a secret on a third-party
// machine, and that pinned model IDs/prices expire on vendor dates):
//
// 1. quality_convention: correctness (tests) and quality/convention
//    (lint config intact, analyze + format check in CI) are separate
//    verdicts. A passing test suite never proves conventions held,
//    and a blanket lint suppression is not a convention.
// 2. credential_scope: every CI secret a workflow consumes is
//    declared by NAME in .severino/credentials.json with least-
//    privilege scope, where it lives, and agent access. Production
//    credentials never live permanently in the agent environment;
//    agent access is none or ephemeral. Names only, never values.
// 3. model_pin_review: a hardcoded model ID in app code is a pin
//    with an expiry. It must be declared in .severino/model-pins.json
//    with a reviewBy date (not past, horizon <= 180 days) and a
//    priceBasis that is not introductory/preview pricing — vendor
//    deprecations and price steps are scheduled, not surprises.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', '.dart_tool', '.firebase']);
const MODEL_ID = /\b(gemini-[a-z0-9][a-z0-9.-]*|gpt-[0-9][a-z0-9.-]*|claude-[a-z0-9][a-z0-9.-]*|o[0-9]-(?:mini|preview)[a-z0-9.-]*)\b/g;
// Broad = the whole role is generic. Narrow product roles that merely
// end in -admin (hosting-admin, rules-admin) are the least-privilege
// answer, not the violation.
const BROAD_SCOPE = /^(owner|editor|admin|administrator|root|\*|roles\/(owner|editor))$/i;

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function readJson(root, rel, failures, label) {
  const p = join(root, rel);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); }
  catch { failures.push(`${label}: ${rel} is not valid JSON`); return null; }
}

export function checkAgentBoundaries(root, { now = Date.now() } = {}) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const rel = (p) => relative(root, p).split(sep).join('/');
  const files = walk(root);
  const text = (p) => readFileSync(p, 'utf8');
  const dartFiles = files.filter((p) => rel(p).startsWith('lib/') && p.endsWith('.dart'));
  const workflows = files.filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(rel(p)));

  // --- 1. Quality/convention, separate from correctness -------------------
  if (dartFiles.length) {
    const ao = join(root, 'analysis_options.yaml');
    if (!existsSync(ao) || !/include:\s*package:(flutter_)?lints\//.test(text(ao)))
      fail('quality_convention: analysis_options.yaml must include package:flutter_lints (or lints) — tests passing is correctness, not convention; lint config removed/weakened fails separately');
    for (const p of dartFiles) {
      for (const line of text(p).split('\n')) {
        const m = line.match(/ignore_for_file:\s*(.*)$/);
        if (m && (!m[1].trim() || /type\s*=\s*lint/.test(m[1])))
          fail(`quality_convention: blanket ignore_for_file in ${rel(p)} — suppress specific codes with a reason, never the whole file`);
      }
    }
    for (const p of workflows) {
      const y = text(p);
      if (!/flutter (test|build)|firebase deploy|action-hosting-deploy/.test(y)) continue;
      if (!/flutter analyze/.test(y))
        fail(`quality_convention: ${rel(p)} builds/deploys without flutter analyze — convention verdict missing, green tests do not cover it`);
      if (!/(dart|flutter) format[^\n]*--set-exit-if-changed/.test(y))
        fail(`quality_convention: ${rel(p)} has no format check (dart format --set-exit-if-changed) — formatting convention is gate-enforced, not reviewer taste`);
    }
  }

  // --- 2. Credential scope / agent-environment boundary -------------------
  const secretNames = new Set();
  for (const p of workflows)
    for (const m of text(p).matchAll(/secrets\.([A-Z][A-Z0-9_]*)/g))
      if (m[1] !== 'GITHUB_TOKEN') secretNames.add(m[1]);
  if (secretNames.size) {
    const decl = readJson(root, '.severino/credentials.json', failures, 'credential_scope');
    const entries = Array.isArray(decl?.credentials) ? decl.credentials : [];
    if (!decl)
      fail(`credential_scope: workflows consume secret(s) ${[...secretNames].join(', ')} with no .severino/credentials.json declaration — undeclared credential scope is unchecked scope (names only, never values)`);
    for (const name of secretNames) {
      const e = entries.find((c) => c?.name === name);
      if (!e) {
        if (decl) fail(`credential_scope: secret ${name} used in workflows but not declared in .severino/credentials.json`);
        continue;
      }
      const scope = Array.isArray(e.scope) ? e.scope : [];
      if (!scope.length)
        fail(`credential_scope: ${name} declares no scope — least-privilege roles are named, not assumed`);
      for (const s of scope)
        if (BROAD_SCOPE.test(String(s)))
          fail(`credential_scope: ${name} scope '${s}' is broad (owner/editor/admin/*) — grant the narrow roles the job needs`);
      if (!['ci-secret', 'vault', 'platform-secret'].includes(e.livesIn))
        fail(`credential_scope: ${name} livesIn must be ci-secret|vault|platform-secret — a credential with no declared home drifts into chat, repo, or sandbox`);
      if (!['none', 'ephemeral'].includes(e.agentAccess))
        fail(`credential_scope: ${name} agentAccess must be none|ephemeral — a secret in the agent sandbox is a secret on a third-party machine; permanent agent access to ${e.production === true ? 'a production ' : ''}credential fails`);
      if (typeof e.production !== 'boolean')
        fail(`credential_scope: ${name} must declare production true|false — production scope is explicit, never inferred`);
    }
  }

  // --- 3. Pinned model IDs carry a review date ----------------------------
  const pins = new Map();
  const pinDecl = readJson(root, '.severino/model-pins.json', failures, 'model_pin_review');
  for (const pin of Array.isArray(pinDecl?.pins) ? pinDecl.pins : []) {
    if (pin?.id) pins.set(pin.id, pin);
    const reviewBy = Date.parse(pin?.reviewBy ?? '');
    if (Number.isNaN(reviewBy))
      fail(`model_pin_review: pin '${pin?.id ?? '?'}' has no parseable reviewBy — a pinned model ID without a review date expires silently`);
    else if (reviewBy < now)
      fail(`model_pin_review: pin '${pin.id}' reviewBy ${pin.reviewBy} is past — vendor deprecation/price dates do not wait; re-review or re-pin`);
    else if (reviewBy - now > 180 * 24 * 3600 * 1000)
      fail(`model_pin_review: pin '${pin.id}' reviewBy ${pin.reviewBy} is over 180 days out — that is not a review date, it is forgetting with a date`);
    if (!['standard', 'free-tier', 'owner-key'].includes(pin?.priceBasis))
      fail(`model_pin_review: pin '${pin?.id ?? '?'}' priceBasis must be standard|free-tier|owner-key — introductory/preview pricing never anchors architecture or cost claims`);
  }
  const scanDirs = ['lib/', 'web/', 'tool/'];
  for (const p of files) {
    const r = rel(p);
    if (!scanDirs.some((d) => r.startsWith(d))) continue;
    if (/\.test\.mjs$/.test(r) || r === 'tool/agent_boundary_gate.mjs') continue;
    if (!/\.(dart|js|mjs|ts|json|html)$/.test(r)) continue;
    for (const m of text(p).matchAll(MODEL_ID))
      if (!pins.has(m[1]))
        fail(`model_pin_review: hardcoded model ID '${m[1]}' in ${r} with no .severino/model-pins.json entry (reviewBy + priceBasis) — pins expire on vendor schedules`);
  }

  return [...new Set(failures)];
}
