# Briefing validation — 2027-01-01

Validated item by item against the current main, including what
entered 2026-12-29..31. Two items entered executable (one strong,
one partial twice), three rejected/duplicated with reasons. No new
skill, no loose prose. Local lot, not published — publication only
with owner approval, no tag/release.

## 1. Vendor beta cost-per-task claim — rejected, one hole closed

A vendor's own cost claim never switches a model here; model pins
already require `reviewBy` + non-introductory `priceBasis` and fail
routed aliases (2026-12-29/31). Hole found while checking: the
hardcoded-ID scan only knew a few vendor shapes, so an unlisted
vendor's ID shipped unpinned. Scan now covers grok/deepseek/qwen/
mistral/llama shapes; seeded `grok-5-beta` fails undeclared.

## 2. Approve-all bypassing deny rules via shell — validated, gate

Real hole: boundaries said secrets never in chat/repo and agent
access none/ephemeral, but nothing checked committed agent config.
A deny on file-read with wildcard shell allow is theater — shell
reads `.env`, runs tag/release/deploy unapproved. New
`permission_deny_bypass` in `tool/agent_boundary_gate.mjs`, only
when agent config is present (`.claude/`, `.cursor/`, `.codex/`,
`.vscode/`, `.taskling/`, opencode/aider/continue shapes):

- approve-all / auto-approve / yolo enabled fails;
- bypass-permissions / dangerously-skip-permissions fails;
- wildcard shell or `*` in the allow list fails (JSON parsed;
  deny-list entries are not allow entries);
- a real `.env` (any suffix except example/sample/template)
  anywhere in the tree fails `secret_env_committed` — existence
  only, contents never read.

Honest shape passes: narrow allow (`Bash(npm run check)`), deny
kept, `.env.example` only. Tag/release approval itself was already
the autonomy/human-steps boundary; this gate removes the config
that silently overrides it. Limit declared: config outside the
repo (user-level settings on the owner's machine) is not visible
to a repo gate; runtime enforcement belongs to the harness.

## 3. Cheap model + checks reaching expensive model — confirmation, no change

Reinforces the boundaries thesis; small asymmetric study does not
justify a new checkpoint. Checks during execution already exist
where they are observable: prepush mirrors every pre-deploy step
before push (evidence bound to the tree), quality/convention is a
separate verdict, Reviewer is independent, Judge blind first pass
+ answer-and-error-only retry (2026-12-31). An intermediate
checkpoint declaration would be declared-not-observed — weaker than
what exists. Rejected as new mechanism; thesis noted.

## 4. January API cost/deadlines, cache-write — duplicated, one hole closed

Pin review dates and non-intro pricing entered 2026-12-29; routed
alias 2026-12-31. New hole: prompt caching in code with a pin that
declares no cache cost understates every cost claim (cache-write
is billed, often above input). Pins may declare `costComponents`
(input/output/cache-read/cache-write/batch, validated); caching
shapes in code (`cache_control`, `cachedContent`, `prompt_cache`,
cache-write tokens) require `cache-write` + `cache-read` on the
pin, else `model_pin_cache_cost_undeclared`. Seeded mutant fails,
declared passes.

## 5. Desktop-agent security/telemetry, compromised credential — duplicated

Declared collection (2026-12-30), credential scope/agent access
(2026-12-29), consumed-MCP pinning and literal-secret config
(2026-12-31), plus item 2 above, already cover the transferable
threat model: what the agent reads, sends, and can reach. No
design changes; rejected as duplicate so it does not become prose.

## Proof, context, ledger

- Seeded mutants: wildcard `Bash(*)` with `.env` deny, `*` allow,
  approve-all, bypass-permissions, committed `.env` and
  `.env.production`, unlisted-vendor model ID, caching without
  declared cache cost — all fail; narrow allow + deny +
  `.env.example`, declared cache components pass.
- Context: AGENTS.md 778/800 words by the gate counter (+10 words
  for the deny line); boundaries core section +46 words, load sets
  stay <=2,500 (core-change 1,829). No skill added
  or changed, plugin untouched.
- Ledger: no new entry — external briefing, synthetic mutants do
  not enter the rate. Rates unchanged: gate 65.0%, owner 70.0%,
  1 repeated hard-fail; release criterion still fail.
