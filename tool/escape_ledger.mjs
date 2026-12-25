#!/usr/bin/env node
// Escape ledger: the repeated-escape rate (docs/repeated-escape-rate.md)
// computed from a versioned record, not from conversation memory.
// Two rates over the last 20 escapes:
//   repeatedForGate  — class already had an executable defense (priorGate)
//   repeatedForOwner — owner had already named the class, gate or not
// n < 10 in the window = insufficient data, never a pass.
// Usage: node tool/escape_ledger.mjs [--root <dir>] [--ledger <path>] [--json]
// Exit 1 on any unclassified entry, missing regression file, or
// inconsistency between the recorded flags and their source fields.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const root = opt('--root', process.cwd());
const ledgerPath = opt('--ledger', join(root, 'benchmark/escapes.json'));

// Burden escapes: the owner paid with orders/attention for work the
// agent could do, or was asked without a prepared surface, or work
// stopped waiting for an order with no declared blocker. Same ledger,
// same rates — autonomy failure is an escape, not a preference.
export const BURDEN_CLASSES = [
  'owner_ordered_doable_steps',
  'human_step_surface_not_prepared',
  'waiting_for_order',
];

export function computeRates(entries, window = 20) {
  const sorted = [...entries].sort((a, b) =>
    a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date));
  const win = sorted.slice(-window);
  const n = win.length;
  const gate = win.filter((e) => e.repeatedForGate).length;
  const owner = win.filter((e) => e.repeatedForOwner).length;
  const hardGate = win.filter(
    (e) => e.repeatedForGate && e.severity === 'hard-fail').length;
  return {
    window, n,
    insufficientData: n < 10,
    repeatedForGate: { count: gate, rate: n ? gate / n : null },
    repeatedForOwner: { count: owner, rate: n ? owner / n : null },
    repeatedHardFailForGate: hardGate,
    // Release criterion (unchanged threshold): gate rate <= 20% and zero
    // repeated hard-fail class, only computable at n >= 10.
    releaseCriterion: n < 10 ? 'insufficient-data'
      : (gate / n <= 0.2 && hardGate === 0 ? 'pass' : 'fail'),
  };
}

export function validateLedger(ledger, rootDir) {
  const failures = [];
  const fail = (m) => failures.push(m);
  if (ledger?.version !== 1) fail('ledger: version must be 1');
  if (!Array.isArray(ledger?.entries)) { fail('ledger: entries must be an array'); return failures; }
  const ids = new Set();
  ledger.entries.forEach((e, i) => {
    const at = `ledger entries[${i}] (${e?.id ?? '?'})`;
    if (!e?.id || ids.has(e.id)) fail(`${at}: id missing or duplicated`);
    ids.add(e?.id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e?.date ?? '')) fail(`${at}: date must be YYYY-MM-DD`);
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(e?.escapeClass ?? ''))
      fail(`${at}: escapeClass slug required — unclassified escapes fail closed`);
    if (!['hard-fail', 'high', 'medium', 'low'].includes(e?.severity))
      fail(`${at}: severity must be hard-fail|high|medium|low`);
    if (!['owner', 'judge', 'smoke', 'ci'].includes(e?.foundBy))
      fail(`${at}: foundBy must be owner|judge|smoke|ci`);
    if (!('priorGate' in (e ?? {})) ||
        (e.priorGate !== null && (typeof e.priorGate !== 'string' || !e.priorGate.trim())))
      fail(`${at}: priorGate must name the prior executable defense or be null`);
    if (typeof e?.ownerNamedBefore !== 'boolean')
      fail(`${at}: ownerNamedBefore boolean required (repeated-for-owner rate)`);
    if (e?.repeatedForGate !== (e?.priorGate !== null && e?.priorGate !== undefined))
      fail(`${at}: repeatedForGate inconsistent with priorGate`);
    if (e?.repeatedForOwner !== e?.ownerNamedBefore)
      fail(`${at}: repeatedForOwner inconsistent with ownerNamedBefore`);
    if (!e?.regressionTest || !existsSync(join(rootDir, e.regressionTest)))
      fail(`${at}: regressionTest '${e?.regressionTest}' missing or not in repo (escape_without_regression)`);
    if (!['open', 'closed'].includes(e?.status)) fail(`${at}: status must be open|closed`);
    if (/^(owner_ordered|human_step|waiting_for|burden)/.test(e?.escapeClass ?? '') &&
        !BURDEN_CLASSES.includes(e.escapeClass))
      fail(`${at}: unknown burden class '${e.escapeClass}' — use ${BURDEN_CLASSES.join('|')}`);
  });
  return failures;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let ledger;
  try { ledger = JSON.parse(readFileSync(ledgerPath, 'utf8')); }
  catch { console.error(`Escape ledger: FAIL — cannot read ${ledgerPath}`); process.exit(1); }
  const failures = validateLedger(ledger, root);
  if (failures.length) {
    console.error(`Escape ledger: FAIL (${failures.length})`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }
  const r = computeRates(ledger.entries, ledger.window ?? 20);
  if (args.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    const pct = (x) => x.rate === null ? 'n/a' : `${(x.rate * 100).toFixed(1)}% (${x.count}/${r.n})`;
    console.log(`Escape ledger: PASS — window last ${r.window}, n=${r.n}` +
      `${r.insufficientData ? ' (insufficient data, n<10)' : ''}`);
    console.log(`  repeated-for-gate:  ${pct(r.repeatedForGate)}`);
    console.log(`  repeated-for-owner: ${pct(r.repeatedForOwner)}`);
    console.log(`  repeated hard-fail (gate): ${r.repeatedHardFailForGate}`);
    console.log(`  release criterion (<=20%, zero hard-fail repeat): ${r.releaseCriterion}`);
  }
}
