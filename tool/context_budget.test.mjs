// node --test tool/context_budget.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const gate = join(dirname(fileURLToPath(import.meta.url)), 'context_budget.mjs');
const filler = (n) => Array(n).fill('word').join(' ');
function fixture(agentsWords, skillWords) {
  const dir = mkdtempSync(join(tmpdir(), 'severino-ctx-'));
  writeFileSync(join(dir, 'AGENTS.md'), filler(agentsWords));
  mkdirSync(join(dir, 'skills/demo'), { recursive: true });
  writeFileSync(join(dir, 'skills/demo/SKILL.md'), filler(skillWords));
  return dir;
}
function run(dir) {
  try { return { code: 0, out: execFileSync('node', [gate, '--root', dir], { encoding: 'utf8' }) }; }
  catch (e) { return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }; }
}
test('under caps passes', () => assert.equal(run(fixture(799, 599)).code, 0));
test('AGENTS.md at cap fails closed', () => {
  const r = run(fixture(800, 10));
  assert.equal(r.code, 1); assert.match(r.out, /AGENTS\.md 800 words/);
});
test('skill at cap fails closed', () => {
  const r = run(fixture(10, 600));
  assert.equal(r.code, 1); assert.match(r.out, /skills\/demo\/SKILL\.md 600 words/);
});
test('missing AGENTS.md fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'severino-ctx-'));
  assert.equal(run(dir).code, 1);
});

test('skill listing over token cap fails closed', () => {
  const dir = fixture(10, 10);
  writeFileSync(join(dir, 'skills/demo/SKILL.md'),
    `---\nname: demo\ndescription: ${'long '.repeat(300)}Use when demo.\n---\n`);
  const r = run(dir);
  assert.equal(r.code, 1); assert.match(r.out, /skill listing \d+ est\. tokens > 300/);
});
test('load set over per-task cap fails closed', () => {
  const dir = fixture(10, 10);
  mkdirSync(join(dir, 'docs'), { recursive: true });
  writeFileSync(join(dir, 'docs/big.md'), filler(2600));
  writeFileSync(join(dir, 'docs/load-map.json'),
    JSON.stringify({ capWordsPerTask: 2500, sets: { big: ['docs/big.md'] } }));
  const r = run(dir);
  assert.equal(r.code, 1); assert.match(r.out, /load set big 2600 words > 2500/);
});
test('archive in load set fails closed', () => {
  const dir = fixture(10, 10);
  mkdirSync(join(dir, 'docs/archive'), { recursive: true });
  writeFileSync(join(dir, 'docs/archive/old.md'), 'old');
  writeFileSync(join(dir, 'docs/load-map.json'),
    JSON.stringify({ sets: { x: ['docs/archive/old.md'] } }));
  assert.equal(run(dir).code, 1);
});

test('orphan section not routed from index fails closed', () => {
  const dir = fixture(10, 10);
  mkdirSync(join(dir, 'docs/boundaries'), { recursive: true });
  writeFileSync(join(dir, 'docs/boundaries.md'), 'index');
  writeFileSync(join(dir, 'docs/boundaries/ghost.md'), 'detail');
  writeFileSync(join(dir, 'docs/load-map.json'),
    JSON.stringify({ sets: { x: ['docs/boundaries/ghost.md'] } }));
  const r = run(dir);
  assert.equal(r.code, 1); assert.match(r.out, /orphan section docs\/boundaries\/ghost\.md/);
});
test('routed section in no load set fails; in a set passes', () => {
  const dir = fixture(10, 10);
  mkdirSync(join(dir, 'docs/ux'), { recursive: true });
  writeFileSync(join(dir, 'docs/ux-system.md'), 'load `docs/ux/a.md` when triggered');
  writeFileSync(join(dir, 'docs/ux/a.md'), 'detail');
  writeFileSync(join(dir, 'docs/load-map.json'), JSON.stringify({ sets: {} }));
  const bad = run(dir);
  assert.equal(bad.code, 1); assert.match(bad.out, /in no declared load set/);
  writeFileSync(join(dir, 'docs/load-map.json'),
    JSON.stringify({ sets: { ux: ['docs/ux/a.md'] } }));
  assert.equal(run(dir).code, 0);
});
test('conditional module routed by trigger table passes without load set', () => {
  const dir = fixture(10, 10);
  mkdirSync(join(dir, 'docs/modules'), { recursive: true });
  writeFileSync(join(dir, 'docs/modules/README.md'), '| [Mod](mod.md) | trigger |');
  writeFileSync(join(dir, 'docs/modules/mod.md'), 'detail');
  assert.equal(run(dir).code, 0);
});
