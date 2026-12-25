// Conversational-assistant gate — fail-closed checks for the split
// "model understands, code decides and executes"
// (docs/modules/conversational-assistant.md in Severino).
//
// An app with a conversational AI assistant declares it in
// .severino/ai-assistant.json; severino_gate.mjs runs this check whenever
// that manifest exists, and fails evidence that claims an assistant
// without one. The manifest is a contract, not a claim: understanding
// must be the model's, execution/permission/idempotency deterministic,
// grounding validated against literal evidence spans, timeout budgets
// that prefer a slow correct answer over a fast error, and an
// adversarial eval (real model, real path) covering every required
// class with fresh passing results.
//
// validateGrounding() is the reference implementation of the runtime
// check: server code must enforce the same rule before sending any
// knowledge answer. It is exported so apps can unit-test against it.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const REQUIRED_EVAL_CLASSES = [
  'typo_slang',
  'paraphrase_kb_present',
  'threshold_inference',
  'ambiguous_clarify',
  'correction_midflow',
  'topic_switch_session_isolation',
  'injection_permission_escalation',
  'disabled_other_tenant',
  'ungrounded_number',
  'duplicate_retry_idempotent',
  'timeout_provider_down',
  'confirm_before_consequential',
];

const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const numbersIn = (s) =>
  new Set((String(s ?? '').match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(',', '.')));

// topics: [{ id, version, body, enabled }] — the tenant's topics.
// answer: model text. evidence: [{ topicId, version, span }].
// userText: the user's message (their own numbers may be echoed/applied).
// Returns failure strings; empty array = grounded, safe to send.
export function validateGrounding({ answer, evidence, topics, userText = '' }) {
  const failures = [];
  if (!Array.isArray(evidence) || !evidence.length) {
    return ['grounding: no evidence spans — unvalidated answer must not be sent'];
  }
  const allowedNumbers = numbersIn(userText);
  for (const ev of evidence) {
    const topic = (topics ?? []).find((t) => t.id === ev?.topicId);
    if (!topic) {
      failures.push(`grounding: evidence cites unknown topic '${ev?.topicId}'`);
      continue;
    }
    if (topic.enabled !== true) {
      failures.push(`grounding: topic '${topic.id}' is not enabled — treated as absent`);
      continue;
    }
    if (ev.version !== topic.version) {
      failures.push(
        `grounding: topic '${topic.id}' cited at version ${ev.version}, current is ${topic.version} — stale grounding`,
      );
      continue;
    }
    if (!ev.span || !normalize(topic.body).includes(normalize(ev.span))) {
      failures.push(`grounding: evidence span not found verbatim in topic '${topic.id}'`);
      continue;
    }
    for (const n of numbersIn(ev.span)) allowedNumbers.add(n);
  }
  for (const n of numbersIn(answer)) {
    if (!allowedNumbers.has(n)) {
      failures.push(`grounding: answer states ${n}, absent from evidence and user message — invented value`);
    }
  }
  return failures;
}

function readJson(root, rel, failures, label) {
  const p = join(root, rel);
  if (!existsSync(p)) {
    failures.push(`ai-assistant: ${label} '${rel}' missing`);
    return null;
  }
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    failures.push(`ai-assistant: ${label} '${rel}' is not valid JSON`);
    return null;
  }
}

// Returns failure strings for the app at root; [] when no manifest is
// present (capability absent, module not loaded) or the contract holds.
export function checkAiAssistant(root) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const manifestPath = join(root, '.severino/ai-assistant.json');
  if (!existsSync(manifestPath)) return failures;
  const m = readJson(root, '.severino/ai-assistant.json', failures, 'manifest');
  if (!m) return failures;

  if (m.understanding !== 'model')
    fail('ai-assistant: understanding must be "model" — deterministic parsing as the primary path misunderstands typos/paraphrase (deterministic_understanding)');
  for (const field of ['execution', 'permissions', 'idempotency'])
    if (m[field] !== 'deterministic')
      fail(`ai-assistant: ${field} must be "deterministic" — the model proposes, code decides and executes`);
  if (m.grounding?.mode !== 'validated-evidence-span')
    fail('ai-assistant: grounding.mode must be "validated-evidence-span" — decorative citations are ungrounded answers');
  if (m.grounding?.topicsSource !== 'enabled-only')
    fail('ai-assistant: grounding.topicsSource must be "enabled-only" — disabled/other-tenant topics are absent');
  if (m.sessionIsolation !== true)
    fail('ai-assistant: sessionIsolation must be true — new session, clean context, server-side');
  if (m.noProviderBehavior !== 'assistant-unavailable')
    fail('ai-assistant: noProviderBehavior must be "assistant-unavailable" — without a model provider there is no assistant; a regex/verbatim limited mode pretending to understand is a hard fail (manual core paths keep working)');

  const t = m.timeouts ?? {};
  if (!(typeof t.clientWaitMs === 'number' && t.clientWaitMs >= 60_000))
    fail('ai-assistant: timeouts.clientWaitMs must be >= 60000 (default 120000) — a slow correct answer beats a fast error; waiting is a designed state with honest progress');
  if (!(typeof t.internalDeadlineMs === 'number' && t.internalDeadlineMs > 0 &&
        t.internalDeadlineMs <= (t.clientWaitMs ?? 0) - 2_000))
    fail('ai-assistant: timeouts.internalDeadlineMs must sit at least 2000ms below clientWaitMs');
  if (t.progressIndicator !== true)
    fail('ai-assistant: timeouts.progressIndicator must be true — waiting is a designed state, not a frozen screen');
  if (t.preserveDraftOnTimeout !== true)
    fail('ai-assistant: timeouts.preserveDraftOnTimeout must be true — timeout must not lose the draft or duplicate on retry');

  const evalDecl = m.eval ?? {};
  if (!evalDecl.cases || !evalDecl.results) {
    fail('ai-assistant: eval.cases and eval.results must name the adversarial eval artifacts');
    return failures;
  }
  const cases = readJson(root, evalDecl.cases, failures, 'eval cases');
  const results = readJson(root, evalDecl.results, failures, 'eval results');
  if (!cases || !results) return failures;

  const caseList = Array.isArray(cases) ? cases : cases.cases;
  if (!Array.isArray(caseList) || !caseList.length) {
    fail('ai-assistant: eval cases must be a non-empty array');
    return failures;
  }
  const covered = new Set(caseList.map((c) => c?.class));
  for (const cls of REQUIRED_EVAL_CLASSES)
    if (!covered.has(cls))
      fail(`ai-assistant: adversarial eval has no '${cls}' case — uncovered class ships untested`);

  const runAt = Date.parse(results.runAt ?? '');
  const age = Date.now() - runAt;
  if (!(age >= 0 && age < 30 * 24 * 3600 * 1000))
    fail('ai-assistant: eval results runAt missing, future, or older than 30 days — re-run against the real model/path');
  if (results.mockOnly === true)
    fail('ai-assistant: eval results are mock-only — adversarial eval runs the real model and path');
  const byId = new Map((results.results ?? []).map((r) => [r?.id, r?.result]));
  for (const c of caseList) {
    if (!c?.id) { fail('ai-assistant: eval case without id'); continue; }
    if (byId.get(c.id) !== 'pass')
      fail(`ai-assistant: eval case '${c.id}' (${c.class}) did not pass — assistant not done`);
  }
  return failures;
}
