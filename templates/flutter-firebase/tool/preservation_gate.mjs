// Preservation contract: an overwriting operation preserves.
// Deploy, seed, reset, and migration overwrite live state. What the
// owner registered — config, bindings, credentials — is not the
// operation's to drop: the operation declares the expected
// config/bindings before it runs, checks them after it lands
// (fail-closed), and seed/reset never deletes or rotates an
// owner-registered credential or config. A green deploy that silently
// dropped a binding or reset a credential is a failed deploy.
// Shape (evidence.preservation or .severino/preservation.json):
// { operations: [{ id, kind: deploy|seed|reset|migration,
//   expected: [{name, kind: binding|config|credential,
//               source: owner|system}],
//   preserved: [name...],
//   deletesCredentials: false, rotatesCredentials: false,
//   postCheck: { checkedAt, result: pass|fail, missing: [name...],
//     loginSmoke: {result: pass} |
//                 {result: not_applicable, reason} } }] }
// Names only — never a credential value.
export const PRESERVATION_KINDS = ['deploy', 'seed', 'reset', 'migration'];

export function validatePreservation(preservation) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const ops = preservation?.operations;
  if (!Array.isArray(ops) || ops.length === 0) {
    fail('preservation: operations must declare every overwriting operation (deploy/seed/reset/migration) — undeclared overwrite is unchecked overwrite (overwrite_drops_binding)');
    return failures;
  }
  const ids = new Set();
  ops.forEach((op, i) => {
    const at = `preservation.operations[${i}] (${op?.id ?? '?'})`;
    if (!op?.id || ids.has(op.id)) fail(`${at}: id missing or duplicated`);
    ids.add(op?.id);
    if (!PRESERVATION_KINDS.includes(op?.kind))
      fail(`${at}: kind must be one of ${PRESERVATION_KINDS.join('|')}`);
    const expected = Array.isArray(op?.expected) ? op.expected : [];
    if (expected.length === 0)
      fail(`${at}: expected config/bindings must be declared before the operation overwrites — nothing declared, nothing checked (overwrite_drops_binding)`);
    const names = new Set();
    for (const e of expected) {
      if (!e?.name?.trim() || names.has(e.name))
        fail(`${at}: expected entry name missing or duplicated`);
      names.add(e?.name);
      if (!['binding', 'config', 'credential'].includes(e?.kind))
        fail(`${at}: expected '${e?.name}' kind must be binding|config|credential`);
      if (!['owner', 'system'].includes(e?.source))
        fail(`${at}: expected '${e?.name}' source must be owner|system — owner-registered state is what preservation protects`);
    }
    const preserved = new Set(Array.isArray(op?.preserved) ? op.preserved : []);
    for (const e of expected)
      if (e?.source === 'owner' && !preserved.has(e.name))
        fail(`${at}: owner-registered '${e.name}' is expected but not in preserved — the operation may drop it (overwrite_drops_binding)`);
    if (op?.deletesCredentials !== false || op?.rotatesCredentials !== false)
      fail(`${at}: deletesCredentials and rotatesCredentials must both be false — seed/reset/deploy never deletes or rotates a credential the owner registered (seed_deletes_credential)`);
    const pc = op?.postCheck ?? {};
    if (!pc.checkedAt || Number.isNaN(Date.parse(pc.checkedAt)))
      fail(`${at}: postCheck.checkedAt required — expected config/bindings are checked after the operation lands, not assumed (overwrite_drops_binding)`);
    if (pc.result !== 'pass')
      fail(`${at}: postCheck.result must be pass — a failed or unrun post-overwrite check fails closed (overwrite_drops_binding)`);
    const missing = Array.isArray(pc.missing) ? pc.missing : null;
    if (missing === null)
      fail(`${at}: postCheck.missing must list what the check found absent (empty = all present)`);
    else if (missing.length > 0)
      fail(`${at}: postCheck found missing ${missing.join(', ')} — the overwrite dropped declared config/binding (overwrite_drops_binding)`);
    const ls = pc.loginSmoke ?? {};
    const hasCredential = expected.some((e) => e?.kind === 'credential');
    if (hasCredential && ls.result === 'not_applicable')
      fail(`${at}: loginSmoke cannot be not_applicable when a credential is expected — real login after the overwrite is the proof it survived (seed_deletes_credential)`);
    else if (ls.result === 'not_applicable') {
      if (!(ls.reason?.trim().length >= 20))
        fail(`${at}: loginSmoke not_applicable requires a declared reason — silence is not a pass`);
    } else if (ls.result !== 'pass')
      fail(`${at}: postCheck.loginSmoke.result must be pass (real login after deploy/seed/reset) or not_applicable with a declared reason`);
  });
  return failures;
}
