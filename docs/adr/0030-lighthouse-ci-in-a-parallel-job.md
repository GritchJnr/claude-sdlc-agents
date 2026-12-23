# 0030. Run Lighthouse CI in its own job, in parallel with build, and check both jobs built the same site

Date: 2026-12-21 · Status: Accepted · Feature: ci-time (outside an SDLC run) · Amends: [0003](0003-ci-checks-and-workflow-layout.md) (workflow jobs: build, lighthouse, site-match, deploy)

## Why a new ADR
ADR 0003 sets the workflow's layout: one `build` job runs every check, and `deploy` needs `build`. This ADR changes that layout, so it is recorded here, and 0003 is marked amended with a link to this ADR. ADR [0029](0029-cross-engine-sweeps-and-pr-lighthouse-on-key-pages.md) listed this split as an option and held it back until its own timings were known. This ADR takes it up and leaves 0029's decision as it is.

## Context
After ADR 0029, the first push run on `main` (50758707368, 2026-12-21) took 563 s. Lighthouse CI over 28 pages took 220 s and `npm test` took 193 s, one after the other in the same job. A PR run (50757125944) took 386 s, of which Lighthouse took 57 s (8 key pages). The steps shared by every job (checkout, Ruby, Node, `npm ci`, Puppeteer Chrome) take about 55 s, and the build about 4 s. Lighthouse does not use the Playwright browsers.

The repository is public, so GitHub-hosted runner minutes are free. ADR 0003 rejected separate workflows because of drift between what is checked and what ships. A second job that builds the site again could drift the same way.

## Decision
`.github/workflows/site.yml` has four jobs:
- **build**: as before (tests, screenshots, link check, NFR-6 guard, Pages artifact), but without the Lighthouse steps. After `npm run build` it hashes `site/_site` (every file, sorted by path, SHA-256) and exports it as `site_sha`.
- **lighthouse**: runs in parallel with `build`, with no `needs`. It runs the same checkout, Ruby, Node, `npm ci`, Puppeteer Chrome and `npm run build` steps, and hashes the site the same way. It then runs the ADR 0029 Lighthouse steps unchanged: the PR key-page scope, the AC-23 count check, the report upload and the NFR-6 guard.
- **site-match**: `needs: [build, lighthouse]`. It fails unless both `site_sha` values are non-empty and equal. Lighthouse has then audited byte-for-byte the site that was tested and deployed.
- **deploy**: `needs: [build, lighthouse, site-match]`. It still runs on push to `main` only.

`content.test` checks the deploy `needs` list, that the Lighthouse steps sit in `lighthouse` and not in `build`, that `lighthouse` has no `needs`, and that `site-match` compares the two hashes.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Two parallel jobs that each build, with a hash check** (chosen) | Lighthouse starts at once, so wall time ≈ the slower job; the hash check rules out drift between the jobs | Setup runs twice (about 1 extra runner-minute per run, free on a public repo); one more small job |
| One build job that uploads `_site`; tests and Lighthouse jobs download it | Only one build; no hash needed | Adds a job's setup and the upload/download to the critical path (about 1–1.5 min), so it saves less |
| Keep one job (ADR 0003 / 0029 as they are) | Simplest; a test failure stops the run before Lighthouse | About 9.4 min on `main` |
| Shard the Lighthouse page list over several jobs | Faster still on `main` | More jobs, a merged count check for AC-23 and split reports, for about 1–2 more minutes |

## Consequences
- Expected wall time: about 5.5 min on `main` (was 563 s) and about 5 min on PRs (was 386 s), set by `build`. This PR's run and the next `main` push record the real figures.
- A failing test no longer stops Lighthouse. Both jobs run to the end, so one run shows both kinds of failure.
- Lighthouse runs on a runner with no Playwright browsers running at the same time, so its Performance scores may be steadier.
- A build that is not deterministic (timestamps, unordered output) fails `site-match`, and the deploy does not run. Two local builds of the current site hash the same.
- Both jobs repeat the setup steps. A change to the setup (Ruby, Node or Puppeteer versions, cache keys) must be made in both jobs.
