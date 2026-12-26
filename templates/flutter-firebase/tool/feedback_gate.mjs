#!/usr/bin/env node
// Feedback / accessibility gate — executable form of the feedback-system
// boundary (docs/ux-system.md). Why: a raw provider error reached the
// user in an eval build ("feedback_system" hard fail) while prose told
// the builder not to; UX/a11y also scored below a direct-prompt build.
// Each rule is the machine-checkable shape of one escape:
//
//   raw_provider_error — an error object rendered to the user:
//     exception.toString() / e.message / e.code / 'Error: $e' /
//     snapshot.error inside Text, SelectableText, SnackBar,
//     showAppFeedback, AppNoticeBar, AlertDialog, errorText:, or
//     assigned to an *error*/*message* field. Route every error
//     through the single mapper (friendlyErrorMessage in
//     lib/shell/app_feedback.dart); wrapping in that mapper is the
//     one exempt shape. debugPrint/log/throw are not user-visible.
//   async_without_feedback — a tap handler (onPressed/onTap/
//     onSelected/onAction/onLongPress) reaching a same-file async
//     method (or inline async closure) that awaits work with no
//     try/catch error path, or with neither feedback (snackbar /
//     inline error / busy state) nor a call to a same-file helper
//     that gives feedback. A write awaited outside try/catch fails
//     even with a success snackbar: the failure path is a crash.
//   unlabeled_control — IconButton / PopupMenuButton / plain
//     FloatingActionButton without tooltip:, and GestureDetector /
//     InkWell wrapping only an Icon with no Semantics label nearby.
//   small_tap_target — InkWell/GestureDetector whose vertical padding
//     plus child font size is provably under 48dp with no min-height
//     constraint; button minimumSize / IconButton constraints under
//     48dp.
//   text_scale_shrunk — fontSize below 12, textScaleFactor /
//     TextScaler.linear below 1.0 (shrinking the user's text scale).
//
// Honest heuristic limits (declared, not hidden): same-file analysis
// only — a handler tear-off to another file, a service method, or a
// callback parameter is unknown and skipped; double-submit disabling
// is not proven (busy guard OR snackbar/error feedback satisfies the
// async rule); tap-target math only fires when padding and font size
// are literals in the same subtree; semantics provided by a wrapper
// widget in another file is invisible here. Extend the patterns when
// a new shape escapes, and seed it in feedback_gate.test.mjs.
//
// Usage: node tool/feedback_gate.mjs [--root <dir>]
// Standalone importable: checkFeedbackGate(root) -> string[] failures.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    if (['.git', 'node_modules', 'build', '.dart_tool'].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.dart') && !p.endsWith('.g.dart') &&
             !p.endsWith('firebase_options.dart')) out.push(p);
  }
  return out;
}

const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

// Blank comments, preserving length and newlines. Strings stay: the
// interpolation inside them is exactly what raw_provider_error hunts.
function maskComments(src) {
  const out = src.split('');
  let i = 0;
  while (i < src.length) {
    const c = src[i], n = src[i + 1] ?? '';
    if (c === "'" || c === '"') {
      const triple = src.startsWith(c.repeat(3), i);
      i += triple ? 3 : 1;
      while (i < src.length) {
        if (triple && src.startsWith(c.repeat(3), i)) { i += 3; break; }
        if (!triple && src[i] === '\\') { i += 2; continue; }
        if (!triple && (src[i] === c || src[i] === '\n')) { i++; break; }
        i++;
      }
      continue;
    }
    if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') out[i++] = ' ';
      continue;
    }
    if (c === '/' && n === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? src.length : end + 2;
      for (; i < stop; i++) if (out[i] !== '\n') out[i] = ' ';
      continue;
    }
    i++;
  }
  return out.join('');
}

// Index just past the bracket matching text[open], string-aware
// (interpolation re-enters code). Returns text.length if unbalanced.
function spanEnd(text, open) {
  const pairs = { '(': ')', '{': '}', '[': ']' };
  const stack = [pairs[text[open]]];
  let i = open + 1;
  while (i < text.length && stack.length) {
    const c = text[i];
    if (c === "'" || c === '"') {
      const triple = text.startsWith(c.repeat(3), i);
      i += triple ? 3 : 1;
      while (i < text.length) {
        if (triple && text.startsWith(c.repeat(3), i)) { i += 3; break; }
        if (!triple && text[i] === '\\') { i += 2; continue; }
        if (!triple && text[i] === '$' && text[i + 1] === '{') {
          i = spanEnd(text, i + 1);
          continue;
        }
        if (!triple && (text[i] === c || text[i] === '\n')) { i++; break; }
        i++;
      }
      continue;
    }
    if (pairs[c]) stack.push(pairs[c]);
    else if (c === stack[stack.length - 1]) stack.pop();
    i++;
  }
  return i;
}

