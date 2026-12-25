#!/usr/bin/env node
// Trigger eval for the skills in skills/*/SKILL.md — do the right skills
// fire on the right requests, and what does the always-loaded listing cost?
//
// Two modes:
//   structural (default, offline, deterministic — runs in `npm run check`):
//     node eval/trigger/run_trigger_eval.mjs [--root <dir>] [--json]
//     Validates cases.json against the skills on disk: coverage per skill,
//     no stale/duplicate/contradictory cases, every description present
//     with a trigger clause, near-miss winners exist, consistency with
//     the lint gate (eval/trigger-cases.json), and the listing-token cost.
//     It measures the test set, never a model. No network, no key.
//   model (opt-in, spends tokens — never in check):
//     TRIGGER_EVAL_MODEL=<id> TRIGGER_EVAL_API_KEY=<key> \
//       node eval/trigger/run_trigger_eval.mjs --model [--arm on|off|both]
//         [--limit N] [--out results.json]
//     Any OpenAI-compatible chat-completions endpoint; base URL via
//     TRIGGER_EVAL_BASE_URL (default https://api.openai.com/v1; an
//     OPENROUTER_API_KEY fallback defaults the base to OpenRouter).
//     The key comes from the environment only — never commit one.
//     Arm "on": the model sees the skill listing (name + description),
//     as a harness would inject it. Arm "off": names only, descriptions
//     withheld — that isolates what the descriptions buy. (A true
//     no-skills arm can only answer "none": recall 0, false positives 0
//     by construction, so it is reported analytically, not bought.)
//     Without model+key this mode exits 2 saying what is missing; it
//     never fabricates a score.
//
// Scoring is single-label: the model must name the one skill that should
// fire first, or "none". Real harnesses may load several; this eval
// measures first-pick discrimination, which is where descriptions earn
// or waste their context. Criteria: eval/trigger/README.md.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const estTokens = (text) => Math.ceil(text.length / 4);
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ')
  .split(/\s+/).filter(Boolean).join(' ');

export function readSkills(root) {
  const dir = join(root, 'skills');
  const skills = [];
  if (!existsSync(dir)) return skills;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name, 'SKILL.md');
    if (!existsSync(p)) continue;
    const fm = readFileSync(p, 'utf8').match(/^---\n([\s\S]*?)\n---/);
    const fields = {};
    for (const line of (fm?.[1] ?? '').split('\n')) {
      const kv = line.match(/^(\w+):\s*(.*)$/);
      if (kv) fields[kv[1]] = kv[2].trim();
    }
    skills.push({ name, fmName: fields.name ?? null,
      description: fields.description ?? '' });
  }
  return skills;
}

export function listing(skills, arm) {
  return skills.map((s) => arm === 'on'
    ? `- ${s.name}: ${s.description}` : `- ${s.name}`).join('\n');
}

