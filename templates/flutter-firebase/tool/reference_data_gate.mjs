#!/usr/bin/env node
// Reference-data coverage gate — executable regression for
// featured_only_reference_data (escape ledger, 2026-12-23): a
// collection covered featured items only while an addressable full
// catalog existed, and nothing in the repo said so.
//
// Rule: any seed/reference dataset (seed/*.json, reference-data/*.json)
// must carry coverage metadata declaring what it covers:
//   { "coverage": { "scope": "full-catalog" | "featured-only",
//                   "totalKnown": <n>, "collected": <n>,
//                   "reason": "..." (required when featured-only) },
//     "items": [...] }
// featured-only without a reason fails; collected > totalKnown fails;
// a bare array with no coverage declaration fails. Silence about
// coverage is the escape — declaring featured-only honestly passes.
//
// Flow integration (2026-12-25): this file ships in the template too
// (templates/flutter-firebase/tool/, byte-identical, sync-tested) and
// severino_gate runs it unconditionally, so an app repo with seed/ or
// reference-data/ is checked in CI/prepush without anyone remembering
// to invoke it. tool/collect_reference_data.mjs generates the coverage
// manifest at collection time and refuses to write a failing dataset.
//
// Usage: node tool/reference_data_gate.mjs [--root <dir>]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function checkCoverage(cov, rel) {
  const failures = [];
  if (!cov) {
    failures.push(`reference-data featured_only_reference_data ${rel}: no coverage declaration — declare scope/totalKnown/collected, silence is not full coverage`);
    return failures;
  }
  if (!['full-catalog', 'featured-only'].includes(cov.scope))
    failures.push(`reference-data ${rel}: coverage.scope must be full-catalog or featured-only`);
  if (cov.scope === 'featured-only' && !(typeof cov.reason === 'string' && cov.reason.trim().length >= 20))
    failures.push(`reference-data featured_only_reference_data ${rel}: featured-only coverage needs a reason (>=20 chars) — why the full catalog was not collected`);
  if (!(Number.isFinite(cov.totalKnown) && Number.isFinite(cov.collected)))
    failures.push(`reference-data ${rel}: coverage.totalKnown and coverage.collected must be numbers`);
  else if (cov.collected > cov.totalKnown)
    failures.push(`reference-data ${rel}: collected (${cov.collected}) > totalKnown (${cov.totalKnown}) — coverage numbers do not add up`);
  else if (cov.scope === 'full-catalog' && cov.collected < cov.totalKnown)
    failures.push(`reference-data featured_only_reference_data ${rel}: scope claims full-catalog but collected ${cov.collected}/${cov.totalKnown}`);
  return failures;
}

export function checkReferenceData(root) {
  const failures = [];
  for (const dirName of ['seed', 'reference-data']) {
    const dir = join(root, dirName);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      const rel = `${dirName}/${name}`;
      let data;
      try { data = JSON.parse(readFileSync(join(dir, name), 'utf8')); }
      catch { failures.push(`reference-data ${rel}: invalid JSON`); continue; }
      const cov = data && !Array.isArray(data) ? data.coverage : null;
      failures.push(...checkCoverage(cov, rel));
      // Mutation round 2 (2026-12-26): coverage numbers were never
      // checked against the items actually carried — collected=300
      // full-catalog over an empty/short items array passed, as did
      // duplicate item ids inflating the count. Collected is derived
      // at collection time; the gate re-derives it here.
      if (cov && !Array.isArray(data?.items))
        failures.push(`reference-data ${rel}: items must be an array — a coverage claim without the items is unverifiable`);
      else if (cov && Number.isFinite(cov.collected)
          && cov.collected !== data.items.length)
        failures.push(`reference-data featured_only_reference_data ${rel}: coverage.collected ${cov.collected} != items carried ${data.items.length} — collected is derived from items, never declared over them`);
      if (Array.isArray(data?.items)) {
        const seen = new Set();
        for (const item of data.items) {
          const id = item?.id ?? item?.slug ?? item?.key;
          if (id === undefined || id === null) continue;
          if (seen.has(id))
            failures.push(`reference-data ${rel}: duplicate item id '${id}' — duplicates inflate coverage and shadow each other`);
          seen.add(id);
        }
      }
    }
  }
  return failures;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--root');
  const root = i >= 0 ? process.argv[i + 1] : process.cwd();
  const failures = checkReferenceData(root);
  for (const f of failures) console.error(f);
  if (failures.length) process.exit(1);
  console.log('reference-data gate: PASS');
}
