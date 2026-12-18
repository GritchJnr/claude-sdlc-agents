# 0010. One walkthrough data file per run, an index at `/walkthrough/`, and artefacts grouped under gates

Date: 2026-12-17 · Status: Proposed · Feature: site-visual-design · Amends: [0004](0004-walkthrough-from-data-file.md) (file layout and schema; the hand-edited data-file decision stands)

Amended by [0013](0013-run-docs-and-adrs-as-site-pages.md) (an artefact `url` may be a site route for a rendered doc; T-15 edits both data files once).

## Context
The walkthrough must cover two runs: pages-showcase (#3) and this run (#34). `/walkthrough/` becomes an index, newest first, with one page per run under `/walkthrough/<feature>/` (AC-14, AC-15). Each run page shows its gates and artefacts as a timeline `<ol>`, not a table (AC-13). Today `site/_data/walkthrough.yml` holds one run (5 gates, 35 artefacts). `walkthrough.test.mjs` reads it with a small parser, and the layout hard-codes "Epic #3". Run titles and intro sentences are new copy, and AC-21(b) wants all new copy in one file.

## Decision
- Move `site/_data/walkthrough.yml` to `site/_data/walkthrough/pages-showcase.yml` with `git mv`, so history follows the file. Jekyll exposes it as `site.data.walkthrough["pages-showcase"]`.
- Schema per file (additions in bold): **`feature`** (string, equals the file name), `run`, **`epic`** (integer), `epic_url`, `gates[{id, name, passed}]`, `artefacts[{kind, label, url, **gate**}]`. `gate` is `G1`…`G5`, or empty for "after the gates". It only says where the artefact sits on the timeline.
- Add `site/_data/walkthrough/site-visual-design.yml` with the same shape. It is created by one ticket (T-8 in this run's plan) with what exists then, and after that only the release PR and the post-G5 PR edit it, as in pages-showcase.
- Run pages are two short stub files, `site/walkthrough/pages-showcase.md` and `site/walkthrough/site-visual-design.md`. Their front matter is `layout: walkthrough-run`, `run: <feature>` and `permalink`. The pages-showcase stub keeps the existing intro sentence as its body. Titles and the new run's intro come from `site/_data/copy.yml` (`runs.<feature>.title`, `runs.<feature>.intro`).
- `walkthrough.md` stays at `/walkthrough/` with `layout: walkthrough-index`. It sorts runs by `epic`, highest first.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **One file per run in `_data/walkthrough/`, stub pages** (chosen) | Adding a run is one data file and one 5-line stub; the migration is a move plus added keys, with no data lost; each file is easy to review | A stub page per run (a page generator would remove it) |
| One file with a `runs:` list | Single file | A large diff to the existing file; a harder parser for `walkthrough.test`; merge conflicts while two runs are edited |
| Generator plugin makes run pages from data files | No stub files | More Ruby; titles would still need copy.yml |
| Keep a flat artefact list (no `gate` key) | No schema change | The timeline would be two lists side by side, which is not a timeline |

## Consequences
- Migration check: a test compares `git show v0.3.0:site/_data/walkthrough.yml` with the new pages-showcase file. Every gate and every `{kind, label, url}` must be present and in the same order. To reverse: delete the added keys and `git mv` the file back.
- `walkthrough.test.mjs` runs once per data file, with new selectors (design.md, C11). Its assertions keep the same strength (AC-13, AC-22).
- The G5 date for this run is still added by a one-line post-sign-off PR.
- `walkthrough.md` front matter keeps `permalink: /walkthrough/`, so the nav link and any outside links still resolve.
