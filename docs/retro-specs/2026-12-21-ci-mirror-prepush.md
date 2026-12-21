# Retro: CI as first compiler

Generic lesson, domain nouns stripped. Admission: recurrence high, error
cost = serial CI round-trips + partial deploys, transferability total
(any stack with CI), executability = gate script, context cost = one
boundary sentence + one command.

## What kept happening (cause classes)

1. **Analyzer/type/syntax errors first seen by CI** — unused variable,
   nonexistent method, unescaped `$` in a string, type mismatch. Local
   SDK absent, or "analyze clean" claimed from an earlier tree than the
   one pushed (lots merged after the check).
2. **Stale structural expectations** — a closed list (fields, modules,
   roles) changed in code/rules but not in the structural test that
   pins it; version pinned in a test instead of a monotonic floor.
3. **Rules/config syntax only compiled by the deploy step** — missing
   parenthesis/semicolon shipped hosting with old rules: partial deploy,
   new app on old policy.
4. **Index/query shape proven only live** — composite index missing or
   wrong direction; query not mirroring the rule (rules are not filters).
5. **Version incoherence** — displayed version, package version and test
   floor are three sources bumped by hand.
6. **Diagnosis from stale reports** — failure attributed to files that
   do not exist; CI status read from a stale UI instead of the source.

Root cause is one: **the local gate was prose, CI was the compiler.**
Checks existed as remembered lists, run partially, on earlier trees,
with missing tools treated as a reason to skip instead of install.

## Principle

The workflow file is the source of truth for what CI runs. Before push,
discover it and run the local equivalent of every pre-deploy step,
fail-closed, on the exact tree being pushed. Add a CI check and it
becomes a local check automatically; a check that lives only in prose
does not exist. Missing local tool = install it (checksum-verified),
never skip the check. Evidence binds the tree hash; any edit after
green invalidates and reruns. A CI red on a mirrorable step is a
process escaped defect: retro it, seed the regression, fix the mirror —
not "bad luck", not a faster retry loop.

## Landed

- Template `tool/prepush.mjs` + self-tests: workflow discovery, step
  classification (run / secret-deploy skip / unmirrorable fail),
  dedupe across workflows, stop-at-first-failure, tree-bound evidence
  (`--check`), global installs never executed locally.
- Boundary sentence in `AGENTS.md`; ship/implement/deploy skills point
  at the mirror as the gate, partial checks as iteration only.

## Still not mirrored (honest limits)

- Deploy steps themselves (secrets, hosting, rules/index publish) and
  anything only the provider can prove: index build time, rules
  evaluation-cost limits at runtime, quota/IAM. Those stay CI/live
  evidence; the mirror removes the serial compile loop, not reality.
- Emulator-dependent steps fail closed when Java/emulator is absent —
  by design, but the first run on a bare machine pays the install cost.
