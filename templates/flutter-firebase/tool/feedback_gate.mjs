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
//   Mutation round 2 (2026-12-26, copy/UX mobile): a primary FAB with
//   onPressed: null, a notice cap raised 72->720dp, snackbar stacking
//   (hideCurrentSnackBar deleted), a 600s non-dismissible snackbar,
//   and bottom navigation guarded by if (false) all survived — the
//   feedback components existed; their budgets were never checked.
//   silent_catch — a catch in a UI file (BuildContext/build present)
//     that shows the user nothing (debugPrint only, empty, or a bare
//     return): a success snackbar does not cover the failure path.
//     Service files with no UI surface (analytics) are exempt: their
//     failure must not interrupt the user. Rethrow / mapped return /
//     error-field assignment / feedback call all satisfy it.
//   destructive_without_confirm — an awaited .delete()/.deleteUser()
//     in a handler-reachable method with neither a confirm dialog in
//     the same method nor an Undo action on the feedback. (D won the
//     feedback item partly on confirm-on-delete.)
//   form_in_dialog — data entry inside a dialog or modal sheet:
//     Form / text / search / dropdown / checkbox / radio / switch /
//     slider / segmented / choice-chip controls in an AlertDialog,
//     SimpleDialog, CupertinoAlertDialog, Dialog, or a
//     showDialog/showGeneralDialog/showCupertinoDialog/
//     showAdaptiveDialog/showModalBottomSheet builder (same-file
//     custom widget, helper method, and variable content resolved).
//     A form is a mobile-first screen/page — keyboard, labels,
//     inline errors, thumb-reachable submit need a full surface;
//     a dialog only confirms a blocking/irreversible decision (or
//     shows the information that decision needs), never collects
//     data, not even one field. Confirmation/info dialogs and
//     forms on a Scaffold page pass.
//   truncated_label — a tab/segmented/nav/chip label or AppBar title
//     that can break a word or ellipsize with no accessible full text:
//     explicit softWrap/maxLines>1 in a fixed-width label slot, or
//     TextOverflow.ellipsis / a long literal label with no Semantics
//     label or tooltip alternative in the same subtree. Selected tab
//     breaking a word and truncated titles shipped while no gate
//     looked at label fit at 390px.
//   error_offscreen — a form validation failure or inline error state
//     set in a scrollable page with no Scrollable.ensureVisible /
//     scroll-to-error and no transient feedback: the error renders
//     where the user is not looking.
//   async_without_loading — a handler awaiting a write/action with
//     feedback only after completion: no busy/loading state set
//     before the await (snackbar-after does not stop double-submit
//     or tell the user anything while it runs).
//   duplicate_navigation — a tap handler opening a route/dialog with
//     no re-entry guard: double-tap pushes the screen twice, stacks
//     dialogs, or re-pushes the route already on top. Guard shapes:
//     openOnce(...) helper, busy/opening flag checked or disabling
//     the control, ModalRoute.isCurrent check, debounce/throttle.
//   placeholder_as_value / placeholder_without_label — a hint that
//     reads as real data (email/phone/date/name/amount with no
//     example marker), a controller/initialValue prefilled with
//     example text indistinguishable from entered data, or a hint
//     doing the label's job (vanishes on typing, field becomes
//     anonymous). Honest shapes: persistent labelText + example
//     hint marked Ex./e.g./example domain, format pattern hint
//     (DD/MM/YYYY), search hint naming the action.
//   post_success_dead_end — completeness declares a natural next
//     action after a write (cell.postSuccess.nextAction), but the
//     success path navigates to home/list/root (or delays behind a
//     timer/intermediate screen) instead of landing directly on that
//     next action. Register -> home -> wait -> next step shipped
//     because trajectory evidence stopped at boot/auth and static
//     states; the seconds after the primary action were unjudged.
//   collection_without_loading — a Stream/FutureBuilder rendering a
//     list/collection with no waiting branch (ConnectionState,
//     hasData, skeleton): loading renders as empty, then items pop
//     in. Empty is a state, not a loading indicator.
//   voice_without_dictation — a mic/voice control that only toggles
//     recording/listening state with no transcription path into an
//     editable text field (and no voice-note send path): the mic
//     stops, nothing was dictated.
//   prefilled_unneeded_value — a field prefilled from a known name
//     (displayName/fullName/name) or a bare person-name literal the
//     user never asked to confirm: known data is shown, not re-asked
//     as an editable value. Editing an existing record's own field
//     (widget.initial*, existing.*) passes.
//   feedback_kind_mismatch / feedback_kind_ignored — success copy
//     rendered with error kind/styling or error copy with success
//     kind; and the showAppFeedback definition ignoring `kind`
//     visually (same snackbar for success and error).
//   low_contrast_text — TextStyle color faded below 0.6 alpha, or a
//     literal light-grey Color as text color (unknown background:
//     scheme colors are the sanctioned door, literal greys are not).
//   theme_targets — root check: lib/shell/app_theme.dart must pin
//     48dp minimums for every button family a builder reaches for
//     (filled/elevated/outlined/text/icon/segmented), chip padding
//     reaching ~48dp (the nav-pill shape), and padded tap targets
//     for checkbox/radio/switch. Material defaults for text buttons,
//     segmented buttons and chips are 32-40dp: theme, not prose,
//     is what makes every generated screen pass targets_contrast.
//   Also: raw errors laundered through any local/field assignment
//   (final msg = e.message; _status = '$e') and returned string
//   interpolation (return 'Failed: $e') are raw_provider_error;
//   visualDensity.compact, shrinkWrap tap targets and a <48dp
//   SizedBox squeezing a button/chip are small_tap_target; a write
//   awaited through a same-file delegate still needs try/catch.
//
// Honest heuristic limits (declared, not hidden): same-file analysis
// only — a handler tear-off to another file, a service method, a
// callback parameter, or a form widget imported from another file
// and placed in a dialog is unknown and skipped (the Judge walks
// the live UI for what this cannot see); double-submit disabling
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

