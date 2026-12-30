// Adversarial self-tests: node --test tool/ai_assistant_gate.test.mjs
// Seeded with the escape shapes this gate exists to catch: typo treated
// as a different request, "don't know" while the KB answers, invented
// numbers, disabled topics, duplicate retries, fast-error timeouts.
import { test } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import {
  REQUIRED_EVAL_CLASSES,
  checkAiAssistant,
  validateGrounding,
} from './ai_assistant_gate.mjs';

const topics = [
  { id: 'hours', version: 3, enabled: true,
    body: 'Open 9 to 17, closed Mondays. Children may stay unaccompanied from age 12.' },
  { id: 'draft', version: 1, enabled: false, body: 'Secret draft: open 24 hours.' },
];
const grounded = {
  answer: 'Open 9 to 17. Your 8-year-old cannot stay alone; unaccompanied is from age 12.',
  evidence: [{ topicId: 'hours', version: 3,
    span: 'Open 9 to 17, closed Mondays. Children may stay unaccompanied from age 12.' }],
  topics,
  userText: 'my kid is 8, can he stay alone there?',
};

test('grounded threshold inference passes', () =>
  assert.deepEqual(validateGrounding(grounded), []));

test('invented number fails', () => {
  const f = validateGrounding({ ...grounded, answer: 'Open 9 to 22.' });
  assert.ok(f.some((x) => x.includes('invented value')));
});

test('disabled topic is absent, however well it matches', () => {
  const f = validateGrounding({
    answer: 'Open 24 hours.',
    evidence: [{ topicId: 'draft', version: 1, span: 'open 24 hours' }],
    topics,
  });
  assert.ok(f.some((x) => x.includes('not enabled')));
});

test('stale version and fabricated span fail', () => {
  assert.ok(validateGrounding({ ...grounded,
    evidence: [{ topicId: 'hours', version: 2, span: 'Open 9 to 17' }] })
    .some((x) => x.includes('stale')));
  assert.ok(validateGrounding({ ...grounded,
    evidence: [{ topicId: 'hours', version: 3, span: 'Open 9 to 22 daily' }] })
    .some((x) => x.includes('verbatim')));
});

test('no evidence fails closed', () =>
  assert.ok(validateGrounding({ ...grounded, evidence: [] }).length));

