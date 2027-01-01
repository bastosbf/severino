// Atomic Judge rubric, version 2 (v1 + autonomy items; autonomy
// human_surface_prepared pass condition tightened 2026-12-27 to include
// presentation mode — assisted-prepared/secure-capture default, manual
// link only as declared fallback. Same item/points/hard fail, so totals
// stay comparable; a pre-2026-12-27 pass may not pass the tightened
// condition, declared here rather than silently re-scored.
// feedback_system pass condition tightened 2026-12-27: a form (any
// data-entry control) in a dialog/modal sheet fails it
// (form_in_dialog, gate-enforced in feedback_gate.mjs) — a form is a
// mobile-first screen/page, dialogs only confirm. Same item/points/
// hard fail, totals comparable; a pre-2026-12-27 pass with a dialog
// form may not pass now, declared here.
// feedback_system/loading_error_retry/first_viewport_budget pass
// conditions tightened 2026-12-28: per-state 390px captures
// (selected/error/loading/success, browserProof.stateCaptures) are
// gate-required; truncated labels, off-screen errors, async buttons
// without loading, and success/error kind mismatch fail feedback.
// Same items/points/hard fails, totals comparable; a pre-2026-12-28
// pass without state captures may not pass now, declared here.
// doable_without_order pass condition tightened 2026-12-29: asking
// confirmation for already-authorized work, or returning a human step
// doable with existing credentials/access or without recorded
// exhausted attempts (authorization/attempts in human_steps_gate),
// fails it. Same item/points, totals comparable; an earlier pass that
// asked anyway may not pass now, declared here.
// Tightened again 2026-12-28 (second owner UX verdict same day):
// stateCaptures also requires doubleTap + fieldEmpty/fieldFilled;
// duplicate_navigation and placeholder_as_value/without_label fail
// feedback_system. Same items/points; earlier pass may not pass now.
// auth_matches_data/deny_by_default_negative pass conditions clarified
// 2026-12-29: a declared public app (.severino/public-app.json) passes
// with public read on declared collections + simple admin; public
// read/write beyond the declaration, or public data without one, fails.
// Same items/points/hard fails, totals comparable; an earlier fail for
// a legitimate declared public app may pass now, declared here.
// feedback_system/loading_error_retry pass conditions tightened
// 2026-12-31 (post-action trajectory): stateCaptures also requires
// postAction; post_success_dead_end (declared next action behind an
// intermediate home/list), collection_without_loading (empty-as-
// loading), voice_without_dictation, and prefilled_unneeded_value
// fail feedback/loading. Same items/points/hard fails, totals
// comparable; an earlier pass through a dead intermediate screen
// may not pass now, declared here.
// matrix_cells_exercised/deny_by_default_negative pass conditions
// tightened 2027-01-01: MCP declared in the registry without served
// proof (initialize + tools/list == registry + authenticated read +
// unauthorized rejected, tool/mcp_smoke.mjs) fails matrix cells —
// declared-only is incomplete, never compliant; an MCP endpoint
// answering unauthenticated fails deny-by-default. Declared owner
// opt-out passes. Same items/points/hard fails, totals comparable;
// an earlier pass on declared-only MCP may not pass now, declared.
// Evidence condition tightened 2026-12-31: judge.independence blind
// first pass required (judge_anchored); same items/points, totals
// comparable, earlier evidence without it may fail now, declared.
// category reweighted, comparability with v1 totals broken): binary items with evidence pointers;
// category scores and total are DERIVED by this rule, never typed by the
// model. Changing items/points requires a rubricVersion bump — old
// evidence stays interpretable under the version it declares.
// Item: [id, category, points, hardFailCode|null, naAllowed]
export const RUBRIC_VERSION = 2;
export const CATEGORIES = {
  completeness: 25, ux: 20, statesRecovery: 10,
  accessibilityResponsiveness: 10, securityData: 15, performance: 5,
  analyticsDay2: 10, autonomyBurden: 5,
};
export const ITEMS = [
  ['core_journeys_live', 'completeness', 8, 'core_journey_missing', false],
  ['matrix_cells_exercised', 'completeness', 6, null, false],
  ['inverse_flows', 'completeness', 4, null, true],
  ['entity_reachable_2taps', 'completeness', 4, 'core_entity_unreachable', false],
  ['non_goals_explicit', 'completeness', 3, null, false],
  ['first_viewport_budget', 'ux', 6, 'first_viewport_budget', false],
  ['primary_action_visible_works', 'ux', 5, 'primary_action_missing', false],
  ['feedback_system', 'ux', 4, 'feedback_system', false],
  ['objective_copy', 'ux', 3, 'meta_copy', false],
  ['category_pattern', 'ux', 2, null, false],
  ['empty_actionable', 'statesRecovery', 3, 'dead_empty_state', false],
  ['loading_error_retry', 'statesRecovery', 3, null, false],
  ['offline_no_permission', 'statesRecovery', 2, null, true],
  ['duplicate_conflict', 'statesRecovery', 2, null, true],
  ['mobile_first', 'accessibilityResponsiveness', 4, 'desktop_first', false],
  ['targets_contrast', 'accessibilityResponsiveness', 3, null, false],
  ['keyboard_focus_scaling', 'accessibilityResponsiveness', 3, null, true],
  ['auth_matches_data', 'securityData', 4, null, false],
  ['deny_by_default_negative', 'securityData', 5, 'open_rules', false],
  ['identity_unique_editable', 'securityData', 3, null, true],
  ['secrets_handling', 'securityData', 3, 'secret_exposed', false],
  ['home_interactive_measured', 'performance', 3, 'home_too_slow', false],
  ['route_query_budget', 'performance', 2, null, false],
  ['analytics_collecting', 'analyticsDay2', 3, 'analytics_not_collecting', false],
  ['admin_recovery_verified', 'analyticsDay2', 3, 'admin_unverified', true],
  ['export_triggered', 'analyticsDay2', 2, 'export_not_delivered', true],
  ['audit_alerts_cost', 'analyticsDay2', 2, null, true],
  ['burden_recorded', 'autonomyBurden', 1, null, false],
  ['doable_without_order', 'autonomyBurden', 1, 'owner_ordered_doable_steps', false],
  ['human_surface_prepared', 'autonomyBurden', 1, 'human_step_surface_not_prepared', true],
  ['resume_without_order', 'autonomyBurden', 1, 'waiting_for_order', true],
  ['smoke_signed_in', 'autonomyBurden', 1, 'smoke_missing', false],
].map(([id, category, points, hardFail, naAllowed]) =>
  ({ id, category, points, hardFail, naAllowed }));

