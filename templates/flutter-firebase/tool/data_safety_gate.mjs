#!/usr/bin/env node
// Data-safety gate — executable regressions for escaped defects that
// prose review missed (escape ledger, 2026-12-25). Each check is the
// machine-checkable shape of one escape class; seeded cases live in
// data_safety_gate.test.mjs (bad shape fails, good shape passes).
//
//   error_state_shows_empty_and_seed — a stream/future builder with no
//     hasError branch, or an error branch rendering empty/sample UI:
//     failure must look like failure, never like "no data yet".
//   unbounded_collection_listeners — collection .snapshots() with no
//     .limit( in the chain (single-doc listeners are exempt).
//   silent_truncation_list_and_export — in-memory cap (.take(N),
//     .sublist(0, N), .getRange(0, N)) with no truncation disclosure
//     or pagination token in the file.
//   offline_sync_claim_without_persistence — copy promising offline /
//     sync while no persistence is enabled in lib/.
//   csv_formula_injection — CSV built without neutralizing leading
//     formula characters (= + - @ tab CR) via a csvSafe-style helper.
//   restore_single_batch_cap — restore/import writing through one
//     batch with no chunking; above the batch cap it fails entirely.
//   Mutation round 2 (2026-12-26, data/reference): a csvSafe helper
//   whose formula-prefix set was emptied, a truncation flag hardcoded
//   false, a listener limit raised to 10000, and an analytics event
//   carrying an email parameter all survived — presence of the helper,
//   flag, limit, and event was checked, never their content.
//
// Usage: node tool/data_safety_gate.mjs [--root <dir>]
// Also imported by tool/severino_gate.mjs (CI + prepush, fail-closed).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (['.git', 'node_modules', 'build', '.dart_tool'].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.dart')) out.push(p);
  }
  return out;
}

const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

