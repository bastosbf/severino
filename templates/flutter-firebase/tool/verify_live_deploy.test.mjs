// Live-deploy marker self-tests (no network: injected fetch fixtures).
// node --test tool/verify_live_deploy.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { checkMarker, parseMarker } from './verify_live_deploy.mjs';

const NEW = 'abc123new';
const OLD = 'def456old';
const noSleep = async () => {};
const serving = (bodies) => {
  let i = 0;
  return async () => {
    const body = bodies[Math.min(i++, bodies.length - 1)];
    return body === null
      ? { ok: false, text: async () => 'not found' }
      : { ok: true, text: async () => body };
  };
};
const check = (fetchFn, attempts = 3) => checkMarker({
  url: 'https://example.web.app/version.json', expect: NEW,
  attempts, delayMs: 0, fetchFn, sleep: noSleep,
});

test('new marker served passes on first attempt', async () => {
  const r = await check(serving([JSON.stringify({ sha: NEW })]));
  assert.deepEqual(r, { ok: true, seen: NEW, attempts: 1 });
});

test('stale marker during propagation passes once new content lands', async () => {
  const r = await check(serving([
    JSON.stringify({ sha: OLD }), JSON.stringify({ sha: OLD }),
    JSON.stringify({ sha: NEW }),
  ]));
  assert.equal(r.ok, true);
  assert.equal(r.attempts, 3);
});

test('stale marker forever fails (deploy claimed, old build live)', async () => {
  const r = await check(serving([JSON.stringify({ sha: OLD })]));
  assert.equal(r.ok, false);
  assert.equal(r.seen, OLD);
});

test('missing marker (404) fails', async () => {
  const r = await check(serving([null]));
  assert.equal(r.ok, false);
  assert.equal(r.seen, null);
});

test('SPA fallback HTML with 200 fails, never counts as the marker', async () => {
  const r = await check(serving(['<!DOCTYPE html><html>old app</html>']));
  assert.equal(r.ok, false);
  assert.equal(r.seen, null);
});

test('network errors retry, then fail closed', async () => {
  const r = await check(async () => { throw new Error('ECONNRESET'); });
  assert.equal(r.ok, false);
});

test('parseMarker accepts only a sha string', () => {
  assert.equal(parseMarker('{"sha":"x"}'), 'x');
  assert.equal(parseMarker('{"sha":42}'), null);
  assert.equal(parseMarker('{}'), null);
  assert.equal(parseMarker(''), null);
});