// Remove friendlyErrorMessage(...) / *ErrorMessage(...) mapper calls:
// the one sanctioned door from an error object to visible text.
function stripMapperCalls(text) {
  let out = text;
  const re = /\b\w*(?:[Ee]rrorMessage|[Ff]riendly\w*|plainLanguage\w*|userMessageFor\w*)\s*\(/g;
  for (const m of [...text.matchAll(re)]) {
    const open = text.indexOf('(', m.index);
    const end = spanEnd(text, open);
    out = out.slice(0, m.index) +
      ' '.repeat(end - m.index) + out.slice(end);
  }
  return out;
}

const ERROR_NAME = String.raw`(?:e|err|error|exception|ex|failure|snapshot\.error|\w*[Ee]xception\w*|\w*[Ee]rror\w*)`;

export function analyzeFeedbackSource(source, file = 'lib/page.dart') {
  let text = maskComments(source);
  // The mapper definition itself reads error.code/message: blank its
  // body (the one sanctioned door), keep line numbers intact.
  for (const m of text.matchAll(
      /\bString\s+\w*(?:[Ee]rrorMessage|[Ff]riendly\w*)\s*\(/g)) {
    const paramsEnd = spanEnd(text, text.indexOf('(', m.index));
    const brace = text.indexOf('{', paramsEnd);
    if (brace < 0) continue;
    const end = spanEnd(text, brace);
    text = text.slice(0, brace) +
      text.slice(brace, end).replace(/[^\n]/g, ' ') + text.slice(end);
  }
  const failures = [];
  const fail = (kind, idx, detail) =>
    failures.push(`feedback ${kind} ${file}:${lineOf(text, idx)} — ${detail}`);

  // Names bound by catch clauses are error objects whatever they are called.
  const catchNames = new Set();
  for (const m of text.matchAll(/\bcatch\s*\(\s*([A-Za-z_]\w*)/g))
    if (m[1] !== '_') catchNames.add(m[1]);
  const errorVar = (name) =>
    catchNames.has(name) || new RegExp(`^${ERROR_NAME}$`).test(name);

  // --- raw_provider_error -------------------------------------------
  const sinks = /\b(Text|SelectableText|SnackBar|showAppFeedback|showAppError|AppNoticeBar|AlertDialog)\s*\(/g;
  for (const m of text.matchAll(sinks)) {
    const open = text.indexOf('(', m.index);
    const span = stripMapperCalls(text.slice(m.index, spanEnd(text, open)));
    const candidates = [
      ...span.matchAll(new RegExp(
        String.raw`\b([A-Za-z_][\w.]*)\.(?:toString\s*\(\)|message\b|code\b)`, 'g')),
      ...span.matchAll(/\$\{?\s*([A-Za-z_]\w*(?:\.\w+)?)/g),
      ...span.matchAll(/\[(?:firebase_auth|cloud_firestore|firebase_core)\//g),
    ];
    for (const raw of candidates) {
      // '$email' / '${target.email}' interpolation is data, not an error.
      const path = raw[1] ?? '';
      if (raw[0].startsWith('[') || errorVar(path.split('.')[0]) ||
          /\.(?:error|exception)$/.test(path))
        fail('raw_provider_error', m.index,
          `${m[1]} renders raw error (${raw[0].trim()}) — map it with friendlyErrorMessage(...) first`);
    }
  }
  // Assigned to a visible error/message slot instead of rendered inline.
  for (const m of text.matchAll(
      /\b\w*(?:[Ee]rror|[Mm]essage)\w*\s*(?::|=(?!=))\s*([^;\n]*)/g)) {
    const rhs = stripMapperCalls(m[1]);
    if (/^\s*switch\s*\(/.test(rhs)) continue; // code -> copy mapping
    const raw = rhs.match(new RegExp(
      String.raw`\b([A-Za-z_][\w.]*)\.(?:toString\s*\(\)|message\b|code\b)`)) ||
      rhs.match(/['"][^'"]*\b(?:Error|Erro)\s*:[^'"]*\$\{?\s*([A-Za-z_]\w*)/);
    if (raw && (errorVar(raw[1].split('.')[0]) ||
        /\.(?:error|exception)$/.test(raw[1])))
      fail('raw_provider_error', m.index,
        `raw error (${raw[0].trim()}) assigned to a visible error/message slot — map it with friendlyErrorMessage(...) first`);
  }

  // Returned raw from a catch (mutation experiment 2026-12-26: the DOM
  // login bridge returns the string it renders, so `return e.message`
  // reached the user without touching any sink above).
  for (const m of text.matchAll(
      /\breturn\s+([A-Za-z_][\w.]*)\.(?:message|code)\b|\breturn\s+([A-Za-z_]\w*)\.toString\s*\(\s*\)/g)) {
    const path = m[1] ?? m[2] ?? '';
    if (errorVar(path.split('.')[0]) || /\.(?:error|exception)$/.test(path))
      fail('raw_provider_error', m.index,
        `raw error (${m[0].trim()}) returned to a caller that renders it — map it with friendlyErrorMessage(...) first`);
  }

  // --- async_without_feedback ---------------------------------------
  const methods = new Map();
  for (const m of text.matchAll(
      /\b(?:Future(?:<[^;{}()]*>)?|void)\s+([A-Za-z_]\w*)\s*\((?:[^()]|\([^()]*\))*\)\s*(?:async\s*)?\{/g)) {
    const open = text.indexOf('{', m.index + m[0].length - 1);
    const body = text.slice(open, spanEnd(text, open));
    methods.set(m[1], { body, index: m.index });
  }
  const givesFeedback = (body) =>
    /\b(showAppFeedback|showAppError|showSnackBar|hideCurrentSnackBar)\b/.test(body) ||
    /\b\w*(?:[Bb]usy|[Ll]oading|[Ss]aving|[Ss]ubmitting)\w*\s*=\s*true/.test(body) ||
    /\b_\w*[Ee]rror\w*\s*=/.test(body);
  const callsFeedbackHelper = (body, self) =>
    [...methods].some(([name, m]) =>
      name !== self && givesFeedback(m.body) &&
      new RegExp(String.raw`\b${name}\s*\(`).test(body));
  const checkAsyncBody = (body, idx, label) => {
    if (!/\bawait\b/.test(body)) return;
    const hasTry = /\btry\s*\{/.test(body);
    const feedback = givesFeedback(body) || callsFeedbackHelper(body, label);
    const writeAwait = /\bawait\b[^;]*\.(?:add|update|delete|set|commit)\s*\(/.test(body) ||
      /\bawait\b[^;]*\b(?:signIn\w*|createUser\w*|sendPassword\w*|sendEmail\w*|invite\w*|setRole|setStatus|revoke\w*)\s*\(/.test(body);
    if (writeAwait && !hasTry && !callsFeedbackHelper(body, label))
      fail('async_without_feedback', idx,
        `${label} awaits a write with no try/catch — failure is a silent crash, not feedback`);
    else if (!feedback && !/\b(?:showDialog|showModalBottomSheet)\b/.test(body))
      fail('async_without_feedback', idx,
        `${label} awaits work with no loading state and no success/error feedback`);
    else if (hasTry && !feedback && !/\b(?:showDialog|showModalBottomSheet)\b/.test(body))
      fail('async_without_feedback', idx,
        `${label} catches errors but shows the user nothing`);
  };
  const checked = new Set();
  for (const m of text.matchAll(
      /\b(onPressed|onTap|onSelected|onAction|onLongPress)\s*:/g)) {
    // Handler expression: up to the top-level comma / closing paren.
    let i = m.index + m[0].length;
    const start = i;
    while (i < text.length) {
      const c = text[i];
      if ('({['.includes(c)) { i = spanEnd(text, i); continue; }
      if (c === ',' || c === ')') break;
      i++;
    }
    const expr = text.slice(start, i);
    if (/\bawait\b/.test(expr)) checkAsyncBody(expr, m.index, `${m[1]} closure`);
    for (const id of expr.matchAll(/\b([A-Za-z_]\w*)\b/g)) {
      const target = methods.get(id[1]);
      if (target && !checked.has(id[1]) && /\bawait\b/.test(target.body)) {
        checked.add(id[1]);
        checkAsyncBody(target.body, m.index, id[1]);
      }
    }
  }

  // --- unlabeled_control --------------------------------------------
  for (const m of text.matchAll(
      /\b(IconButton|PopupMenuButton(?:<[^>]*>)?|FloatingActionButton)\s*\(/g)) {
    const open = text.indexOf('(', m.index);
    const span = text.slice(m.index, spanEnd(text, open));
    if (!/\b(?:tooltip|semanticLabel)\s*:/.test(span))
      fail('unlabeled_control', m.index,
        `${m[1]} without tooltip: — icon-only controls need a label`);
  }
  for (const m of text.matchAll(/\b(GestureDetector|InkWell)\s*\(/g)) {
    const open = text.indexOf('(', m.index);
    const span = text.slice(m.index, spanEnd(text, open));
    const before = text.slice(Math.max(0, m.index - 300), m.index);
    if (/\bIcon\s*\(/.test(span) && !/\bText\s*\(/.test(span) &&
        !/\bSemantics\s*\([^)]*(?:label|button)\s*:/s.test(before + span))
      fail('unlabeled_control', m.index,
        `${m[1]} wraps only an Icon with no Semantics label`);
    // --- small_tap_target (literal padding + font size) -------------
    const pad = span.match(
      /EdgeInsets\.symmetric\s*\([^)]*vertical\s*:\s*([\d.]+)/) ||
      span.match(/EdgeInsets\.all\s*\(\s*([\d.]+)/);
    const font = span.match(/fontSize\s*:\s*([\d.]+)/);
    const minH = span.match(/minHeight\s*:\s*([\d.]+)/) ||
      span.match(/SizedBox\s*\([^)]*height\s*:\s*([\d.]+)/);
    if (pad && !(minH && Number(minH[1]) >= 48)) {
      const height = 2 * Number(pad[1]) + (font ? Number(font[1]) * 1.2 : 24);
      if (height < 48)
        fail('small_tap_target', m.index,
          `${m[1]} tap height ~${Math.round(height)}dp < 48dp — pad it or set minHeight: 48`);
    }
  }
  for (const m of text.matchAll(
      /\b(?:minimumSize|fixedSize)\s*:\s*(?:const\s+)?Size\s*\(\s*([\d.]+)\s*,\s*([\d.]+)/g))
    if (Number(m[1]) < 48 || Number(m[2]) < 48)
      fail('small_tap_target', m.index,
        `button minimumSize ${m[1]}x${m[2]} under 48dp tap target`);
  for (const m of text.matchAll(
      /BoxConstraints\s*\([^)]*min(?:Width|Height)\s*:\s*([\d.]+)/g))
    if (Number(m[1]) < 48 && /IconButton/.test(text.slice(Math.max(0, m.index - 200), m.index)))
      fail('small_tap_target', m.index,
        `IconButton constraint ${m[1]}dp under 48dp tap target`);

  // --- text_scale_shrunk --------------------------------------------
  for (const m of text.matchAll(/fontSize\s*:\s*([\d.]+)/g))
    if (Number(m[1]) < 12)
      fail('text_scale_shrunk', m.index,
        `fontSize ${m[1]} below the 12sp floor`);
  for (const m of text.matchAll(
      /(?:textScaleFactor\s*:\s*|TextScaler\.linear\s*\(\s*)([\d.]+)/g))
    if (Number(m[1]) < 1)
      fail('text_scale_shrunk', m.index,
        `text scale ${m[1]} shrinks the user's chosen text size`);

  return failures;
}

export function checkFeedbackGate(root) {
  const failures = [];
  for (const p of walk(join(root, 'lib'))) {
    const rel = relative(root, p).split(sep).join('/');
    failures.push(...analyzeFeedbackSource(readFileSync(p, 'utf8'), rel));
  }
  // DOM login surface (mutation experiment 2026-12-26): web sign-in is
  // a real DOM form, so its JS error path is user-visible too —
  // showError(e.message) renders the raw provider error exactly like
  // the Dart sink. Scan web/index.html for raw error rendering.
  const indexHtml = join(root, 'web/index.html');
  if (existsSync(indexHtml)) {
    const html = readFileSync(indexHtml, 'utf8');
    for (const m of html.matchAll(
        /\bshowError\s*\(\s*([A-Za-z_$][\w$]*)\.(?:message|code)\b|\.textContent\s*=\s*([A-Za-z_$][\w$]*)\.(?:message|code)\b/g))
      failures.push(
        `feedback raw_provider_error web/index.html:${lineOf(html, m.index)} — DOM login renders raw error (${m[0].trim()}); show objective copy, never the provider message`);
  }
  return failures;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--root');
  const root = i >= 0 ? process.argv[i + 1] : process.cwd();
  const failures = checkFeedbackGate(root);
  if (failures.length) {
    console.error(`Feedback gate: FAIL (${failures.length})`);
    for (const f of failures) console.error(`  ✗ ${f}`);
    process.exit(1);
  }
  console.log('Feedback gate: PASS');
}
