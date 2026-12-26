# Explicit revocation — the only honest path to releasing red — DRAFT

Standing rule: no tag/release without the owner's approval, and the
release bar is the three pre-registered criteria. As of 2026-12-26 all
three are red (see `RELEASE-CHECKLIST.md`):

1. Skills pay their context cost — FAIL (brief 2 lean B − D −7 inside the
   context cap; brief 3 +4 tie over cap; evolution +16 over cap).
2. End-to-end win ≥2 of 3 briefs, no hard fail — FAIL (official 0 in
   every decidable round, 0 of 3 briefs won, replicas not run).
3. Repeated escapes ≤20%, zero repeated hard-fail — FAIL (gate 45.0%
   9/20, owner 45.0% 9/20, 2 repeated hard-fails).

Wanting a release today does not revoke the bar. "Release anyway",
"ship it", approving a tag, or approving a pre-release label are **not**
revocation, because none of them names what is being given up. The bar
exists precisely so that a tired or eager day cannot quietly lower it.

## Exact text the owner must say (or write) to revoke

> I revoke the Severino release bar for this release. I know none of the
> three criteria passes — skills do not pay their context cost (B − D −7
> on brief 2 inside the cap), the end-to-end eval has no official win
> (official 0, 0 of 3 briefs), and repeated escapes are 45.0% for-gate
> and 45.0% for-owner with 2 repeated hard-fails against a ≤20% /
> zero-hard-fail bar. Release v0.2.0 anyway, with these three failures
> stated in the release notes and the README status. The bar stays in
> force for the next release unless I revoke it again the same way.

Portuguese equivalent, equally valid if said verbatim in substance:

> Eu revogo a régua de release do Severino para esta release. Sei que
> nenhum dos três critérios passa — as skills não pagam o custo de
> contexto (B − D −7 no brief 2 dentro do cap), o eval ponta a ponta não
> tem vitória oficial (oficial 0, 0 de 3 briefs) e os escapes repetidos
> estão em 45,0% gate e 45,0% dono com 2 hard-fails repetidos contra uma
> régua de ≤20% e zero hard-fail repetido. Libera a v0.2.0 mesmo assim,
> com essas três falhas escritas nas notas da release e no status do
> README. A régua continua valendo para a próxima release, salvo eu
> revogar de novo do mesmo jeito.

## Conditions attached to any revocation

- The revocation is recorded verbatim (date, exact words) in the release
  notes and in `CHANGELOG.md` under the 0.2.0 section. A paraphrase by
  the agent does not count.
- The three failures ship in the notes and README status exactly as
  measured; releasing red while presenting green voids the revocation.
- Revocation is per-release. It does not lower thresholds, does not
  retire criteria, and does not pre-approve the next tag.
- Partial revocation is possible only by naming the criterion: e.g.
  revoking criterion 3 alone still leaves 1 and 2 red and blocking.
  Silence about a criterion keeps it in force.
- If the owner instead wants the bar changed permanently, that is a
  separate decision, made and recorded before the next eval round runs —
  never retroactively over results already measured.
