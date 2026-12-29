// Human-step card contract (docs/human-steps-card.md in Severino):
// autonomy is measured, not promised. The agent does everything doable
// without being ordered; the owner is asked only for the irreducible
// act, with the surface already prepared, and work resumes after it
// without a new order. A recorded human step that cannot prove that
// shape fails closed — asking in prose is not a prepared surface.
export const IRREDUCIBLE_ACTS = [
  'secret_paste',        // paste a secret straight into its destination
  'authenticate',        // owner password/2FA in the provider's own page
  'approve_spend',       // money / paid tier / card
  'approve_publication', // publish beyond what was already authorized
  'speak_for_owner',     // message a third party as the owner
  'product_decision',    // a decision only the owner can own
];

// 2026-12-29 escape: the agent asked confirmation for work it could
// already do with existing credentials/access, and returned human steps
// without first exhausting API/connector/CLI/browser-console routes.
// A card is now valid only as the residue of exhausted attempts:
// authorization {alreadyAuthorized: false, gap} and attempts
// {existingAccessChecked: true, doableWithExistingAccess: false,
// routesTried: [{route, blocker}]} are required fail-closed. Already
// authorized or doable-with-existing-access means execute, never ask
// (asking_confirmation_for_authorized_action /
// owner_ordered_doable_steps); no recorded attempt means the ask came
// before the work (attempts_not_exhausted).
export const ATTEMPT_ROUTES = [
  'api', 'connector', 'cli', 'browser_console', 'ci',
  'existing_credential',
];
const VAGUE_BLOCKER = /^(failed|not possible|no access|could ?n[o']t|unable|error|blocked|n\/a|none)[.! ]*$/i;

// steps: array from .severino/human-steps.json or evidence.humanSteps.
// Each step: {id, act, whyIrreducible, destinationUrl, instruction,
//   authorization, attempts,
//   surfacePrepared: {preparedBeforeAsk, fieldNamed, directLink},
//   presentation: {mode, assistedSurfacePossible, takeoverOnlyForAct?,
//     linkInMessage?, manualFallbackDeclared?},
//   status: pending|done, resumedWithoutNewOrder?, blockerDeclared?}
// Presentation is part of the surface (2026-12-27 escape): a prepared
// page presented as a manual step list is not a prepared surface. The
// default is assisted_prepared (page open, name filled, field focused,
// owner takes over only for the irreducible act) or secure_capture;
// manual_link is a declared fallback, never the primary path when an
// assisted surface is possible.
export const PRESENTATION_MODES = [
  'assisted_prepared', // agent prepares, owner takes over only to act
  'secure_capture',    // secret goes straight to its vault/destination
  'manual_link',       // declared fallback only, never primary by default
];
export function validateHumanSteps(steps) {
  const failures = [];
  const fail = (m) => failures.push(m);
  if (!Array.isArray(steps)) {
    fail('humanSteps: must be an array (empty = no human step was needed)');
    return failures;
  }
  const ids = new Set();
  steps.forEach((s, i) => {
    const at = `humanSteps[${i}] (${s?.id ?? '?'})`;
    if (!s?.id || ids.has(s.id)) fail(`${at}: id missing or duplicated`);
    ids.add(s?.id);
    if (!IRREDUCIBLE_ACTS.includes(s?.act))
      fail(`${at}: act must be one of ${IRREDUCIBLE_ACTS.join('|')} — a doable step asked of the owner is a burden escape (owner_ordered_doable_steps), not a human step`);
    if (typeof s?.whyIrreducible !== 'string' || s.whyIrreducible.trim().length < 20)
      fail(`${at}: whyIrreducible must state why only the owner can do this act`);
    const az = s?.authorization ?? {};
    if (az.alreadyAuthorized === true)
      fail(`${at}: asking_confirmation_for_authorized_action — this act is already authorized; execute it without asking, a confirmation card for authorized work is burden (owner_ordered_doable_steps)`);
    else if (az.alreadyAuthorized !== false ||
        typeof az.gap !== 'string' || az.gap.trim().length < 20)
      fail(`${at}: authorization {alreadyAuthorized: false, gap} required — state concretely what existing authorization does not cover, or execute under it without asking (owner_ordered_doable_steps)`);
    const at2 = s?.attempts ?? {};
    if (at2.doableWithExistingAccess === true)
      fail(`${at}: doableWithExistingAccess is true — credentials/access already exist, so do it without asking; returning it as a human step is burden (owner_ordered_doable_steps)`);
    else if (at2.existingAccessChecked !== true ||
        at2.doableWithExistingAccess !== false ||
        !Array.isArray(at2.routesTried) || at2.routesTried.length === 0)
      fail(`${at}: attempts_not_exhausted — before asking, check existing credentials/access and record routesTried (api|connector|cli|browser_console|ci|existing_credential); a human step with no attempt recorded came before the work (owner_ordered_doable_steps)`);
    else for (const r of at2.routesTried) {
      if (!ATTEMPT_ROUTES.includes(r?.route) ||
          typeof r?.blocker !== 'string' || r.blocker.trim().length < 30 ||
          VAGUE_BLOCKER.test(r.blocker.trim()))
        fail(`${at}: attempts_not_exhausted — each routesTried entry needs route (${ATTEMPT_ROUTES.join('|')}) and a concrete blocker (>=30 chars, not "failed"/"no access"); vague exhaustion is no exhaustion (owner_ordered_doable_steps)`);
    }
    if (!/^https:\/\//.test(s?.destinationUrl ?? ''))
      fail(`${at}: destinationUrl must be the exact https destination, not a homepage`);
    if (typeof s?.instruction !== 'string' || !s.instruction.trim() ||
        s.instruction.includes('\n') || s.instruction.length > 160)
      fail(`${at}: instruction must be one line, <=160 chars — the owner reads one ask, not a procedure`);
    const sp = s?.surfacePrepared ?? {};
    if (sp.preparedBeforeAsk !== true || !sp.fieldNamed?.trim() ||
        sp.directLink !== s?.destinationUrl)
      fail(`${at}: surfacePrepared required before asking — page open at the exact destination, field named, directLink = destinationUrl (human_step_surface_not_prepared)`);
    const pr = s?.presentation ?? {};
    if (!PRESENTATION_MODES.includes(pr.mode) ||
        typeof pr.assistedSurfacePossible !== 'boolean')
      fail(`${at}: presentation {mode: ${PRESENTATION_MODES.join('|')}, assistedSurfacePossible} required — how the ask is presented is part of the surface (human_step_surface_not_prepared)`);
    else if (pr.mode === 'manual_link' && pr.assistedSurfacePossible)
      fail(`${at}: manual_link presented as primary while an assisted surface is possible — prepare the surface and hand over only for the act; a manual step list is a burden escape (human_step_surface_not_prepared)`);
    else if (pr.mode === 'manual_link' &&
        !(pr.manualFallbackDeclared?.trim().length >= 20))
      fail(`${at}: manual_link requires manualFallbackDeclared stating why no assisted surface is possible (human_step_surface_not_prepared)`);
    else if (pr.mode === 'assisted_prepared' &&
        (!pr.linkInMessage?.trim() || pr.linkInMessage === s?.destinationUrl))
      fail(`${at}: assisted_prepared requires presentation.linkInMessage naming the prepared assisted surface (takeover card/link that opens it) in the same message — the destination URL alone is the rejected manual path, never the link that accompanies an assisted ask (human_step_surface_not_prepared)`);
    else if (pr.mode === 'assisted_prepared' &&
        ['secret_paste', 'authenticate'].includes(s?.act) &&
        pr.takeoverOnlyForAct !== true)
      fail(`${at}: assisted_prepared secret/auth step requires takeoverOnlyForAct: true — owner controls only the paste/authenticate moment (human_step_surface_not_prepared)`);
    if (!['pending', 'done'].includes(s?.status))
      fail(`${at}: status must be pending|done`);
    if (s?.status === 'done' && s.resumedWithoutNewOrder !== true &&
        !s.blockerDeclared?.trim())
      fail(`${at}: after the human act, work resumes without a new order or a blocker is declared (waiting_for_order)`);
  });
  return failures;
}
