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

// steps: array from .severino/human-steps.json or evidence.humanSteps.
// Each step: {id, act, whyIrreducible, destinationUrl, instruction,
//   surfacePrepared: {preparedBeforeAsk, fieldNamed, directLink},
//   status: pending|done, resumedWithoutNewOrder?, blockerDeclared?}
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
    if (!/^https:\/\//.test(s?.destinationUrl ?? ''))
      fail(`${at}: destinationUrl must be the exact https destination, not a homepage`);
    if (typeof s?.instruction !== 'string' || !s.instruction.trim() ||
        s.instruction.includes('\n') || s.instruction.length > 160)
      fail(`${at}: instruction must be one line, <=160 chars — the owner reads one ask, not a procedure`);
    const sp = s?.surfacePrepared ?? {};
    if (sp.preparedBeforeAsk !== true || !sp.fieldNamed?.trim() ||
        sp.directLink !== s?.destinationUrl)
      fail(`${at}: surfacePrepared required before asking — page open at the exact destination, field named, directLink = destinationUrl (human_step_surface_not_prepared)`);
    if (!['pending', 'done'].includes(s?.status))
      fail(`${at}: status must be pending|done`);
    if (s?.status === 'done' && s.resumedWithoutNewOrder !== true &&
        !s.blockerDeclared?.trim())
      fail(`${at}: after the human act, work resumes without a new order or a blocker is declared (waiting_for_order)`);
  });
  return failures;
}
