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
