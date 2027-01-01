#!/usr/bin/env node
// Context budget gate — fail-closed. Always-loaded prose is a cost every
// session pays; on-demand prose stacked whole (8,117 words) was the real
// spend measured 2026-12-31. Caps (owner-approved simplification phases
// 1-2, 2026-12-31): AGENTS.md < 800 words, each skills/*/SKILL.md < 600,
// skill listing <= 300 est. tokens, doc indexes <= 300 words, declared
// per-task load sets (docs/load-map.json) <= 2,500 words each.
// Progressive disclosure: every deep section is findable from its index
// and reachable via a declared load set (conditional modules via their
// trigger table) — an orphan section is never opened, a section outside
// every set is precautionary context waiting to be stacked.
// No waiver flag: shrink, split into sections, or move to archive.
// Usage: node tool/context_budget.mjs [--root <dir>]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const rootIdx = args.indexOf('--root');
const root = rootIdx >= 0 ? args[rootIdx + 1] : process.cwd();
export const CAPS = { agents: 800, skill: 600, listingTokens: 300, index: 300, loadSet: 2500 };
export const words = (text) => text.split(/\s+/).filter(Boolean).length;
export const estTokens = (text) => Math.ceil(text.length / 4);
// Meta skills load on explicit trigger only, never in app sessions.
export const META_SKILLS = ['author-agent-skill', 'demo-video', 'retro-spec-pr'];
const INDEXES = ['docs/boundaries.md', 'docs/ux-system.md', 'docs/product-judge.md'];

const failures = [];
const agents = join(root, 'AGENTS.md');
if (!existsSync(agents)) failures.push('context-budget: AGENTS.md missing');
else {
  const n = words(readFileSync(agents, 'utf8'));
  console.log(`AGENTS.md: ${n}/${CAPS.agents} words`);
  if (n >= CAPS.agents)
    failures.push(`context-budget: AGENTS.md ${n} words >= ${CAPS.agents} — move detail to a doc section, keep the index line`);
}
const skillsDir = join(root, 'skills');
const listingLines = [], appListingLines = [];
if (existsSync(skillsDir)) {
  for (const name of readdirSync(skillsDir).sort()) {
    const p = join(skillsDir, name, 'SKILL.md');
    if (!existsSync(p)) continue;
    const text = readFileSync(p, 'utf8');
    const n = words(text);
    console.log(`skills/${name}/SKILL.md: ${n}/${CAPS.skill} words`);
    if (n >= CAPS.skill)
      failures.push(`context-budget: skills/${name}/SKILL.md ${n} words >= ${CAPS.skill} — move detail to docs/, keep boundaries + procedure`);
    const desc = text.match(/^description:\s*(.*)$/m)?.[1] ?? '';
    listingLines.push(`- ${name}: ${desc}`);
    if (!META_SKILLS.includes(name)) appListingLines.push(`- ${name}: ${desc}`);
  }
}
if (listingLines.length) {
  const total = estTokens(listingLines.join('\n'));
  const app = estTokens(appListingLines.join('\n'));
  console.log(`skill listing: ${total}/${CAPS.listingTokens} est. tokens (app session, meta excluded: ${app})`);
  if (total > CAPS.listingTokens)
    failures.push(`context-budget: skill listing ${total} est. tokens > ${CAPS.listingTokens} — shorten descriptions`);
}
for (const rel of INDEXES) {
  const p = join(root, rel);
  if (!existsSync(p)) continue;
  const n = words(readFileSync(p, 'utf8'));
  console.log(`${rel} (index): ${n}/${CAPS.index} words`);
  if (n > CAPS.index)
    failures.push(`context-budget: ${rel} ${n} words > ${CAPS.index} — index routes, sections carry detail`);
}
const loadMapPath = join(root, 'docs/load-map.json');
if (existsSync(loadMapPath)) {
  let map;
  try { map = JSON.parse(readFileSync(loadMapPath, 'utf8')); }
  catch { failures.push('context-budget: docs/load-map.json invalid JSON'); }
  if (map) {
    const cap = map.capWordsPerTask ?? CAPS.loadSet;
    if (cap > CAPS.loadSet)
      failures.push(`context-budget: load-map cap ${cap} > ${CAPS.loadSet} — raising the cap is an owner decision`);
    for (const [set, files] of Object.entries(map.sets ?? {})) {
      let total = 0;
      for (const rel of files) {
        const p = join(root, rel);
        if (!existsSync(p)) { failures.push(`context-budget: load set ${set} cites missing ${rel}`); continue; }
        if (rel.startsWith('docs/archive/'))
          failures.push(`context-budget: load set ${set} loads archive ${rel} — archive is never default`);
        total += words(readFileSync(p, 'utf8'));
      }
      console.log(`load set ${set}: ${total}/${cap} words`);
      if (total > cap)
        failures.push(`context-budget: load set ${set} ${total} words > ${cap} — split sections or narrow the set`);
    }
  }
}
{
  const SECTION_INDEX = {
    'docs/boundaries': 'docs/boundaries.md',
    'docs/ux': 'docs/ux-system.md',
    'docs/judge': 'docs/product-judge.md',
    'docs/modules': 'docs/modules/README.md',
  };
  const loadMap = existsSync(loadMapPath)
    ? JSON.parse(readFileSync(loadMapPath, 'utf8')) : { sets: {} };
  const inSomeSet = new Set(Object.values(loadMap.sets ?? {}).flat());
  for (const [dir, indexRel] of Object.entries(SECTION_INDEX)) {
    const dirPath = join(root, dir);
    if (!existsSync(dirPath)) continue;
    const index = existsSync(join(root, indexRel)) ? readFileSync(join(root, indexRel), 'utf8') : '';
    for (const name of readdirSync(dirPath).sort()) {
      if (!name.endsWith('.md') || name === 'README.md') continue;
      const rel = `${dir}/${name}`;
      if (!index.includes(rel) && !index.includes(`(${name})`))
        failures.push(`context-budget: orphan section ${rel} not routed from ${indexRel} — deep reference must be findable from the index`);
      if (dir !== 'docs/modules' && !inSomeSet.has(rel))
        failures.push(`context-budget: section ${rel} in no declared load set — declare when it loads or archive it`);
    }
  }
}
if (failures.length) {
  console.error(`Context budget: FAIL (${failures.length})`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Context budget: PASS');
