// node --test tool/human_steps_gate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { validateHumanSteps } from './human_steps_gate.mjs';

const good = () => [{
  id: 'deploy-secret',
  act: 'secret_paste',
  whyIrreducible: 'Only the owner may generate and paste the deploy credential; it never passes through chat or the agent.',
  destinationUrl: 'https://github.com/owner/app/settings/secrets/actions/new',
  instruction: 'Paste the generated key as FIREBASE_SERVICE_ACCOUNT and save.',
  surfacePrepared: {
    preparedBeforeAsk: true,
    fieldNamed: 'FIREBASE_SERVICE_ACCOUNT',
    directLink: 'https://github.com/owner/app/settings/secrets/actions/new',
  },
  presentation: {
    mode: 'assisted_prepared',
    assistedSurfacePossible: true,
    takeoverOnlyForAct: true,
    linkInMessage: 'assisted-surface:deploy-secret',
  },
  authorization: {
    alreadyAuthorized: false,
    gap: 'No deploy credential exists yet; creating one is not covered by any prior authorization.',
  },
  attempts: {
    existingAccessChecked: true,
    doableWithExistingAccess: false,
    routesTried: [{ route: 'existing_credential',
      blocker: 'Checked the destination secret store: no deploy credential is registered there yet.' }],
  },
  status: 'done',
  resumedWithoutNewOrder: true,
}];

test('prepared irreducible step with resume passes; empty passes', () => {
  assert.deepEqual(validateHumanSteps(good()), []);
  assert.deepEqual(validateHumanSteps([]), []);
});

test('doable step asked of the owner fails', () => {
  const s = good(); s[0].act = 'read_ci_log';
  assert.ok(validateHumanSteps(s).some((f) => /owner_ordered_doable_steps/.test(f)));
});

test('ask without prepared surface fails', () => {
  for (const mutate of [
    (s) => { s[0].surfacePrepared.preparedBeforeAsk = false; },
    (s) => { s[0].surfacePrepared.fieldNamed = ''; },
    (s) => { s[0].surfacePrepared.directLink = 'https://github.com'; },
    (s) => { delete s[0].surfacePrepared; },
  ]) {
    const s = good(); mutate(s);
    assert.ok(validateHumanSteps(s)
      .some((f) => /human_step_surface_not_prepared/.test(f)));
  }
});

test('missing why-irreducible, vague destination, multi-line ask fail', () => {
  let s = good(); s[0].whyIrreducible = 'needed';
  assert.ok(validateHumanSteps(s).some((f) => /whyIrreducible/.test(f)));
  s = good(); s[0].destinationUrl = 'github.com';
  s[0].surfacePrepared.directLink = 'github.com';
  assert.ok(validateHumanSteps(s).some((f) => /destinationUrl/.test(f)));
  s = good(); s[0].instruction = 'First do this.\nThen do that.';
  assert.ok(validateHumanSteps(s).some((f) => /one line/.test(f)));
});

test('done without resume or declared blocker fails; blocker passes', () => {
  const s = good(); s[0].resumedWithoutNewOrder = false;
  assert.ok(validateHumanSteps(s).some((f) => /waiting_for_order/.test(f)));
  s[0].blockerDeclared = 'Waiting on provider quota reset, declared to owner.';
  assert.deepEqual(validateHumanSteps(s), []);
});

test('manual step list as primary with assisted surface possible fails', () => {
  // 2026-12-27 escape: deploy-secret paste presented as direct links +
  // manual steps while a prepared assisted surface existed.
  const s = good();
  s[0].presentation = { mode: 'manual_link', assistedSurfacePossible: true };
  assert.ok(validateHumanSteps(s)
    .some((f) => /manual_link presented as primary/.test(f)));
});

test('manual link passes only as declared fallback; secure capture passes', () => {
  let s = good();
  s[0].presentation = { mode: 'manual_link', assistedSurfacePossible: false };
  assert.ok(validateHumanSteps(s)
    .some((f) => /manualFallbackDeclared/.test(f)));
  s[0].presentation.manualFallbackDeclared =
    'Provider page blocks assisted browsers; owner device only.';
  assert.deepEqual(validateHumanSteps(s), []);
  s = good();
  s[0].presentation = { mode: 'secure_capture', assistedSurfacePossible: true };
  assert.deepEqual(validateHumanSteps(s), []);
});

test('missing presentation, assisted without takeover-only fail', () => {
  let s = good(); delete s[0].presentation;
  assert.ok(validateHumanSteps(s).some((f) => /presentation/.test(f)));
  s = good(); s[0].presentation.takeoverOnlyForAct = false;
  assert.ok(validateHumanSteps(s).some((f) => /takeoverOnlyForAct/.test(f)));
});

test('assisted card without assisted-surface link in message fails', () => {
  // Owner rule 2026-12-27: whenever the assisted browser is mentioned,
  // the same message carries the link/card that opens the assisted
  // surface — the destination URL alone is the manual path, rejected.
  let s = good(); delete s[0].presentation.linkInMessage;
  assert.ok(validateHumanSteps(s).some((f) => /linkInMessage/.test(f)));
  s = good();
  s[0].presentation.linkInMessage =
    'https://github.com/owner/app/settings/secrets/actions/new';
  assert.ok(validateHumanSteps(s).some((f) => /linkInMessage/.test(f)));
});

test('confirmation ask for already-authorized work fails', () => {
  // 2026-12-29 escape: agent could already act (credentials/access
  // existed, action authorized) and asked anyway.
  for (const mutate of [
    (s) => { s[0].act = 'approve_publication';
             s[0].authorization.alreadyAuthorized = true; },
    (s) => { s[0].attempts.doableWithExistingAccess = true; },
    (s) => { delete s[0].authorization; },
    (s) => { s[0].authorization.gap = 'needed'; },
  ]) {
    const s = good(); mutate(s);
    assert.ok(validateHumanSteps(s).some((f) =>
      /asking_confirmation_for_authorized_action|owner_ordered_doable_steps/.test(f)),
      JSON.stringify(validateHumanSteps(s)));
  }
});

test('human step without exhausted attempts fails', () => {
  for (const mutate of [
    (s) => { delete s[0].attempts; },
    (s) => { s[0].attempts.routesTried = []; },
    (s) => { s[0].attempts.existingAccessChecked = false; },
    (s) => { s[0].attempts.routesTried =
      [{ route: 'browser_console', blocker: 'failed' }]; },
    (s) => { s[0].attempts.routesTried =
      [{ route: 'asked_owner', blocker: 'Owner has not replied to the confirmation question yet.' }]; },
  ]) {
    const s = good(); mutate(s);
    assert.ok(validateHumanSteps(s)
      .some((f) => /attempts_not_exhausted/.test(f)),
      JSON.stringify(validateHumanSteps(s)));
  }
  // Concrete exhausted routes pass: API 403 + console needs owner auth.
  const s = good();
  s[0].attempts.routesTried = [
    { route: 'api', blocker: 'Provider API returned 403: token lacks the scope to create this credential.' },
    { route: 'browser_console', blocker: 'Console session is signed out; only the owner password/2FA can sign in.' },
  ];
  assert.deepEqual(validateHumanSteps(s), []);
});
