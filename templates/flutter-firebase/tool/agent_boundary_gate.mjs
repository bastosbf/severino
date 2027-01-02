// Agent-boundary gate — three machine-checkable holes a green build
// used to hide (validated 2026-12-29 against external evidence that
// functional correctness and convention/quality diverge, that a
// secret inside an agent sandbox is a secret on a third-party
// machine, and that pinned model IDs/prices expire on vendor dates):
//
// 1. quality_convention: correctness (tests) and quality/convention
//    (lint config intact, analyze + format check in CI) are separate
//    verdicts. A passing test suite never proves conventions held,
//    and a blanket lint suppression is not a convention.
// 2. credential_scope: every CI secret a workflow consumes is
//    declared by NAME in .severino/credentials.json with least-
//    privilege scope, where it lives, and agent access. Production
//    credentials never live permanently in the agent environment;
//    agent access is none or ephemeral. Names only, never values.
// 3. analytics_declaration: collection is declared or it does not
//    happen. Every custom event in code is named in
//    .severino/analytics.json (3-5 max, purpose, PII-free parameters,
//    success metric); user IDs/properties and device identifiers
//    (fingerprinting) fail unless declared with purpose. Hidden
//    collection is the defect, declared minimal collection is not.
// 5. mcp_server_declaration: a tool/MCP server config executes
//    third-party code at agent startup. Every configured server is
//    declared in .severino/mcp-servers.json (exact pinned version,
//    official/vendor/local source — never a search-suggested package
//    name); unpinned/latest installs and literal secrets in config
//    env fail. No config, no burden.
// 6. permission_deny_bypass: a deny rule that only binds one tool
//    path is not a deny rule. Committed agent config must not carry
//    approve-all / bypass-permissions / wildcard-shell grants that
//    route around deny rules (shell reads what file-read denied,
//    e.g. .env), and a real .env never sits in the repo tree.
// 4. model_pin_review: a hardcoded model ID in app code is a pin
//    with an expiry. It must be declared in .severino/model-pins.json
//    with a reviewBy date (not past, horizon <= 180 days) and a
//    priceBasis that is not introductory/preview pricing — vendor
//    deprecations and price steps are scheduled, not surprises.
//    Price is dated (priceAsOf + priceValidUntil); caching claims
//    carry measured cache write/read tokens, not a typed ratio.
// 7. agent_publication: an agent that publishes on its own declares
//    allowed destinations, artifact review, kill switch, credential
//    rotation, owner-intent confirmation separate from signature
//    verification, and an incident owner/deadline/report route in
//    .severino/publication.json. A signature proves who signed,
//    never that the owner intended this artifact for this place.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', '.dart_tool', '.firebase']);
const MODEL_ID = /\b(gemini-[a-z0-9][a-z0-9.-]*|gpt-[0-9][a-z0-9.-]*|claude-[a-z0-9][a-z0-9.-]*|grok-[0-9][a-z0-9.-]*|deepseek-[a-z0-9][a-z0-9.-]*|qwen[0-9][a-z0-9.-]*|mistral-[a-z0-9][a-z0-9.-]*|llama-?[0-9][a-z0-9.-]*|o[0-9]-(?:mini|preview)[a-z0-9.-]*)\b/g;
// Broad = the whole role is generic. Narrow product roles that merely
// end in -admin (hosting-admin, rules-admin) are the least-privilege
// answer, not the violation.
const BROAD_SCOPE = /^(owner|editor|admin|administrator|root|\*|roles\/(owner|editor))$/i;

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function readJson(root, rel, failures, label) {
  const p = join(root, rel);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); }
  catch { failures.push(`${label}: ${rel} is not valid JSON`); return null; }
}

