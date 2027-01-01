import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyTask, validateRoute } from './tier_route.mjs';

test('simple bugfix routes light, index only passes', () => {
  assert.equal(classifyTask({ kind: 'bugfix' }).tier, 'light');
  assert.deepEqual(validateRoute({ kind: 'bugfix', tier: 'light', loadedSets: ['tier-light'], loadedWords: 91 }), []);
});
test('mutant: personal data declared light fails', () => {
  const f = validateRoute({ kind: 'bugfix', tier: 'light', signals: { personalData: true }, loadedSets: ['tier-light'] });
  assert.ok(f.some((x) => x.includes('never route light')));
});
test('mutant: deploy without boundary load fails', () => {
  const f = validateRoute({ kind: 'config', tier: 'boundary', signals: { deploy: true }, loadedSets: [] });
  assert.ok(f.some((x) => x.includes('requires load set core-change')));
});
test('mutant: light task loading full prose fails cost side', () => {
  const f = validateRoute({ kind: 'refactor', tier: 'light', loadedSets: ['core-change', 'ux-design'], loadedWords: 4000 });
  assert.equal(f.length, 2);
});
test('UX feature with required sets passes boundary', () => {
  assert.deepEqual(validateRoute({ kind: 'feature', tier: 'boundary', signals: { userFacingUx: true, auth: true }, loadedSets: ['ux-design', 'ux-judge-boundary', 'identity'] }), []);
});
test('unknown kind fails closed to boundary', () => {
  assert.equal(classifyTask({ kind: 'whatever' }).tier, 'boundary');
});
