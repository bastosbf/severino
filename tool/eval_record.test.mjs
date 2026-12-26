// node --test tool/eval_record.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { validateRecord, decideRun } from './eval_record.mjs';
import { ITEMS, ITEMS_V1, RUBRIC_VERSION } from '../templates/flutter-firebase/tool/judge_score.mjs';

const items = (failIds = []) => ITEMS.map((d) => ({
  id: d.id, result: failIds.includes(d.id) ? 'fail' : 'pass',
  evidence: `evidence/${d.id}.png`,
}));
const cond = (over = {}) => ({
  label: 'X1', liveUrl: 'https://sandbox.example/p/', builderModelFamily: 'fam-b',
  judge: { modelFamily: 'fam-j', rubricVersion: RUBRIC_VERSION, blind: true,
    blindnessLeaks: [], items: items() },
  addressable: Object.fromEntries(['namedOperations', 'stableIdsLinks', 'versionGate']
    .map((k) => [k, { result: 'pass', evidence: 'evidence/addr.md' }])),
  burden: { tokensMetered: true, builderTokens: 100000, judgeTokens: 10000,
    judgeTokensUnavailableReason: null,
    toolCalls: 50, toolCallsUnavailableReason: null,
    subagentCalls: 2, subagentCallsUnavailableReason: null,
    contextFiles: ['AGENTS.md'], contextWordsAlwaysLoaded: 1000,
    contextWordsOnDemand: 2000, contextWords: 3000,
    contextMethod: 'transcript file reads, wc -w, gross, repeats counted',
    wallClockBuilderMinutes: 60, minutesToLiveUrl: 70, questions: 0,
    humanSteps: 1, ownerInterventions: 0 },
  footerPresent: true, mobilePathWithoutRewrite: true,
  analyticsCollecting: true, adminDeliveredRecoveryVerified: true,
  recoveryProof: {"version": 1, "method": "agent-inbox", "accountRole": "owner", "ownerEmailMasked": "a***@example.com", "firebaseProjectId": "example-project-id", "accountCreatedAt": "2026-12-26T10:00:00Z", "resetRequestedAt": "2026-12-26T10:05:00Z", "resetSendHttpStatus": 200, "inboxMessageReceivedAt": "2026-12-26T10:05:40Z", "inboxSenderDomain": "firebaseapp.com", "resetLinkUsedAt": "2026-12-26T10:06:10Z", "passwordChangedAt": "2026-12-26T10:06:30Z", "signInWithNewPasswordAt": "2026-12-26T10:07:00Z", "signInHttpStatus": 200, "oldPasswordRejectedAt": "2026-12-26T10:07:30Z", "performedBy": "agent", "humanStepsUsed": 0},
  escapes: [], ...over,
});
const record = (conds, over = {}) => ({
  version: 2, evalId: 'x', date: '2026-12-26', brief: 'brief',
  severinoCommit: 'abc123', modelId: 'model-1', deviations: [],
  conditions: conds, ...over,
});
const unmetered = (over = {}) => {
  const c = cond(over);
  c.burden = { ...c.burden, tokensMetered: false, builderTokens: null };
  return c;
};
// D loses 8 non-hard-fail points: B-D delta 8 clears the >= 6 leg.
const weakerD = () => {
  const d = unmetered();
  d.judge.items = items(['matrix_cells_exercised', 'category_pattern']);
  return d;
};

