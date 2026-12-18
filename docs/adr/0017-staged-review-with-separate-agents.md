# 0017. Review in three stages by separate agents: spec, then quality, then specialists in parallel

Date: 2026-12-18 · Status: Proposed · Feature: work-types-and-tracks

## Context
Today one `sdlc-reviewer` loads every concern for every PR. The user endorsed staged review and asked for specialists as **different agents**: "Why would we have a single one that loads the context every time?" NFR-1 caps each agent at 150 lines and lets a specialist load only its own checklist. NFR-2 wants 2 review agents per round when no specialist triggers. Repos must be able to tune checklists without forking agents (AC-21, AC-18). #34 T-12 builds agent cards keyed on agent slugs.

## Decision
- **Agents.** Delete `agents/sdlc-reviewer.md` and add `sdlc-spec-reviewer` and `sdlc-quality-reviewer`. Add `sdlc-security-reviewer`, `sdlc-performance-reviewer`, `sdlc-accessibility-reviewer` and `sdlc-data-reviewer` as separate files. Each has its own `tools`, `model` (default `sonnet`) and catalogue checklist.
- **File shape.** Front matter (`name`, `description`, `model`, `color`, `tools`). Then role, `## Your brief`, `## Process`, `## Severity`, `## Output contract` (`VERDICT`, `TESTS`, `FINDINGS`, `SUMMARY`, plus `AC CHECK` for the spec reviewer and `AREA` for specialists) and `## Limits` with the fixed repo-instructions sentence. The checklist text lives in the template, not the agent.
- **Order.** `sdlc-review` runs spec, then quality (only on `pass`), then the resolved specialists in parallel (only on `pass`).
- **Fix rounds.** Any `changes-needed` counts one round against the ticket's single `maxFixRounds`. The re-run starts at the failed stage and runs every later stage again.
- **Baseline security.** The quality reviewer keeps secrets and injection hygiene as a floor for PRs where no security specialist runs.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Separate agent files** (chosen) | Focused context. Each has its own tools and model. Parallel, independent verdicts. Each gets a site page | 7 files to keep consistent. The contract test enforces the shared shape |
| One parameterised specialist agent | One file | Rejected by the user. Every run loads the shared framing. One model and tool set for all areas |
| Keep one reviewer, add checklists | Least change | Doesn't meet US-6 or US-7. Context grows with every concern |

## Consequences
- The site gets 6 new agent pages and cards, and loses 1. `content.test` counts go 5 → 10 with this ticket and 11 once the tech writer lands (count-only update, AC-48). T-12's icon `case` re-points the magnifier from `sdlc-reviewer` to both review agents. The others use the default icon.
- The reviewer split is blocked until #34 T-12 merges.
- No new file contains the `--approve` literal. Agents say "never approve" in words, so the NFR-3 and AC-25 greps stay at 0.
- Cost rises only when specialists trigger. A user can remove non-mandatory ones at G4.
