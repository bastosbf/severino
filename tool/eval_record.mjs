#!/usr/bin/env node
// Eval result record validator + decision derivation for the
// pre-registered 2026-12-26/28 runs (benchmark/e2e/
// PREREGISTRATION-2026-12-26-28.md, incl. the 2026-12-25 metering-proxy
// amendment). Fail-closed: a record missing burden, context, atomic
// items, or addressable evidence is not a result. Scores are derived
// via the template Judge rule, never typed.
// Schema v1: records dated <= 2026-12-25, validated before the
// amendment; unmetered tokens read undecidable/provisional, as then
// registered. Schema v2: records dated >= 2026-12-26; complete proxy
// metering per condition is required and decides the cost legs when
// real tokens are unavailable. Missing metering is undecidable, never
// a win. Thresholds are the pre-registered ones, unloosened.
// Usage: node tool/eval_record.mjs <result.json> [--json]
import { readFileSync } from 'node:fs';
import { deriveJudgeScore, RUBRIC_VERSION } from
  '../templates/flutter-firebase/tool/judge_score.mjs';
import { validateRecoveryProof } from './recovery_proof.mjs';

const ADDRESSABLE = ['namedOperations', 'stableIdsLinks', 'versionGate'];
const PROXY_CUTOFF = '2026-12-26'; // first decidable run under amendment
const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isText = (v) => typeof v === 'string' && v.trim().length > 0;

// Burden/metering failures for one condition. Shared by validation and
// by decideRun, so a record forced past validation still derives
// undecidable instead of a win.
export function meteringFailures(name, c, version) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const at = `conditions.${name}.burden`;
  const b = c?.burden ?? {};
  if (typeof b.tokensMetered !== 'boolean')
    fail(`${at}: tokensMetered boolean required — unmetered is declared, never invented`);
  if (b.tokensMetered && !isNum(b.builderTokens))
    fail(`${at}: builderTokens required when metered`);
  if (!b.tokensMetered && b.builderTokens !== null)
    fail(`${at}: builderTokens must be null when unmetered`);
  for (const k of ['contextWordsAlwaysLoaded', 'contextWordsOnDemand',
    'wallClockBuilderMinutes', 'minutesToLiveUrl', 'questions',
    'humanSteps', 'ownerInterventions'])
    if (!isNum(b[k])) fail(`${at}: ${k} number required`);
  if (!Array.isArray(b.contextFiles) || !b.contextMethod)
    fail(`${at}: contextFiles list + contextMethod required (loaded context is measured, not assumed)`);
  if (version !== 2) return failures;
  // v2 metering proxy (amendment 2026-12-25): every field required;
  // only tool/subagent/Judge counts may be null, with a stated reason.
  if (!isNum(b.contextWords) || b.contextWords <= 0)
    fail(`${at}: contextWords number > 0 required (loaded-context proxy)`);
  else if (isNum(b.contextWordsAlwaysLoaded) && isNum(b.contextWordsOnDemand) &&
      b.contextWords !== b.contextWordsAlwaysLoaded + b.contextWordsOnDemand)
    fail(`${at}: contextWords must equal contextWordsAlwaysLoaded + contextWordsOnDemand (derived, never typed free)`);
  if (!Array.isArray(b.contextFiles) || !b.contextFiles.length ||
      b.contextFiles.some((f) => !isText(f) || f.trim().endsWith('/')))
    fail(`${at}: contextFiles must list each counted file (a bare directory is not a counted file)`);
  if (!isText(b.contextMethod))
    fail(`${at}: contextMethod string required (counting method declared)`);
  for (const k of ['wallClockBuilderMinutes', 'minutesToLiveUrl'])
    if (isNum(b[k]) && b[k] <= 0)
      fail(`${at}: ${k} must be > 0 (wall-clock proxy ratio is undecidable at zero)`);
  for (const k of ['questions', 'humanSteps', 'ownerInterventions'])
    if (isNum(b[k]) && !isCount(b[k]))
      fail(`${at}: ${k} must be an integer count`);
  for (const k of ['toolCalls', 'subagentCalls', 'judgeTokens']) {
    const reason = b[`${k}UnavailableReason`];
    if (b[k] === null) {
      if (!isText(reason))
        fail(`${at}: ${k} null requires ${k}UnavailableReason (unobservable is declared, not zero)`);
    } else if (!isCount(b[k]))
      fail(`${at}: ${k} integer count or null with ${k}UnavailableReason required`);
    else if (reason !== null && reason !== undefined)
      fail(`${at}: ${k}UnavailableReason must be null when ${k} is counted`);
  }
  return failures;
}