// Pure structural validation. Returns { failures, stats }.
export function validate({ skills, data, lintCases }) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const names = skills.map((s) => s.name);
  if (!names.length) fail('no skills found under skills/');
  for (const s of skills) {
    if (s.fmName !== s.name)
      fail(`skills/${s.name}/SKILL.md: frontmatter name '${s.fmName}' != folder`);
    if (!s.description) fail(`skills/${s.name}/SKILL.md: missing description`);
    else if (!/\bUse (when|for|at|before|after)\b/.test(s.description))
      fail(`skills/${s.name}/SKILL.md: description has no trigger clause`);
  }
  if (data?.version !== 1) fail('cases.json: version must be 1');
  const cases = Array.isArray(data?.cases) ? data.cases : [];
  if (!cases.length) fail('cases.json: no cases');
  const min = data?.minPerSkill ?? {};
  const minShould = min.should ?? 4, minNear = min.nearMiss ?? 4;
  const ids = new Set(), prompts = new Map();
  const perSkill = Object.fromEntries(names.map((n) =>
    [n, { should: 0, nearMiss: 0, expectedWins: 0 }]));
  let nullExpect = 0;
  for (const c of cases) {
    const at = `case ${c.id ?? '(no id)'}`;
    if (!c.id || ids.has(c.id)) fail(`${at}: missing or duplicate id`);
    ids.add(c.id);
    if (!names.includes(c.skill)) { fail(`${at}: unknown skill '${c.skill}'`); continue; }
    if (!['should', 'near-miss'].includes(c.kind)) fail(`${at}: bad kind '${c.kind}'`);
    if (typeof c.prompt !== 'string' || c.prompt.trim().length < 15)
      fail(`${at}: prompt missing or too short to be a request shape`);
    else {
      const key = norm(c.prompt);
      if (prompts.has(key))
        fail(`${at}: duplicate prompt of ${prompts.get(key)}`);
      prompts.set(key, c.id);
      for (const n of names)
        if (c.prompt.includes(n)) fail(`${at}: prompt leaks skill slug '${n}'`);
    }
    if (c.expect !== null && !names.includes(c.expect))
      fail(`${at}: expect '${c.expect}' is not a skill or null`);
    if (c.kind === 'should' && c.expect !== c.skill)
      fail(`${at}: should case must expect its own skill`);
    if (c.kind === 'near-miss') {
      if (c.expect === c.skill)
        fail(`${at}: near-miss must not expect its own skill`);
      if (!c.why?.trim()) fail(`${at}: near-miss needs a why (nearest neighbor)`);
    }
    if (c.kind === 'should') perSkill[c.skill].should += 1;
    if (c.kind === 'near-miss') perSkill[c.skill].nearMiss += 1;
    if (c.expect === null) nullExpect += 1;
    else if (perSkill[c.expect]) perSkill[c.expect].expectedWins += 1;
  }
  for (const n of names) {
    if (perSkill[n].should < minShould)
      fail(`skill '${n}': ${perSkill[n].should} should cases < ${minShould}`);
    if (perSkill[n].nearMiss < minNear)
      fail(`skill '${n}': ${perSkill[n].nearMiss} near-miss cases < ${minNear}`);
  }
  // Consistency with the lint gate: a prompt the lint set labels must not
  // be contradicted here (exact normalized match).
  let lintOverlap = 0;
  if (lintCases?.skills) {
    const byPrompt = new Map(cases.map((c) => [norm(c.prompt ?? ''), c]));
    for (const [skill, set] of Object.entries(lintCases.skills)) {
      for (const p of set.shouldTrigger ?? []) {
        const c = byPrompt.get(norm(p));
        if (c) { lintOverlap += 1;
          if (c.expect !== skill)
            fail(`lint overlap: "${p}" should trigger ${skill}, eval expects ${c.expect}`); }
      }
      for (const p of set.shouldNotTrigger ?? []) {
        const c = byPrompt.get(norm(p));
        if (c) { lintOverlap += 1;
          if (c.expect === skill)
            fail(`lint overlap: "${p}" must not trigger ${skill}, eval expects it`); }
      }
    }
  }
  const onListing = listing(skills, 'on'), offListing = listing(skills, 'off');
  const stats = {
    skills: names.length, cases: cases.length,
    should: cases.filter((c) => c.kind === 'should').length,
    nearMiss: cases.filter((c) => c.kind === 'near-miss').length,
    nullExpect, lintOverlap, perSkill,
    listingTokensOn: estTokens(onListing),
    listingTokensOff: estTokens(offListing),
    descriptionTokens: Object.fromEntries(skills.map((s) =>
      [s.name, estTokens(`- ${s.name}: ${s.description}`)])),
  };
  return { failures, stats };
}

