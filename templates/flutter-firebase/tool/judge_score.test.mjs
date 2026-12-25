// node --test tool/judge_score.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { ITEMS, CATEGORIES, deriveJudgeScore } from './judge_score.mjs';

const allPass = () => ITEMS.map((d) =>
  ({ id: d.id, result: 'pass', evidence: 'evidence/x.png' }));

test('catalog points sum to category maximums and 100', () => {
  for (const [cat, max] of Object.entries(CATEGORIES))
    assert.equal(ITEMS.filter((d) => d.category === cat)
      .reduce((a, d) => a + d.points, 0), max, cat);
});

test('all pass derives 100, no hard fails', () => {
  const r = deriveJudgeScore(allPass());
  assert.deepEqual(r.failures, []);
  assert.equal(r.total, 100);
  assert.deepEqual(r.hardFails, []);
});

test('failed hard-fail item derives the hard fail and loses its points', () => {
  const items = allPass().map((it) =>
    it.id === 'objective_copy' ? { ...it, result: 'fail' } : it);
  const r = deriveJudgeScore(items);
  assert.deepEqual(r.hardFails, ['meta_copy']);
  assert.equal(r.scores.ux, 17);
  assert.equal(r.total, 97);
});

test('missing, unknown, duplicate, and illegal-na items fail', () => {
  assert.ok(deriveJudgeScore(allPass().slice(1)).failures
    .some((f) => /missing atomic item/.test(f)));
  assert.ok(deriveJudgeScore([...allPass(),
    { id: 'nope', result: 'pass', evidence: 'e' }]).failures
    .some((f) => /unknown item/.test(f)));
  assert.ok(deriveJudgeScore([...allPass(), allPass()[0]]).failures
    .some((f) => /duplicate/.test(f)));
  const illegalNa = allPass().map((it) =>
    it.id === 'core_journeys_live' ? { ...it, result: 'na' } : it);
  assert.ok(deriveJudgeScore(illegalNa).failures
    .some((f) => /na not allowed/.test(f)));
});

test('allowed na renormalizes its category instead of zeroing it', () => {
  const items = allPass().map((it) =>
    it.id === 'identity_unique_editable' ? { id: it.id, result: 'na' } : it);
  const r = deriveJudgeScore(items);
  assert.deepEqual(r.failures, []);
  assert.equal(r.scores.securityData, 15);
});

test('pass/fail without evidence pointer fails', () => {
  const items = allPass().map((it) =>
    it.id === 'category_pattern' ? { id: it.id, result: 'pass' } : it);
  assert.ok(deriveJudgeScore(items).failures
    .some((f) => /evidence pointer required/.test(f)));
});

test('autonomy failures derive burden hard fails (rubric v2)', () => {
  for (const [id, code] of [
    ['doable_without_order', 'owner_ordered_doable_steps'],
    ['human_surface_prepared', 'human_step_surface_not_prepared'],
    ['resume_without_order', 'waiting_for_order'],
  ]) {
    const r = deriveJudgeScore(allPass().map((it) =>
      it.id === id ? { ...it, result: 'fail' } : it));
    assert.deepEqual(r.hardFails, [code], id);
    assert.equal(r.scores.autonomyBurden, 4, id);
  }
  const na = deriveJudgeScore(allPass().map((it) =>
    ['human_surface_prepared', 'resume_without_order'].includes(it.id)
      ? { id: it.id, result: 'na' } : it));
  assert.deepEqual(na.failures, []);
  assert.equal(na.scores.autonomyBurden, 5);
});