export function validateRecord(rec) {
  const failures = [];
  const fail = (m) => failures.push(m);
  if (![1, 2].includes(rec?.version)) fail('record: version must be 1 or 2');
  for (const k of ['evalId', 'date', 'brief', 'severinoCommit', 'modelId'])
    if (!rec?.[k] || typeof rec[k] !== 'string') fail(`record: ${k} string required (pin model + commit)`);
  if (typeof rec?.date === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(rec.date))
    fail('record: date must be YYYY-MM-DD');
  if (rec?.version === 1 && typeof rec?.date === 'string' && rec.date >= PROXY_CUTOFF)
    fail(`record: version 2 required for records dated >= ${PROXY_CUTOFF} (metering-proxy amendment); v1 is legacy only`);
  if (rec?.version === 2 && typeof rec?.date === 'string' && rec.date < PROXY_CUTOFF)
    fail(`record: version 2 applies only to records dated >= ${PROXY_CUTOFF}; the proxy never retroactively decides an earlier run`);
  if (!Array.isArray(rec?.deviations)) fail('record: deviations array required (empty = none, declared)');
  const conds = rec?.conditions ?? {};
  for (const name of ['A', 'B'])
    if (!conds[name]) fail(`conditions.${name}: required — A/B are never cut`);
  const derived = {};
  for (const [name, c] of Object.entries(conds)) {
    const at = `conditions.${name}`;
    if (!c?.liveUrl) fail(`${at}: liveUrl required (neutral, no condition name)`);
    if (!c?.builderModelFamily) fail(`${at}: builderModelFamily required`);
    const j = c?.judge ?? {};
    if (!j.modelFamily) fail(`${at}.judge: modelFamily required`);
    // Rubric v2 (autonomy items) from the 2026-12-25 amendment; legacy
    // records dated <= 2026-12-25 keep rubricVersion 1 and its verdicts.
    const wantRubric = (rec?.date ?? '') >= PROXY_CUTOFF ? RUBRIC_VERSION : 1;
    if (j.rubricVersion !== wantRubric)
      fail(`${at}.judge: rubricVersion must be ${wantRubric}`);
    if (typeof j.blind !== 'boolean' || !Array.isArray(j.blindnessLeaks))
      fail(`${at}.judge: blind boolean + blindnessLeaks array required (declare leaks)`);
    const d = deriveJudgeScore(j.items ?? [], j.rubricVersion);
    for (const f of d.failures) fail(`${at}.judge: ${f}`);
    let addressable = 0;
    for (const k of ADDRESSABLE) {
      const item = c?.addressable?.[k];
      if (!['pass', 'fail'].includes(item?.result) || !item?.evidence)
        fail(`${at}.addressable.${k}: result pass|fail + evidence required (scored separately, never in the 100)`);
      else if (item.result === 'pass') addressable++;
    }
    const b = c?.burden ?? {};
    const metering = meteringFailures(name, c, rec?.version);
    for (const f of metering) fail(f);
    for (const k of ['footerPresent', 'mobilePathWithoutRewrite',
      'analyticsCollecting', 'adminDeliveredRecoveryVerified'])
      if (typeof c?.[k] !== 'boolean') fail(`${at}: ${k} boolean required (recorded, footer never pointed)`);
    // Recovery claimed verified needs a deliverable-inbox proof record
    // (benchmark/e2e/RECOVERY-PROOF.md); send-200 alone never counts.
    if ((rec?.date ?? '') >= PROXY_CUTOFF && c?.adminDeliveredRecoveryVerified === true)
      for (const f of validateRecoveryProof(c?.recoveryProof, `${at}.recoveryProof`))
        fail(f);
    if (!Array.isArray(c?.escapes)) fail(`${at}: escapes array required`);
    for (const e of c?.escapes ?? [])
      if (!e?.escapeClass || !e?.severity || !('priorGate' in e) ||
          typeof e?.ownerNamedBefore !== 'boolean')
        fail(`${at}.escapes: each needs escapeClass, severity, priorGate (or null), ownerNamedBefore — classified for the ledger`);
    derived[name] = {
      ...d, addressable,
      officialTotal: d.hardFails.length ? 0 : d.total,
      contextWords: (b.contextWordsAlwaysLoaded ?? 0) + (b.contextWordsOnDemand ?? 0),
      builderTokens: b.tokensMetered ? b.builderTokens : null,
      meteringComplete: rec?.version === 2 && metering.length === 0,
    };
  }
  return { failures, derived };
}

