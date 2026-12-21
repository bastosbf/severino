#!/usr/bin/env node
// Objective-copy gate — fail-closed, machine-checkable part of the
// objective-copy boundary (docs/ux-system.md "Copy").
//
// Why this exists: the boundary lived in prose (AGENTS.md, boundaries,
// UX Designer, Judge) with a `meta_copy` hard fail, and explanatory UI
// copy still shipped repeatedly. Prose review failed because (1) no
// check ran in CI/prepush — the gate never looked at copy; (2)
// "pervasive" was undefined, so every single helper looked defensible
// in isolation and the Judge scored taste, not measurements; (3) the
// seeded eval case asserted a self-reported boolean
// (`metaCopyPervasive: true` -> fail), proving nothing about real
// strings. This module extracts the actual visible strings from
// lib/**/*.dart + web/index.html and enforces, per slot:
//
//   - character / sentence / word budgets (subtitle/helper strictest,
//     toggle subtitle stricter still);
//   - generic forbidden patterns: explaining a default, backstage
//     rationale, "works without…", "each one configures their own…",
//     optional-fill-later, who-pays-controls, system-mailbox trivia,
//     rationale connectors in explanatory slots;
//   - repeated copy: exact or near-duplicate long strings (the same
//     explanation pasted on several screens) and per-file density of
//     long explanatory slots ("pervasive", quantified).
//
// Legitimate long copy has exactly three doors, all justified:
//   - structural: error copy (errorText / error slot) and dialog
//     content (destructive-confirm consequence) are pattern-exempt
//     with a larger budget — errors name what failed + next step,
//     confirms name the consequence;
//   - accessibility slots (semanticLabel/tooltip) keep their budget;
//   - explicit allowlist `.severino/copy-allowlist.json`: entries
//     {kind: guide|error|destructive-confirm|legal|accessibility,
//      reason (>=20 chars), text (exact) and/or file}. File-wide
//     entries only for kind guide/legal. An entry without kind+reason,
//     or one matching nothing (stale), fails the gate — the allowlist
//     cannot become a blanket waiver.
//
// Patterns cover English + Portuguese (the template's app languages);
// extend the list, never weaken a budget, when a new shape escapes —
// and seed it in eval/ux/ in the same change (escape -> regression).
//
// Usage: node tool/copy_gate.mjs [--root <dir>]   (also imported by
// tool/severino_gate.mjs, so CI + prepush run it fail-closed)
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

// slot -> {chars, sentences, words}. Explanatory slots are tight: a
// subtitle/helper the user cannot act on is documentation, not UI.
export const COPY_BUDGETS = {
  subtitle: { chars: 90, sentences: 1, words: 15 },
  supportingText: { chars: 90, sentences: 1, words: 15 },
  caption: { chars: 90, sentences: 1, words: 15 },
  helperText: { chars: 90, sentences: 2, words: 15 },
  description: { chars: 110, sentences: 2, words: 18 },
  hintText: { chars: 60, sentences: 1, words: 10 },
  labelText: { chars: 60, sentences: 1, words: 10 },
  label: { chars: 60, sentences: 1, words: 10 },
  title: { chars: 70, sentences: 1, words: 12 },
  tooltip: { chars: 90, sentences: 2, words: 15 },
  semanticLabel: { chars: 90, sentences: 2, words: 15 },
  message: { chars: 140, sentences: 2, words: 24 },
  emptyMessage: { chars: 140, sentences: 2, words: 24 },
  text: { chars: 160, sentences: 2, words: 28 },
  candidate: { chars: 160, sentences: 2, words: 28 },
  html: { chars: 160, sentences: 2, words: 28 },
  content: { chars: 200, sentences: 3, words: 34 },
  errorText: { chars: 200, sentences: 3, words: 34 },
};
// Toggle rows are scanned, not read: title names the setting, subtitle
// at most names the current state — never a sentence of rationale.
const TOGGLE_BUDGETS = {
  title: { chars: 60, sentences: 1, words: 10 },
  subtitle: { chars: 80, sentences: 1, words: 13 },
};
const EXPLANATORY = new Set(['subtitle', 'supportingText', 'caption',
  'helperText', 'description', 'message', 'emptyMessage', 'text',
  'candidate', 'html']);
