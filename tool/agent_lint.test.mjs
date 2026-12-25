// node --test tool/agent_lint.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const lint = join(dirname(fileURLToPath(import.meta.url)), 'agent_lint.mjs');
const EXEC = "> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.";
const AGREE = "## Working agreements\n`AGENTS.md` governs: boundaries hard, defaults flexible, user intent wins. State in files, free by default, secrets never in chat, execution contract, English in repo, user's language with the user.";
const filler = (n) => Array(n).fill('word').join(' ');

function fixture(mutate = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'severino-lint-'));
  const write = (rel, text) => {
    mkdirSync(join(dir, dirname(rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
  };
  for (const a of ['alpha', 'beta'])
    write(`agents/${a}.md`, `---\nname: ${a}\ndescription: Role ${a}.\nskills: [demo]\npermissions: read\n---\n\n# ${a}\n\n${AGREE}\n`);
  write('agents/README.md', '[alpha](alpha.md) [beta](beta.md)\n');
  for (const s of ['demo', 'other'])
    write(`skills/${s}/SKILL.md`, `---\nname: ${s}\ndescription: Does ${s}. Use when asked for ${s}.\n---\n\n# ${s}\n\n${EXEC}\n`);
  write('skills/README.md', '[demo](demo/SKILL.md) [other](other/SKILL.md)\n');
  write('docs/agents-and-skills.md', '**demo** **other**\n');
  const cases = (n) => ({ shouldTrigger: [`do ${n}`, `please ${n}`], shouldNotTrigger: [`not ${n}`, `never ${n}`] });
  write('eval/trigger-cases.json', JSON.stringify({
    skills: { demo: cases('demo'), other: cases('other') },
    agents: { alpha: cases('alpha'), beta: cases('beta') },
  }));
  mutate(write, dir);
  return dir;
}
function run(dir) {
  try { return { code: 0, out: execFileSync('node', [lint, '--root', dir], { encoding: 'utf8' }) }; }
  catch (e) { return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }; }
}

test('valid repo passes (allowlisted boilerplate included)', () => {
  const r = run(fixture());
  assert.equal(r.code, 0, r.out);
});
test('agent over word cap fails closed', () => {
  const r = run(fixture((w) => w('agents/alpha.md',
    `---\nname: alpha\ndescription: Role.\nskills: [demo]\npermissions: read\n---\n\n${AGREE}\n\n${filler(600)}\n`)));
  assert.equal(r.code, 1); assert.match(r.out, /agents\/alpha\.md: \d+ words >= cap 600/);
});
test('doc over word cap fails closed', () => {
  const r = run(fixture((w) => w('docs/big.md', filler(1600))));
  assert.equal(r.code, 1); assert.match(r.out, /docs\/big\.md: 1600 words >= cap 1600/);
});
test('duplicated paragraph across files fails', () => {
  const para = filler(30).replaceAll('word', 'shared');
  const r = run(fixture((w) => { w('docs/a.md', para); w('docs/b.md', para); }));
  assert.equal(r.code, 1); assert.match(r.out, /duplicated paragraph/);
});
test('skill without trigger cases fails', () => {
  const r = run(fixture((w) => w('eval/trigger-cases.json', JSON.stringify({
    skills: { demo: { shouldTrigger: ['a', 'b'], shouldNotTrigger: ['c', 'd'] } },
    agents: { alpha: { shouldTrigger: ['a', 'b'], shouldNotTrigger: ['c', 'd'] },
              beta: { shouldTrigger: ['a', 'b'], shouldNotTrigger: ['c', 'd'] } },
  }))));
  assert.equal(r.code, 1); assert.match(r.out, /skills 'other' has no trigger test cases/);
});
test('stale trigger-case entry fails', () => {
  const r = run(fixture((w, dir) => {
    const p = join(dir, 'eval/trigger-cases.json');
    const data = JSON.parse(execFileSync('cat', [p], { encoding: 'utf8' }));
    data.skills.ghost = { shouldTrigger: ['a', 'b'], shouldNotTrigger: ['c', 'd'] };
    writeFileSync(p, JSON.stringify(data));
  }));
  assert.equal(r.code, 1); assert.match(r.out, /stale skills entry 'ghost'/);
});
test('description without trigger clause fails', () => {
  const r = run(fixture((w) => w('skills/demo/SKILL.md',
    `---\nname: demo\ndescription: Does demo things.\n---\n\n${EXEC}\n`)));
  assert.equal(r.code, 1); assert.match(r.out, /no trigger clause/);
});
test('catalog drift fails', () => {
  const r = run(fixture((w) => w('skills/README.md', '[demo](demo/SKILL.md)\n')));
  assert.equal(r.code, 1); assert.match(r.out, /skill 'other' not catalogued/);
});
test('agent loading unknown skill fails', () => {
  const r = run(fixture((w) => w('agents/alpha.md',
    `---\nname: alpha\ndescription: Role.\nskills: [nope]\npermissions: read\n---\n\n${AGREE}\n`)));
  assert.equal(r.code, 1); assert.match(r.out, /loads unknown skill 'nope'/);
});
test('name mismatch fails', () => {
  const r = run(fixture((w) => w('skills/demo/SKILL.md',
    `---\nname: renamed\ndescription: Does demo. Use when asked.\n---\n\n${EXEC}\n`)));
  assert.equal(r.code, 1); assert.match(r.out, /frontmatter name 'renamed' != folder 'demo'/);
});
test('ratchet exception raises cap; stale exception fails', () => {
  const big = (w) => w('agents/alpha.md',
    `---\nname: alpha\ndescription: Role.\nskills: [demo]\npermissions: read\n---\n\n${AGREE}\n\n${filler(600)}\n`);
  const ok = run(fixture((w) => { big(w);
    w('tool/agent_lint.exceptions.json', JSON.stringify({ 'agents/alpha.md': { cap: 900, reason: 'test' } })); }));
  assert.equal(ok.code, 0, ok.out);
  const stale = run(fixture((w) =>
    w('tool/agent_lint.exceptions.json', JSON.stringify({ 'agents/alpha.md': { cap: 900, reason: 'test' } }))));
  assert.equal(stale.code, 1); assert.match(stale.out, /stale cap exception/);
});
test('missing trigger-cases file fails closed', () => {
  const dir = fixture();
  execFileSync('rm', [join(dir, 'eval/trigger-cases.json')]);
  assert.equal(run(dir).code, 1);
});

test('broken repo-internal reference in AGENTS.md/docs fails; existing passes', () => {
  const broken = run(fixture((w) =>
    w('AGENTS.md', 'CI via `.github/workflows/ci.yml` and `docs/nope.md`.\n')));
  assert.equal(broken.code, 1);
  assert.match(broken.out, /cites '\.github\/workflows\/ci\.yml' which does not exist/);
  assert.match(broken.out, /cites 'docs\/nope\.md' which does not exist/);
  const ok = run(fixture((w) =>
    w('AGENTS.md', 'See `docs/agents-and-skills.md`; app artifacts `.severino/evidence.json` and `SPEC.md` are not repo paths.\n')));
  assert.equal(ok.code, 0, ok.out);
});
