#!/usr/bin/env node
// Reference-data collector — the generation point for the coverage
// manifest that tool/reference_data_gate.mjs validates. Before this,
// the gate only bit if whoever collected remembered to write coverage
// metadata; now collection itself produces it, fail-closed.
//
// The collector does not fetch: fetching is source-specific (API,
// scrape, export) and stays with the caller. The caller hands over
// what it actually collected per dataset; `collected` is DERIVED from
// items.length, never declared, so a partial collection cannot claim
// full-catalog by typing a bigger number. Every dataset is validated
// before anything is written: one failing dataset, nothing lands.
//
// Sources file:
//   { "datasets": [ { "name": "catalog", "scope": "full-catalog",
//                     "totalKnown": 300, "items": [ ... ] },
//                   { "name": "highlights", "scope": "featured-only",
//                     "totalKnown": 300, "reason": "why not the rest",
//                     "items": [ ... ] } ] }
// Writes <root>/seed/<name>.json (or reference-data/ with --dir) as
// { coverage: {...}, items: [...] }, then re-runs the gate on the tree.
//
// Usage: node tool/collect_reference_data.mjs --sources <file>
//          [--root <dir>] [--dir seed|reference-data]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkCoverage, checkReferenceData } from './reference_data_gate.mjs';

const NAME = /^[a-z0-9][a-z0-9-_]*$/;

export function buildDatasets(sources, dirName = 'seed') {
  const datasets = Array.isArray(sources) ? sources : sources?.datasets;
  if (!Array.isArray(datasets) || datasets.length === 0)
    return { failures: ['collect: sources must be a non-empty array or { datasets: [...] }'], built: [] };
  const failures = [];
  const built = [];
  const seen = new Set();
  for (const ds of datasets) {
    const name = ds?.name;
    if (typeof name !== 'string' || !NAME.test(name)) {
      failures.push(`collect: dataset name '${name}' must be a slug (a-z, 0-9, -, _) — it becomes a file name`);
      continue;
    }
    if (seen.has(name)) { failures.push(`collect: duplicate dataset name '${name}'`); continue; }
    seen.add(name);
    if (!Array.isArray(ds.items)) {
      failures.push(`collect: dataset '${name}' items must be an array — collected is derived from it`);
      continue;
    }
    if ('collected' in ds && ds.collected !== ds.items.length)
      failures.push(`collect: dataset '${name}' declares collected=${ds.collected} but carries ${ds.items.length} items — collected is derived, not declared`);
    const coverage = {
      scope: ds.scope,
      totalKnown: ds.totalKnown,
      collected: ds.items.length,
      ...(ds.reason !== undefined ? { reason: ds.reason } : {}),
    };
    failures.push(...checkCoverage(coverage, `${dirName}/${name}.json`));
    built.push({ name, data: { coverage, items: ds.items } });
  }
  return { failures, built };
}

export function collectReferenceData(sources, root, dirName = 'seed') {
  const { failures, built } = buildDatasets(sources, dirName);
  if (failures.length) return { failures, written: [] };
  const dir = join(root, dirName);
  mkdirSync(dir, { recursive: true });
  const written = [];
  for (const { name, data } of built) {
    const rel = `${dirName}/${name}.json`;
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(data, null, 2) + '\n');
    written.push(rel);
  }
  // Belt: the written tree must pass the same gate CI runs.
  return { failures: checkReferenceData(root), written };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (flag) => {
    const i = process.argv.indexOf(flag);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  const sourcesPath = arg('--sources');
  const root = arg('--root') ?? process.cwd();
  const dirName = arg('--dir') ?? 'seed';
  if (!sourcesPath || !['seed', 'reference-data'].includes(dirName)) {
    console.error('usage: node tool/collect_reference_data.mjs --sources <file> [--root <dir>] [--dir seed|reference-data]');
    process.exit(2);
  }
  if (!existsSync(sourcesPath)) {
    console.error(`collect: sources file '${sourcesPath}' does not exist`);
    process.exit(2);
  }
  let sources;
  try { sources = JSON.parse(readFileSync(sourcesPath, 'utf8')); }
  catch { console.error(`collect: sources file '${sourcesPath}' is not valid JSON`); process.exit(2); }
  const { failures, written } = collectReferenceData(sources, root, dirName);
  for (const f of failures) console.error(f);
  if (failures.length) {
    console.error(written.length
      ? 'collect: FAIL — written tree fails the reference-data gate (see above)'
      : 'collect: FAIL — nothing written, coverage declaration does not hold');
    process.exit(1);
  }
  console.log(`collect: PASS — wrote ${written.join(', ')} with coverage manifest, gate green`);
}