// Pure scoring of model predictions: [{case, predicted}] -> metrics.
export function score(results, skillNames) {
  const perSkill = Object.fromEntries(skillNames.map((n) =>
    [n, { tp: 0, fp: 0, fn: 0 }]));
  let correct = 0, errors = 0;
  const confusions = [];
  for (const { case: c, predicted } of results) {
    if (predicted === undefined) { errors += 1; continue; }
    if (predicted === c.expect) correct += 1;
    else confusions.push({ id: c.id, expect: c.expect, predicted });
    if (c.expect && predicted === c.expect) perSkill[c.expect].tp += 1;
    if (c.expect && predicted !== c.expect) perSkill[c.expect].fn += 1;
    if (predicted && predicted !== c.expect && perSkill[predicted])
      perSkill[predicted].fp += 1;
  }
  for (const n of skillNames) {
    const s = perSkill[n];
    s.precision = s.tp + s.fp ? +(s.tp / (s.tp + s.fp)).toFixed(3) : null;
    s.recall = s.tp + s.fn ? +(s.tp / (s.tp + s.fn)).toFixed(3) : null;
    // Never firing (or only firing wrongly) is F1 0, not unknown: the
    // pruning criteria must be able to see it.
    s.f1 = s.precision && s.recall
      ? +(2 * s.precision * s.recall / (s.precision + s.recall)).toFixed(3)
      : (s.tp + s.fp + s.fn ? 0 : null);
  }
  const scored = results.length - errors;
  return { total: results.length, scored, errors, correct,
    accuracy: scored ? +(correct / scored).toFixed(3) : null,
    perSkill, confusions };
}

async function runModel({ skills, cases, arms, limit, out }) {
  const model = process.env.TRIGGER_EVAL_MODEL;
  const key = process.env.TRIGGER_EVAL_API_KEY
    || process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  if (!model || !key) {
    console.error('Trigger eval (model): NOT RUN — missing '
      + [!model && 'TRIGGER_EVAL_MODEL', !key && 'TRIGGER_EVAL_API_KEY (or OPENAI_API_KEY / OPENROUTER_API_KEY)']
        .filter(Boolean).join(' and ')
      + '. No score was produced. Structural mode needs no key: '
      + 'node eval/trigger/run_trigger_eval.mjs');
    process.exit(2);
  }
  const base = (process.env.TRIGGER_EVAL_BASE_URL
    || (!process.env.TRIGGER_EVAL_API_KEY && !process.env.OPENAI_API_KEY
      && process.env.OPENROUTER_API_KEY
      ? 'https://openrouter.ai/api/v1' : 'https://api.openai.com/v1'))
    .replace(/\/$/, '');
  const selected = limit ? cases.slice(0, limit) : cases;
  const report = { model, base, date: new Date().toISOString(),
    cases: selected.length, arms: {} };
  for (const arm of arms) {
    const system = 'You route software-engineering requests to at most one '
      + 'skill. Available skills:\n' + listing(skills, arm)
      + '\nReply with JSON only: {"skill": "<skill-name>"} for the one '
      + 'skill that should fire first, or {"skill": "none"} if none applies.';
    const results = [];
    let usageTokens = 0, usageKnown = false;
    for (const c of selected) {
      let predicted;
      try {
        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json',
            authorization: `Bearer ${key}` },
          body: JSON.stringify({ model, temperature: 0,
            messages: [{ role: 'system', content: system },
              { role: 'user', content: c.prompt }] }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
        const body = await res.json();
        if (body.usage?.total_tokens) {
          usageTokens += body.usage.total_tokens; usageKnown = true;
        }
        const text = body.choices?.[0]?.message?.content ?? '';
        const picked = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? '{}').skill;
        predicted = picked === 'none' ? null
          : skills.some((s) => s.name === picked) ? picked : undefined;
      } catch (e) {
        console.error(`  ! ${c.id} (${arm}): ${e.message}`);
        predicted = undefined;
      }
      results.push({ case: c, predicted });
    }
    const m = score(results, skills.map((s) => s.name));
    report.arms[arm] = { ...m,
      listingTokensEst: estTokens(listing(skills, arm)),
      usageTokens: usageKnown ? usageTokens : null,
      predictions: results.map((r) => ({ id: r.case.id,
        expect: r.case.expect, predicted: r.predicted ?? null,
        error: r.predicted === undefined })) };
    console.log(`arm ${arm}: accuracy ${m.accuracy} (${m.correct}/${m.scored}`
      + `${m.errors ? `, ${m.errors} errors` : ''}), listing ~${report.arms[arm].listingTokensEst} tokens`
      + `${usageKnown ? `, API usage ${usageTokens} tokens` : ''}`);
    for (const [n, s] of Object.entries(m.perSkill))
      console.log(`  ${n}: P=${s.precision} R=${s.recall} F1=${s.f1} (tp=${s.tp} fp=${s.fp} fn=${s.fn})`);
    for (const x of m.confusions)
      console.log(`  ✗ ${x.id}: expected ${x.expect ?? 'none'}, got ${x.predicted ?? 'none'}`);
  }
  console.log('no-skills baseline (analytic, not run): accuracy '
    + `${(report.arms[arms[0]].predictions.filter((p) => p.expect === null).length
      / selected.length).toFixed(3)} by always answering none; recall 0, FP 0.`);
  if (out) { writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
    console.log(`wrote ${out}`); }
  const anyError = Object.values(report.arms).some((a) => a.errors);
  process.exit(anyError ? 1 : 0);
}