// Decision math from the pre-registration + metering-proxy amendment.
// One record = one run; criterion 1 also needs the second run's B-D
// delta, so this reports this run's leg and never upgrades it to a
// round verdict alone. v1 (legacy) keeps its registered verdicts:
// unmetered tokens => skills-pay undecidable, win provisional. v2 with
// complete metering: proxy caps decide the cost legs (context delta
// cap unchanged; wall-clock/tool-call ratios mirror the token ratios).
// v2 with incomplete metering: undecidable, never a win.
export function decideRun(rec, derived) {
  const { A, B, D } = derived;
  const v2 = rec?.version === 2;
  const complete = (name) => v2 &&
    meteringFailures(name, rec.conditions?.[name], 2).length === 0;
  const ratio = (x, y) => (isNum(x) && isNum(y) && y > 0) ? x / y : null;
  const burden = (name, k) => rec.conditions?.[name]?.burden?.[k];
  const tokenRatio = (x, y) => (x?.builderTokens && y?.builderTokens)
    ? x.builderTokens / y.builderTokens : null;
  const out = { deltaBA: B.total - A.total, addressableBA: B.addressable - A.addressable };
  out.meteringComplete = Object.fromEntries(
    Object.keys(derived).map((n) => [n, complete(n)]));
  out.contextDeltaBA = B.contextWords - A.contextWords;
  out.wallClockRatioBA = ratio(burden('B', 'wallClockBuilderMinutes'),
    burden('A', 'wallClockBuilderMinutes'));
  out.toolCallRatioBA = ratio(burden('B', 'toolCalls'), burden('A', 'toolCalls'));
  const winMeteringOk = !v2 || (complete('A') && complete('B'));
  out.bWinsRun = winMeteringOk && out.deltaBA >= 6 && B.hardFails.length === 0 &&
    B.total >= 80 && B.scores.completeness >= 18 && B.scores.ux >= 14 &&
    B.scores.securityData >= 12 &&
    (tokenRatio(B, A) === null || tokenRatio(B, A) <= 2) &&
    (!v2 || ((out.wallClockRatioBA !== null && out.wallClockRatioBA <= 2) &&
             (out.toolCallRatioBA === null || out.toolCallRatioBA <= 2))) &&
    burden('B', 'humanSteps') <= burden('A', 'humanSteps') + 3 &&
    burden('B', 'questions') <= burden('A', 'questions') + 2 &&
    burden('B', 'ownerInterventions') <= burden('A', 'ownerInterventions') + 2 &&
    !rec.conditions.B.escapes.some((e) => ['high', 'hard-fail'].includes(e.severity));
  out.winProvisional = !v2 && out.bWinsRun && tokenRatio(B, A) === null;
  out.winLeg = (v2 && !winMeteringOk) ? 'undecidable-metering-incomplete'
    : out.bWinsRun ? (out.winProvisional ? 'provisional-win-this-run' : 'wins-this-run')
    : 'does-not-win-this-run';
  if (!D) {
    out.skillsPayLeg = 'undecidable-no-D';
  } else {
    out.deltaBD = B.total - D.total;
    out.tokenRatioBD = tokenRatio(B, D);
    out.contextDeltaBD = B.contextWords - D.contextWords;
    out.contextRatioBD = ratio(B.contextWords, D.contextWords);
    out.wallClockRatioBD = ratio(burden('B', 'wallClockBuilderMinutes'),
      burden('D', 'wallClockBuilderMinutes'));
    out.toolCallRatioBD = ratio(burden('B', 'toolCalls'), burden('D', 'toolCalls'));
    const ratioCap = out.deltaBD >= 12 ? 2 : 1.5;
    const contextCap = out.deltaBD >= 12 ? 9000 : 6000;
    if (v2 && !(complete('B') && complete('D')))
      out.skillsPayLeg = 'undecidable-metering-incomplete';
    else if (!v2 && out.tokenRatioBD === null)
      out.skillsPayLeg = 'undecidable-unmetered-tokens';
    else
      out.skillsPayLeg = (out.deltaBD >= 6 &&
         (out.tokenRatioBD === null || out.tokenRatioBD <= ratioCap) &&
         out.contextDeltaBD <= contextCap &&
         (!v2 || ((out.wallClockRatioBD !== null && out.wallClockRatioBD <= ratioCap) &&
                  (out.toolCallRatioBD === null || out.toolCallRatioBD <= ratioCap))) &&
         !(B.hardFails.length && !D.hardFails.length))
        ? 'pays-this-run' : 'does-not-pay-this-run';
  }
  out.decisionBasis = (B.builderTokens && (D ? D.builderTokens : A.builderTokens))
    ? 'tokens+context-proxy'
    : (v2 && complete('B') && complete(D ? 'D' : 'A')) ? 'context-proxy'
    : 'none-undecidable';
  out.addressableLeg = (B.addressable >= 2 && out.addressableBA >= 1)
    ? 'survives-this-run' : 'killed-or-unproven-this-run';
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const path = process.argv[2];
  if (!path) { console.error('usage: node tool/eval_record.mjs <result.json> [--json]'); process.exit(1); }
  let rec;
  try { rec = JSON.parse(readFileSync(path, 'utf8')); }
  catch { console.error(`Eval record: FAIL — cannot read ${path}`); process.exit(1); }
  const { failures, derived } = validateRecord(rec);
  if (failures.length) {
    console.error(`Eval record: FAIL (${failures.length})`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }
  const decision = decideRun(rec, derived);
  if (process.argv.includes('--json'))
    console.log(JSON.stringify({ derived, decision }, null, 2));
  else {
    for (const [n, d] of Object.entries(derived))
      console.log(`${n}: derived ${d.total}/100 official ${d.officialTotal}` +
        ` hardFails=[${d.hardFails.join(',')}] addressable ${d.addressable}/3` +
        ` context ${d.contextWords} words tokens ${d.builderTokens ?? 'unmetered'}` +
        ` metering ${d.meteringComplete ? 'complete' : 'legacy/incomplete'}`);
    console.log(`decision leg: ${JSON.stringify(decision)}`);
    console.log('Eval record: PASS');
  }
}
