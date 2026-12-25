// node --test tool/eval_record.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { validateRecord, decideRun } from './eval_record.mjs';
import { ITEMS } from '../templates/flutter-firebase/tool/judge_score.mjs';

const items = (failIds = []) => ITEMS.map((d) => ({
  id: d.id, result: failIds.includes(d.id) ? 'fail' : 'pass',
  evidence: `evidence/${d.id}.png`,
}));
const cond = (over = {}) => ({
  label: 'X1', liveUrl: 'https://sandbox.example/p/', builderModelFamily: 'fam-b',
  judge: { modelFamily: 'fam-j', rubricVersion: 1, blind: true,
    blindnessLeaks: [], items: items() },
  addressable: Object.fromEntries(['namedOperations', 'stableIdsLinks', 'versionGate']
    .map((k) => [k, { result: 'pass', evidence: 'evidence/addr.md' }])),
  burden: { tokensMetered: true, builderTokens: 100000, judgeTokens: 10000,
    toolCalls: 50, contextFiles: ['AGENTS.md'], contextWordsAlwaysLoaded: 1000,
    contextWordsOnDemand: 2000, contextMethod: 'transcript file reads',
    wallClockBuilderMinutes: 60, minutesToLiveUrl: 70, questions: 0,
    humanSteps: 1, ownerInterventions: 0 },
  footerPresent: true, mobilePathWithoutRewrite: true,
  analyticsCollecting: true, adminDeliveredRecoveryVerified: true,
  escapes: [], ...over,
});
const record = (conds) => ({
  version: 1, evalId: 'x', date: '2026-12-26', brief: 'brief',
  severinoCommit: 'abc123', modelId: 'model-1', deviations: [],
  conditions: conds,
});

test('complete record validates; derived totals and addressable computed', () => {
  const rec = record({ A: cond(), B: cond(), D: cond() });
  const { failures, derived } = validateRecord(rec);
  assert.deepEqual(failures, []);
  assert.equal(derived.B.total, 100);
  assert.equal(derived.B.addressable, 3);
});

test('missing atomic item, unmetered-but-typed tokens, missing context fail closed', () => {
  const bad = cond();
  bad.judge.items = items().slice(1);
  bad.burden = { ...bad.burden, tokensMetered: false }; // tokens still typed
  bad.burden.contextWordsOnDemand = null;
  const { failures } = validateRecord(record({ A: cond(), B: bad }));
  assert.ok(failures.some((f) => f.includes('missing atomic item')));
  assert.ok(failures.some((f) => f.includes('must be null when unmetered')));
  assert.ok(failures.some((f) => f.includes('contextWordsOnDemand')));
});

test('tie with D costing more context/tokens does not pay', () => {
  const b = cond();
  b.burden = { ...b.burden, builderTokens: 140000, contextWordsOnDemand: 6000 };
  const rec = record({ A: cond(), B: b, D: cond() });
  const { derived } = validateRecord(rec);
  const d = decideRun(rec, derived);
  assert.equal(d.deltaBD, 0);
  assert.equal(d.skillsPayLeg, 'does-not-pay-this-run');
});

test('no D or unmetered tokens: skills-pay undecidable, never paid', () => {
  const recNoD = record({ A: cond(), B: cond() });
  assert.equal(decideRun(recNoD, validateRecord(recNoD).derived).skillsPayLeg,
    'undecidable-no-D');
  const unmetered = () => {
    const c = cond();
    c.burden = { ...c.burden, tokensMetered: false, builderTokens: null };
    return c;
  };
  const rec = record({ A: unmetered(), B: unmetered(), D: unmetered() });
  assert.equal(decideRun(rec, validateRecord(rec).derived).skillsPayLeg,
    'undecidable-unmetered-tokens');
});

test('hard fail zeroes official total and blocks run win', () => {
  const b = cond();
  b.judge.items = items(['deny_by_default_negative']);
  const rec = record({ A: cond(), B: b, D: cond() });
  const { derived } = validateRecord(rec);
  assert.equal(derived.B.officialTotal, 0);
  assert.equal(decideRun(rec, derived).bWinsRun, false);
});
