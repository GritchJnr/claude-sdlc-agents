# 0004. Drive the walkthrough page from a hand-updated data file of links and dates

Date: 2026-12-16 · Status: Proposed · Feature: pages-showcase

Amended by [0010](0010-walkthrough-runs-data-directory.md) (one file per run, index and run pages), site-visual-design.

## Context
AC-7 wants a walkthrough of this run that links to every artefact (epic, spec, design, ADRs, plan, ticket issues, ticket PRs, sign-off report) and shows G1–G5 with the date each passed. The artefacts appear one by one during the run, and AC-14 fails on any link to something that doesn't exist yet. AC-11 forbids copied source paragraphs, but links and dates aren't paragraphs.

## Decision
We will keep `site/_data/walkthrough.yml`: a list of gates (`id`, `name`, `passed`: date or empty) and artefacts (`kind`, `label`, `url` or empty). The `walkthrough` layout links an artefact only when it has a `url`, and shows gates with no date as "pending". The file is updated by the tickets and release PRs as the run goes, with a final one-line PR after G5.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Data file, updated by PRs** (chosen) | No API calls at build time; every change is reviewed; pending items never make broken links | Someone has to remember to update it; the G5 date can only go in after G5 |
| Fetch from the GitHub API at build time (`gh` with `GITHUB_TOKEN`) | Always current | Gate dates aren't in a parseable form in the epic; build depends on the API and a token; harder to test offline |
| Hand-written Markdown page | Simplest | Links to future files break CI; drifts easily |

## Consequences
- The plan needs: a ticket that creates the page with the artefacts that exist (G1–G3, docs, ADRs), the release PR filling in tickets, PRs and the sign-off report path, and a post-G5 PR for the G5 date.
- AC-7 is a manual count check at sign-off (spec). The content tests only check the structure (five gate rows, every `url` rendered as a link).
