# 0029. Run every-page browser sweeps on all three engines only for the key pages, and run Lighthouse CI on the key pages on pull requests

Date: 2026-12-21 · Status: Accepted · Feature: ci-time (outside an SDLC run) · Supersedes: [0009](0009-playwright-library-under-node-test.md) · Amends: [0013](0013-run-docs-and-adrs-as-site-pages.md) (Lighthouse CI scope on pull requests)

## Why a new ADR
ADR 0009 runs every browser check on Chromium, WebKit and Firefox. This ADR changes that for the every-page sweeps. ADR 0009 is left as it was and marked superseded, so the record shows what was decided first, what changed and why. This ADR restates the parts of 0009 that still hold, so it can be read on its own.

## Context
The `site` job's median successful run grew from 53 s (2026-12-16) to 621 s (2026-12-20). That is close to the 11m11s working budget recorded in ADR 0013. A typical PR run (2026-12-20, run 50619805256) took 626 s:
- `npm test`: 295 s. The slowest suites are the every-page sweeps on WebKit and Firefox. `motion [firefox]` took 114 s, `nojs [firefox]` 95 s, `motion [webkit]` 77 s, `network [firefox]` 74 s, `network [webkit]` 68 s and `nojs [webkit]` 67 s. The same sweeps took 22–41 s on Chromium.
- Lighthouse CI: 198 s for 28 pages (23 site pages and 5 sampled doc pages, ADR 0013), audited one after another.

There is no fixed wait in the sweeps. Their cost is pages × engines. ADR 0013 added 35 doc pages, so the sweeps grew to 56 pages. Each page gets a fresh browser context, and that costs about 170 ms on Firefox against about 37 ms on Chromium (local profile). On the CI runner, about 32 test files run in parallel, and that contention stretches a 17 s Firefox sweep (measured alone) to about 110 s.

Doc pages share one layout, CSS and JS. The 8 key pages (`site/test/key-pages.json`, AC-16) cover every page template and every script (theme toggle, walkthrough timeline, pipeline accordion). The sweeps exercise those templates and scripts.

## Decision
The parts of ADR 0009 that still hold:
- Browser tests use the `playwright` library (exact pin) and `axe-core` (exact pin) under `node:test`. `npm test` stays `node --test test/*.test.mjs`.
- `site/test/browser.mjs` exports `ENGINES` (`chromium`, `webkit` with the iPhone 13 profile at 390×844, `firefox`), `forEachEngine`, `openPage` and `axe`. In CI all three engines are required. `SITE_ENGINES` narrows them for local runs only.
- Puppeteer stays for `mmdc` and the Chrome that LHCI uses. Browser launch is retried once; assertion failures are never retried.

What changes:
1. **Every-page sweeps: all pages on Chromium, key pages on WebKit and Firefox.** `browser.mjs` exports `sweepRoutes(engine, routes)`. It returns every route for Chromium and the `key-pages.json` routes for WebKit and Firefox. It throws if a key page is not among the built routes, so the cross-engine sweep cannot shrink without anyone noticing. `motion.test` (AC-7), `nojs.test` (AC-19) and `network.test` (AC-4, NFR-4) use it. All other browser tests are unchanged and still run on all three engines.
2. **Lighthouse CI on pull requests: key pages only.** With `LHCI_SCOPE=key`, `scripts/lhci.mjs` audits the 8 key pages and logs `Lighthouse CI over N key pages (pull request scope)`. The workflow sets `LHCI_SCOPE=key` on `pull_request` events. On push to `main` it keeps the ADR 0013 set: every site page plus the largest doc page of each kind. The AC-23 count check follows the same scope. On PRs it checks N against `key-pages.json`, and on `main` it checks `N = built − T + D` as before.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Key pages on WebKit/Firefox and LHCI key pages on PRs** (chosen) | Largest saving; every template and script is still checked on all three engines and in Lighthouse on every PR | A WebKit/Firefox-only or Lighthouse regression that shows only on a non-key page is caught on `main`, after merge, not on the PR |
| Keep everything (ADR 0009 / 0013 as they are) | Full coverage on every PR | About 10 min per PR, growing with every page added |
| Split the job into parallel jobs (tests, LHCI, link check and screenshots) | Coverage unchanged; wall time ≈ slowest job | Each job repeats about 1–1.5 min of setup (Ruby, `npm ci`, browsers), so runner minutes go up; deploy must wait on every job. Held back until this change's timings are known |
| Reuse one browser context per sweep instead of one per page | Removes most of Firefox's per-page setup cost | Pages are no longer isolated: the theme toggle's stored choice carries from page to page |

## Consequences
- AC-4, AC-7 and AC-19 still hold on every page in Chromium. On WebKit and Firefox they hold on the key pages. AC-15's Lighthouse check covers every page (with the ADR 0013 doc sample) on `main`, and the key pages on PRs. A `main` failure on a non-key page is fixed forward.
- A new page template or page script must have a key page in `key-pages.json`, or it gets no WebKit/Firefox sweep and no Lighthouse check on PRs.
- With this change, each WebKit/Firefox sweep suite takes 3.5–8 s in a local full run. This PR's CI run records the new job time against the 626 s reference above.
- `engines.test` covers `sweepRoutes`. `content.test` checks that the workflow and `lhci.mjs` use the same PR scope.
