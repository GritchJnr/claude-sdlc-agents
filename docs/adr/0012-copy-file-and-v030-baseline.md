# 0012. Keep new copy in `site/_data/copy.yml` and check old copy against v0.3.0 templates rebuilt on current sources

Date: 2026-12-17 · Status: Superseded by [0028](0028-allow-named-rewordings-of-v030-baseline-sentences.md) · Feature: site-visual-design

## Context
AC-21(a): every sentence of visible text on every v0.3.0 page must still appear, word for word, on the matching page of the new build. AC-21(b): new visible text is limited to the built-by statement, run titles, one intro sentence per run, and UI labels of ≤ 4 words, all in one data file. Content is generated from repo sources (README, agents, skills), which may change for good reasons after v0.3.0, and the check must not flag those changes. `duplicates.test` (pages-showcase AC-11) fails if any tracked file under `site/` holds a ≥ 80-character paragraph copied from those sources, so a committed snapshot of v0.3.0 page text is not allowed.

## Decision
- All new strings except aria labels live in `site/_data/copy.yml`. Layouts and includes reference `site.data.copy.*` and never hard-code new visible text.
- `site/test/copy.test.mjs` builds the baseline at test time:
  1. `git archive v0.3.0 site | tar -x -C <tmp>`;
  2. symlink the head `node_modules`;
  3. write `<tmp>/site/_baseline.yml` with `sdlc_sources.root: <absolute repo root>`;
  4. run `bundle exec jekyll build --config _config.yml,_baseline.yml` with the head `BUNDLE_GEMFILE`.

  The result is the v0.3.0 templates on current sources.
- Text extraction (the same function for both builds): Text extraction covers the whole visible and accessible page, not only `<main>`: `<title>`, header, nav, main and footer text (including `.visually-hidden` and `[data-js-only]` text) plus `alt`, `aria-label`, `title` and `placeholder` values. It drops only `svg`, `script`, `style`, `template` and `noscript`. (Amended in T-5 review, PR #56.) Join block-level text with single spaces, normalise whitespace and Unicode quotes. Split into sentences on `. `, `? `, `! `, `: ` followed by a capital, and on block boundaries. A sentence passes if it is a substring of the normalised text of the matching new page or pages (page map in design.md, C11).
- Part (b): the test collects the new build's text (the same whole-page extraction as above). A segment or sentence passes only if it exactly matches a baseline sentence, a string in `copy.yml`, a README, agent or config value the components show, or (on walkthrough pages only) a walkthrough data value. Anything else fails the test with the leftover text. (Amended in T-5 review, PR #56.)

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Rebuild v0.3.0 templates on current sources** (chosen) | Checks only what the redesign controls; nothing copied into the repo; reuses the `sync.test` temp-build pattern | One extra Jekyll build (about 30–60 s, mmdc cached by hash after the first run) |
| Committed text snapshot of v0.3.0 | Fast | Trips `duplicates.test` (AC-11); goes stale when sources change |
| Compare against the live site | No build | Network in tests; the live site changes as tickets merge |
| Pure v0.3.0 build (v0.3.0 sources too) | Exact baseline | False failures whenever README or agents change for unrelated reasons |

## Consequences
- CI checkout needs the `v0.3.0` tag (`fetch-depth: 0` already brings tags, ADR 0011). Locally, a clone with tags works.
- The test fails with a clear message if the tag is missing. It is never skipped.
- Reviewers read one file (`copy.yml`) for all new wording at G4.