async function main() {
  const args = process.argv.slice(2);
  const rootIdx = args.indexOf('--root');
  const root = rootIdx >= 0 ? args[rootIdx + 1]
    : join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const skills = readSkills(root);
  const casesPath = join(root, 'eval/trigger/cases.json');
  if (!existsSync(casesPath)) {
    console.error('Trigger eval: FAIL\n  ✗ eval/trigger/cases.json missing');
    process.exit(1);
  }
  const data = JSON.parse(readFileSync(casesPath, 'utf8'));
  const lintPath = join(root, 'eval/trigger-cases.json');
  const lintCases = existsSync(lintPath)
    ? JSON.parse(readFileSync(lintPath, 'utf8')) : null;
  const { failures, stats } = validate({ skills, data, lintCases });
  if (args.includes('--json')) console.log(JSON.stringify({ failures, stats }, null, 2));
  if (failures.length) {
    console.error(`Trigger eval (structural): FAIL (${failures.length})`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }
  if (!args.includes('--json')) {
    console.log(`Trigger eval (structural): PASS — ${stats.skills} skills, `
      + `${stats.cases} cases (${stats.should} should + ${stats.nearMiss} near-miss, `
      + `${stats.nullExpect} expect-none), lint overlap ${stats.lintOverlap} consistent`);
    console.log(`Listing cost (est. tokens, chars/4): on (name+description) `
      + `~${stats.listingTokensOn}, off (names only) ~${stats.listingTokensOff}, `
      + `descriptions ~${stats.listingTokensOn - stats.listingTokensOff} per session`);
    const top = Object.entries(stats.descriptionTokens)
      .sort((a, b) => b[1] - a[1]).slice(0, 3);
    console.log('Priciest descriptions: '
      + top.map(([n, t]) => `${n} ~${t}`).join(', '));
  }
  if (args.includes('--model')) {
    const armIdx = args.indexOf('--arm');
    const arm = armIdx >= 0 ? args[armIdx + 1] : 'both';
    const limitIdx = args.indexOf('--limit');
    const outIdx = args.indexOf('--out');
    await runModel({ skills, cases: data.cases,
      arms: arm === 'both' ? ['on', 'off'] : [arm],
      limit: limitIdx >= 0 ? Number(args[limitIdx + 1]) : 0,
      out: outIdx >= 0 ? args[outIdx + 1] : null });
  }
}

if (process.argv[1]
  && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