export function checkAgentBoundaries(root, { now = Date.now() } = {}) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const rel = (p) => relative(root, p).split(sep).join('/');
  const files = walk(root);
  const text = (p) => readFileSync(p, 'utf8');
  const dartFiles = files.filter((p) => rel(p).startsWith('lib/') && p.endsWith('.dart'));
  const workflows = files.filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(rel(p)));

  // --- 1. Quality/convention, separate from correctness -------------------
  if (dartFiles.length) {
    const ao = join(root, 'analysis_options.yaml');
    if (!existsSync(ao) || !/include:\s*package:(flutter_)?lints\//.test(text(ao)))
      fail('quality_convention: analysis_options.yaml must include package:flutter_lints (or lints) — tests passing is correctness, not convention; lint config removed/weakened fails separately');
    for (const p of dartFiles) {
      for (const line of text(p).split('\n')) {
        const m = line.match(/ignore_for_file:\s*(.*)$/);
        if (m && (!m[1].trim() || /type\s*=\s*lint/.test(m[1])))
          fail(`quality_convention: blanket ignore_for_file in ${rel(p)} — suppress specific codes with a reason, never the whole file`);
      }
    }
    for (const p of workflows) {
      const y = text(p);
      if (!/flutter (test|build)|firebase deploy|action-hosting-deploy/.test(y)) continue;
      if (!/flutter analyze/.test(y))
        fail(`quality_convention: ${rel(p)} builds/deploys without flutter analyze — convention verdict missing, green tests do not cover it`);
      if (!/(dart|flutter) format[^\n]*--set-exit-if-changed/.test(y))
        fail(`quality_convention: ${rel(p)} has no format check (dart format --set-exit-if-changed) — formatting convention is gate-enforced, not reviewer taste`);
    }
  }

  // --- 2. Credential scope / agent-environment boundary -------------------
  const secretNames = new Set();
  for (const p of workflows)
    for (const m of text(p).matchAll(/secrets\.([A-Z][A-Z0-9_]*)/g))
      if (m[1] !== 'GITHUB_TOKEN') secretNames.add(m[1]);
  if (secretNames.size) {
    const decl = readJson(root, '.severino/credentials.json', failures, 'credential_scope');
    const entries = Array.isArray(decl?.credentials) ? decl.credentials : [];
    if (!decl)
      fail(`credential_scope: workflows consume secret(s) ${[...secretNames].join(', ')} with no .severino/credentials.json declaration — undeclared credential scope is unchecked scope (names only, never values)`);
    for (const name of secretNames) {
      const e = entries.find((c) => c?.name === name);
      if (!e) {
        if (decl) fail(`credential_scope: secret ${name} used in workflows but not declared in .severino/credentials.json`);
        continue;
      }
      const scope = Array.isArray(e.scope) ? e.scope : [];
      if (!scope.length)
        fail(`credential_scope: ${name} declares no scope — least-privilege roles are named, not assumed`);
      for (const s of scope)
        if (BROAD_SCOPE.test(String(s)))
          fail(`credential_scope: ${name} scope '${s}' is broad (owner/editor/admin/*) — grant the narrow roles the job needs`);
      if (!['ci-secret', 'vault', 'platform-secret'].includes(e.livesIn))
        fail(`credential_scope: ${name} livesIn must be ci-secret|vault|platform-secret — a credential with no declared home drifts into chat, repo, or sandbox`);
      if (!['none', 'ephemeral'].includes(e.agentAccess))
        fail(`credential_scope: ${name} agentAccess must be none|ephemeral — a secret in the agent sandbox is a secret on a third-party machine; permanent agent access to ${e.production === true ? 'a production ' : ''}credential fails`);
      if (typeof e.production !== 'boolean')
        fail(`credential_scope: ${name} must declare production true|false — production scope is explicit, never inferred`);
    }
  }

  // --- 3. Pinned model IDs carry a review date ----------------------------
  const pins = new Map();
  const pinDecl = readJson(root, '.severino/model-pins.json', failures, 'model_pin_review');
  for (const pin of Array.isArray(pinDecl?.pins) ? pinDecl.pins : []) {
    if (pin?.id) pins.set(pin.id, pin);
    const reviewBy = Date.parse(pin?.reviewBy ?? '');
    if (Number.isNaN(reviewBy))
      fail(`model_pin_review: pin '${pin?.id ?? '?'}' has no parseable reviewBy — a pinned model ID without a review date expires silently`);
    else if (reviewBy < now)
      fail(`model_pin_review: pin '${pin.id}' reviewBy ${pin.reviewBy} is past — vendor deprecation/price dates do not wait; re-review or re-pin`);
    else if (reviewBy - now > 180 * 24 * 3600 * 1000)
      fail(`model_pin_review: pin '${pin.id}' reviewBy ${pin.reviewBy} is over 180 days out — that is not a review date, it is forgetting with a date`);
    if (/-(latest|auto)$/.test(pin?.id ?? ''))
      fail(`model_pin_review: pin '${pin.id}' is a floating/routed alias (model_alias_routed) — served and billed model can change under the name; pin the exact model ID`);
    if (!['standard', 'free-tier', 'owner-key'].includes(pin?.priceBasis))
      fail(`model_pin_review: pin '${pin?.id ?? '?'}' priceBasis must be standard|free-tier|owner-key — introductory/preview pricing never anchors architecture or cost claims`);
    const priceAsOf = Date.parse(pin?.priceAsOf ?? '');
    const priceValidUntil = Date.parse(pin?.priceValidUntil ?? '');
    if (Number.isNaN(priceAsOf) || Number.isNaN(priceValidUntil))
      fail(`model_pin_review: pin '${pin?.id ?? '?'}' needs priceAsOf + priceValidUntil (model_price_undated) — an undated price is stale on arrival; vendor price steps are dated events`);
    else if (priceAsOf > now || priceValidUntil < now || priceValidUntil <= priceAsOf)
      fail(`model_pin_review: pin '${pin.id}' price window ${pin.priceAsOf}..${pin.priceValidUntil} does not cover today (model_price_expired) — re-price or re-pin before quoting cost`);
    else if (priceValidUntil - now > 180 * 24 * 3600 * 1000)
      fail(`model_pin_review: pin '${pin.id}' priceValidUntil ${pin.priceValidUntil} is over 180 days out — that is not a validity window, it is forgetting with a date`);
    if (pin?.costComponents !== undefined &&
        (!Array.isArray(pin.costComponents) ||
         pin.costComponents.some((c) => !['input', 'output', 'cache-read', 'cache-write', 'batch'].includes(c))))
      fail(`model_pin_review: pin '${pin?.id ?? '?'}' costComponents must list only input|output|cache-read|cache-write|batch — a cost claim names every component it includes`);
  }
  const scanDirs = ['lib/', 'web/', 'tool/'];
  for (const p of files) {
    const r = rel(p);
    if (!scanDirs.some((d) => r.startsWith(d))) continue;
    if (/\.test\.mjs$/.test(r) || r === 'tool/agent_boundary_gate.mjs') continue;
    if (!/\.(dart|js|mjs|ts|json|html)$/.test(r)) continue;
    for (const m of text(p).matchAll(/['"]?(?:model|modelId|model_id)['"]?\s*[:=]\s*['"](auto|default|latest)['"]/g))
      fail(`model_pin_review: routed model alias '${m[1]}' in ${r} (model_alias_routed) — an alias serves/bills an unnamed model; pin the exact ID in .severino/model-pins.json`);
    for (const m of text(p).matchAll(MODEL_ID))
      if (!pins.has(m[1]))
        fail(`model_pin_review: hardcoded model ID '${m[1]}' in ${r} with no .severino/model-pins.json entry (reviewBy + priceBasis) — pins expire on vendor schedules`);
  }

  // Prompt caching in code with no cache-write/read component on the
  // pin understates cost: cache-write is billed, often above input.
  const cacheUse = files.some((p) => {
    const r = rel(p);
    return scanDirs.some((d) => r.startsWith(d)) && /\.(dart|js|mjs|ts)$/.test(r) &&
      !/\.test\.mjs$/.test(r) && r !== 'tool/agent_boundary_gate.mjs' &&
      /cache_control|cachedContent|prompt_cache|cacheWrite|cache_write/.test(text(p));
  });
  if (cacheUse)
    for (const pin of pins.values()) {
      const cc = Array.isArray(pin.costComponents) ? pin.costComponents : [];
      if (!cc.includes('cache-write') || !cc.includes('cache-read'))
        fail(`model_pin_review: prompt caching used in code but pin '${pin.id}' costComponents does not declare cache-write+cache-read (model_pin_cache_cost_undeclared) — cache-write is a billed component, not free context`);
      const m = pin.cacheMeasurement;
      const measuredAt = Date.parse(m?.measuredAt ?? '');
      if (!(m?.writeTokens > 0) || !(m?.readTokens >= 0) || Number.isNaN(measuredAt) ||
          measuredAt > now || now - measuredAt > 90 * 24 * 3600 * 1000)
        fail(`model_pin_review: caching used but pin '${pin.id}' has no fresh cacheMeasurement {writeTokens>0, readTokens>=0, measuredAt<=90d} (model_cache_unmeasured) — cache economics are measured write/read tokens, never an assumed hit ratio`);
    }

  // --- 6. Deny rules hold on every path; no approve-all bypass --------
  for (const p of files) {
    const base = rel(p).split('/').pop();
    if (/^\.env(\..+)?$/.test(base) && !/\.(example|sample|template)$/.test(base))
      fail(`permission_deny_bypass: ${rel(p)} is a real env file in the repo tree (secret_env_committed) — secrets live in the vault/CI store, never beside the code an agent reads; only .env.example ships`);
  }
  const AGENT_CONFIG = /(^|\/)(\.claude|\.cursor|\.codex|\.vscode|\.taskling)\/[^/]+\.(json|toml|ya?ml)$|(^|\/)(opencode\.json|\.aider\.conf\.ya?ml|\.continue\/config\.json)$/;
  for (const p of files) {
    const r = rel(p);
    if (!AGENT_CONFIG.test(r)) continue;
    const y = text(p);
    if (/bypassPermissions|dangerously[-_]?skip[-_]?permissions|skip[-_]?permissions\s*[:=]\s*true/i.test(y))
      fail(`permission_deny_bypass: ${r} enables bypass-permissions — deny rules must hold on shell, file, and tool paths alike; no approve-all mode overrides them`);
    if (/["']?(approve[-_]?all|auto[-_]?approve|yolo)["']?\s*[:=]\s*true/i.test(y))
      fail(`permission_deny_bypass: ${r} enables approve-all/auto-approve — blanket approval routes around deny rules (shell reads what file-read denied); approval stays per-action for denied/sensitive paths`);
    let allowList = null;
    try { allowList = JSON.parse(y)?.permissions?.allow ?? null; } catch { /* toml/yaml: text shape below */ }
    const wildcard = Array.isArray(allowList)
      ? allowList.some((a) => /^(\*|Bash|shell|terminal)(\(\*\))?$/.test(String(a).trim()))
      : /["'](Bash|shell|terminal)\(\*\)["']/.test(y);
    if (wildcard)
      fail(`permission_deny_bypass: ${r} allow-lists wildcard shell/all tools — a shell wildcard reads every denied file (.env included) and runs tag/release/deploy unapproved; allow narrow commands, deny stays deny on every path`);
    // Narrow is not safe by itself: a read-only shell command aimed
    // outside the workspace reads what file tools were denied, and a
    // bash-only allow-list is still a full shell. Allow entries stay
    // inside the workspace and off secret/destructive/network verbs.
    const allowEntries = Array.isArray(allowList) ? allowList.map(String)
      : [...y.matchAll(/["'](Bash\([^"']*\))["']/g)].map((m) => m[1]);
    for (const entry of allowEntries) {
      const inner = entry.match(/^Bash\((.*)\)$/)?.[1] ?? '';
      if (!inner) continue;
      if (/(^|[\s'"])(\/|~\/|\.\.\/)/.test(inner) || /\.env\b/.test(inner))
        fail(`permission_deny_bypass: ${r} allow entry '${entry}' reaches outside the workspace or at env files (shell_allow_outside_workspace) — read-only shell outside the workspace still reads denied files; scope allow entries to workspace-relative paths`);
      if (/\b(rm|mv|dd|mkfs|shutdown|reboot|curl|wget|nc|ssh|scp|printenv|env)\b/.test(inner))
        fail(`permission_deny_bypass: ${r} allow entry '${entry}' allow-lists a destructive/network/environment verb (shell_allow_dangerous_verb) — blanket shell approval is approve-all with extra steps; those stay per-action`);
    }
  }

  // --- 7. Agent publication + incident route, declared or absent ----
  const pubTrigger = files.some((p) => {
    const r = rel(p);
    return AGENT_CONFIG.test(r) &&
      /["']?(auto[-_]?publish|publish[-_]?on[-_]?behalf|agent[-_]?publish)["']?\s*[:=]\s*true/i.test(text(p));
  });
  const pubDecl = readJson(root, '.severino/publication.json', failures, 'agent_publication');
  if (pubTrigger && !pubDecl)
    fail('agent_publication: agent config publishes on its own with no .severino/publication.json (agent_publication_undeclared) — declare allowed destinations, artifact review, kill switch, rotation, intent confirmation, and incident route before an agent ships anything');
  if (pubDecl) {
    const dests = Array.isArray(pubDecl.allowedDestinations) ? pubDecl.allowedDestinations : [];
    if (!dests.length || dests.some((d) => !/^https:\/\//.test(String(d))))
      fail('agent_publication: allowedDestinations must list exact https destinations (agent_publication_destination) — an agent publishes only where the owner named, never wherever a prompt points');
    if (!['owner-review', 'independent-judge'].includes(pubDecl.artifactReview))
      fail('agent_publication: artifactReview must be owner-review|independent-judge (agent_publication_unreviewed) — the publishing agent never reviews its own artifact');
    if (typeof pubDecl.killSwitch !== 'string' || pubDecl.killSwitch.trim().length < 10)
      fail('agent_publication: killSwitch missing/vague (agent_publication_no_kill_switch) — name how the owner stops publication immediately, without the agent cooperating');
    if (!(pubDecl.credentialRotationDays > 0 && pubDecl.credentialRotationDays <= 90))
      fail('agent_publication: credentialRotationDays must be 1-90 (agent_publication_rotation) — a publishing credential that never rotates outlives every incident');
    if (pubDecl.intentConfirmation !== 'owner-intent' || pubDecl.signatureVerification !== true)
      fail('agent_publication: intentConfirmation must be owner-intent AND signatureVerification true, as separate checks (signature_not_intent) — a valid signature proves who signed, never that the owner intended this artifact for this destination');
    const inc = pubDecl.incident ?? {};
    if (typeof inc.owner !== 'string' || !inc.owner.trim() ||
        !(inc.responseDeadlineHours > 0 && inc.responseDeadlineHours <= 72) ||
        typeof inc.reportTo !== 'string' || inc.reportTo.trim().length < 5)
      fail('agent_publication: incident needs owner + responseDeadlineHours (1-72) + reportTo (agent_incident_unowned) — an agent incident with no named owner, deadline, and report route is discovered by users, not handled');
  }

  // --- 5. Declared MCP/tool servers, pinned, no literal secrets ---------
  const MCP_CONFIGS = ['.mcp.json', 'mcp.json', '.cursor/mcp.json',
    '.vscode/mcp.json', '.claude/mcp.json'];
  const mcpConfigs = MCP_CONFIGS.filter((c) => existsSync(join(root, c)));
  if (mcpConfigs.length) {
    const decl = readJson(root, '.severino/mcp-servers.json', failures, 'mcp_server_declaration');
    const declared = new Map((Array.isArray(decl?.servers) ? decl.servers : [])
      .map((s) => [s?.name, s]));
    if (!decl)
      fail('mcp_server_declaration: MCP/tool server config present with no .severino/mcp-servers.json — a configured server runs third-party code at agent startup; declare name, exact version, and official/vendor/local source (mcp_server_undeclared)');
    for (const cfgRel of mcpConfigs) {
      const cfg = readJson(root, cfgRel, failures, 'mcp_server_declaration');
      const servers = cfg?.mcpServers ?? cfg?.servers ?? {};
      for (const [name, srv] of Object.entries(servers)) {
        const d = declared.get(name);
        if (!d) {
          if (decl) fail(`mcp_server_declaration: server '${name}' in ${cfgRel} not declared in .severino/mcp-servers.json (mcp_server_undeclared)`);
          continue;
        }
        if (!['official-registry', 'vendor', 'local'].includes(d.source))
          fail(`mcp_server_declaration: server '${name}' source must be official-registry|vendor|local — a package name found by search is not provenance (mcp_server_unpinned)`);
        const cmd = [srv?.command ?? '', ...(Array.isArray(srv?.args) ? srv.args : [])].join(' ');
        if (/\b(curl|wget)\b[^|]*\|\s*(sh|bash)/.test(cmd))
          fail(`mcp_server_declaration: server '${name}' installs by piping a download into a shell (mcp_server_unpinned)`);
        if (srv?.url) {
          if (!/^https:\/\//.test(srv.url) || d.url !== srv.url)
            fail(`mcp_server_declaration: remote server '${name}' url must be https and match its declaration (mcp_server_undeclared)`);
        } else if (/(^|\s)(npx|bunx|uvx|pipx|pnpm\s+dlx|yarn\s+dlx)(\s|$)/.test(cmd)) {
          if (!/^\d+\.\d+\.\d+/.test(d.version ?? '') || !d.package ||
              !cmd.includes(`${d.package}@${d.version}`) &&
              !cmd.includes(`${d.package}==${d.version}`))
            fail(`mcp_server_declaration: server '${name}' must install its declared package at an exact pinned version (package@x.y.z), never latest/range/search-suggested (mcp_server_unpinned)`);
        } else if (d.source !== 'local')
          fail(`mcp_server_declaration: server '${name}' runs a local command but is not declared source=local (mcp_server_undeclared)`);
        for (const [k, v] of Object.entries(srv?.env ?? {}))
          if (/(TOKEN|KEY|SECRET|PASSWORD)/i.test(k) && typeof v === 'string' &&
              v && !/^\$\{[^}]+\}$/.test(v))
            fail(`mcp_server_declaration: server '${name}' env ${k} holds a literal secret in config (mcp_secret_literal) — reference the vault/CI secret by placeholder, never the value`);
      }
    }
  }

  // --- 4. Declared analytics collection, no hidden identifiers ------------
  const codeFiles = files.filter((p) => /^(lib|web)\//.test(rel(p)) &&
    /\.(dart|js|mjs|ts|html)$/.test(rel(p)));
  const codeText = codeFiles.map(text).join('\n');
  const analyticsDeclPath = join(root, '.severino/analytics.json');
  if (/FirebaseAnalytics|logEvent|logAppOpen/.test(codeText) || existsSync(analyticsDeclPath)) {
    const decl = readJson(root, '.severino/analytics.json', failures, 'analytics_declaration');
    const events = Array.isArray(decl?.events) ? decl.events : [];
    if (!decl)
      fail('analytics_declaration: analytics collects with no .severino/analytics.json — declare success metric, 3-5 events with purpose, and any identifier; undeclared collection is hidden collection');
    else {
      if (typeof decl.vendor !== 'string' || decl.vendor.trim().length < 3 ||
          !Array.isArray(decl.subprocessors))
        fail('analytics_declaration: vendor + subprocessors inventory missing (telemetry_vendor_undeclared) — collected data goes to a named vendor and its subprocessors, inventoried before it flows, not discovered in a breach notice');
      if (typeof decl.successMetric !== 'string' || decl.successMetric.trim().length < 10)
        fail('analytics_declaration: successMetric missing/vague — name the number that tells the owner it works');
      if (events.length < 1 || events.length > 5)
        fail(`analytics_declaration: ${events.length} custom events declared — 1-5 intentional events tied to the success metric, no metric spam`);
      const PII = /^(email|phone|cpf|ssn|password|address|full_name|user_name|name|title|window_title|path|file_path|project_name|project|url|document_title)$/i;
      const seen = new Set();
      for (const e of events) {
        if (!/^[a-z][a-z0-9_]*$/.test(e?.name ?? ''))
          fail(`analytics_declaration: event '${e?.name ?? '?'}' is not snake_case`);
        if (seen.has(e?.name)) fail(`analytics_declaration: duplicate event '${e.name}'`);
        seen.add(e?.name);
        if (typeof e?.purpose !== 'string' || e.purpose.trim().length < 10)
          fail(`analytics_declaration: event '${e?.name ?? '?'}' has no purpose — collection without a stated use is not minimal`);
        for (const param of Array.isArray(e?.parameters) ? e.parameters : [])
          if (PII.test(String(param)))
            fail(`analytics_declaration: event '${e.name}' parameter '${param}' is PII — events name actions, never people`);
      }
      // Code -> declaration drift: a literal event the declaration does
      // not name collects outside the audited set.
      const codeEvents = new Set();
      for (const m of codeText.matchAll(/\blog(?:Event)?\s*\(\s*(?:name:\s*)?'([a-z][a-z0-9_]*)'/g))
        codeEvents.add(m[1]);
      for (const name of codeEvents)
        if (!seen.has(name))
          fail(`analytics_declaration: event '${name}' fired in code but not declared in .severino/analytics.json — undeclared collection (analytics_undeclared_event)`);
      const userProps = new Set((Array.isArray(decl.userProperties) ? decl.userProperties : [])
        .map((u) => typeof u === 'string' ? u : u?.name));
      for (const m of codeText.matchAll(/setUserProperty\s*\(\s*(?:name:\s*)?'([a-z][a-z0-9_]*)'/g))
        if (!userProps.has(m[1]) || PII.test(m[1]))
          fail(`analytics_declaration: user property '${m[1]}' set in code but not declared PII-free in .severino/analytics.json (undeclared_identifier_collection)`);
      const identifiers = Array.isArray(decl.identifiers) ? decl.identifiers : [];
      const declaredIds = identifiers.filter((i) => i?.name &&
        typeof i.purpose === 'string' && i.purpose.trim().length >= 10);
      if (/setUserId\s*\(/.test(codeText) && !declaredIds.some((i) => i.name === 'user_id'))
        fail('analytics_declaration: setUserId in code with no declared user_id identifier (name + purpose) — hidden identifier collection (undeclared_identifier_collection)');
      if (/fingerprint|advertisingId|deviceId|canvas[^;]{0,40}toDataURL/i.test(codeText) &&
          !declaredIds.length)
        fail('analytics_declaration: device/fingerprint identifier accessed in code with no declared identifier (name + purpose) — hidden fingerprinting (undeclared_identifier_collection)');
    }
  }

  return [...new Set(failures)];
}