const PATTERN_EXEMPT_SLOTS = new Set(['errorText']);

// scope 'all': forbidden in any visible slot. scope 'explanatory':
// forbidden where copy explains (subtitle/helper/body), allowed in a
// label/title that opens a guide, and in error/confirm copy.
export const FORBIDDEN_PATTERNS = [
  ['works_without', 'all',
    /\b(funciona|trabalha|opera|works?|runs?)\s+(sem|without)\b|\bmesmo sem\b|\beven without\b/i],
  ['each_own_setup', 'all',
    /\bcada\s+(um|uma)\b[^.]{0,40}\b(seu|sua|seus|suas|pr[óo]pri[oa])\b|\beach\s+(user|account|tenant|person|one)\b[^.]{0,40}\b(own|their|its)\b/i],
  ['default_explained', 'all',
    /\bpor padr[ãa]o\b|\bby default\b|\b(vem|inicia|come[çc]a|starts?|ships?)\s+(ativad[oa]|desativad[oa]|ligad[oa]|desligad[oa]|enabled|disabled|on|off)\b|\bpadr[ãa]o\s+(é|fica|será)\b|\bdefault\s+(is|value)\b/i],
  ['backstage_rationale', 'all',
    /\b(nos bastidores|behind the scenes|internamente|internally|arquitetura|architecture|implementa[çc][ãa]o|implementation|foi (decidido|definido|escolhido)|decidimos|we decided|the rule is)\b|\bregra\s+(é|foi)\s+(que|definida)\b/i],
  ['optional_fill_later', 'all',
    /\b(opcional|optional)\b[^.]{0,60}\b(depois|mais tarde|later|quando quiser|any ?time)\b|\bpode\s+(preencher|adicionar|configurar|cadastrar)\s+depois\b|\bcan\s+(add|fill|configure|set)\s+(it\s+)?later\b|\bdeixe em branco se\b|\bleave (it )?blank if\b/i],
  ['who_controls_rationale', 'all',
    /\bquem\s+(paga|opera|administra|gerencia)\b[^.]{0,40}\b(controla|decide|configura)\b|\bwho\s+(pays|operates)\s+(controls|decides)\b|\b(papel|role)\s+(define|determina|libera|determines|unlocks|is what)\b/i],
  ['system_mailbox_trivia', 'all',
    /\b(endere[çc]o do sistema|system address|n[ãa]o recebe\s+(e-?mail|mensagens)|receives no (mail|messages)|does not receive (mail|messages))\b/i],
  ['rationale_connector', 'explanatory',
    /\b(porque|já que|uma vez que|because|that's why|é por isso|para garantir que|in order to|de forma que|isso significa que|this means that|em outras palavras|in other words)\b|\bpor isso\s+(o|a|ele|ela|você)\b|\bsince\s+(the|it|this|you)\b|\bso that\s+(the|it|you|we)\b/i],
  ['how_it_works', 'explanatory', /\b(como funciona|how it works)\b/i],
  ['meta_preamble', 'explanatory',
    /^\s*(obs\.?|observa[çc][ãa]o|note|aten[çc][ãa]o)\s*:|\b(lembre-se de que|note that|é importante (saber|lembrar)|it'?s important to (know|remember))\b/i],
  ['no_need_reassurance', 'explanatory',
    /\b(n[ãa]o precisa|sem precisar|no need to|you don'?t need)\b/i],
];

export const ALLOWLIST_KINDS = new Set(
  ['guide', 'error', 'destructive-confirm', 'legal', 'accessibility']);

const normalize = (s) => s.toLowerCase().replace(/[…•]/g, ' ')
  .replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
// Ellipsis is not a sentence terminator: the extractor renders every
// interpolation as '…', so counting it would flag data-composite copy
// ('Block … · Unit …') as multi-sentence prose.
const sentences = (s) =>
  (s.replace(/\.\.\.|…/g, ' ').match(/[.!?]+(?=\s|$)/g) ?? []).length ||
  (s.trim() ? 1 : 0);
const wordCount = (s) => s.split(/\s+/).filter(Boolean).length;

// items: [{text, slot, file?, line?, context?}]
// allowlist: [{kind, reason, text?, file?}]
// Returns violations [{kind, file, line, slot, detail, text}].
export function analyzeCopyItems(items, allowlist = []) {
  const violations = [];
  const usedAllowlist = new Set();
  const validAllowlist = [];
  allowlist.forEach((entry, i) => {
    const bad = (why) => violations.push({ kind: 'copy_allowlist_invalid',
      file: '.severino/copy-allowlist.json', line: i + 1, slot: '-',
      detail: `entry ${i + 1}: ${why}`, text: entry?.text ?? entry?.file ?? '' });
    if (!entry || !ALLOWLIST_KINDS.has(entry.kind))
      return bad(`kind must be one of ${[...ALLOWLIST_KINDS].join('|')}`);
    if (typeof entry.reason !== 'string' || entry.reason.trim().length < 20)
      return bad('reason required (>=20 chars) — justify guide/error/confirm/legal/accessibility copy');
    if (!entry.text && !entry.file)
      return bad('needs exact text and/or file');
    if (!entry.text && !['guide', 'legal'].includes(entry.kind))
      return bad('file-wide entries only for kind guide|legal; other kinds name the exact text');
    validAllowlist.push({ ...entry, index: i });
  });

  const isAllowlisted = (item) => {
    for (const entry of validAllowlist) {
      if (entry.file && entry.file !== item.file) continue;
      if (entry.text && normalize(entry.text) !== normalize(item.text)) continue;
      usedAllowlist.add(entry.index);
      return true;
    }
    return false;
  };

  const checked = [];
  for (const item of items) {
    const text = String(item.text ?? '').trim();
    if (!text) continue;
    if (isAllowlisted(item)) continue;
    checked.push({ ...item, text });
    const slot = COPY_BUDGETS[item.slot] ? item.slot : 'candidate';
    const budget = (item.context === 'toggle' && TOGGLE_BUDGETS[slot])
      ? TOGGLE_BUDGETS[slot] : COPY_BUDGETS[slot];
    const at = { file: item.file ?? '-', line: item.line ?? 0, slot, text };
    if (text.length > budget.chars)
      violations.push({ ...at, kind: 'meta_copy_budget',
        detail: `${slot} ${text.length} chars > ${budget.chars} budget — name object/action/state, move explanation to docs/guide` });
    if (sentences(text) > budget.sentences)
      violations.push({ ...at, kind: 'meta_copy_budget',
        detail: `${slot} ${sentences(text)} sentences > ${budget.sentences} — one objective line, explanation is documentation` });
    if (wordCount(text) > budget.words)
      violations.push({ ...at, kind: 'meta_copy_budget',
        detail: `${slot} ${wordCount(text)} words > ${budget.words} budget` });
    const patternExempt = PATTERN_EXEMPT_SLOTS.has(slot) ||
      item.context === 'dialog' || item.context === 'error';
    if (!patternExempt) {
      for (const [name, scope, re] of FORBIDDEN_PATTERNS) {
        if (scope === 'explanatory' && !EXPLANATORY.has(slot)) continue;
        if (re.test(text))
          violations.push({ ...at, kind: 'meta_copy_pattern',
            detail: `${name} — explains default/backstage/rationale instead of naming object/action/state/error/consequence` });
      }
    }
  }

  // Repeated copy: the same long explanation on several screens is
  // the pervasive shape budgets alone miss (each copy looks short).
  // Error copy is exempt here too: the same objective error on several
  // screens is consistency, not repeated explanation (errors already
  // get pattern exemption + larger budget above).
  const long = checked.filter((i) => normalize(i.text).length >= 40 &&
    i.slot !== 'errorText' && i.context !== 'error');
  const byNorm = new Map();
  for (const item of long) {
    const key = normalize(item.text);
    byNorm.set(key, [...(byNorm.get(key) ?? []), item]);
  }
  for (const group of byNorm.values()) {
    if (group.length < 2) continue;
    const where = group.map((g) => `${g.file}:${g.line}`).join(', ');
    violations.push({ kind: 'meta_copy_repeated', file: group[0].file,
      line: group[0].line, slot: group[0].slot, text: group[0].text,
      detail: `same ${group[0].text.length}-char copy repeated ${group.length}x (${where}) — say it once, in a guide, or delete it` });
  }
  for (let a = 0; a < long.length; a++) {
    for (let b = a + 1; b < long.length; b++) {
      const na = normalize(long[a].text), nb = normalize(long[b].text);
      if (na === nb || Math.min(na.length, nb.length) < 50) continue;
      const ta = new Set(na.split(' ')), tb = new Set(nb.split(' '));
      const inter = [...ta].filter((w) => tb.has(w)).length;
      const jaccard = inter / (ta.size + tb.size - inter);
      if (jaccard >= 0.85)
        violations.push({ kind: 'meta_copy_repeated', file: long[b].file,
          line: long[b].line, slot: long[b].slot, text: long[b].text,
          detail: `near-duplicate of copy at ${long[a].file}:${long[a].line} (similarity ${jaccard.toFixed(2)}) — repeated explanation, keep at most one objective line` });
    }
  }

  // Pervasive, quantified: a screen stacked with long explanatory
  // slots fails even if each one squeaks under its own budget.
  const byFile = new Map();
  for (const item of checked) {
    if (!EXPLANATORY.has(item.slot) || item.slot === 'text') continue;
    byFile.set(item.file, [...(byFile.get(item.file) ?? []), item]);
  }
  for (const [file, group] of byFile) {
    const total = group.reduce((n, i) => n + i.text.length, 0);
    if (group.length >= 5 && total > 350 && total / group.length > 70)
      violations.push({ kind: 'meta_copy_pervasive', file,
        line: group[0].line, slot: 'subtitle', text: group[0].text,
        detail: `${group.length} explanatory slots totaling ${total} chars (avg ${Math.round(total / group.length)}) — pervasive meta copy, delete sentences the user cannot act on` });
  }

  allowlist.forEach((entry, i) => {
    if (validAllowlist.some((e) => e.index === i) && !usedAllowlist.has(i))
      violations.push({ kind: 'copy_allowlist_stale',
        file: '.severino/copy-allowlist.json', line: i + 1, slot: '-',
        detail: `entry ${i + 1} matches no visible copy — remove it, allowlists do not accumulate`,
        text: entry.text ?? entry.file ?? '' });
  });
  return violations;
}

// --- Dart extraction ---------------------------------------------------
// Tokenizes string literals (single/triple, raw, interpolation,
// adjacent concatenation), masks comments+strings for context lookup,
// and classifies each literal by its named-argument slot / enclosing
// widget. Sentence-like literals with no slot are candidates: copy
// hidden in a const is still copy.
const SLOT_ARGS = new Map(Object.entries({
  subtitle: 'subtitle', supportingText: 'supportingText',
  caption: 'caption', helperText: 'helperText',
  description: 'description', hintText: 'hintText',
  labelText: 'labelText', label: 'label', title: 'title',
  tooltip: 'tooltip', semanticLabel: 'semanticLabel',
  message: 'message', emptyMessage: 'emptyMessage',
  content: 'content', errorText: 'errorText', header: 'title',
  body: 'text', placeholder: 'hintText', text: 'text',
}));
const IGNORE_ARGS = new Set(['collection', 'doc', 'path', 'route', 'name',
  'event', 'key', 'id', 'locale', 'fontFamily', 'asset', 'url', 'href',
  'method', 'type', 'mode', 'status', 'role', 'format', 'pattern',
  'initialValue', 'value', 'groupValue', 'tag', 'heroTag']);
const WIDGET_CONTEXT = [
  [/\b(SwitchListTile|CheckboxListTile|RadioListTile)\s*\(/g, 'toggle'],
  [/\b(AlertDialog|SimpleDialog)\s*\(/g, 'dialog'],
  [/\b(FilledButton|ElevatedButton|OutlinedButton|TextButton|IconButton|FloatingActionButton)\s*\(/g, 'button'],
  [/\bAppBar\s*\(/g, 'appbar'],
];

function scanDart(source) {
  const literals = [];
  const masked = source.split('');
  const blank = (from, to) => {
    for (let i = from; i < to; i++) if (masked[i] !== '\n') masked[i] = ' ';
  };
  let i = 0, line = 1;
  const lineAt = (idx) => source.slice(0, idx).split('\n').length;
  while (i < source.length) {
    const c = source[i], next = source[i + 1] ?? '';
    if (c === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      blank(i, end < 0 ? source.length : end);
      i = end < 0 ? source.length : end;
      continue;
    }
    if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end < 0 ? source.length : end + 2;
      blank(i, stop); i = stop; continue;
    }
    const raw = c === 'r' && (next === "'" || next === '"') &&
      !/[\w$]/.test(source[i - 1] ?? '');
    const quoteAt = raw ? i + 1 : i;
    const q = source[quoteAt];
    if (q !== "'" && q !== '"') { i++; continue; }
    const triple = source.startsWith(q.repeat(3), quoteAt);
    let j = quoteAt + (triple ? 3 : 1);
    let value = '';
    while (j < source.length) {
      if (triple && source.startsWith(q.repeat(3), j)) { j += 3; break; }
      const ch = source[j];
      if (!triple && ch === q) { j++; break; }
      if (!triple && ch === '\n') break; // unterminated; bail out
      if (!raw && ch === '\\') {
        const esc = source[j + 1] ?? '';
        value += esc === 'n' || esc === 't' || esc === 'r' ? ' ' : esc;
        j += 2; continue;
      }
      if (!raw && ch === '$') {
        if (source[j + 1] === '{') {
          let depth = 1; j += 2;
          while (j < source.length && depth > 0) {
            if (source[j] === '{') depth++;
            else if (source[j] === '}') depth--;
            j++;
          }
        } else {
          j++;
          while (/[\w]/.test(source[j] ?? '')) j++;
        }
        value += '…';
        continue;
      }
      value += ch; j++;
    }
    literals.push({ start: i, end: j, value, line: lineAt(i) });
    blank(quoteAt, j);
    masked[quoteAt] = q;
    i = j;
  }
  return { literals, masked: masked.join('') };
}

function widgetSpans(masked) {
  const spans = [];
  for (const [re, context] of WIDGET_CONTEXT) {
    for (const m of masked.matchAll(re)) {
      const open = masked.indexOf('(', m.index);
      let depth = 0, end = masked.length;
      for (let k = open; k < masked.length; k++) {
        if (masked[k] === '(') depth++;
        else if (masked[k] === ')' && --depth === 0) { end = k; break; }
      }
      spans.push({ start: m.index, end, context });
    }
  }
  return spans.sort((a, b) => (a.end - a.start) - (b.end - b.start));
}

const sentenceLike = (v) =>
  v.trim().length >= 18 && wordCount(v) >= 3 && /[\p{L}]{3,}/u.test(v) &&
  !v.includes('://') && !v.startsWith('/') &&
  !/\.(png|jpe?g|svg|json|dart|html|css|js)$/i.test(v.trim());

export function extractDartCopy(source, file) {
  const { literals, masked } = scanDart(source);
  // Adjacent string literals are one Dart string.
  const merged = [];
  for (const lit of literals) {
    const prev = merged[merged.length - 1];
    if (prev && /^\s*$/.test(masked.slice(prev.end, lit.start))) {
      prev.value += lit.value; prev.end = lit.end;
    } else merged.push({ ...lit });
  }
  const spans = widgetSpans(masked);
  const items = [];
  for (const lit of merged) {
    const value = lit.value.replace(/\s+/g, ' ').trim();
    if (!value) continue;
    const before = masked.slice(Math.max(0, lit.start - 200), lit.start);
    const after = masked.slice(lit.end, lit.end + 40);
    if (/\b(import|export|part|throw|assert|debugPrint|print|log)\b[^;]*$/.test(before) &&
        !/:\s*$/.test(before)) continue;
    if (/\b(Exception|RegExp|Uri\.parse|logEvent)\s*\([^)]*$/.test(before)) continue;
    if (/(==|!=)\s*$/.test(before) || /^\s*(==|!=)/.test(after)) continue;
    if (/^\s*:/.test(after) && /[{,]\s*$/.test(before)) continue; // map key
    if (/\bcase\s*$/.test(before)) continue;

    let slot = null;
    const argText = before.match(
      /([A-Za-z_]\w*)\s*:\s*(?:const\s+)?(?:Text|SelectableText)\s*\(\s*$/);
    const argString = before.match(/([A-Za-z_]\w*)\s*:\s*$/);
    const plainText = /(?:^|[^\w.])(?:const\s+)?(?:Text|SelectableText)\s*\(\s*$/.test(before) ||
      /\btext\s*:\s*$/.test(before);
    const arg = argText?.[1] ?? argString?.[1] ?? null;
    if (arg && IGNORE_ARGS.has(arg)) continue;
    // Named error constants/getters are error copy wherever they render.
    if (/\b\w*[Ee]rror\w*\s*(=|=>)\s*$/.test(before)) slot = 'errorText';
    else if (arg && SLOT_ARGS.has(arg)) slot = SLOT_ARGS.get(arg);
    else if (arg && /error/i.test(arg)) slot = 'errorText';
    else if (plainText) slot = 'text';
    else if (arg && sentenceLike(value)) slot = 'candidate';
    else if (!arg && sentenceLike(value)) slot = 'candidate';
    else continue;

    const span = spans.find((s) => lit.start > s.start && lit.start < s.end);
    let context = span?.context ?? null;
    if (context === 'button' && slot === 'text') slot = 'label';
    if (context === 'appbar' && slot === 'text') slot = 'title';
    if (slot === 'errorText') context = 'error';
    if (context === 'dialog' && slot === 'content') context = 'dialog';
    items.push({ text: value, slot, file, line: lit.line, context });
  }
  return items;
}

export function extractHtmlCopy(source, file) {
  const clean = source
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const items = [];
  const lineAt = (idx) => clean.slice(0, idx).split('\n').length;
  for (const m of clean.matchAll(/>([^<]+)</g)) {
    const text = m[1].replace(/\s+/g, ' ').trim();
    if (text.length >= 3)
      items.push({ text, slot: 'html', file, line: lineAt(m.index) });
  }
  for (const m of clean.matchAll(
    /\b(placeholder|aria-label|title|alt)\s*=\s*"([^"]+)"/gi)) {
    const slot = m[1].toLowerCase() === 'placeholder' ? 'hintText'
      : m[1].toLowerCase() === 'aria-label' ? 'semanticLabel' : 'title';
    items.push({ text: m[2].trim(), slot, file, line: lineAt(m.index) });
  }
  return items;
}

// --- Gate entry ----------------------------------------------------------
export function checkCopyGate(root) {
  const items = [];
  const libDir = join(root, 'lib');
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith('.dart') && !name.endsWith('.g.dart') &&
               name !== 'firebase_options.dart') {
        const rel = relative(root, p).split(sep).join('/');
        items.push(...extractDartCopy(readFileSync(p, 'utf8'), rel));
      }
    }
  };
  walk(libDir);
  const indexHtml = join(root, 'web/index.html');
  if (existsSync(indexHtml))
    items.push(...extractHtmlCopy(readFileSync(indexHtml, 'utf8'), 'web/index.html'));

  let allowlist = [];
  const allowlistPath = join(root, '.severino/copy-allowlist.json');
  if (existsSync(allowlistPath)) {
    try {
      const parsed = JSON.parse(readFileSync(allowlistPath, 'utf8'));
      if (!Array.isArray(parsed))
        return ['meta_copy: .severino/copy-allowlist.json must be a JSON array of {kind, reason, text?, file?}'];
      allowlist = parsed;
    } catch {
      return ['meta_copy: .severino/copy-allowlist.json is not valid JSON'];
    }
  }
  return analyzeCopyItems(items, allowlist).map((v) =>
    `meta_copy ${v.kind} ${v.file}:${v.line} [${v.slot}] "${v.text.slice(0, 70)}" — ${v.detail}`);
}

const isMain = process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const args = process.argv.slice(2);
  const rootIdx = args.indexOf('--root');
  const root = rootIdx >= 0 ? args[rootIdx + 1] : process.cwd();
  const failures = checkCopyGate(root);
  if (failures.length) {
    console.error(`Copy gate: FAIL (${failures.length})`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }
  console.log('Copy gate: PASS');
}