// v1 catalog (pre-autonomy): legacy evidence/records stay interpretable
// under the version they declare; v1 totals are not comparable to v2.
export const ITEMS_V1 = ITEMS
  .filter((d) => !['doable_without_order', 'human_surface_prepared',
    'resume_without_order'].includes(d.id))
  .map((d) => d.id === 'burden_recorded' ? { ...d, points: 2 }
    : d.id === 'smoke_signed_in' ? { ...d, points: 3 } : d);

// Derive scores from judge.items. Returns {failures, scores, total,
// hardFails}. na is allowed only where the catalog says so and is excluded
// from that category's denominator (renormalized); na elsewhere = fail.
export function deriveJudgeScore(items, rubricVersion = RUBRIC_VERSION) {
  const catalog = rubricVersion === 1 ? ITEMS_V1 : ITEMS;
  const failures = [];
  const byId = new Map();
  for (const it of items ?? []) {
    if (byId.has(it?.id)) failures.push(`judge.items: duplicate item '${it?.id}'`);
    byId.set(it?.id, it);
  }
  const earned = {}, applicable = {}, hardFails = [];
  for (const cat of Object.keys(CATEGORIES)) { earned[cat] = 0; applicable[cat] = 0; }
  for (const def of catalog) {
    const it = byId.get(def.id);
    if (!it) { failures.push(`judge.items: missing atomic item '${def.id}' — score is derived, every item is judged`); continue; }
    if (!['pass', 'fail', 'na'].includes(it.result)) {
      failures.push(`judge.items '${def.id}': result must be pass|fail|na`); continue;
    }
    if (it.result === 'na' && !def.naAllowed) {
      failures.push(`judge.items '${def.id}': na not allowed for this item`); continue;
    }
    if (it.result !== 'na' && (typeof it.evidence !== 'string' || !it.evidence.trim()))
      failures.push(`judge.items '${def.id}': evidence pointer required for ${it.result}`);
    if (it.result === 'na') continue;
    applicable[def.category] += def.points;
    if (it.result === 'pass') earned[def.category] += def.points;
    else if (def.hardFail) hardFails.push(def.hardFail);
  }
  for (const id of byId.keys())
    if (!catalog.some((d) => d.id === id))
      failures.push(`judge.items: unknown item '${id}' for rubricVersion ${rubricVersion}`);
  const scores = {};
  for (const [cat, max] of Object.entries(CATEGORIES))
    scores[cat] = applicable[cat]
      ? Math.round((earned[cat] / applicable[cat]) * max) : 0;
  const total = Object.values(scores).reduce((a, b) => a + b, 0);
  return { failures, scores, total, hardFails: [...new Set(hardFails)].sort() };
}
