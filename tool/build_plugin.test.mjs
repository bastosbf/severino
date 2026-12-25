import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { buildPackage, checkPackage, compareVersions, contentHash, PLUGIN_VERSION, readReleaseRecord, versionGateFailures, writePackage } from './build_plugin.mjs';
// Next patch above the real version — never hardcode a bump target, it
// collides with the real PLUGIN_VERSION as soon as that bump ships.
const BUMPED = PLUGIN_VERSION.replace(/\d+$/, (n) => String(Number(n) + 1));

function fixture(skills = { alpha: 'Do alpha things. Use when alpha is needed.' }) {
  const root = mkdtempSync(join(tmpdir(), 'severino-plugin-'));
  for (const [name, description] of Object.entries(skills)) {
    const dir = join(root, 'skills', name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${name}\n`);
  }
  return root;
}
const put = (root, rel, text) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
};

test('builds marketplace, manifest, README and one copy per skill', () => {
  const root = fixture({ alpha: 'Do alpha. Use when alpha.', beta: 'Do beta. Use for beta.' });
  const files = buildPackage(root);
  const marketplace = JSON.parse(files.get('.claude-plugin/marketplace.json'));
  assert.equal(marketplace.name, 'severino');
  assert.equal(marketplace.plugins[0].source, './plugin/claude');
  const manifest = JSON.parse(files.get('plugin/claude/.claude-plugin/plugin.json'));
  assert.equal(manifest.name, 'severino');
  // Honest label: Lite/skills-only everywhere it presents itself, never
  // promising agents/gates/template.
  for (const desc of [manifest.description, marketplace.metadata.description,
      marketplace.plugins[0].description]) {
    assert.match(desc, /Severino Lite \(skills-only\)/);
    assert.match(desc, /No agents, gates, or template/);
  }
  assert.match(files.get('plugin/claude/README.md'), /# Severino Lite/);
  assert.match(files.get('plugin/claude/README.md'), /does\nnot deliver the full Severino system/);
  assert.ok(files.get('plugin/claude/skills/alpha/SKILL.md').includes('# alpha'));
  assert.ok(files.get('plugin/claude/README.md').includes('/severino:beta'));
  // Skills-only: no agents/hooks/MCP components in the package.
  for (const rel of files.keys())
    assert.ok(!/agents\/|hooks\/|\.mcp\.json/.test(rel), `unexpected component ${rel}`);
  rmSync(root, { recursive: true, force: true });
});

test('write then check passes; hand-edit, missing and orphan all fail', () => {
  const root = fixture();
  writePackage(root);
  assert.deepEqual(checkPackage(root), []);

  put(root, 'plugin/claude/skills/alpha/SKILL.md', 'hand edited');
  assert.match(checkPackage(root).join('\n'), /drifted/);
  writePackage(root);

  rmSync(join(root, 'plugin/claude/.claude-plugin/plugin.json'));
  assert.match(checkPackage(root).join('\n'), /missing/);
  writePackage(root);

  put(root, 'plugin/claude/skills/ghost/SKILL.md', 'orphan');
  assert.match(checkPackage(root).join('\n'), /not generated/);
  // Regenerating removes the stale orphan instead of blessing it.
  writePackage(root);
  assert.deepEqual(checkPackage(root), []);
  rmSync(root, { recursive: true, force: true });
});

test('skill edited at source makes the package drift until regenerated', () => {
  const root = fixture();
  writePackage(root);
  put(root, 'skills/alpha/SKILL.md', '---\nname: alpha\ndescription: Do alpha better. Use when alpha.\n---\n\n# alpha v2\n');
  assert.match(checkPackage(root).join('\n'), /drifted/);
  // Regenerating changed content under the same version is refused by
  // the bump gate (see dedicated test); a bump regenerates cleanly.
  writePackage(root, BUMPED);
  assert.ok(readFileSync(join(root, 'plugin/claude/skills/alpha/SKILL.md'), 'utf8').includes('alpha v2'));
  assert.deepEqual(checkPackage(root, BUMPED), []);
  rmSync(root, { recursive: true, force: true });
});

test('weak trigger or name mismatch fails the build closed', () => {
  const weak = fixture({ alpha: 'Does alpha things sometimes.' });
  assert.throws(() => buildPackage(weak), /trigger clause/);
  rmSync(weak, { recursive: true, force: true });

  const root = fixture();
  put(root, 'skills/alpha/SKILL.md', '---\nname: other\ndescription: Do alpha. Use when alpha.\n---\n');
  assert.throws(() => buildPackage(root), /frontmatter name/);
  rmSync(root, { recursive: true, force: true });
});

test('bump gate: skill change without a version bump fails check and build; with bump, passes', () => {
  const root = fixture();
  writePackage(root, '0.1.0');
  assert.deepEqual(checkPackage(root, '0.1.0'), []);
  assert.equal(readReleaseRecord(root).version, '0.1.0');
  assert.equal(readReleaseRecord(root).contentHash, contentHash(root));

  // Seeded violation: edit the packaged skill, keep the version.
  put(root, 'skills/alpha/SKILL.md', '---\nname: alpha\ndescription: Do alpha. Use when alpha.\n---\n\n# alpha fixed\n');
  assert.match(versionGateFailures(root, '0.1.0').join('\n'), /only receive updates on a version change/);
  assert.match(checkPackage(root, '0.1.0').join('\n'), /bump PLUGIN_VERSION/);
  // The build itself refuses to bless new content under the old version.
  assert.throws(() => writePackage(root, '0.1.0'), /bump PLUGIN_VERSION/);
  // A downgrade or reuse of an older version is not a bump.
  assert.throws(() => writePackage(root, '0.0.9'), /bump PLUGIN_VERSION/);

  // Bump, rebuild: gate green, record moves with the package.
  writePackage(root, '0.1.1');
  assert.deepEqual(checkPackage(root, '0.1.1'), []);
  assert.equal(readReleaseRecord(root).version, '0.1.1');
  assert.equal(readReleaseRecord(root).contentHash, contentHash(root));
  // The old version no longer matches the registered release.
  assert.match(checkPackage(root, '0.1.0').join('\n'), /bump PLUGIN_VERSION|register the bump/);
  rmSync(root, { recursive: true, force: true });
});

test('bump gate: adding or removing a skill also forces a bump', () => {
  const root = fixture();
  writePackage(root, '1.0.0');
  put(root, 'skills/beta/SKILL.md', '---\nname: beta\ndescription: Do beta. Use for beta.\n---\n\n# beta\n');
  assert.match(versionGateFailures(root, '1.0.0').join('\n'), /bump PLUGIN_VERSION/);
  writePackage(root, '1.1.0');
  assert.deepEqual(checkPackage(root, '1.1.0'), []);
  rmSync(join(root, 'skills/beta'), { recursive: true, force: true });
  assert.match(versionGateFailures(root, '1.1.0').join('\n'), /bump PLUGIN_VERSION/);
  rmSync(root, { recursive: true, force: true });
});

test('bump gate: missing or malformed release record fails closed', () => {
  const root = fixture();
  // Never built: check fails instead of assuming the state is fine.
  assert.match(checkPackage(root, '0.1.0').join('\n'), /plugin_release\.json: missing/);
  writePackage(root, '0.1.0');
  put(root, 'tool/plugin_release.json', '{"version":"banana","contentHash":"x"}');
  assert.throws(() => checkPackage(root, '0.1.0'), /not x\.y\.z semver/);
  put(root, 'tool/plugin_release.json', 'not json');
  assert.throws(() => checkPackage(root, '0.1.0'), /invalid JSON/);
  rmSync(root, { recursive: true, force: true });
});

test('compareVersions orders semver numerically', () => {
  assert.ok(compareVersions('0.1.1', '0.1.0') > 0);
  assert.ok(compareVersions('0.2.0', '0.10.0') < 0);
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
  assert.throws(() => compareVersions('1.0', '1.0.0'), /semver/);
});
