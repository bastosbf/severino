// Public-app exception (owner decision 2026-12-29): a public app with
// optional login, public data, and a simple admin model is a declared
// shape, not a failed membership model. The exception is executable and
// narrow — it is not a free pass:
//
//   .severino/public-app.json
//   {
//     "publicApp": true, "login": "optional", "adminModel": "simple",
//     "anonymousWrite": false,
//     "decidedBy": "owner", "date": "2026-12-29", "reason": "...",
//     "publicCollections": [
//       { "name": "items", "fields": ["name", "price"],
//         "personalData": false,
//         "justification": "Catalog data published for everyone; no personal data." }
//     ]
//   }
//
// With a valid declaration the gate accepts: public read (get/list) on
// exactly the declared collections, a simple admins/{uid} model with a
// last-admin guard and a closed one-time claim, and writes that stay
// admin or authenticated-and-validated. Everything else still fails:
// public read on an undeclared collection, any public/anonymous write,
// unvalidated writes into a public collection, a reopenable admin
// claim, privilege escalation, a declared collection carrying personal
// fields, and declaration/rules drift in either direction. Without the
// declaration nothing changes: the full accounts model applies and an
// unconditional allow fails as open rules.
//
// Limits, declared: rules shapes are parsed statically (match blocks +
// allow statements); a condition hidden behind a helper function other
// than isAdmin()/signedIn() is judged by the emulator rules tests,
// whose negative cases this gate requires by name. Field lists are the
// owner's declaration — the gate checks them for personal-data shapes,
// the Judge verifies the live documents carry nothing more.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PERSONAL_FIELD =
  /(e-?mail|phone|telefone|celular|cpf|cnpj|\brg\b|address|endere[cç]o|birth|nascimento|password|senha|token|secret|documento|passport|ssn)/i;
const COLLECTION_NAME = /^[A-Za-z][\w-]*(\/[A-Za-z][\w-]*)*$/;

function validateDeclaration(decl, failures) {
  const fail = (m) => failures.push(`public-app: ${m}`);
  if (decl?.publicApp !== true) fail('publicApp must be true');
  if (decl?.login !== 'optional')
    fail('login must be "optional" — the exception is for optional-login public apps (public_app_undeclared)');
  if (decl?.adminModel !== 'simple')
    fail('adminModel must be "simple" — a membership model needs no exception');
  if (decl?.anonymousWrite !== false)
    fail('anonymousWrite must be false — optional login never grants anonymous write (public_write)');
  if (decl?.decidedBy !== 'owner') fail('decidedBy must be "owner"');
  if (typeof decl?.reason !== 'string' || decl.reason.trim().length < 20)
    fail('reason must state why this app is public (20+ chars)');
  if (!decl?.date || Number.isNaN(Date.parse(decl.date)))
    fail('date must be a parseable date');
  const cols = decl?.publicCollections;
  if (!Array.isArray(cols) || !cols.length) {
    fail('publicCollections must declare at least one collection — public read without a declaration is open rules (public_app_undeclared)');
    return [];
  }
  const names = [];
  for (const col of cols) {
    const at = `publicCollections '${col?.name ?? '?'}'`;
    if (typeof col?.name !== 'string' || !COLLECTION_NAME.test(col.name)) {
      fail(`${at}: name must be a collection path like "items" or "items/prices"`);
      continue;
    }
    if (names.includes(col.name)) fail(`${at}: declared twice`);
    names.push(col.name);
    if (!Array.isArray(col.fields) || !col.fields.length ||
        col.fields.some((f) => typeof f !== 'string' || !f.trim()))
      fail(`${at}: fields must list the public fields — declaring a collection public without its fields is a blank check (public_collection_unjustified)`);
    else for (const f of col.fields)
      if (PERSONAL_FIELD.test(f))
        fail(`${at}: field '${f}' is personal data — a public collection never carries it (public_collection_personal_field)`);
    if (col.personalData !== false)
      fail(`${at}: personalData must be explicitly false (public_collection_unjustified)`);
    if (typeof col.justification !== 'string' ||
        col.justification.trim().length < 20)
      fail(`${at}: justification must say why this data is public (20+ chars) (public_collection_unjustified)`);
  }
  return names;
}

