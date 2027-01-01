#!/usr/bin/env node
// Agent/skill lint — fail-closed, this repo only (agents/skills live here;
// template apps do not ship them, so this is not template tooling).
// Checks the machine-checkable authoring boundaries so prose does not have
// to: word caps for agents/docs, duplicated paragraphs across files,
// trigger test cases for every agent/skill, frontmatter contract,
// catalog drift, and broken repo-internal references cited in AGENTS.md/docs
// (a cited workflow/doc/tool path that does not exist is canon drift). Skill/AGENTS.md caps stay in tool/context_budget.mjs.
// Caps are ratchets: exceptions name a ceiling just above today's size and
// may only shrink; a stale exception (file now under the default cap)
// fails so the exception gets deleted, not forgotten. Raising any cap is
// an owner decision recorded in the same change.
// Usage: node tool/agent_lint.mjs [--root <dir>]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);
const rootIdx = args.indexOf('--root');
const root = rootIdx >= 0 ? args[rootIdx + 1] : process.cwd();
export const CAPS = { agent: 600, doc: 1600 };
// Ratchet exceptions live in tool/agent_lint.exceptions.json in the linted
// root (repo-specific sizes); absent file = default caps everywhere.
const exceptionsPath = join(root, 'tool/agent_lint.exceptions.json');
let EXCEPTIONS = {};
if (existsSync(exceptionsPath)) {
  try { EXCEPTIONS = JSON.parse(readFileSync(exceptionsPath, 'utf8')); }
  catch { console.error('Agent lint: FAIL\n  ✗ agent-lint: tool/agent_lint.exceptions.json invalid JSON'); process.exit(1); }
}
export { EXCEPTIONS };
// No verbatim boilerplate: agents/skills carry a short pointer to
// AGENTS.md (simplification phase 1). Duplicated >=25 words gets one
// canonical home + pointers.
export const DUP_ALLOWLIST = [];
const DUP_MIN_WORDS = 25;
const words = (t) => t.split(/\s+/).filter(Boolean).length;
const failures = [];
const fail = (m) => failures.push(`agent-lint: ${m}`);
const read = (rel) => readFileSync(join(root, rel), 'utf8');

function frontmatter(rel, text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) { fail(`${rel}: missing frontmatter`); return {}; }
  const out = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2].trim();
  }
  return out;
}
function capCheck(rel, text, kind) {
  const n = words(text);
  const ex = EXCEPTIONS[rel];
  const cap = ex ? ex.cap : CAPS[kind];
  if (n >= cap)
    fail(`${rel}: ${n} words >= cap ${cap} — move detail to docs/ or delete prose; raising a cap is an owner decision`);
  if (ex && n < CAPS[kind])
    fail(`${rel}: stale cap exception (${n} words, under default ${CAPS[kind]}) — delete the exception`);
  return n;
}

// --- collect agents + skills -------------------------------------------
for (const dir of ['agents', 'skills', 'docs'])
  if (!existsSync(join(root, dir))) fail(`${dir}/ missing`);
const skillNames = existsSync(join(root, 'skills'))
  ? readdirSync(join(root, 'skills')).filter((n) => existsSync(join(root, 'skills', n, 'SKILL.md'))).sort() : [];
const agentNames = existsSync(join(root, 'agents'))
  ? readdirSync(join(root, 'agents')).filter((n) => n.endsWith('.md') && n !== 'README.md').map((n) => n.slice(0, -3)).sort() : [];
if (!skillNames.length) fail('no skills found');
if (!agentNames.length) fail('no agents found');

const corpus = []; // {rel, text} for duplicate-paragraph scan
for (const name of skillNames) {
  const rel = `skills/${name}/SKILL.md`;
  const text = read(rel); corpus.push({ rel, text });
  const fm = frontmatter(rel, text);
  if (fm.name !== name) fail(`${rel}: frontmatter name '${fm.name ?? ''}' != folder '${name}'`);
  if (!fm.description) fail(`${rel}: missing description`);
  else if (!/\bUse (when|for|at|before|after)\b/.test(fm.description))
    fail(`${rel}: description has no trigger clause ('Use when/for/at …')`);
  // Resident index line carries trigger + negative boundary, so routing
  // decides without loading the body (progressive disclosure).
  if (fm.description && !/\bNot for\b/.test(fm.description))
    fail(`${rel}: description has no negative boundary ('Not for …') — index must route without the body`);
}
for (const name of agentNames) {
  const rel = `agents/${name}.md`;
  const text = read(rel); corpus.push({ rel, text });
  capCheck(rel, text, 'agent');
  const fm = frontmatter(rel, text);
  if (fm.name !== name) fail(`${rel}: frontmatter name '${fm.name ?? ''}' != file '${name}'`);
  if (!fm.description) fail(`${rel}: missing description`);
  else if (!/\bNot for\b/.test(fm.description))
    fail(`${rel}: description has no negative boundary ('Not for …') — index must route without the body`);
  if (!fm.permissions) fail(`${rel}: missing permissions`);
  const refs = (fm.skills ?? '').replace(/[\[\]]/g, '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const ref of refs)
    if (!skillNames.includes(ref)) fail(`${rel}: loads unknown skill '${ref}'`);
}

// --- docs caps ----------------------------------------------------------
const docFiles = [];
for (const sub of ['docs', 'docs/modules', 'docs/boundaries', 'docs/ux', 'docs/judge']) {
  if (!existsSync(join(root, sub))) continue;
  for (const n of readdirSync(join(root, sub)).sort())
    if (n.endsWith('.md')) docFiles.push(`${sub}/${n}`);
}
for (const rel of docFiles) {
  const text = read(rel); corpus.push({ rel, text });
  capCheck(rel, text, 'doc');
}
for (const rel of Object.keys(EXCEPTIONS))
  if (!existsSync(join(root, rel))) fail(`${rel}: stale cap exception (file missing) — delete the exception`);

// --- duplicated paragraphs ---------------------------------------------
const seen = new Map(); // normalized -> Set(rel)
for (const { rel, text } of corpus) {
  const body = text.replace(/^---\n[\s\S]*?\n---/, '').replace(/```[\s\S]*?```/g, '');
  for (const para of body.split(/\n\s*\n/)) {
    const norm = para.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).join(' ');
    if (norm.split(' ').length < DUP_MIN_WORDS) continue;
    if (!seen.has(norm)) seen.set(norm, new Set());
    seen.get(norm).add(rel);
  }
}
const allowUsed = new Set();
for (const [norm, files] of seen) {
  if (files.size < 2) continue;
  const allowed = DUP_ALLOWLIST.findIndex((a) => norm.startsWith(a.prefix));
  if (allowed >= 0) { allowUsed.add(allowed); continue; }
  fail(`duplicated paragraph (${norm.split(' ').length} words) in ${[...files].sort().join(', ')}: "${norm.slice(0, 80)}…" — one canonical home, pointers elsewhere`);
}
DUP_ALLOWLIST.forEach((a, i) => {
  if (!allowUsed.has(i)) fail(`stale duplicate allowlist entry '${a.prefix}' — no longer duplicated, delete it`);
});

