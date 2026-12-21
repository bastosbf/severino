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
test('under caps passes', () => assert.equal(run(fixture(1199, 599)).code, 0));
test('AGENTS.md at cap fails closed', () => {
  const r = run(fixture(1200, 10));
  assert.equal(r.code, 1); assert.match(r.out, /AGENTS\.md 1200 words/);
});
test('skill at cap fails closed', () => {
  const r = run(fixture(10, 600));
  assert.equal(r.code, 1); assert.match(r.out, /skills\/demo\/SKILL\.md 600 words/);
});
test('missing AGENTS.md fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'severino-ctx-'));
  assert.equal(run(dir).code, 1);
});