// Match blocks with their own allow statements (nested matches removed).
function matchBlocks(rules) {
  const blocks = [];
  const re = /\bmatch\s+(\/(?:[^\s{]|\{[^}]*\})+)\s*\{/g;
  let m;
  while ((m = re.exec(rules))) {
    const open = m.index + m[0].length - 1; // block brace, not a path wildcard
    let depth = 0, end = rules.length;
    for (let i = open; i < rules.length; i++) {
      if (rules[i] === '{') depth++;
      else if (rules[i] === '}' && --depth === 0) { end = i; break; }
    }
    blocks.push({ path: m[1], start: m.index, open, end,
      body: rules.slice(open + 1, end) });
  }
  for (const b of blocks) {
    let own = b.body;
    for (const n of blocks)
      if (n !== b && n.start > b.open && n.end <= b.end)
        own = own.replace(rules.slice(n.start, n.end + 1), '');
    b.own = own;
    b.literals = b.path.split('/').filter((s) => s && !s.startsWith('{'));
    b.wildcard = b.path.split('/').find((s) => /^\{\w+\}$/.test(s))
      ?.slice(1, -1) ?? null;
    b.allows = [...own.matchAll(/\ballow\s+([\w,\s]+?)\s*:\s*if\s+([^;]+);/g)]
      .map((a) => ({
        verbs: a[1].split(',').map((v) => v.trim()).flatMap((v) =>
          v === 'read' ? ['get', 'list']
          : v === 'write' ? ['create', 'update', 'delete'] : [v]),
        cond: a[2].trim(),
      }));
  }
  return blocks.filter((b) =>
    b.path !== '/databases/{database}/documents');
}

const isPublicCond = (cond) =>
  cond === 'true' || /request\.auth\s*==\s*null/.test(cond);
const hasAuth = (cond) =>
  /request\.auth/.test(cond) || /\b(isAdmin|signedIn|isActiveMember)\s*\(/.test(cond);
const bootstrapGuard = (cond) =>
  /!exists\([\s\S]*?setup\/bootstrap\)/.test(cond);
const validated = (cond) =>
  /request\.resource\.data|keys\(\)\.hasOnly|\bvalid\w*\s*\(/.test(cond);

export function checkPublicApp(root) {
  const declPath = join(root, '.severino/public-app.json');
  if (!existsSync(declPath))
    return { applies: false, failures: [], publicCollections: [] };
  const failures = [];
  let decl;
  try { decl = JSON.parse(readFileSync(declPath, 'utf8')); }
  catch { return { applies: false, failures: [
    'public-app: .severino/public-app.json is not valid JSON'], publicCollections: [] }; }
  const declared = validateDeclaration(decl, failures);
  // A contradictory auth declaration means the exception claim is stale.
  const authPath = join(root, '.severino/auth.json');
  if (existsSync(authPath)) {
    try {
      const auth = JSON.parse(readFileSync(authPath, 'utf8'));
      if (auth?.login && auth.login !== 'optional')
        failures.push(`public-app: .severino/auth.json declares login "${auth.login}" but public-app.json claims optional — reconcile the declarations`);
    } catch { /* invalid auth.json fails in severino_gate */ }
  }
  if (failures.length)
    return { applies: false, failures, publicCollections: declared };

  const fail = (m) => failures.push(`public-app: ${m}`);
  const rulesPath = join(root, 'firestore.rules');
  if (!existsSync(rulesPath)) {
    fail('firestore.rules missing — declared public collections have no rules to judge');
    return { applies: true, failures, publicCollections: declared };
  }
  const rules = readFileSync(rulesPath, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const blocks = matchBlocks(rules);
  const declaredSet = new Set(declared);
  const publicReadGranted = new Set();

  // Simple admin: isAdmin() bound to an admins doc / role / claim, with
  // an admins (or memberships) block carrying the last-admin guard.
  const isAdminFn = rules.match(
    /function\s+isAdmin\s*\([^)]*\)\s*\{([\s\S]*?)\n\s*\}/)?.[1] ?? '';
  if (!/request\.auth/.test(isAdminFn) ||
      !/(admins\/|role\s*==\s*'admin'|token\.admin)/.test(isAdminFn))
    fail('no simple-admin isAdmin() bound to request.auth + admins/{uid} (or role/claim) — the exception still needs an admin model (simple_admin_missing)');
  const adminBlocks = blocks.filter((b) =>
    ['admins', 'memberships'].includes(b.literals[0]) &&
    b.literals.length === 1);
  if (!adminBlocks.length)
    fail('no admins/{uid} block — simple admin still needs a last-admin guard in rules (last_admin_guard_missing)');
  for (const b of adminBlocks) {
    const guardVar = b.wildcard ?? 'uid';
    const guarded = b.allows.some((a) =>
      a.verbs.some((v) => ['update', 'delete'].includes(v)) &&
      new RegExp(`\\b${guardVar}\\s*!=\\s*request\\.auth\\.uid`).test(a.cond));
    if (!guarded)
      fail(`${b.path} update/delete has no ${guardVar} != request.auth.uid self-guard — the last admin can remove themselves (last_admin_guard_missing)`);
  }

  for (const b of blocks) {
    const name = b.literals.join('/');
    const isDeclaredPublic = declaredSet.has(name);
    for (const a of b.allows) {
      const reads = a.verbs.filter((v) => ['get', 'list'].includes(v));
      const writes = a.verbs.filter((v) =>
        ['create', 'update', 'delete'].includes(v));
      if (reads.length && isPublicCond(a.cond)) {
        if (isDeclaredPublic) publicReadGranted.add(name);
        else fail(`${b.path} grants public read but '${name}' is not declared public — undeclared collections stay deny-by-default (public_read_undeclared)`);
      }
      if (writes.length && isPublicCond(a.cond))
        fail(`${b.path} grants public ${writes.join('/')} — public data is read-only for the public (public_write)`);
      else if (writes.length && a.cond !== 'false' && !hasAuth(a.cond) &&
          !bootstrapGuard(a.cond))
        fail(`${b.path} allows ${writes.join('/')} without auth/admin — anonymous write (anonymous_write)`);
      // Writes into a public collection: admin, or signed-in + validated.
      if (isDeclaredPublic && writes.some((v) => v !== 'delete') &&
          a.cond !== 'false' && !/\bisAdmin\s*\(/.test(a.cond) &&
          !(hasAuth(a.cond) && validated(a.cond)))
        fail(`${b.path} write is neither admin nor authenticated-and-validated — public collections are not a write free-for-all (public_write_unvalidated)`);
      if (isDeclaredPublic && writes.includes('delete') &&
          a.cond !== 'false' && !/\bisAdmin\s*\(/.test(a.cond) &&
          !/request\.auth\.uid\s*==/.test(a.cond))
        fail(`${b.path} delete is not admin/owner-gated (public_write_unvalidated)`);
      // Privilege escalation: admin/membership grants and role changes
      // need an existing admin or the one-time bootstrap guard.
      if (['admins', 'memberships'].includes(b.literals[0]) &&
          writes.some((v) => ['create', 'update'].includes(v)) &&
          a.cond !== 'false' && !/\bisAdmin\s*\(/.test(a.cond) &&
          !bootstrapGuard(a.cond))
        fail(`${b.path} ${writes.join('/')} without isAdmin() or the one-time bootstrap guard — anyone can grant themselves admin (admin_claim_open)`);
      if (b.literals[0] === 'users' && /\brole\b/.test(b.own) &&
          writes.includes('update') && a.cond !== 'false' &&
          !/\bisAdmin\s*\(/.test(a.cond) &&
          !/request\.resource\.data\.role\s*==\s*resource\.data\.role/.test(a.cond))
        fail(`${b.path} update can change role without isAdmin() or a role-unchanged guard — self-escalation (privilege_escalation)`);
      if (name === 'setup/bootstrap' && writes.includes('create') &&
          a.cond !== 'false' && !bootstrapGuard(a.cond) &&
          !/\bisAdmin\s*\(/.test(a.cond))
        fail('setup/bootstrap create has no one-time guard — the admin claim window never closes (admin_claim_open)');
    }
  }
  // Drift both ways: declared but not granted / not present.
  for (const name of declared) {
    if (!blocks.some((b) => b.literals.join('/') === name))
      fail(`declared public collection '${name}' has no match block in firestore.rules — declaration/rules drift`);
    else if (!publicReadGranted.has(name))
      fail(`declared public collection '${name}' grants no public read in rules — declaration/rules drift`);
  }
  // Emulator proof by name: the negative cases the static shape cannot
  // fully prove must exist as rules tests.
  const rulesTestPath = join(root, 'test/rules.test.mjs');
  if (!existsSync(rulesTestPath))
    fail('test/rules.test.mjs missing — public-app negative cases unproven in the emulator');
  else {
    const t = readFileSync(rulesTestPath, 'utf8');
    if (!/assertFails/.test(t))
      fail('test/rules.test.mjs has no assertFails — deny cases unproven');
    for (const [re, msg] of [
      [/last admin/i, 'rules tests lack the last-admin guard case'],
      [/(anonymous|public|signed-out|unauthenticated)[^\n]*(write|create|update|delete)|cannot write/i,
        'rules tests lack the anonymous/public write-denied case'],
      [/(cannot|can not|never)[^\n]*(become admin|grant (themselves )?admin|escalat)|escalation/i,
        'rules tests lack the privilege-escalation negative case'],
    ]) if (!re.test(t)) fail(msg);
  }
  return { applies: true, failures, publicCollections: declared };
}