test('complete v2 record validates; derived totals and addressable computed', () => {
  const rec = record({ A: cond(), B: cond(), D: cond() });
  const { failures, derived } = validateRecord(rec);
  assert.deepEqual(failures, []);
  assert.equal(derived.B.total, 100);
  assert.equal(derived.B.addressable, 3);
  assert.equal(derived.B.meteringComplete, true);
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

test('v2 metering seeded failures: each missing/inconsistent field reproves', () => {
  const cases = [
    ['contextWords', (b) => { delete b.contextWords; }],
    ['contextWords must equal', (b) => { b.contextWords = 9999; }],
    ['contextFiles must list each counted file', (b) => { b.contextFiles = ['skills/']; }],
    ['contextMethod string', (b) => { b.contextMethod = ''; }],
    ['wallClockBuilderMinutes must be > 0', (b) => { b.wallClockBuilderMinutes = 0; }],
    ['questions must be an integer count', (b) => { b.questions = 1.5; }],
    ['ownerInterventions', (b) => { delete b.ownerInterventions; }],
    ['toolCalls null requires toolCallsUnavailableReason',
      (b) => { b.toolCalls = null; }],
    ['subagentCalls', (b) => { delete b.subagentCalls; }],
    ['judgeTokens null requires judgeTokensUnavailableReason',
      (b) => { b.judgeTokens = null; }],
    ['toolCallsUnavailableReason must be null',
      (b) => { b.toolCallsUnavailableReason = 'not exposed'; }],
  ];
  for (const [needle, mutate] of cases) {
    const bad = cond();
    mutate(bad.burden);
    const { failures, derived } = validateRecord(record({ A: cond(), B: bad, D: cond() }));
    assert.ok(failures.some((f) => f.includes(needle)),
      `${needle}: got ${JSON.stringify(failures)}`);
    assert.equal(derived.B.meteringComplete, false, needle);
  }
  // Null counts WITH a reason are complete metering, not a failure.
  const declared = cond();
  declared.burden = { ...declared.burden, toolCalls: null,
    toolCallsUnavailableReason: 'runtime does not expose tool-call counts',
    subagentCalls: null,
    subagentCallsUnavailableReason: 'runtime does not expose subagent counts',
    judgeTokens: null,
    judgeTokensUnavailableReason: 'runtime does not expose Judge tokens' };
  assert.deepEqual(
    validateRecord(record({ A: cond(), B: declared, D: cond() })).failures, []);
});

test('legacy v1 record dated 2026-12-25 stays valid; v1 after cutoff reproves', () => {
  const legacyCond = () => {
    const c = unmetered();
    // Pre-amendment shape: no contextWords total, no subagent/reason fields.
    for (const k of ['contextWords', 'subagentCalls',
      'toolCallsUnavailableReason', 'subagentCallsUnavailableReason',
      'judgeTokensUnavailableReason']) delete c.burden[k];
    c.burden.toolCalls = null;
    c.burden.judgeTokens = null;
    c.burden.contextFiles = ['skills/'];
    c.judge.rubricVersion = 1;
    c.judge.items = ITEMS_V1.map((d) => ({ id: d.id, result: 'pass',
      evidence: `evidence/${d.id}.png` }));
    return c;
  };
  const legacy = record(
    { A: legacyCond(), B: legacyCond(), D: legacyCond() },
    { version: 1, date: '2026-12-25' });
  const { failures, derived } = validateRecord(legacy);
  assert.deepEqual(failures, []);
  assert.equal(derived.B.meteringComplete, false);
  // Legacy verdicts are not retroactively decided by the proxy.
  assert.equal(decideRun(legacy, derived).skillsPayLeg,
    'undecidable-unmetered-tokens');
  const late = record({ A: cond(), B: cond() }, { version: 1, date: '2026-12-26' });
  assert.ok(validateRecord(late).failures
    .some((f) => f.includes('version 2 required')));
  const early = record({ A: cond(), B: cond() }, { version: 2, date: '2026-12-25' });
  assert.ok(validateRecord(early).failures
    .some((f) => f.includes('never retroactively decides')));
});

test('tie with D costing more context/tokens does not pay', () => {
  const b = cond();
  b.burden = { ...b.burden, builderTokens: 140000,
    contextWordsOnDemand: 6000, contextWords: 7000 };
  const rec = record({ A: cond(), B: b, D: cond() });
  const { derived } = validateRecord(rec);
  const d = decideRun(rec, derived);
  assert.equal(d.deltaBD, 0);
  assert.equal(d.skillsPayLeg, 'does-not-pay-this-run');
});

test('unmetered tokens + complete proxy metering decides, cap unloosened', () => {
  // B beats D by 8, same context/effort: pays under the proxy.
  const rec = record({ A: unmetered(), B: unmetered(), D: weakerD() });
  const d = decideRun(rec, validateRecord(rec).derived);
  assert.equal(d.deltaBD, 8);
  assert.equal(d.decisionBasis, 'context-proxy');
  assert.equal(d.skillsPayLeg, 'pays-this-run');
  // B-D context +13,000 words (the anticipated measurement) still fails
  // the unchanged 6,000 cap, however good the score delta is.
  const heavy = unmetered();
  heavy.burden = { ...heavy.burden, contextWordsOnDemand: 15000,
    contextWords: 16000 };
  const recHeavy = record({ A: unmetered(), B: heavy, D: weakerD() });
  const dh = decideRun(recHeavy, validateRecord(recHeavy).derived);
  assert.equal(dh.contextDeltaBD, 13000);
  assert.equal(dh.skillsPayLeg, 'does-not-pay-this-run');
  // Effort ratios mirror the token ratio cap: wall-clock B/D > 1.5 fails.
  const slow = unmetered();
  slow.burden = { ...slow.burden, wallClockBuilderMinutes: 100 };
  const recSlow = record({ A: unmetered(), B: slow, D: weakerD() });
  assert.equal(decideRun(recSlow, validateRecord(recSlow).derived).skillsPayLeg,
    'does-not-pay-this-run');
});

test('missing metering in v2 is undecidable, never a win or paid', () => {
  const bad = unmetered();
  delete bad.burden.toolCalls;
  delete bad.burden.toolCallsUnavailableReason;
  const rec = record({ A: unmetered(), B: bad, D: weakerD() });
  const { failures, derived } = validateRecord(rec);
  assert.ok(failures.length > 0);
  const d = decideRun(rec, derived);
  assert.equal(d.skillsPayLeg, 'undecidable-metering-incomplete');
  assert.equal(d.bWinsRun, false);
  assert.equal(d.winLeg, 'undecidable-metering-incomplete');
  assert.equal(d.decisionBasis, 'none-undecidable');
});

test('no D: skills-pay undecidable, never paid', () => {
  const recNoD = record({ A: cond(), B: cond() });
  assert.equal(decideRun(recNoD, validateRecord(recNoD).derived).skillsPayLeg,
    'undecidable-no-D');
});

test('hard fail zeroes official total and blocks run win', () => {
  const b = cond();
  b.judge.items = items(['deny_by_default_negative']);
  const rec = record({ A: cond(), B: b, D: cond() });
  const { derived } = validateRecord(rec);
  assert.equal(derived.B.officialTotal, 0);
  assert.equal(decideRun(rec, derived).bWinsRun, false);
});
