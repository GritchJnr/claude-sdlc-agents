# 0028. Keep the v0.3.0 copy baseline, with a named map of allowed rewordings

Date: 2026-12-20 · Status: Proposed · Feature: brainstorm-agent · Supersedes: [0012](0012-copy-file-and-v030-baseline.md)

Amended by [0033](0033-copy-baseline-retires-phase-routes.md) (named retirement of the phase routes, the Phases label drop and one more rewording), skill-pages.

## Context
ADR 0012 (site-visual-design) pinned the v0.3.0 site text. AC-21(a): every v0.3.0 sentence must still appear, word for word, on its matching new page. AC-21(b): new visible text may only come from `site/_data/copy.yml`, walkthrough data, or the baseline. The guard had no way to change a v0.3.0 sentence. That was on purpose.

**Why this change was required.** The home page Agents tile says "Agents: the five specialists and the model each runs on." This is a v0.3.0 sentence, so AC-21(a) pins it word for word. The brainstorm-agent feature (epic #116) adds a sixth agent, `sdlc-researcher`, so the pinned sentence became false. Any count written into the copy goes stale each time an agent is added, and #62 adds more. Under 0012 there were three ways out: leave a false count, drop or weaken the guard, or add a narrow, named exception. This ADR replaces 0012 as a whole, so it restates 0012's decision and adds that exception.

## Decision
Carried forward from 0012 unchanged:
- All new strings except aria labels live in `site/_data/copy.yml`. Layouts and includes use `site.data.copy.*` and never hard-code new visible text.
- `site/test/copy.test.mjs` builds the baseline at test time: `git archive v0.3.0 site` into a temp dir, symlink the head `node_modules`, write `_baseline.yml` with `sdlc_sources.root: <repo root>`, then run `bundle exec jekyll build --config _config.yml,_baseline.yml` with the head `BUNDLE_GEMFILE`. The result is the v0.3.0 templates on current sources. No snapshot of v0.3.0 text is committed (it would trip `duplicates.test`, pages-showcase AC-11).
- One extraction function serves both builds. It covers the whole page: `<title>`, header, nav, main and footer text (including `.visually-hidden` and `[data-js-only]`), plus `alt`, `aria-label`, `title` and `placeholder` values. It drops only `svg`, `script`, `style`, `template` and `noscript`. Whitespace and Unicode quotes are normalised. Text is split into sentences on `. `, `? `, `! ` and `: ` before a capital letter, and on block boundaries.
- AC-21(a): a baseline sentence passes if it is a substring of the matching new page or pages (page map, site-visual-design design.md C11).
- AC-21(b): a new-build segment or sentence passes only if it exactly matches one of these: a baseline sentence; a `copy.yml` string; a README, agent or config value the components show; or, on walkthrough pages only, a walkthrough data value.

New in this ADR:
1. `BASELINE_REWORDED` in `site/test/copy-page-map.mjs` maps an exact v0.3.0 sentence to its exact replacement.
2. AC-21(a) excuses a missing sentence only if all three hold: it is a key in the map, its replacement is present, and the old sentence is absent. An entry therefore cannot hide a deletion or let the old and new sentences both appear (`rewordedProblems` in `helpers.mjs`).
3. AC-21(b) allows a replacement only on routes whose baseline had the old sentence (`rewordedAllowed`).
4. The map holds one entry today. It maps `Agents: the five specialists and the model each runs on.` to `Agents: the specialists and the model each runs on.` Keep it minimal. Each entry needs a code comment and a new ADR that amends or supersedes this one and states why the entry is needed.
5. A replacement must not hard-code a count. For the Agents tile, `content.test` (brainstorm-agent AC-29) fails if the tile line in `site/index.md` holds a number or a number word.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Leave "five" | No change to the guard | The home page states a false fact, and it gets worse as #62 adds agents |
| Drop or relax AC-21(a) in general | Simple | Loses the guard that keeps v0.3.0 wording from drifting |
| Put the new sentence in `copy.yml` | Uses the existing path for new text | It is not a built-by statement, run intro or ≤ 4-word label (ADR 0012's limits), and AC-21(a) still fails on the missing old sentence |
| **Named exception map** (chosen) | Every other v0.3.0 sentence stays pinned. Each exception is exact, listed in one place and tested both ways | The exception lives in test code. Each new entry costs an ADR |

## Consequences
- All v0.3.0 words are still pinned word for word, except the sentences listed in `BASELINE_REWORDED`.
- Each future rewording needs a new map entry, a code comment and an ADR, so changes stay rare and visible.
- The AC-29 count guard stops a number coming back into the Agents tile.
- The exception is in test code, not in `copy.yml`. Reviewers must check any diff to `BASELINE_REWORDED`. A test asserts that the shipped map holds exactly the one entry, so any new entry also has to change that test.
- 0012's consequences still apply: CI needs the `v0.3.0` tag (`fetch-depth: 0`, ADR 0011). The test fails with a clear message if the tag is missing and is never skipped. Reviewers read `copy.yml` for all new wording.
