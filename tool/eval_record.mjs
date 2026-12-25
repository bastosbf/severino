#!/usr/bin/env node
// Eval result record validator + decision derivation for the
// pre-registered 2026-12-26/28 runs (benchmark/e2e/
// PREREGISTRATION-2026-12-26-28.md). Fail-closed: a record missing
// burden, context, atomic items, or addressable evidence is not a
// result. Scores are derived via the template Judge rule, never typed.
// Usage: node tool/eval_record.mjs <result.json> [--json]
import { readFileSync } from 'node:fs';
import { deriveJudgeScore, RUBRIC_VERSION } from
  '../templates/flutter-firebase/tool/judge_score.mjs';

const ADDRESSABLE = ['namedOperations', 'stableIdsLinks', 'versionGate'];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

export function validateRecord(rec) {
  const failures = [];
  const fail = (m) => failures.push(m);
  if (rec?.version !== 1) fail('record: version must be 1');
  for (const k of ['evalId', 'date', 'brief', 'severinoCommit', 'modelId'])
    if (!rec?.[k] || typeof rec[k] !== 'string') fail(`record: ${k} string required (pin model + commit)`);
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
    if (j.rubricVersion !== RUBRIC_VERSION)
      fail(`${at}.judge: rubricVersion must be ${RUBRIC_VERSION}`);
    if (typeof j.blind !== 'boolean' || !Array.isArray(j.blindnessLeaks))
      fail(`${at}.judge: blind boolean + blindnessLeaks array required (declare leaks)`);
    const d = deriveJudgeScore(j.items ?? []);
    for (const f of d.failures) fail(`${at}.judge: ${f}`);
    let addressable = 0;
    for (const k of ADDRESSABLE) {
      const item = c?.addressable?.[k];
      if (!['pass', 'fail'].includes(item?.result) || !item?.evidence)
        fail(`${at}.addressable.${k}: result pass|fail + evidence required (scored separately, never in the 100)`);
      else if (item.result === 'pass') addressable++;
    }
    const b = c?.burden ?? {};
    if (typeof b.tokensMetered !== 'boolean')
      fail(`${at}.burden: tokensMetered boolean required — unmetered is declared, never invented`);
    if (b.tokensMetered && !isNum(b.builderTokens))
      fail(`${at}.burden: builderTokens required when metered`);
    if (!b.tokensMetered && b.builderTokens !== null)
      fail(`${at}.burden: builderTokens must be null when unmetered`);
    for (const k of ['contextWordsAlwaysLoaded', 'contextWordsOnDemand',
      'wallClockBuilderMinutes', 'minutesToLiveUrl', 'questions',
      'humanSteps', 'ownerInterventions'])
      if (!isNum(b[k])) fail(`${at}.burden: ${k} number required`);
    if (!Array.isArray(b.contextFiles) || !b.contextMethod)
      fail(`${at}.burden: contextFiles list + contextMethod required (loaded context is measured, not assumed)`);
    for (const k of ['footerPresent', 'mobilePathWithoutRewrite',
      'analyticsCollecting', 'adminDeliveredRecoveryVerified'])
      if (typeof c?.[k] !== 'boolean') fail(`${at}: ${k} boolean required (recorded, footer never pointed)`);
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
    };
  }
  return { failures, derived };
}

// Decision math from the pre-registration. One record = one run;
// criterion 1 also needs the second run's B-D delta, so this reports
// this run's leg and never upgrades it to a round verdict alone.
export function decideRun(rec, derived) {
  const { A, B, D } = derived;
  const ratio = (x, y) => (x?.builderTokens && y?.builderTokens)
    ? x.builderTokens / y.builderTokens : null;
  const out = { deltaBA: B.total - A.total, addressableBA: B.addressable - A.addressable };
  out.bWinsRun = out.deltaBA >= 6 && B.hardFails.length === 0 &&
    B.total >= 80 && B.scores.completeness >= 18 && B.scores.ux >= 14 &&
    B.scores.securityData >= 12 &&
    (ratio(B, A) === null || ratio(B, A) <= 2) &&
    rec.conditions.B.burden.humanSteps <= rec.conditions.A.burden.humanSteps + 3 &&
    rec.conditions.B.burden.questions <= rec.conditions.A.burden.questions + 2 &&
    rec.conditions.B.burden.ownerInterventions <= rec.conditions.A.burden.ownerInterventions + 2 &&
    !rec.conditions.B.escapes.some((e) => ['high', 'hard-fail'].includes(e.severity));
  out.winProvisional = out.bWinsRun && ratio(B, A) === null;
  if (!D) {
    out.skillsPayLeg = 'undecidable-no-D';
  } else {
    out.deltaBD = B.total - D.total;
    out.tokenRatioBD = ratio(B, D);
    out.contextDeltaBD = B.contextWords - D.contextWords;
    const tokenCap = out.deltaBD >= 12 ? 2 : 1.5;
    const contextCap = out.deltaBD >= 12 ? 9000 : 6000;
    out.skillsPayLeg = out.tokenRatioBD === null ? 'undecidable-unmetered-tokens'
      : (out.deltaBD >= 6 && out.tokenRatioBD <= tokenCap &&
         out.contextDeltaBD <= contextCap &&
         !(B.hardFails.length && !D.hardFails.length))
        ? 'pays-this-run' : 'does-not-pay-this-run';
  }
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
        ` context ${d.contextWords} words tokens ${d.builderTokens ?? 'unmetered'}`);
    console.log(`decision leg: ${JSON.stringify(decision)}`);
    console.log('Eval record: PASS');
  }
}
