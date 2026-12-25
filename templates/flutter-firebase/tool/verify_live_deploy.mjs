#!/usr/bin/env node
// Post-deploy live assertion: the deployed site must serve THIS commit's
// marker, not a stale fallback. A green deploy step proves an upload was
// accepted; only fetching the marker proves new content is live.
//
// CI writes build/web/version.json ({"sha": "<commit>"}) before the
// Hosting deploy, then runs:
//   node tool/verify_live_deploy.mjs \
//     --url https://<project>.web.app/version.json --expect "$GITHUB_SHA"
// Retries while the CDN propagates; exits 1 if the marker stays stale,
// missing, or masked by the SPA fallback (index.html served with 200).
// Marker generation: --write-marker <path> --expect <sha>.

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

export function parseMarker(body) {
  try {
    const sha = JSON.parse(body)?.sha;
    return typeof sha === 'string' && sha ? sha : null;
  } catch {
    return null; // HTML fallback, empty body, anything not our marker
  }
}

export async function checkMarker({
  url, expect, attempts = 12, delayMs = 5000,
  fetchFn = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
}) {
  let seen = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const bust = `${url}${url.includes('?') ? '&' : '?'}cb=${Date.now()}-${attempt}`;
      const res = await fetchFn(bust, { headers: { 'cache-control': 'no-cache' } });
      seen = res.ok ? parseMarker(await res.text()) : null;
    } catch {
      seen = null; // network blip during propagation: retry, then fail
    }
    if (seen === expect) return { ok: true, seen, attempts: attempt };
    if (attempt < attempts) await sleep(delayMs);
  }
  return { ok: false, seen, attempts };
}

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const expect = arg('--expect');
  const writeMarker = arg('--write-marker');
  if (!expect || (!writeMarker && !arg('--url'))) {
    console.error('usage: verify_live_deploy.mjs --url <version.json URL> --expect <sha> [--attempts N] [--delay-ms N]');
    console.error('   or: verify_live_deploy.mjs --write-marker <path> --expect <sha>');
    process.exit(2);
  }
  if (writeMarker) {
    mkdirSync(dirname(writeMarker), { recursive: true });
    writeFileSync(writeMarker, JSON.stringify({ sha: expect }) + '\n');
    console.log(`version marker written: ${writeMarker} (${expect})`);
  } else {
    const url = arg('--url');
    const r = await checkMarker({
      url, expect,
      attempts: Number(arg('--attempts') ?? 12),
      delayMs: Number(arg('--delay-ms') ?? 5000),
    });
    if (!r.ok) {
      console.error(`live deploy NOT verified: ${url} serves marker ` +
        `${r.seen ?? '(none/fallback)'} after ${r.attempts} attempts, expected ${expect} — ` +
        'the new build is not live; do not report this deploy as done.');
      process.exit(1);
    }
    console.log(`live deploy verified: ${url} serves ${expect} (attempt ${r.attempts})`);
  }
}