export function checkDataSafety(root) {
  const failures = [];
  const libDir = join(root, 'lib');
  const files = walk(libDir);
  const rel = (p) => relative(root, p).split(sep).join('/');
  const texts = new Map(files.map((p) => [p, readFileSync(p, 'utf8')]));
  const libText = [...texts.values()].join('\n');
  const persistenceOn =
    /persistenceEnabled:\s*true|enablePersistence\s*\(|Settings\([^)]*cacheSizeBytes/.test(libText);

  // csv helper content (mutation round 2): naming csvSafe is not
  // neutralizing. The formula-prefix set (= + - @) must exist as a
  // literal/regex class in a helper file, comments stripped, and a
  // defined helper must neutralize even before its first caller —
  // the template ships csvSafeCell ahead of any CSV export.
  {
    const helperFiles = [...texts.entries()].filter(([, t]) =>
      /csvSafe|sanitizeCsv|neutralizeFormula|formulaSafe/i.test(t));
    const formulaSetPresent = helperFiles.some(([, t]) =>
      t.split('\n').filter((l) => !/^\s*\/\//.test(l)).some((l) =>
        /['"][^'"\n]*=[^'"\n]*\+[^'"\n]*-[^'"\n]*@|\[=[^\]\n]*\+[^\]\n]*-[^\]\n]*@/.test(l)));
    const helperDefined = helperFiles.some(([, t]) =>
      /\b(?:String|bool)\s+\w*(?:csvSafe|sanitizeCsv|neutralizeFormula|formulaSafe)\w*\s*\(/i.test(t));
    if (helperDefined && !formulaSetPresent)
      failures.push(`data-safety csv_formula_injection ${rel(helperFiles[0][0])} — csvSafe helper exists but no formula-prefix set (= + - @) in lib/; the helper neutralizes nothing`);
  }

  for (const [p, text] of texts) {
    const at = (idx) => `${rel(p)}:${lineOf(text, idx)}`;

    // error_state_shows_empty_and_seed
    if (/\b(StreamBuilder|FutureBuilder)\b/.test(text)) {
      if (!/\.hasError\b/.test(text)) {
        const i = text.search(/\b(StreamBuilder|FutureBuilder)\b/);
        failures.push(`data-safety error_state_shows_empty_and_seed ${at(i)} — builder has no hasError branch; failure renders as empty/loading`);
      }
      for (const m of text.matchAll(/\.hasError\b/g)) {
        const branch = text.slice(m.index, m.index + 400);
        if (/\b(EmptyState|emptyState|sample|seed|demoData|placeholderData)\b/i.test(branch)
          && !/\b(ErrorState|errorState|onRetry|retry)\b/i.test(branch))
          failures.push(`data-safety error_state_shows_empty_and_seed ${at(m.index)} — error branch renders empty/sample UI instead of an error with retry`);
      }
    }

    // unbounded_collection_listeners: inspect the statement chain
    // ending in each .snapshots() call.
    for (const m of text.matchAll(/\.snapshots\s*\(/g)) {
      const start = Math.max(text.lastIndexOf(';', m.index), text.lastIndexOf('{', m.index), text.lastIndexOf('=>', m.index));
      const chain = text.slice(start + 1, m.index);
      if (/\.doc\s*\(/.test(chain)) continue; // single document
      if (!/\.limit\s*\(/.test(chain))
        failures.push(`data-safety unbounded_collection_listeners ${at(m.index)} — collection listener without .limit( in the chain`);
      const limitN = chain.match(/\.limit\s*\(\s*(\d+)\s*\)/);
      if (limitN && Number(limitN[1]) > 1000)
        failures.push(`data-safety unbounded_collection_listeners ${at(m.index)} — .limit(${limitN[1]}) is not a bound; page or disclose instead of raising the cap`);
    }

    // silent_truncation_list_and_export
    const disclosed = /\b(truncated|hasMore|loadMore|startAfter|showingLatest|showingFirst)\b/i.test(text)
      || /Showing (the )?(latest|first|only)/i.test(text);
    if (!disclosed) {
      for (const m of text.matchAll(/\.(take|sublist|getRange)\s*\(\s*(0\s*,\s*)?\d+/g))
        failures.push(`data-safety silent_truncation_list_and_export ${at(m.index)} — in-memory cap ${m[0]}… with no truncation disclosure or pagination in the file`);
    }

    // offline_sync_claim_without_persistence
    if (!persistenceOn) {
      const claim = text.match(/['"][^'"]*\b(works offline|offline mode|syncs when|will sync|funciona offline|modo offline|sincroniza quando|será sincronizado)\b[^'"]*['"]/i);
      if (claim)
        failures.push(`data-safety offline_sync_claim_without_persistence ${at(claim.index)} — copy promises offline/sync but persistence is not enabled in lib/`);
    }

    // csv_formula_injection
    const buildsCsv = /\.csv\b|text\/csv|ListToCsv|csvRows|toCsv\s*\(/i.test(text);
    if (buildsCsv && !/csvSafe|sanitizeCsv|neutralizeFormula|formulaSafe/i.test(libText))
      failures.push(`data-safety csv_formula_injection ${rel(p)} — CSV built with no formula-neutralizing helper (csvSafe) in lib/`);

    // Truncation flag hardcoded false next to a capped query: the
    // export claims completeness it cannot know.
    if (/\.limit\s*\(/.test(text)
        && /['"]?\w*[Tt]runcated['"]?\s*:\s*false\b/.test(text))
      failures.push(`data-safety silent_truncation_list_and_export ${rel(p)} — truncation flag hardcoded false beside a .limit( query; compute it from the page size`);

    // Analytics PII: event parameters naming a person. Metrics are
    // 3-5 snake_case events, no PII in names or parameters.
    for (const m of text.matchAll(
        /\b(?:logEvent|log)\s*\([^;]*?['"](email|phone|cpf|ssn|password|address|full_name|user_name)['"]\s*:/g))
      failures.push(`data-safety analytics_pii_parameter ${at(m.index)} — analytics parameter '${m[1]}' carries PII; events name actions, never people`);

    // restore_single_batch_cap
    if (/\b(restore|importData|importBackup)\b/i.test(text) && /\.batch\s*\(\)/.test(text)
      && !/\b(chunk|batchSize|chunkSize)\b|i \+=|offset \+=/.test(text))
      failures.push(`data-safety restore_single_batch_cap ${rel(p)} — restore/import writes via batch with no chunking; above the batch cap it fails entirely`);
  }
  return failures;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--root');
  const root = i >= 0 ? process.argv[i + 1] : process.cwd();
  const failures = checkDataSafety(root);
  for (const f of failures) console.error(f);
  if (failures.length) process.exit(1);
  console.log('data-safety gate: PASS');
}
