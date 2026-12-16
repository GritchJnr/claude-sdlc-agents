# 0005. Produce the scrub report from fixed one-line commands, with no script in the repo

Date: 2026-12-16 · Status: Proposed · Feature: pages-showcase

## Context
AC-17 to AC-20 want a scrub report (commands, date, match counts, verdict) before the user makes the repo public. The same checks are re-run at sign-off. The report is needed after G2 and before the build phase, so before any implementer ticket runs. AC-18 searches every file in history except `docs/sdlc/`, so any file outside `docs/sdlc/` that holds the pattern list would itself be a match.

## Decision
We will not add a scrub script. design.md fixes four commands (S1–S4). The orchestrator runs them after G2 and the scribe commits `docs/sdlc/pages-showcase/scrub-report.md` through the docs PR flow. At sign-off the verifier runs the same commands again and appends a "Re-run at sign-off" section.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Fixed commands in design.md** (chosen) | Nothing new to build or review; ready before the build phase; the pattern list stays inside `docs/sdlc/` | Commands are pasted by hand, so copy mistakes are possible (the report records the exact text run) |
| Script in `scripts/scrub.sh` | Repeatable | Its pattern list matches AC-18 itself; it would have to be built before the build phase exists |
| Script in `docs/sdlc/pages-showcase/` | Repeatable and excluded | An implementer ticket would have to land before the scrub, which the timeline doesn't allow |
| CI job | Automatic | AC-20 needs issue and PR content with a token; it runs too late (after going public) to gate the decision |

## Consequences
- No new dependency other than `git`, `gh` and `jq`.
- Issue and PR bodies written during the run must not quote the pattern list, or AC-20 fails. The briefs should point to the spec rather than repeat the patterns.
