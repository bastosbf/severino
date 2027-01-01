#!/usr/bin/env node
// Tier routing gate — fail-closed. Evidence 2027-01-01 (simplification
// experiment round 3): on S-tier tasks no prose bought score (S/D equal
// or below A, +43-88% tokens); Severino value measured on product
// briefs (+38-49% completeness). So prose loads by tier: light tasks
// run index + deterministic gates only; any boundary signal escalates
// to the full boundary load. Escalation is one-way — security signals
// never route light, and declaring light while loading full prose
// fails the cost side of the same gate.
export const BOUNDARY_SIGNALS = [
  'auth', 'personalData', 'deploy', 'userFacingUx', 'multiEntity',
  'sharedState', 'migration', 'secrets', 'billing', 'publicRelease',
];
export const LIGHT_KINDS = ['bugfix', 'refactor', 'doc', 'cli', 'library', 'config'];
export const LIGHT_LOAD_CAP_WORDS = 300;
// Boundary signal -> load sets that must be declared loaded.
export const REQUIRED_SETS = {
  auth: ['identity'],
  personalData: ['identity', 'core-change'],
  secrets: ['core-change'],
  deploy: ['core-change'],
  userFacingUx: ['ux-design', 'ux-judge-boundary'],
  multiEntity: ['spec-product'],
  sharedState: ['core-change'],
  migration: ['core-change'],
  billing: ['core-change'],
  publicRelease: ['core-change'],
};

export function classifyTask(task = {}) {
  const signals = BOUNDARY_SIGNALS.filter((s) => task.signals?.[s]);
  if (signals.length) return { tier: 'boundary', signals };
  if (LIGHT_KINDS.includes(task.kind)) return { tier: 'light', signals };
  // Unknown kind with no signals: fail closed to boundary.
  return { tier: 'boundary', signals, reason: 'unknown-kind' };
}

export function validateRoute(route = {}) {
  const failures = [];
  const expected = classifyTask(route);
  if (route.tier !== expected.tier)
    failures.push(`tier_route: declared ${route.tier ?? 'none'} but signals [${expected.signals.join(',') || expected.reason}] require ${expected.tier} — boundary signals never route light`);
  const loadedSets = route.loadedSets ?? [];
  if (expected.tier === 'light') {
    const proseSets = loadedSets.filter((s) => s !== 'tier-light');
    if (proseSets.length)
      failures.push(`tier_route: light task loads boundary prose sets [${proseSets.join(',')}] — index + deterministic gates only`);
    if ((route.loadedWords ?? 0) > LIGHT_LOAD_CAP_WORDS)
      failures.push(`tier_route: light task loaded ${route.loadedWords} words > ${LIGHT_LOAD_CAP_WORDS} — full prose on a simple task is the measured waste`);
  } else {
    for (const signal of expected.signals)
      for (const set of REQUIRED_SETS[signal] ?? [])
        if (!loadedSets.includes(set))
          failures.push(`tier_route: signal ${signal} requires load set ${set} — boundary declared but not loaded`);
  }
  return failures;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const route = JSON.parse(process.argv[2] ?? '{}');
  const failures = validateRoute(route);
  if (failures.length) { failures.forEach((f) => console.error(`  ✗ ${f}`)); process.exit(1); }
  console.log(`tier_route: PASS (${classifyTask(route).tier})`);
}