export function analyzeFeedbackSource(source, file = 'lib/page.dart', options = {}) {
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

  // Laundered through a local/field with a neutral name: the sink
  // then renders a clean-looking variable. Any assignment whose RHS
  // (mapper stripped) is a raw error member or interpolates an error
  // variable fails, except branching shapes (==/!=/is/switch) and a
  // *code* slot, which exists to be branched on, not rendered (the
  // sink rules still catch rendering it).
  for (const m of text.matchAll(
      /\b([A-Za-z_]\w*)\s*(?::|=(?!=))\s*([^;\n]*)/g)) {
    if (/code/i.test(m[1])) continue;
    const rhs = stripMapperCalls(m[2]);
    if (/^\s*switch\s*\(|==|!=|\bis\b/.test(rhs)) continue;
    const raw = rhs.match(new RegExp(
      String.raw`\b([A-Za-z_][\w.]*)\.(?:toString\s*\(\)|message\b)`)) ||
      rhs.match(/['"][^'"]*\$\{?\s*([A-Za-z_]\w*(?:\.\w+)?)/);
    if (raw && (errorVar(raw[1].split('.')[0]) ||
        /\.(?:error|exception)$/.test(raw[1])))
      fail('raw_provider_error', m.index,
        `raw error (${raw[0].trim()}) assigned to ${m[1]} — map it with friendlyErrorMessage(...) first`);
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
  for (const m of text.matchAll(
      /\breturn\s+['"][^'"\n]*\$\{?\s*([A-Za-z_]\w*(?:\.\w+)?)/g)) {
    const path = m[1] ?? '';
    if (errorVar(path.split('.')[0]) || /\.(?:error|exception)$/.test(path))
      fail('raw_provider_error', m.index,
        `raw error interpolated into a returned string — map it with friendlyErrorMessage(...) first`);
  }

  // --- form_in_dialog -------------------------------------------------
  // Strings masked (length preserved): 'TextField(' inside a string
  // or comment is copy, not a control.
  const code = (() => {
    const out = text.split('');
    let i = 0;
    while (i < text.length) {
      const c = text[i];
      if (c === "'" || c === '"') {
        const triple = text.startsWith(c.repeat(3), i);
        const start = i;
        i += triple ? 3 : 1;
        while (i < text.length) {
          if (triple && text.startsWith(c.repeat(3), i)) { i += 3; break; }
          if (!triple && text[i] === '\\') { i += 2; continue; }
          if (!triple && (text[i] === c || text[i] === '\n')) { i++; break; }
          i++;
        }
        for (let j = start; j < i; j++) if (out[j] !== '\n') out[j] = ' ';
        continue;
      }
      i++;
    }
    return out.join('');
  })();
  const INPUT_RE = /\b(Form|FormField|TextField|TextFormField|CupertinoTextField|CupertinoSearchTextField|EditableText|SearchBar|SearchAnchor|Autocomplete|DropdownButton|DropdownButtonFormField|DropdownMenu|Checkbox|CheckboxListTile|Radio|RadioListTile|Switch|SwitchListTile|Slider|RangeSlider|SegmentedButton|ChoiceChip|FilterChip|InputChip)\s*(?:<[^()]*>)?\s*\(/g;
  const DIALOG_WIDGETS = ['AlertDialog', 'SimpleDialog',
    'CupertinoAlertDialog', 'Dialog', 'DraggableScrollableSheet'];
  // Value of a depth-1 named argument inside a constructor span, as
  // {start, end} offsets into `code`; null when absent. Actions are
  // excluded by scanning content/child/children only, so a confirm
  // dialog whose action pushes a form page still passes.
  const argValue = (spanStart, spanEnd, name) => {
    let depth = 0;
    for (let i = spanStart; i < spanEnd; i++) {
      const c = code[i];
      if ('({['.includes(c)) { depth++; continue; }
      if (')}]'.includes(c)) { depth--; continue; }
      if (depth !== 1) continue;
      const m = code.slice(i, spanEnd).match(
        new RegExp(`^${name}\\s*:`));
      if (!m || (i > spanStart && /[\w$]/.test(code[i - 1]))) continue;
      const start = i + m[0].length;
      let d = 0;
      for (let j = start; j < spanEnd; j++) {
        const ch = code[j];
        if ('({['.includes(ch)) d++;
        else if (')}]'.includes(ch)) { if (d === 0) return { start, end: j }; d--; }
        else if (ch === ',' && d === 0) return { start, end: j };
      }
      return { start, end: spanEnd };
    }
    return null;
  };
  // Same-file definition body for an identifier used as dialog
  // content: widget class, helper method/function, or variable.
  // Cross-file/imported widgets stay unknown (declared limit).
  const definitionSpan = (name) => {
    const cls = new RegExp(
      String.raw`\bclass\s+${name}\b[^{]*\{`).exec(code);
    if (cls) {
      const open = code.indexOf('{', cls.index);
      return { start: open, end: spanEnd(code, open) };
    }
    const fn = new RegExp(
      String.raw`\b${name}\s*\((?:[^()]|\([^()]*\))*\)\s*(?:async\s*)?(\{|=>)`).exec(code);
    if (fn && !/^\s*(?:if|for|while|switch|return)\b/.test(fn[0])) {
      const at = fn.index + fn[0].length - fn[1].length;
      if (fn[1] === '{') return { start: at, end: spanEnd(code, at) };
      let d = 0;
      for (let j = at + 2; j < code.length; j++) {
        if ('({['.includes(code[j])) d++;
        else if (')}]'.includes(code[j])) { if (d === 0) return { start: at, end: j }; d--; }
        else if (code[j] === ';' && d === 0) return { start: at, end: j };
      }
      return { start: at, end: code.length };
    }
    const variable = new RegExp(
      String.raw`\b(?:final|var|late|const)\s+(?:[\w<>?, ]+\s+)?${name}\s*=(?!=)`).exec(code);
    if (variable) {
      const start = variable.index + variable[0].length;
      let d = 0;
      for (let j = start; j < code.length; j++) {
        if ('({['.includes(code[j])) d++;
        else if (')}]'.includes(code[j])) { if (d === 0) return { start, end: j }; d--; }
        else if (code[j] === ';' && d === 0) return { start, end: j };
      }
      return { start, end: code.length };
    }
    return null;
  };
  // Input controls in a region, following same-file references
  // (custom field widget, helper, variable) two levels deep. A
  // resolved definition that itself builds a dialog is left to the
  // dialog-widget scan, so one defect reports once.
  const inputsIn = (start, end, depth = 0, seen = new Set()) => {
    const region = code.slice(start, end);
    const found = [...region.matchAll(INPUT_RE)]
      .map((m) => ({ name: m[1], index: start + m.index }));
    if (depth >= 2) return found;
    for (const m of region.matchAll(/\b([A-Za-z_]\w*)\b/g)) {
      const name = m[1];
      if (seen.has(name) || DIALOG_WIDGETS.includes(name)) continue;
      seen.add(name);
      const def = definitionSpan(name);
      // Imported form widget: body invisible same-file, but a
      // *Form/*FormField widget placed in a dialog names itself.
      if (!def && depth === 0 && /(?:Form|FormFields?)$/.test(name) &&
          !/^(?:Form|FormField|TextFormField|DropdownButtonFormField)$/.test(name) &&
          new RegExp(String.raw`\b${name}\s*\(`).test(region))
        found.push({ name, index: start + region.indexOf(name) });
      if (!def || (def.start >= start && def.end <= end)) continue;
      const body = code.slice(def.start, def.end);
      // A definition that opens a dialog is a result/action, not
      // dialog content; that inner dialog is scanned on its own.
      if (/\b(?:showDialog|showAdaptiveDialog|showGeneralDialog|showCupertinoDialog|showModalBottomSheet|showBottomSheet|showCupertinoModalPopup)\s*(?:<[^()]*>)?\s*\(/.test(body))
        continue;
      if (new RegExp(String.raw`\b(?:${DIALOG_WIDGETS.join('|')})\s*\(`).test(body) &&
          depth === 0 && /^[A-Z]/.test(name)) continue;
      found.push(...inputsIn(def.start, def.end, depth + 1, seen));
    }
    return found;
  };
  const reportedInputs = new Set();
  const checkDialogSurface = (surface, at, start, end) => {
    const inputs = inputsIn(start, end)
      .filter((x) => !reportedInputs.has(x.index));
    if (!inputs.length) return;
    for (const x of inputs) reportedInputs.add(x.index);
    fail('form_in_dialog', at,
      `${surface} collects data (${inputs.length} input control` +
      `${inputs.length > 1 ? 's' : ''}, first ${inputs[0].name}) — a form ` +
      'is a mobile-first screen/page, never a dialog or modal sheet; ' +
      'dialogs only confirm a blocking/irreversible decision');
  };
  for (const m of code.matchAll(
      /\b(AlertDialog|SimpleDialog|CupertinoAlertDialog|Dialog|DraggableScrollableSheet)(?:\.\w+)?\s*\(/g)) {
    const open = code.indexOf('(', m.index);
    const end = spanEnd(code, open);
    const region = argValue(open, end, 'content') ??
      argValue(open, end, 'child') ??
      argValue(open, end, 'children') ?? { start: m.index, end };
    checkDialogSurface(m[1], m.index, region.start, region.end);
  }
  for (const m of code.matchAll(
      /\b(showDialog|showAdaptiveDialog|showGeneralDialog|showCupertinoDialog|showModalBottomSheet|showBottomSheet|showCupertinoModalPopup)\s*(?:<[^()]*>)?\s*\(/g)) {
    const open = code.indexOf('(', m.index);
    const end = spanEnd(code, open);
    const builder = argValue(open, end, 'builder') ??
      argValue(open, end, 'pageBuilder');
    if (!builder) continue;
    const region = code.slice(builder.start, builder.end);
    // Builder tear-off (builder: _buildSheet): resolve the method.
    const tearOff = region.trim().match(/^([A-Za-z_]\w*)$/);
    if (tearOff) {
      const def = definitionSpan(tearOff[1]);
      if (def) checkDialogSurface(m[1], m.index, def.start, def.end);
      continue;
    }
    // Builder returning a dialog widget: the widget scan above owns
    // it (content only, actions excluded).
    const root = region.match(/(?:=>|\breturn)\s*(?:const\s+)?([A-Za-z_]\w*)\s*(?:<[^()]*>)?\s*\(/);
    if (root && DIALOG_WIDGETS.includes(root[1])) continue;
    checkDialogSurface(m[1], m.index, builder.start, builder.end);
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
    const directWrite = /\bawait\b[^;]*\.(?:add|update|delete|set|commit)\s*\(/.test(body) ||
      /\bawait\b[^;]*\b(?:signIn\w*|createUser\w*|sendPassword\w*|sendEmail\w*|invite\w*|setRole|setStatus|revoke\w*)\s*\(/.test(body);
    // A write one same-file hop away is still this handler's failure
    // path: await _persist() where _persist awaits ref.set(...) with
    // no try/catch here crashes exactly like the direct shape.
    const delegateWrite = [...methods].some(([name, mm]) =>
      name !== label &&
      new RegExp(String.raw`\bawait\b[^;]*\b${name}\s*\(`).test(body) &&
      /\bawait\b[^;]*\.(?:add|update|delete|set|commit)\s*\(/.test(mm.body));
    const writeAwait = directWrite || delegateWrite;
    if (/\bawait\b[^;]*\.(?:delete|deleteUser)\s*\(/.test(body) &&
        !/\b(?:showDialog|showModalBottomSheet)\b/.test(body) &&
        !/actionLabel\s*:\s*['"]Undo['"]/.test(body))
      fail('destructive_without_confirm', idx,
        `${label} deletes with no confirm dialog and no Undo — confirm first or offer undo`);
    const busyBeforeAwait = /\b\w*(?:[Bb]usy|[Ll]oading|[Ss]aving|[Ss]ubmitting|[Pp]ending)\w*\s*=\s*true/.test(
      body.slice(0, Math.max(0, body.search(/\bawait\b[^;]*(?:\.(?:add|update|delete|set|commit)\s*\(|\b(?:signIn\w*|createUser\w*|sendPassword\w*|sendEmail\w*|invite\w*|setRole|setStatus|revoke\w*)\s*\()/)))) ||
      [...methods].some(([name, mm]) => name !== label &&
        new RegExp(String.raw`\b${name}\s*\(`).test(body) &&
        /\b\w*(?:[Bb]usy|[Ll]oading|[Ss]aving|[Ss]ubmitting)\w*\s*=\s*true/.test(mm.body));
    if (writeAwait && !busyBeforeAwait)
      fail('async_without_loading', idx,
        `${label} awaits a write/action with no busy/loading state set before the await — button shows nothing and double-submit is open`);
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


  // --- duplicate_navigation / placeholder semantics -------------------
  // Owner escape 2026-12-28 (second UX verdict, same day as the state
  // captures): state evidence proved selected/error/loading/success
  // but never the trajectory — a double-tap opened the screen twice —
  // and never field semantics — a placeholder read as a real value,
  // neither label nor data. Both are detail the UX agent must look at.
  const NAV_OPEN = /\b(?:Navigator\.(?:push|pushNamed|pushReplacement|pushReplacementNamed|restorablePush\w*)|showDialog|showGeneralDialog|showCupertinoDialog|showAdaptiveDialog|showModalBottomSheet|showCupertinoModalPopup|context\.(?:push|pushNamed|go|goNamed))\s*(?:<[^;(){}]*>)?\s*\(/g;
  const navGuarded = (expr, body) =>
    /\bopenOnce\s*\(/.test(body) ||
    /\?\s*null\s*:/.test(expr) && /\b\w*(?:[Bb]usy|[Oo]pening|[Nn]avigating|[Ll]oading|[Pp]ending)\w*\b/.test(expr) ||
    /if\s*\([^)]*\b\w*(?:[Bb]usy|[Oo]pening|[Nn]avigating|[Ll]oading|[Pp]ending)\w*\b[^)]*\)\s*(?:return|\{[^}]*return)/.test(body) ||
    /ModalRoute\.of\([^)]*\)\??\.isCurrent/.test(body) ||
    /\b(?:debounce|throttle)\w*\s*\(/i.test(body);
  const navChecked = new Set();
  for (const m of text.matchAll(
      /\b(onPressed|onTap|onSelected|onAction|onLongPress)\s*:/g)) {
    let i = m.index + m[0].length;
    const start = i;
    while (i < text.length) {
      const c = text[i];
      if ('({['.includes(c)) { i = spanEnd(text, i); continue; }
      if (c === ',' || c === ')') break;
      i++;
    }
    const expr = text.slice(start, i);
    const bodies = [{ body: expr, label: `${m[1]} closure` }];
    for (const id of expr.matchAll(/\b([A-Za-z_]\w*)\b/g)) {
      const target = methods.get(id[1]);
      if (target && !navChecked.has(id[1])) {
        navChecked.add(id[1]);
        bodies.push({ body: target.body, label: id[1] });
      }
    }
    for (const { body, label } of bodies) {
      // Blank openOnce(...) spans: navigation inside the guard helper
      // is the sanctioned shape, not an unguarded open.
      let scrubbed = body;
      for (const om of [...body.matchAll(/\bopenOnce\s*(?:<[^;(){}]*>)?\s*\(/g)]) {
        const open = body.indexOf('(', om.index);
        const end = spanEnd(body, open);
        scrubbed = scrubbed.slice(0, om.index) +
          ' '.repeat(end - om.index) + scrubbed.slice(end);
      }
      if (NAV_OPEN.test(scrubbed) && !navGuarded(expr, body))
        fail('duplicate_navigation', m.index,
          `${label} opens a route/dialog with no re-entry guard — double-tap opens it twice; wrap in openOnce, disable while opening, or check ModalRoute.isCurrent`);
      NAV_OPEN.lastIndex = 0;
    }
  }
  // Placeholder semantics: hint is not a label and not a value.
  const EXAMPLE_MARKER = /^(?:ex\.?|e\.g\.?|example|exemplo)\b|@example\.|example\.com/i;
  const FORMAT_PATTERN = /^[A-Z0-9][A-Z0-9 ./:_-]*$/;
  const looksLikeValue = (hint) =>
    /[\w.+-]+@[\w-]+\.[\w.]+/.test(hint) ||            // email
    /\+?\d[\d\s().-]{7,}\d/.test(hint) ||              // phone/date/amount digits
    /[$€£R]\s?\d/.test(hint) ||                        // money
    /^[A-ZÀ-Þ][a-zà-ÿ]+(?:\s+[A-ZÀ-Þ][a-zà-ÿ]+)+$/.test(hint); // person name
  for (const m of text.matchAll(/\bhintText\s*:\s*'([^']*)'|\bhintText\s*:\s*"([^"]*)"/g)) {
    const hint = (m[1] ?? m[2] ?? '').trim();
    if (!hint) continue;
    // Decoration window: the enclosing InputDecoration(...) if any.
    const decoAt = text.lastIndexOf('InputDecoration', m.index);
    const deco = decoAt >= 0 && m.index - decoAt < 400
      ? text.slice(decoAt, spanEnd(text, text.indexOf('(', decoAt))) : '';
    const label = deco.match(/\blabelText\s*:\s*'([^']*)'/)?.[1];
    if (label && label.trim().toLowerCase() === hint.toLowerCase())
      fail('placeholder_as_value', m.index,
        `hintText "${hint}" duplicates the label — placeholder is neither label nor example; drop it or show a marked example`);
    else if (looksLikeValue(hint) && !EXAMPLE_MARKER.test(hint) &&
        !FORMAT_PATTERN.test(hint))
      fail('placeholder_as_value', m.index,
        `hintText "${hint}" reads as real data with no example marker — mark it (Ex.: ...) or use a format pattern, never fake a value`);
    else if (!label && !/^(?:search|filter|buscar|filtrar)\b/i.test(hint) &&
        deco)
      fail('placeholder_without_label', m.index,
        `hintText "${hint}" with no labelText — the hint vanishes on typing and the field becomes anonymous; label persists, hint only exemplifies`);
  }
  for (const m of text.matchAll(
      /\bTextEditingController\s*\(\s*text\s*:\s*'([^']+)'|\binitialValue\s*:\s*'([^']+)'/g)) {
    const value = (m[1] ?? m[2] ?? '').trim();
    if (value && (looksLikeValue(value) || EXAMPLE_MARKER.test(value)))
      fail('placeholder_as_value', m.index,
        `field prefilled with "${value}" — example text in the value is indistinguishable from entered data; empty value + label + marked example hint`);
  }

  // --- post-action trajectory --------------------------------------
  // Owner escape 2026-12-31: after registering an item the app
  // returned to an intermediate home, the list appeared late with no
  // loading state, and only then came the next action that should
  // have been direct; a mic only stopped without dictating; a field
  // was prefilled with an unneeded name. Temporal evidence covered
  // boot/auth, state captures covered static states — the trajectory
  // after the primary action was nobody's job.
  const nextActions = (options.nextActions ?? [])
    .map((n) => String(n).toLowerCase()).filter(Boolean);
  if (nextActions.length) {
    const tokenHit = (span) => nextActions.some((n) =>
      span.toLowerCase().includes(n) ||
      span.toLowerCase().includes(n.replace(/[^a-z0-9]+/g, '')));
    for (const [name, m] of methods) {
      const body = m.body;
      const writeAt = body.search(/\bawait\b[^;]*(?:\.(?:add|update|set|commit)\s*\(|\b(?:save|register|create|submit|record)\w*\s*\()/);
      if (writeAt < 0) continue;
      const after = body.slice(writeAt);
      const homeNav = after.match(
        /\bNavigator\.(?:pop|popUntil)\s*\(|\b(?:Navigator\.(?:push|pushNamed|pushReplacement|pushReplacementNamed)|context\.(?:push|pushNamed|go|goNamed))\s*(?:<[^;(){}]*>)?\s*\([^)]*['"]\/(?:home|list|index)?['"]/);
      const directNext = [...after.matchAll(
        /\b(?:Navigator\.(?:push|pushNamed|pushReplacement|pushReplacementNamed)|context\.(?:push|pushNamed|go|goNamed)|openOnce)\s*(?:<[^;(){}]*>)?\s*\(([^;]*)/g)]
        .some((x) => tokenHit(x[1])) ||
        /\bactionLabel\s*:\s*['"][^'"]*['"]/.test(after) && tokenHit(after);
      const delayedNext = /\b(?:Future\.delayed|Timer)\s*\(/.test(after) &&
        [...after.matchAll(/\b(?:Navigator\.\w+|context\.\w+)\s*(?:<[^;(){}]*>)?\s*\(([^;]*)/g)]
          .some((x) => tokenHit(x[1]));
      if ((homeNav && !directNext) || delayedNext)
        fail('post_success_dead_end', m.index,
          `${name} succeeds then ${delayedNext && !homeNav ? 'delays' : 'navigates to home/list'} instead of landing directly on the declared next action (${nextActions.join(', ')}) — no intermediate dead screen between the primary action and its natural next step`);
    }
  }
  // Collection rendered with no waiting branch: loading looks empty.
  for (const m of code.matchAll(/\b(StreamBuilder|FutureBuilder)\s*(?:<[^;(){}]*>)?\s*\(/g)) {
    const open = code.indexOf('(', m.index);
    const span = code.slice(m.index, spanEnd(code, open));
    const rendersCollection = /\b(?:ListView|GridView|CustomScrollView|SliverList)\b/.test(span) ||
      /\.docs\b/.test(span) || /snapshot\.data/.test(span);
    const waitingBranch = /ConnectionState\.waiting|!snapshot\.hasData|snapshot\.hasData\s*\?|LoadingSkeleton|CircularProgressIndicator|LinearProgressIndicator|[Ss]keleton|[Ss]himmer/.test(span);
    if (rendersCollection && !waitingBranch)
      fail('collection_without_loading', m.index,
        `${m[1]} renders a collection with no waiting/loading branch — loading must show skeleton/loading in final layout, never an empty list that fills late`);
  }
  if (/\b(?:snapshot\.data|data)\??\.docs\s*\?\?\s*(?:const\s*)?\[\]/.test(code) &&
      !/ConnectionState\.waiting|LoadingSkeleton|[Ss]keleton/.test(code))
    fail('collection_without_loading',
      code.search(/\.docs\s*\?\?\s*(?:const\s*)?\[\]/),
      'collection defaults to [] while loading with no skeleton — empty is not loading');
  // Mic that only toggles state: no dictation into editable text and
  // no voice-note send path.
  const micAt = text.search(/\bIcons\.mic(?:_none|_off)?\b|\bSpeechToText\b|\bspeech_to_text\b|\bstartListening\b/);
  if (micAt >= 0) {
    const dictates = /(?:recognizedWords|transcript|dictat\w*)/i.test(text) &&
      /\b\w+\.text\s*=/.test(text);
    const voiceNote = /\b(?:send|upload)\w*(?:Audio|Voice|Recording)\w*\s*\(/i.test(text);
    if (!dictates && !voiceNote)
      fail('voice_without_dictation', micAt,
        'microphone/voice control with no transcription path into an editable field (and no voice-note send) — a mic that only starts/stops dictates nothing');
  }
  // Prefilled known name: shown data re-asked as an editable value.
  for (const m of text.matchAll(
      /\bTextEditingController\s*\(\s*text\s*:\s*([^,)]+)|\binitialValue\s*:\s*([^,)]+)/g)) {
    const expr = (m[1] ?? m[2] ?? '').trim();
    if (/^(?:widget\.initial|existing\.|initial\w*$)/.test(expr)) continue;
    if (/\.(?:displayName|fullName|name)\s*$/.test(expr) ||
        /^['"][A-ZÀ-Þ][a-zà-ÿ]+['"]$/.test(expr))
      fail('prefilled_unneeded_value', m.index,
        `field prefilled with ${expr} — a known name the user does not need to confirm/edit is shown as data, not prefilled as a value; start empty or edit the record's own field`);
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

  // --- mutation round 2: visible-but-refused / budget shapes -------
  // Literal onPressed: null on a primary button/FAB: visible action
  // that refuses everyone. Busy-guards (onPressed: _busy ? null : fn)
  // are a state, not a dead control, and pass.
  for (const m of text.matchAll(
      /\b(FloatingActionButton(?:\.extended)?|FilledButton(?:\.icon)?|ElevatedButton(?:\.icon)?)\s*\(/g)) {
    const open = text.indexOf('(', m.index);
    const span = text.slice(m.index, spanEnd(text, open));
    if (/\bonPressed\s*:\s*null\b/.test(span))
      fail('visible_action_refused', m.index,
        `${m[1]} with onPressed: null — primary action visible but refused for every role`);
  }
  // Dead navigation: if (false) in front of the mobile nav / FAB.
  for (const m of text.matchAll(
      /\bif\s*\(\s*false\s*\)\s*(?:const\s+)?(NavigationBar|NavigationRail|FloatingActionButton)\b/g))
    fail('primary_action_missing', m.index,
      `${m[1]} guarded by if (false) — navigation/primary action compiled out`);
  // Notice budget: standing notice capped at 72dp (docs/ux-system.md).
  if (/NoticeBar/.test(text))
    for (const m of text.matchAll(/maxHeight\s*:\s*([\d.]+)/g))
      if (Number(m[1]) > 72)
        fail('feedback_system', m.index,
          `notice maxHeight ${m[1]}dp over the 72dp cap — standing notices cannot dominate the first viewport`);
  // Snackbar contract in the file that defines showAppFeedback:
  // replace never stack, auto-dismiss in seconds, always dismissible.
  if (/void\s+showAppFeedback\s*\(/.test(text)) {
    if (/showSnackBar\s*\(/.test(text) &&
        !/hideCurrentSnackBar|removeCurrentSnackBar/.test(text))
      fail('feedback_system', text.search(/showSnackBar/),
        'showAppFeedback never hides the current snackbar — transient messages stack into a queue wall');
    for (const m of text.matchAll(/Duration\s*\(\s*seconds\s*:\s*(\d+)\s*\)/g))
      if (Number(m[1]) > 10)
        fail('feedback_system', m.index,
          `snackbar duration ${m[1]}s — transient feedback auto-dismisses in seconds, never minutes`);
    if (/showCloseIcon\s*:\s*false/.test(text))
      fail('feedback_system', text.search(/showCloseIcon/),
        'snackbar showCloseIcon: false — transient feedback must be dismissible');
  }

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

  // --- silent_catch -------------------------------------------------
  const isUiFile = /\bBuildContext\b|\bWidget\s+build\s*\(|\bshowAppFeedback\b|\bSnackBar\b/.test(text);
  if (isUiFile) {
    for (const m of text.matchAll(/\bcatch\s*\([^)]*\)\s*\{/g)) {
      const open = text.indexOf('{', m.index + m[0].length - 1);
      const body = text.slice(open, spanEnd(text, open));
      const speaks = /\b(showAppFeedback|showAppError|showSnackBar)\b/.test(body) ||
        /\b_\w*(?:[Ee]rror|[Mm]essage|[Ss]tatus)\w*\s*=/.test(body) ||
        /\brethrow\b/.test(body) ||
        /\breturn\b[^;]*(?:friendlyErrorMessage|ErrorMessage|showApp)/.test(body) ||
        /\breturn\s+['"]/.test(body);
      if (!speaks)
        fail('silent_catch', m.index,
          'catch shows the user nothing — map the error to feedback (showAppError) or rethrow');
    }
  }

  // --- low_contrast_text ---------------------------------------------
  for (const m of text.matchAll(
      /TextStyle\s*\((?:[^()]|\([^()]*\))*\)/g)) {
    const alpha = m[0].match(
      /\.with(?:Opacity|Values)\s*\(\s*(?:alpha\s*:\s*)?([\d.]+)/);
    if (alpha && Number(alpha[1]) < 0.6)
      fail('low_contrast_text', m.index,
        `text color alpha ${alpha[1]} fades copy below readable contrast — use a scheme color`);
    const lit = m[0].match(/color\s*:\s*(?:const\s+)?Color\s*\(\s*0x([0-9A-Fa-f]{8})/);
    if (lit) {
      const n = parseInt(lit[1], 16);
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      const grey = Math.max(r, g, b) - Math.min(r, g, b) <= 16;
      if (grey && Math.min(r, g, b) > 0x8a)
        fail('low_contrast_text', m.index,
          `literal light-grey text color 0x${lit[1]} — use scheme.onSurface/onSurfaceVariant`);
    }
  }

  // --- small_tap_target: density / shrinkWrap / squeezed button -----
  for (const m of text.matchAll(/visualDensity\s*:\s*VisualDensity\.compact/g))
    fail('small_tap_target', m.index,
      'visualDensity.compact shrinks every tap target under 48dp');
  for (const m of text.matchAll(/MaterialTapTargetSize\.shrinkWrap/g))
    fail('small_tap_target', m.index,
      'MaterialTapTargetSize.shrinkWrap drops the 48dp tap target');
  for (const m of text.matchAll(/\bSizedBox\s*\(/g)) {
    const open = text.indexOf('(', m.index);
    const span = text.slice(m.index, spanEnd(text, open));
    const h = span.match(/height\s*:\s*([\d.]+)/);
    if (h && Number(h[1]) < 48 &&
        /\b(?:FilledButton|ElevatedButton|OutlinedButton|TextButton|IconButton|ChoiceChip|FilterChip|InputChip|ActionChip|SegmentedButton)\b/.test(span))
      fail('small_tap_target', m.index,
        `SizedBox height ${h[1]} squeezes a control under the 48dp tap target`);
  }


  // --- truncated_label / title -------------------------------------
  // Fixed-width label slots: Tab, NavigationDestination, ButtonSegment,
  // chips, AppBar title. Word-breaking (softWrap with maxLines>1 or no
  // maxLines in a tab) and silent ellipsis without an accessible full
  // text are the shipped shapes.
  const labelSlots = [
    ...text.matchAll(/\b(Tab|NavigationDestination|ButtonSegment(?:<[^>]*>)?|ChoiceChip|FilterChip|InputChip|ActionChip)\s*\(/g),
  ];
  for (const m of labelSlots) {
    const open = text.indexOf('(', m.index);
    const span = text.slice(m.index, spanEnd(text, open));
    const hasAlt = /\b(?:Semantics|semanticsLabel|tooltip)\b/.test(span);
    const literal = span.match(/\b(?:text|label)\s*:\s*(?:const\s+)?(?:Text\s*\(\s*)?['"]([^'"]+)['"]/);
    const breaksWord = /softWrap\s*:\s*true/.test(span) ||
      (/maxLines\s*:\s*([2-9]|\d{2,})/.test(span) && /\bText\s*\(/.test(span));
    if (breaksWord && !hasAlt)
      fail('truncated_label', m.index,
        `${m[1]} label can wrap/break a word in its fixed slot — single line, short label, Semantics with the full text`);
    else if (/TextOverflow\.ellipsis/.test(span) && !hasAlt)
      fail('truncated_label', m.index,
        `${m[1]} label ellipsizes with no Semantics/tooltip alternative — full label must stay reachable`);
    else if (literal && literal[1].length > 18 && !hasAlt &&
        /^(?:Tab|ButtonSegment|ChoiceChip|FilterChip)/.test(m[1]))
      fail('truncated_label', m.index,
        `${m[1]} label "${literal[1]}" (${literal[1].length} chars) will truncate/break at 390px — shorten it or add Semantics with the full text`);
  }
  for (const m of text.matchAll(/\bAppBar\s*\(/g)) {
    const open = text.indexOf('(', m.index);
    const span = text.slice(m.index, spanEnd(text, open));
    const titleAt = span.search(/\btitle\s*:/);
    if (titleAt < 0) continue;
    const title = span.slice(titleAt, titleAt + 400);
    if (/TextOverflow\.ellipsis/.test(title) &&
        !/\b(?:Semantics|semanticsLabel|tooltip)\b/.test(title))
      fail('truncated_label', m.index,
        'AppBar title ellipsizes with no Semantics/tooltip alternative — truncated title hides what screen this is');
  }

  // --- error_offscreen ----------------------------------------------
  const scrollable = /\b(?:ListView|SingleChildScrollView|CustomScrollView|GridView)\s*\(/.test(text);
  const scrollsToError = /\bensureVisible\s*\(/.test(text) ||
    /\b\w*[Ss]croll\w*\.(?:animateTo|jumpTo)\s*\(/.test(text);
  if (scrollable && !scrollsToError) {
    if (/\.validate\s*\(\s*\)/.test(text) &&
        !/\b(?:showAppFeedback|showAppError|showSnackBar)\b/.test(text))
      fail('error_offscreen', text.search(/\.validate\s*\(/),
        'form validation in a scrollable page with no ensureVisible/scroll-to-error and no transient feedback — first error can render off-screen');
    for (const m of text.matchAll(/\b_\w*[Ee]rror\w*\s*=\s*(?!null\b)[^;\n]+/g)) {
      if (!/\b(?:showAppFeedback|showAppError|showSnackBar)\b/.test(text))
        fail('error_offscreen', m.index,
          'inline error state set in a scrollable page with no ensureVisible/scroll-to-error — error can render outside the viewport');
      break;
    }
  }

  // --- feedback kind semantics ---------------------------------------
  const SUCCESS_COPY = /\b(?:saved|created|deleted|removed|updated|sent|done|success|complete[d]?|added|invited|approved|exported|downloaded|copied)\b/i;
  const ERROR_COPY = /\b(?:could not|couldn't|failed|failure|error|unable|try again|invalid|denied)\b/i;
  for (const m of text.matchAll(/\bshowAppFeedback\s*\(/g)) {
    const open = text.indexOf('(', m.index);
    const span = text.slice(m.index, spanEnd(text, open));
    const copy = span.match(/showAppFeedback\s*\(\s*[^,]+,\s*['"]([^'"]+)['"]/)?.[1] ?? '';
    const isErrorKind = /kind\s*:\s*AppFeedbackKind\.error/.test(span);
    const errorStyled = /backgroundColor\s*:[^,)]*(?:error|red)/i.test(span);
    if ((isErrorKind || errorStyled) && SUCCESS_COPY.test(copy) && !ERROR_COPY.test(copy))
      fail('feedback_kind_mismatch', m.index,
        `success copy "${copy}" rendered with error kind/styling — success must not look like an error`);
    if (!isErrorKind && ERROR_COPY.test(copy) && !SUCCESS_COPY.test(copy))
      fail('feedback_kind_mismatch', m.index,
        `error copy "${copy}" rendered as success feedback — pass kind: AppFeedbackKind.error (or showAppError)`);
  }
  // The definition must render kind, not just accept it: success and
  // error snackbars differing only in duration read as the same event.
  if (/void\s+showAppFeedback\s*\([^)]*\bkind\b/s.test(text)) {
    const at = text.search(/void\s+showAppFeedback\s*\(/);
    const brace = text.indexOf('{', spanEnd(text, text.indexOf('(', at)));
    const body = text.slice(brace, spanEnd(text, brace));
    const rendersKind = /backgroundColor\s*:[^,]*\b(?:kind|isError)\b/.test(body) && /Icons\.(?:error|check)/.test(body) || /Semantics\([^)]*liveRegion[^)]*\b(?:kind|isError)\b/.test(body);
    if (!rendersKind)
      fail('feedback_kind_ignored', at,
        'showAppFeedback accepts kind but renders success and error identically — branch icon/color/semantics on kind');
  }

  // One failure per kind+line: sink and assignment rules can both see
  // the same raw error; the builder needs one actionable line.
  const seen = new Set();
  return failures.filter((f) => {
    const key = f.split(' — ')[0];
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function declaredNextActions(matrix) {
  const out = [];
  for (const cell of matrix?.cells ?? []) {
    if (cell?.status !== 'included') continue;
    const next = cell.postSuccess?.nextAction;
    if (typeof next === 'string' && next.trim()) out.push(next.trim());
    else if (next && typeof next === 'object')
      for (const k of ['action', 'route', 'label'])
        if (typeof next[k] === 'string' && next[k].trim())
          out.push(next[k].trim());
  }
  return out;
}

export function checkFeedbackGate(root) {
  const failures = [];
  let nextActions = [];
  const matrixPath = join(root, '.severino/completeness.json');
  if (existsSync(matrixPath)) {
    try { nextActions = declaredNextActions(
      JSON.parse(readFileSync(matrixPath, 'utf8'))); } catch { /* matrix gate owns invalid JSON */ }
  }
  for (const p of walk(join(root, 'lib'))) {
    const rel = relative(root, p).split(sep).join('/');
    failures.push(...analyzeFeedbackSource(
      readFileSync(p, 'utf8'), rel, { nextActions }));
  }
  // Theme-pinned tap targets: Material defaults leave text/segmented
  // buttons and chips at 32-40dp, so the theme file must pin 48dp for
  // every family. Missing file = missing guarantee, fail closed.
  const themePath = join(root, 'lib/shell/app_theme.dart');
  if (!existsSync(themePath)) {
    failures.push('feedback theme_targets lib/shell/app_theme.dart — theme file missing; 48dp targets cannot be proven');
  } else {
    const theme = readFileSync(themePath, 'utf8');
    for (const family of ['filledButtonTheme', 'elevatedButtonTheme',
        'outlinedButtonTheme', 'textButtonTheme', 'iconButtonTheme',
        'segmentedButtonTheme']) {
      const at = theme.indexOf(family);
      const slice = at < 0 ? '' : theme.slice(at, at + 320);
      const size = slice.match(/minimumSize[^)]*Size\s*\(\s*([\d.]+)\s*,\s*([\d.]+)/);
      if (!size || Number(size[1]) < 48 || Number(size[2]) < 48)
        failures.push(`feedback theme_targets lib/shell/app_theme.dart — ${family} must pin minimumSize 48x48 (Material default is under 48dp)`);
    }
    const chipAt = theme.indexOf('chipTheme');
    const chipSlice = chipAt < 0 ? '' : theme.slice(chipAt, chipAt + 320);
    const chipPad = chipSlice.match(/vertical\s*:\s*([\d.]+)/);
    if (!chipPad || 2 * Number(chipPad[1]) + 20 < 48)
      failures.push('feedback theme_targets lib/shell/app_theme.dart — chipTheme padding must lift chips to ~48dp (vertical >= 14)');
    for (const family of ['checkboxTheme', 'radioTheme', 'switchTheme']) {
      const at = theme.indexOf(family);
      const slice = at < 0 ? '' : theme.slice(at, at + 240);
      if (!/MaterialTapTargetSize\.padded/.test(slice))
        failures.push(`feedback theme_targets lib/shell/app_theme.dart — ${family} must pin MaterialTapTargetSize.padded`);
    }
  }

  // DOM login surface (mutation experiment 2026-12-26): web sign-in is
  // a real DOM form, so its JS error path is user-visible too —
  // showError(e.message) renders the raw provider error exactly like
  // the Dart sink. Scan web/index.html for raw error rendering.
  const indexHtml = join(root, 'web/index.html');
  if (existsSync(indexHtml)) {
    const html = readFileSync(indexHtml, 'utf8');
    for (const m of html.matchAll(
        /\b(?:showError|showFeedback|toast|alert)\s*\([^)]*?([A-Za-z_$][\w$]*)\.(?:message|code)\b|\.(?:textContent|innerHTML)\s*=\s*[^;\n]*?([A-Za-z_$][\w$]*)\.(?:message|code)\b|['"]Error:\s*['"]\s*\+\s*([A-Za-z_$][\w$]*)/g))
      failures.push(
        `feedback raw_provider_error web/index.html:${lineOf(html, m.index)} — DOM surface renders raw error (${m[0].trim()}); show objective copy, never the provider message`);
    // Interactive CSS under the 44px floor: the brief-2 B nav pills
    // were ~36px and the template's own password toggle was 40px.
    for (const m of html.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/button|\.toggle|nav|pill|chip|\ba\b|\[role=.?button/.test(m[1]))
        continue;
      if (/\s(?:svg|img|i)$/.test(m[1].trim())) continue; // icon, not target
      const h = m[2].match(/(?:^|;)\s*(?:min-)?height\s*:\s*([\d.]+)px/);
      if (h && Number(h[1]) < 44)
        failures.push(
          `feedback small_tap_target web/index.html:${lineOf(html, m.index)} — interactive selector "${m[1].trim().slice(0, 60)}" height ${h[1]}px under the 44px floor`);
    }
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
