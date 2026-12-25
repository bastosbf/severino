---
name: demo-video
description: Make a short, persuasive demo video that sells a new project or feature — real conversation example, app screen, edge/dedup case, synced narration, honest preview caption. Use when the owner wants to announce or explain a project/feature to users, a team, or stakeholders.
---

# Demo Video

> Execution contract: `AGENTS.md` — artifact in the task's format, execute don't narrate, final = artifact + brief evidence. Boundaries below are hard; defaults are yours to adapt.

## Boundaries
- **Sell the idea, don't list features.** Story arc: pain today → the moment it works → proof → payoff. If a viewer can't repeat the benefit in one sentence, the video failed.
- **Show, don't claim.** Every claim on screen: an example conversation in the user's words (chat thread, form, request), the app screen where it lands (list/status/detail), and the edge case people will ask about (duplicate/already-reported, empty, error, permission) handled visibly.
- **Honest preview.** Fictional data only — never real PII, names, phones, or screenshots with them. If the flow isn't live yet (pending number, approval, rollout), the video and caption say "preview" and name what's pending; never imply production delivery that doesn't exist.
- **No overlapping text, ever.** Measured layout per slide/frame; extract frames from the final file and inspect them before delivering. Overlap = rebuild, not ship.
- **Narration synced to visuals.** One narration segment per scene; scene duration = narration + short pause. Silent slides with walls of text are a failed demo. Captions/subtitles when the channel supports them.
- **Narration manifest before render, gate-enforced.** Generate the manifest from the script and render only through `tool/render_demo_video.mjs --script <file> --render '<cmd>'`: every segment names its voice and records `auditionApproved` from an isolated audition; unauditioned, spliced, or undeclared multi-voice narration fails before the renderer runs. Never stitch voices to fake a word — re-record the segment whole.
- Secrets, tokens, admin screens with real data: never in frame.

## Defaults (adapt freely)
- 60–120s, 16:9 (or channel-native), owner's language, plain words a layperson repeats.
- Script first, one line per scene: pain → example conversation → app screen → who gets notified/acts → edge/dedup case → resolution → closing line (benefit, not feature list).
- Mock screens faithful to the real app (same labels/statuses) when live capture isn't possible; label mock data as example.
- Deliver the video file plus a ready-to-paste caption: short version for the decision-maker, group version for users — both honest about preview vs live, with the next step (save the number, try the link, wait for rollout).
- Verify the final artifact: duration, audio present and intelligible, frames inspected, file plays. Report what was verified.