// --- broken repo-internal references -------------------------------------
// Backticked paths with a repo prefix cited in AGENTS.md or docs must exist
// (root-relative, relative to the citing file, or under the template, where
// docs cite template tooling as `tool/...`). App-repo artifacts
// (.severino/..., SPEC.md, OPERATIONS.md) carry no repo prefix and are out
// of scope; globs/placeholders are skipped. This catches the class that
// shipped once: AGENTS.md citing a CI workflow file that never existed.
{
  const REF = /`((?:agents|skills|docs|tool|templates|eval|benchmark|plugin|\.github)\/[^`\s]+)`/g;
  const citing = [...(existsSync(join(root, 'AGENTS.md')) ? ['AGENTS.md'] : []), ...docFiles];
  for (const rel of citing) {
    const reported = new Set();
    for (const m of read(rel).matchAll(REF)) {
      const cited = m[1].replace(/[.,;:)]+$/, '');
      if (/[<>{}*]/.test(cited) || reported.has(cited)) continue;
      reported.add(cited);
      const candidates = [cited, join(dirname(rel), cited),
        join('templates/flutter-firebase', cited)];
      if (!candidates.some((c) => existsSync(join(root, c))))
        fail(`${rel}: cites '${cited}' which does not exist — broken reference (canon drift)`);
    }
  }
}

// --- catalog drift -------------------------------------------------------
function catalog(rel, needle, label) {
  if (!existsSync(join(root, rel))) { fail(`${rel}: catalog missing`); return; }
  if (!read(rel).includes(needle)) fail(`${rel}: ${label} not catalogued (catalog drift)`);
}
for (const name of skillNames) {
  catalog('skills/README.md', `](${name}/SKILL.md)`, `skill '${name}'`);
  catalog('docs/agents-and-skills.md', `**${name}**`, `skill '${name}'`);
}
for (const name of agentNames) catalog('agents/README.md', `](${name}.md)`, `agent '${name}'`);

// --- trigger test cases --------------------------------------------------
const trigRel = 'eval/trigger-cases.json';
if (!existsSync(join(root, trigRel))) fail(`${trigRel}: missing — every agent/skill needs trigger test cases`);
else {
  let data;
  try { data = JSON.parse(read(trigRel)); } catch { fail(`${trigRel}: invalid JSON`); }
  if (data) {
    for (const [kind, names] of [['skills', skillNames], ['agents', agentNames]]) {
      const cases = data[kind] ?? {};
      for (const key of Object.keys(cases))
        if (!names.includes(key)) fail(`${trigRel}: stale ${kind} entry '${key}'`);
      for (const name of names) {
        const c = cases[name];
        if (!c) { fail(`${trigRel}: ${kind} '${name}' has no trigger test cases`); continue; }
        for (const field of ['shouldTrigger', 'shouldNotTrigger']) {
          const list = c[field];
          if (!Array.isArray(list) || list.length < 2 || list.some((s) => typeof s !== 'string' || !s.trim()))
            fail(`${trigRel}: ${kind} '${name}' needs >=2 non-empty ${field} cases`);
          else if (new Set(list).size !== list.length)
            fail(`${trigRel}: ${kind} '${name}' has duplicate ${field} cases`);
        }
        const overlap = (c.shouldTrigger ?? []).filter((s) => (c.shouldNotTrigger ?? []).includes(s));
        if (overlap.length) fail(`${trigRel}: ${kind} '${name}' case is both should and should-not: "${overlap[0]}"`);
      }
    }
  }
}

if (failures.length) {
  console.error(`Agent lint: FAIL (${failures.length})`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`Agent lint: PASS (${agentNames.length} agents, ${skillNames.length} skills, ${docFiles.length} docs, trigger cases complete, no duplicated paragraphs)`);
