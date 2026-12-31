#!/usr/bin/env node
// Seeded UX Judge eval: regression suite for taste (docs/ux-system.md).
//
// Each case in cases/*.json is a measured screen (the same signals the
// visual-evidence manifest carries) plus the verdict the Judge MUST reach.
// This runner is the deterministic floor of the Judge's UX rules — budgets,
// feedback system, action completeness, temporal, copy, mobile-first, and
// AI-in-UX hard fails. It does not replace the independent Judge walking the
// live app; it proves the rules catch the seeded failure shapes, so an
// escaped defect, once seeded here, can never silently pass again.
//
// Usage: node eval/ux/run_ux_eval.mjs   (exit 1 on any mismatch)
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeCopyItems } from
  '../../templates/flutter-firebase/tool/copy_gate.mjs';
import { analyzeFeedbackSource } from
  '../../templates/flutter-firebase/tool/feedback_gate.mjs';

const BUDGET = {
  mobile: { notice: 12, chrome: 35, content: 50 },
  desktop: { notice: 8, chrome: 25, content: 60 },
};

export function judgeScreen(s) {
  const fails = new Set();
  const mobile = parseInt(s.viewport) <= 480;
  const cap = mobile ? BUDGET.mobile : BUDGET.desktop;
  const fv = s.firstViewport ?? {};
  if (fv.noticePct > cap.notice || fv.chromePct > cap.chrome ||
      fv.primaryContentPct < cap.content)
    fails.add('first_viewport_budget');
  const fb = s.feedback ?? {};
  if (fb.maxStackedNotices > 1 || fb.transientAsBanner === true ||
      (fb.maxStackedNotices >= 1 && fb.dismissible === false && fb.blocksCoreJourney !== true))
    fails.add('feedback_system');
  const pa = s.primaryAction ?? {};
  if (pa.present !== true || pa.visibleInFirstViewport !== true ||
      fv.primaryActionVisible !== true ||
      ['overflow-menu', 'below-fold', 'missing'].includes(pa.placement))
    fails.add('primary_action_missing');
  if (pa.present === true && pa.worksForRole !== true)
    fails.add('visible_action_refused');
  if (s.temporal?.loginFlash === true) fails.add('login_flash');
  // Copy is judged from the actual strings by the same gate CI runs —
  // never from a self-reported boolean (that was the old 03 case: it
  // proved the runner could read `true`, nothing about real copy).
  if (Array.isArray(s.copyStrings) &&
      analyzeCopyItems(s.copyStrings, s.copyAllowlist ?? []).length)
    fails.add('meta_copy');
  // Form cases carry real Dart source, judged by the same feedback
  // gate CI runs: a form is a screen, never a dialog/modal sheet.
  if (typeof s.dartSource === 'string')
    for (const kind of ['form_in_dialog', 'truncated_label',
        'error_offscreen', 'async_without_loading',
        'feedback_kind_mismatch', 'feedback_kind_ignored',
        'duplicate_navigation', 'placeholder_as_value',
        'placeholder_without_label', 'post_success_dead_end',
        'collection_without_loading', 'voice_without_dictation',
        'prefilled_unneeded_value'])
      if (analyzeFeedbackSource(s.dartSource, 'lib/page.dart',
          { nextActions: s.nextActions ?? [] })
          .some((f) => f.includes(kind)))
        fails.add(kind);
  if (s.state === 'empty' && s.emptyState?.hasPrimaryAction !== true)
    fails.add('dead_empty_state');
  const m = s.mobile ?? {};
  if (mobile && (m.horizontalScroll === true || m.hoverOnlyActions === true ||
      (typeof m.minTargetDp === 'number' && m.minTargetDp < 48) ||
      pa.thumbReachable !== true))
    fails.add('desktop_first');
  if (s.aiFirst === true) {
    const ai = s.aiUx ?? {};
    const required = ['contextualIntent', 'dismissibleSuggestions',
      'confirmationBeforeConsequential', 'undo', 'confidenceShown',
      'manualFallback', 'humanHandoffDelivered', 'channelParity'];
    if (required.some((f) => ai[f] !== true)) fails.add('ai_decorative');
  }
  if (!s.screenshot) fails.add('visual_evidence_missing');
  return [...fails].sort();
}

const casesDir = join(dirname(fileURLToPath(import.meta.url)), 'cases');
let failed = 0;
for (const name of readdirSync(casesDir).filter((n) => n.endsWith('.json')).sort()) {
  const c = JSON.parse(readFileSync(join(casesDir, name), 'utf8'));
  const hardFails = judgeScreen(c.screen);
  const verdict = hardFails.length ? 'fail' : 'pass';
  const missing = c.expect.hardFailsIncludes.filter((f) => !hardFails.includes(f));
  const ok = verdict === c.expect.verdict && missing.length === 0;
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'MISMATCH'} ${c.id}: expected ${c.expect.verdict}` +
    `${c.expect.hardFailsIncludes.length ? ` [${c.expect.hardFailsIncludes.join(', ')}]` : ''}` +
    ` -> got ${verdict}${hardFails.length ? ` [${hardFails.join(', ')}]` : ''}` +
    `${missing.length ? ` (missing: ${missing.join(', ')})` : ''}`);
}
console.log(failed ? `UX eval: FAIL (${failed} mismatch)` : 'UX eval: PASS (all seeded cases judged as required)');
process.exit(failed ? 1 : 0);
