#!/usr/bin/env node
// Continuous-evolution gate — fail-closed. One queue for every learning
// candidate (owner escape, briefing, article, audit, experiment):
// candidate -> validating -> gated -> evaluating -> awaiting-owner ->
// published | rejected | blocked. No candidate dies silently: rejected
// and blocked carry a reason, blocked carries the exact unblock act,
// awaiting-owner carries the lot. Scorecard keeps utility by tier so
// promotion/retirement is decided by pre-registered criteria, not mood.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const STATES = ['candidate', 'validating', 'gated', 'evaluating', 'awaiting-owner', 'published', 'rejected', 'blocked'];
export const SOURCES = ['owner-escape', 'briefing', 'article', 'audit', 'experiment', 'owner-decision'];

export function validateQueue(queue) {
  const failures = [];
  const ids = new Set();
  for (const item of queue.items ?? []) {
    const at = `evolution-queue ${item.id ?? '(no id)'}`;
    if (!item.id || ids.has(item.id)) failures.push(`${at}: missing or duplicate id`);
    ids.add(item.id);
    if (!SOURCES.includes(item.source)) failures.push(`${at}: source must be one of ${SOURCES.join('/')}`);
    if (!STATES.includes(item.state)) failures.push(`${at}: unknown state ${item.state}`);
    if (!item.ownerStep) failures.push(`${at}: no ownerStep — every state has a named next actor`);
    if (!['published', 'rejected'].includes(item.state) && !item.nextAction)
      failures.push(`${at}: open item without nextAction — queue items never stall unnamed`);
    if (item.state === 'rejected' && !item.reason)
      failures.push(`${at}: rejected without reason — no candidate dies silently`);
    if (item.state === 'blocked' && (!item.reason || !item.unblock))
      failures.push(`${at}: blocked needs reason + exact unblock act`);
    if (item.state === 'awaiting-owner' && !item.lot)
      failures.push(`${at}: awaiting-owner without lot — owner approves a prepared lot, not an idea`);
    if (['gated', 'evaluating', 'awaiting-owner', 'published'].includes(item.state) && !item.evidence)
      failures.push(`${at}: state ${item.state} without evidence (gate/mutant/eval record)`);
  }
  return failures;
}

export function validateScorecard(card) {
  const failures = [];
  for (const tier of ['light', 'boundary'])
    if (!card.tiers?.[tier]) failures.push(`scorecard: missing tier ${tier} — utility is reported per tier, never blended`);
  for (const [name, m] of Object.entries(card.metrics ?? {})) {
    if (m.value === undefined || !m.asOf) failures.push(`scorecard metric ${name}: value + asOf required — stale numbers must look stale`);
  }
  for (const c of card.components ?? []) {
    if (!c.promoteWhen || !c.retireWhen)
      failures.push(`scorecard component ${c.name ?? '(unnamed)'}: pre-registered promoteWhen + retireWhen required`);
  }
  if (!card.cadence?.quotaRule) failures.push('scorecard: cadence.quotaRule required (resume order, hard stop on 429)');
  return failures;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = process.cwd();
  let failures = [];
  for (const [rel, fn] of [['benchmark/evolution-queue.json', validateQueue], ['benchmark/scorecard.json', validateScorecard]]) {
    const p = join(root, rel);
    if (!existsSync(p)) { failures.push(`evolution-gate: ${rel} missing`); continue; }
    failures = failures.concat(fn(JSON.parse(readFileSync(p, 'utf8'))));
  }
  if (failures.length) {
    console.error(`Evolution gate: FAIL (${failures.length})`);
    failures.forEach((f) => console.error(`  ✗ ${f}`));
    process.exit(1);
  }
  console.log('Evolution gate: PASS');
}
