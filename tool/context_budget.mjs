#!/usr/bin/env node
// Context budget gate — fail-closed. Always-loaded prose is a cost every
// session pays; AGENTS.md grew to 3,548 words before this gate existed.
// Caps: AGENTS.md < 1,200 words, each skills/*/SKILL.md < 600 words.
// Detail belongs in docs/ loaded on demand. No waiver flag: shrink or
// move text, don't raise the cap silently (cap change = owner decision
// recorded in the same commit).
// Usage: node tool/context_budget.mjs [--root <dir>]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const rootIdx = args.indexOf('--root');
const root = rootIdx >= 0 ? args[rootIdx + 1] : process.cwd();
export const CAPS = { agents: 1200, skill: 600 };
export const words = (text) => text.split(/\s+/).filter(Boolean).length;

const failures = [];
const agents = join(root, 'AGENTS.md');
if (!existsSync(agents)) failures.push('context-budget: AGENTS.md missing');
else {
  const n = words(readFileSync(agents, 'utf8'));
  console.log(`AGENTS.md: ${n}/${CAPS.agents} words`);
  if (n >= CAPS.agents)
    failures.push(`context-budget: AGENTS.md ${n} words >= ${CAPS.agents} — move detail to docs/, keep the index line`);
}
const skillsDir = join(root, 'skills');
if (existsSync(skillsDir)) {
  for (const name of readdirSync(skillsDir).sort()) {
    const p = join(skillsDir, name, 'SKILL.md');
    if (!existsSync(p)) continue;
    const n = words(readFileSync(p, 'utf8'));
    console.log(`skills/${name}/SKILL.md: ${n}/${CAPS.skill} words`);
    if (n >= CAPS.skill)
      failures.push(`context-budget: skills/${name}/SKILL.md ${n} words >= ${CAPS.skill} — move detail to docs/, keep boundaries + procedure`);
  }
}
if (failures.length) {
  console.error(`Context budget: FAIL (${failures.length})`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Context budget: PASS');
