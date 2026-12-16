# 0003. CI checks with node:test + Puppeteer, lychee and Lighthouse CI in one Pages workflow

Date: 2026-12-16 · Status: Proposed · Feature: pages-showcase

## Context
CI must build the site and run checks for AC-10 (400px scroll and 16px text), AC-11 (no duplicated source paragraphs), AC-14 (links, with retries) and AC-15 (Lighthouse mobile, at least 90). It runs on every PR that touches site inputs (AC-13) and deploys with the Actions Pages method on push to `main` (AC-16). The site is served under the base URL `/claude-sdlc-agents`. ADR 0002 already brings in Node and headless Chromium. The checks should have few moving parts.

## Decision
We will use one workflow, `.github/workflows/site.yml`, with two jobs:
- **build** runs on PRs (with path filters) and on pushes to `main`. It builds the site, then runs the checks: Node's built-in test runner (`node --test site/test/`) for the content, mobile (Puppeteer), duplicate-paragraph and sync checks; lychee for links; and `@lhci/cli` for Lighthouse. Any failure fails the job.
- **deploy** runs on pushes to `main` only, needs `build`, and publishes the uploaded Pages artifact with `actions/deploy-pages`.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **node:test + Puppeteer, lychee, LHCI** (chosen) | Test runner is built into Node, so no extra framework; Puppeteer already comes with mermaid-cli; lychee has retries and fragment checks; LHCI does per-page assertions | Two languages in the repo (Ruby build, JS checks) |
| html-proofer for links | Ruby, fits Jekyll | No retry option for external links (AC-14 says "after retries"); can't check the live URL for AC-16 |
| Playwright instead of Puppeteer | Nicer test API | Second browser download next to the Chromium mermaid-cli already pulls in |
| Separate PR and deploy workflows | Clear split | Build steps written twice; drift between what's checked and what's shipped |
| Lighthouse on `main` only | Faster PRs | A regression is only found after merge, against US-8 |

## Consequences
- The base URL is handled once. Jekyll builds into `site/_site/claude-sdlc-agents/`, so a static server rooted at `site/_site` (tests and LHCI) and lychee `--root-dir site/_site` both see the same URLs as production. The Pages artifact is `site/_site/claude-sdlc-agents`.
- LHCI uses `upload.target: filesystem`, and the report is kept with `actions/upload-artifact`. Nothing goes to Google's public report storage.
- Every action is pinned to a full commit SHA. The workflow has `contents: read`, and only the deploy job gets `pages: write` and `id-token: write`.
- External link checks to github.com are unauthenticated (spec), so a 429 rate limit is possible. Mitigation: `--max-retries 3`, low concurrency and a `.lycheecache` kept between runs. A 4xx that stays after retries still fails.
