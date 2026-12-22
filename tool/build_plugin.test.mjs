import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { buildPackage, checkPackage, writePackage } from './build_plugin.mjs';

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
  writePackage(root);
  assert.ok(readFileSync(join(root, 'plugin/claude/skills/alpha/SKILL.md'), 'utf8').includes('alpha v2'));
  assert.deepEqual(checkPackage(root), []);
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