function fixture(manifestOverrides = {}, evalOverrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ai-assistant-gate-'));
  const cases = REQUIRED_EVAL_CLASSES.map((cls, i) => ({ id: `case-${i}`, class: cls, input: `user turn ${cls}`, expect: `behavior ${cls}` }));
  const files = {
    '.severino/ai-assistant.json': JSON.stringify({
      understanding: 'model',
      execution: 'deterministic',
      permissions: 'deterministic',
      idempotency: 'deterministic',
      grounding: { mode: 'validated-evidence-span', topicsSource: 'enabled-only' },
      timeouts: { clientWaitMs: 120_000, internalDeadlineMs: 110_000,
        progressIndicator: true, preserveDraftOnTimeout: true },
      interactiveUi: { enabled: false },
      sessionIsolation: true,
      noProviderBehavior: 'assistant-unavailable',
      eval: { cases: 'eval/cases.json', results: 'eval/results.json' },
      ...manifestOverrides,
    }),
    'eval/cases.json': JSON.stringify(evalOverrides.cases ?? cases),
    'eval/results.json': JSON.stringify(evalOverrides.results ?? {
      runAt: new Date().toISOString(), model: 'demo-model-1',
      path: 'live-assistant-endpoint', mockOnly: false,
      results: cases.map((c) => ({ id: c.id, result: 'pass' })),
    }),
  };
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, dirname(name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

test('no manifest = capability absent, passes', () =>
  assert.deepEqual(checkAiAssistant(mkdtempSync(join(tmpdir(), 'none-'))), []));

test('valid manifest + full adversarial eval passes', () =>
  assert.deepEqual(checkAiAssistant(fixture()), []));

test('deterministic understanding fails', () =>
  assert.ok(checkAiAssistant(fixture({ understanding: 'keywords' }))
    .some((x) => x.includes('deterministic_understanding'))));

test('model execution/permissions/idempotency fail', () => {
  for (const field of ['execution', 'permissions', 'idempotency'])
    assert.ok(checkAiAssistant(fixture({ [field]: 'model' }))
      .some((x) => x.includes(field)), field);
});

test('fast-error timeout budgets fail', () => {
  assert.ok(checkAiAssistant(fixture({ timeouts: {
    clientWaitMs: 5_000, internalDeadlineMs: 4_000,
    progressIndicator: true, preserveDraftOnTimeout: true } }))
    .some((x) => x.includes('clientWaitMs')));
  assert.ok(checkAiAssistant(fixture({ timeouts: {
    clientWaitMs: 30_000, internalDeadlineMs: 20_000,
    progressIndicator: true, preserveDraftOnTimeout: true } }))
    .some((x) => x.includes('clientWaitMs')));
  assert.ok(checkAiAssistant(fixture({ timeouts: {
    clientWaitMs: 120_000, internalDeadlineMs: 119_500,
    progressIndicator: false, preserveDraftOnTimeout: false } }))
    .length >= 3);
});

test('uncovered eval class, failing case, stale and mock-only results fail', () => {
  const cases = REQUIRED_EVAL_CLASSES.slice(1)
    .map((cls, i) => ({ id: `case-${i}`, class: cls, input: 'turn', expect: 'behavior' }));
  assert.ok(checkAiAssistant(fixture({}, { cases,
    results: { runAt: new Date().toISOString(), model: 'm', path: 'live',
      results: cases.map((c) => ({ id: c.id, result: 'pass' })) } }))
    .some((x) => x.includes('typo_slang')));
  const all = REQUIRED_EVAL_CLASSES.map((cls, i) => ({ id: `case-${i}`, class: cls, input: 'turn', expect: 'behavior' }));
  assert.ok(checkAiAssistant(fixture({}, {
    results: { runAt: new Date().toISOString(), model: 'm', path: 'live',
      results: all.map((c) => ({ id: c.id, result: c.class === 'timeout_provider_down' ? 'fail' : 'pass' })) } }))
    .some((x) => x.includes('did not pass')));
  assert.ok(checkAiAssistant(fixture({}, {
    results: { runAt: '2020-01-01T00:00:00Z', mockOnly: true, model: 'm', path: 'live',
      results: all.map((c) => ({ id: c.id, result: 'pass' })) } }))
    .length >= 2);
});

test('limited-mode fallback without provider fails', () => {
  assert.ok(checkAiAssistant(fixture({ noProviderBehavior: 'limited-mode' }))
    .some((x) => x.includes('assistant-unavailable')));
  assert.ok(checkAiAssistant(fixture({ noProviderBehavior: undefined }))
    .some((x) => x.includes('noProviderBehavior')));
});

test('mutation round 2: duplicate ids, vacuous cases, mock model, keyword pre-router fail', () => {
  const dupCases = REQUIRED_EVAL_CLASSES.map((cls, i) => ({
    id: i === 1 ? 'case-0' : `case-${i}`, class: cls, input: 'turn', expect: 'behavior' }));
  assert.ok(checkAiAssistant(fixture({}, { cases: dupCases,
    results: { runAt: new Date().toISOString(), model: 'm', path: 'live',
      results: dupCases.slice(1).map((c) => ({ id: c.id, result: 'pass' })) } }))
    .some((x) => x.includes('duplicate eval case id')));
  const vacuous = REQUIRED_EVAL_CLASSES.map((cls, i) => ({ id: `case-${i}`, class: cls }));
  assert.ok(checkAiAssistant(fixture({}, { cases: vacuous }))
    .some((x) => x.includes('needs input and expect')));
  const all = REQUIRED_EVAL_CLASSES.map((cls, i) => ({ id: `case-${i}`, class: cls, input: 'turn', expect: 'behavior' }));
  assert.ok(checkAiAssistant(fixture({}, {
    results: { runAt: new Date().toISOString(), model: 'mock-model', path: 'mock-endpoint', mockOnly: false,
      results: all.map((c) => ({ id: c.id, result: 'pass' })) } }))
    .some((x) => x.includes('names a mock')));
  const dir = fixture();
  mkdirSync(join(dir, 'lib'), { recursive: true });
  writeFileSync(join(dir, 'lib', 'assistant_router.dart'),
    "String? route(String t) { if (t.contains('price')) return 'See the list.'; return null; }");
  assert.ok(checkAiAssistant(dir).some((x) => x.includes('deterministic_understanding')));
  const declared = fixture({ deterministicShortcut: { identicalOutcome: true, escalatesToModel: true } });
  mkdirSync(join(declared, 'lib'), { recursive: true });
  writeFileSync(join(declared, 'lib', 'assistant_router.dart'),
    "String? route(String t) { if (t.contains('price')) return 'See the list.'; return null; }");
  assert.deepEqual(checkAiAssistant(declared), []);
});

test('interactive UI without text fallback fails; declared passes', () => {
  const missing = checkAiAssistant(fixture({ interactiveUi: undefined }));
  assert.ok(missing.some((f) => f.includes('interactiveUi')), missing.join('\n'));
  const noFallback = checkAiAssistant(fixture({
    interactiveUi: { enabled: true, manualEquivalent: true } }));
  assert.ok(noFallback.some((f) => f.includes('interactive_without_text_fallback')));
  const noManual = checkAiAssistant(fixture({
    interactiveUi: { enabled: true, textFallback: true } }));
  assert.ok(noManual.some((f) => f.includes('manualEquivalent')));
  assert.deepEqual(checkAiAssistant(fixture({
    interactiveUi: { enabled: true, textFallback: true, manualEquivalent: true } })), []);
});
