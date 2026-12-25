import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listing, score, validate } from './run_trigger_eval.mjs';

const skills = [
  { name: 'first-skill', fmName: 'first-skill', description: 'Do alpha things. Use when alpha is asked.' },
  { name: 'second-skill', fmName: 'second-skill', description: 'Do beta things. Use for beta requests.' },
];
const good = { version: 1, minPerSkill: { should: 1, nearMiss: 1 }, cases: [
  { id: 'first-skill/should-1', skill: 'first-skill', kind: 'should', prompt: 'Please do the alpha thing now', expect: 'first-skill' },
  { id: 'first-skill/near-miss-1', skill: 'first-skill', kind: 'near-miss', prompt: 'Please do the beta thing instead', expect: 'second-skill', why: 'beta work' },
  { id: 'second-skill/should-1', skill: 'second-skill', kind: 'should', prompt: 'Handle this beta request please', expect: 'second-skill' },
  { id: 'second-skill/near-miss-1', skill: 'second-skill', kind: 'near-miss', prompt: 'What is the weather like today?', expect: null, why: 'no skill' },
] };

test('valid set passes with listing stats', () => {
  const { failures, stats } = validate({ skills, data: good, lintCases: null });
  assert.deepEqual(failures, []);
  assert.equal(stats.cases, 4);
  assert.equal(stats.nullExpect, 1);
  assert.ok(stats.listingTokensOn > stats.listingTokensOff);
});

test('duplicate prompt, slug leak, and missing coverage fail', () => {
  const bad = structuredClone(good);
  bad.cases[1].prompt = bad.cases[0].prompt;
  bad.cases[2].prompt = 'Run the second-skill skill on this please now';
  bad.cases = bad.cases.slice(0, 3);
  const { failures } = validate({ skills, data: bad, lintCases: null });
  assert.ok(failures.some((f) => f.includes('duplicate prompt')));
  assert.ok(failures.some((f) => f.includes('leaks skill slug')));
  assert.ok(failures.some((f) => f.includes("skill 'second-skill': 0 near-miss")));
});

test('lint-gate contradiction fails', () => {
  const lint = { skills: { 'first-skill': { shouldTrigger: [], shouldNotTrigger: ['Please do the alpha thing now'] } } };
  const { failures } = validate({ skills, data: good, lintCases: lint });
  assert.ok(failures.some((f) => f.includes('lint overlap')));
});

test('score computes precision/recall and counts errors separately', () => {
  const results = [
    { case: good.cases[0], predicted: 'first-skill' },
    { case: good.cases[1], predicted: 'first-skill' }, // FP alpha, FN beta
    { case: good.cases[2], predicted: 'second-skill' },
    { case: good.cases[3], predicted: undefined }, // unparseable = error
  ];
  const m = score(results, ['first-skill', 'second-skill']);
  assert.equal(m.correct, 2);
  assert.equal(m.errors, 1);
  assert.equal(m.accuracy, 0.667);
  assert.deepEqual(
    [m.perSkill['first-skill'].tp, m.perSkill['first-skill'].fp, m.perSkill['first-skill'].fn], [1, 1, 0]);
  assert.equal(m.perSkill['first-skill'].precision, 0.5);
  assert.equal(m.perSkill['second-skill'].recall, 0.5);
  assert.equal(score([{ case: good.cases[0], predicted: null }], ['first-skill']).perSkill['first-skill'].f1, 0);
  assert.equal(m.confusions.length, 1);
});

test('off listing withholds descriptions', () => {
  assert.equal(listing(skills, 'off'), '- first-skill\n- second-skill');
  assert.match(listing(skills, 'on'), /Use when alpha/);
});
