# 0009. Drive browser tests with the Playwright library under `node:test`, on three engines

Date: 2026-12-17 · Status: Superseded by [0029](0029-cross-engine-sweeps-and-pr-lighthouse-on-key-pages.md) · Feature: site-visual-design · Amends: [0003](0003-ci-checks-and-workflow-layout.md) (browser tool only)

Superseded on 2026-12-21 by [0029](0029-cross-engine-sweeps-and-pr-lighthouse-on-key-pages.md). Running every check on all three engines made the every-page sweeps (motion, nojs, network) the slowest part of CI once the doc pages were added. 0029 keeps this ADR's tool choice and runs those sweeps on WebKit and Firefox for the key pages only. This record is kept as it was, as the decision trail.

## Context
The spec needs browser checks in Chromium, WebKit (iPhone profile, 390×844) and Firefox for the 3E list (AC-5–AC-12, AC-19, AC-25), Chromium-only checks for the rest, and screenshots from the same tool (AC-16). ADR 0003 picked Puppeteer and rejected Playwright to avoid a second browser download. That reason no longer holds, because Puppeteer has no WebKit. Today `npm test` is `node --test test/*.test.mjs`, and only `mobile.test.mjs` drives a browser. Puppeteer is still needed for `mmdc` and for the Chrome that LHCI uses. CI time budget: ≤ 8 extra minutes on a PR (NFR-8).

## Decision
We will add `playwright` (the library, exact pin `1.65.2`) and `axe-core` (exact pin `4.14.1`) as devDependencies. Tests stay on `node:test`, and `npm test` does not change. A shared helper, `site/test/browser.mjs`, exports:
- `ENGINES`: `chromium` (desktop context), `webkit` (`devices["iPhone 13"]` (WebKit, mobile, touch, DPR 3), viewport forced to 390×844), `firefox`. `SITE_ENGINES=chromium` narrows the list for local runs.
- `forEachEngine(name, fn)`: one `describe` per engine. Browsers launch once per file and engines run concurrently with `Promise.all`.
- `openPage(browser, {theme, js, viewport, reducedMotion, storage})`: builds a context with `colorScheme`, `javaScriptEnabled`, `reducedMotion`, and an init script that seeds or stubs `localStorage`.
- `axe(page)`: injects `node_modules/axe-core/axe.min.js` through `page.evaluate` (not a script tag, so the page CSP is never relaxed).

`mobile.test.mjs` moves to Playwright with the same assertions, run per engine and per theme. Puppeteer stays for `mmdc` and LHCI only.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Playwright library + node:test** (chosen) | One runner and one `npm test`; existing tests untouched; the screenshots script uses the same library | Hand-made engine loop instead of Playwright Test "projects" |
| `@playwright/test` with 3 projects | Built-in projects, retries, HTML report | Two test runners; `npm test` splits in two; current tests would need porting or a second command |
| Puppeteer + `puppeteer-firefox`, no WebKit | No new tool | No WebKit, which fails the spec |
| BrowserStack or a real-device cloud | Real Safari | Secrets, cost, third-party service; NFR-5 already accepts Playwright WebKit |

## Consequences
- CI caches `~/.cache/ms-playwright`, keyed on `site/package-lock.json`, and runs `npx playwright install --with-deps chromium webkit firefox`. The browser download is cached. The apt deps are installed on every run (about 1 minute).
- Retries: none on assertion failures. `browser.mjs` retries `launch`/`goto` once only on `browserType.launch` or `net::ERR_` errors (spec risk table).
- WebKit on Linux is not Safari. The WebKit screenshots go through the AC-18 owner review.
- Playwright's own Chromium runs the tests. LHCI keeps using the Puppeteer Chrome (`CHROME_PATH`), as today.
