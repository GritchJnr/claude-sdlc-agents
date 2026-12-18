# Plan: Visual redesign of the showcase site

Spec: `spec.md` (G1, 25 ACs, 8 NFRs) · Design: `design.md` (G2) · ADRs 0006–0012 (amend 0002, 0003, 0004); addendum 2026-12-18: ADR 0013 (amends 0001, 0003, 0010), T-15 · Epic: #34

## Decisions recorded at G2
| # | Decision | Where it lands |
|---|---|---|
| D-1 | The artefact labels in this run's walkthrough data (for example "T-3 issue #41: Hero") are walkthrough data, not new copy. They don't go in `copy.yml`. `copy.test` part (b) already removes every walkthrough data value before it looks for leftover text (ADR 0012). | T-5 (`copy.test`), T-8 (data file) |
| D-2 | The `content.test` assertion "AC-4: /pipeline/ has no script or inline event handlers" loses its `<script` half. It is replaced by the AC-4 / NFR-4 first-party-script checks in `scripts.test`. The ticket's PR description names it, as AC-22 requires. | T-4 (first ticket that puts a script on `/pipeline/`) |

## Planning decisions
| # | Decision | Why |
|---|---|---|
| P-1 | T-1 is the Playwright harness on three engines, with no change under `site/assets/` or `site/_layouts/`. Tokens and `theme.js` come in T-3 and T-4. | AC-18 needs a contact sheet for every PR that touches `site/assets/` or `site/_layouts/`, and the contact sheet arrives in T-2. A harness-only T-1 is still end to end (CI → build → Playwright on Chromium, WebKit and Firefox against the built site) and has no dependencies. |
| P-2 | This run's data file (`site/_data/walkthrough/site-visual-design.yml`) is created by T-8 and then edited only by the release PR and the post-G5 PR, as in pages-showcase. Ticket PRs after T-8 don't touch it. This replaces ADR 0010's "grows ticket by ticket". | Keeps each ticket PR on its own scope and avoids conflicts on one file. Instructed by the orchestrator brief. |
| P-3 | Artefacts that don't exist yet are not listed (design assumption). The one exception is the sign-off report: the release PR lists it with an empty `url` (rendered "(pending)"), and the post-G5 PR fills the URL. | AC-15 requires the sign-off report on the page, and it only exists after release. This matches what pages-showcase did. Confirmed by the owner before the plan PR: the post-G5 PR is two lines (G5 date and sign-off URL). |
| P-4 | Every test the design names for a later interaction (AC-5, AC-10, AC-13 in `network.test` and `motion.test`; UI contrast pairs in `a11y.test`) is created in T-7 / T-3 with the parts that exist then. The component ticket that adds the UI adds its interaction or pair to the same file. | Guard rails exist before components; each component is held to them in its own PR. |

## Addendum decisions (2026-12-18)
The owner approved one more ticket, T-15, in scope on 2026-12-18 (spec addendum, AC-26 to AC-30; design "Addendum 2026-12-18"; ADR 0013).

| # | Decision | Why |
|---|---|---|
| A-1 | T-15 is built after T-14, as the last ticket before the release phase. | Owner decision. All visual work (T-13) and the README (T-14) exist first, so the doc layout reuses the finished styles. |
| A-2 | T-15 is the one exception to P-2. It edits both walkthrough data files, but only to change rendered-doc `url`s to site routes and to append ADR 0013 and the addendum docs PR to this run's file. | AC-28. The release PR still appends the ticket PRs, the G4 date and the sign-off report. |
| A-3 | T-15, not T-14, owns the final NFR-8 measurement. T-14 still records its table, and T-15 re-measures and updates it. | T-15 adds 20 pages to every every-page test and to lychee and LHCI, so it is the last change to the job time. |
| A-4 | For the AC-18 check, T-15 pushes one review commit that adds `/docs/sdlc/site-visual-design/design/` and `/docs/adr/0013-run-docs-and-adrs-as-site-pages/` to `key-pages.json`. The owner reviews that run's contact sheet, then the commit is reverted before merge, so AC-16 stays at 48. | The same pattern as T-2's AC-17 proof commit. It shows the new doc layout to the owner without changing the permanent key-page set. |

## Build order
T-1 → T-2 → T-3 → T-4 → T-5 → T-6 → T-7 → T-8 → T-9 → T-10 → T-11 → T-12 → T-13 → T-14 → T-15 → release phase → sign-off → G5 → post-G5 PR

Dependency graph (no cycles; `parallelBuilds` is 1, so tickets run one at a time in the order above):
- T-1 → T-2 → T-3
- T-3 → T-4 → T-5; T-3 → T-6
- T-4 + T-6 → T-7
- T-5 + T-7 → T-8 → T-9 and T-10
- T-6 + T-7 → T-11; T-7 → T-12
- T-9 + T-10 + T-11 + T-12 → T-13 → T-14
- T-9 + T-14 → T-15 (addendum: T-9 for `timeline.html`, T-14 for order and the README timing table)

T-6 (Mermaid) comes before T-7 (guard rails) so `motion.test` never meets Mermaid's looping `dash` animation. T-2 (screenshots) comes second so every visual ticket from T-3 on has before/after evidence. T-8 (run pages) comes before T-10 (hero), because the hero's links to both run pages would otherwise fail the link check.

## Ticket summary
| Ticket | Title | Size | Depends on | ACs / NFRs | Visual check (AC-18) |
|---|---|---|---|---|---|
| T-1 | Walking skeleton: Playwright harness on three engines in CI | M | none | AC-6 (one theme), AC-10 old, AC-22 (mobile move), NFR-5, NFR-8 (checkpoint) | no |
| T-2 | Screenshot artifact and before/after contact sheet | L | T-1 | AC-16, AC-17, AC-18 (enabler), NFR-6, NFR-8 (checkpoint) | no |
| T-3 | Design tokens and both themes, with contrast checks | M | T-2 | AC-1, AC-2, AC-6, NFR-1, NFR-7 | **yes** |
| T-4 | Theme script, toggle and CSP `script-src 'self'` | L | T-3 | AC-4 (static), AC-5, AC-20, AC-22, AC-25, NFR-2, NFR-4 | **yes** |
| T-5 | Copy file and v0.3.0 copy-preservation check | M | T-4 | AC-21, NFR-7 | no |
| T-6 | Mermaid clean look and `slim_svg` | M | T-3 | AC-3, AC-4 old, NFR-3 | **yes** |
| T-7 | Guard rails: no-JS parity, same-origin network, motion | M | T-4, T-6 | AC-4 (network), AC-7, AC-19, NFR-4 | **yes** |
| T-8 | Walkthrough runs: data directory, index and run pages | M | T-5, T-7 | AC-14, AC-15, AC-16 (48 images), AC-23, AC-1 old, AC-8 old | **yes** |
| T-9 | Walkthrough timeline | M | T-8 | AC-13, AC-7 old (changed), AC-22 | **yes** |
| T-10 | Landing hero and "built by these agents" statement | M | T-8 | AC-8, AC-9, AC-2 old, AC-21 | **yes** |
| T-11 | Interactive pipeline | L | T-6, T-7 | AC-10, AC-11, AC-19, AC-2, NFR-2 | **yes** |
| T-12 | Agent cards and icons | M | T-7 | AC-12, AC-2, AC-11 old / AC-12 old | **yes** |
| T-13 | Dev-tool polish on phase, agent and remaining pages | M | T-9, T-10, T-11, T-12 | AC-5 old, AC-6 old, AC-1, AC-2, NFR-3 | **yes** |
| T-14 | `site/README.md` and the NFR-8 CI time measurement | S | T-13 | NFR-7, NFR-8 (checkpoint) | no |
| T-15 | Run documents and ADRs as site pages, with a "↗ GitHub" cue (addendum 2026-12-18) | L | T-9, T-14 | AC-26 to AC-30, AC-23 (amended), AC-21 (doc pages), NFR-3 (amended), NFR-8 (final) | **yes** |

"old" = a pages-showcase AC that the ticket must keep passing while it changes the markup it checks.

Counts: S = 1 (T-14), M = 10 (T-1, T-3, T-5 to T-10, T-12, T-13), L = 4 (T-2, T-4, T-11, T-15). 15 implementer tickets, no orchestrator tickets. Visual check required on 11 tickets (T-3, T-4, T-6 to T-13, T-15).

## AC coverage
| AC / NFR | Tickets |
|---|---|
| AC-1 | T-3; kept by every later CSS change (`tokens.test`) |
| AC-2 | T-3 (axe both themes, focus on links); T-4 (toggle pair); T-11 (pipeline pair); T-12 (card pair); T-13 (polish keeps it) |
| AC-3 | T-6 |
| AC-4 | T-4 (static HTML/CSP checks); T-7 (network during load + AC-5 toggle); T-9, T-11 (add their interactions to `network.test`) |
| AC-5 | T-4 |
| AC-6 | T-1 (Playwright, 3E, one theme); T-3 (both themes by `colorScheme`); T-4 (both themes set by the toggle) |
| AC-7 | T-7 (rules + `motion.test`); T-9, T-11 (add their interactions) |
| AC-8 | T-10 |
| AC-9 | T-10 |
| AC-10 | T-11 |
| AC-11 | T-11 |
| AC-12 | T-12 |
| AC-13 | T-9 |
| AC-14 | T-8 |
| AC-15 | T-8 (pages + data file); release PR; post-G5 PR; manual count at sign-off |
| AC-16 | T-2 (42 images); T-8 (8th key page, 48 images) |
| AC-17 | T-2 |
| AC-18 | Every ticket marked "yes" above, at G4; the `main` contact sheet at G5 |
| AC-19 | T-7; T-11 (move-not-copy keeps it); every later page change keeps it |
| AC-20 | T-4 (`scripts.test`) |
| AC-21 | T-5; T-9 (`<thead>` exclusion); T-4, T-8, T-10, T-11, T-12 add their keys to `copy.yml`; T-15 (doc-page rule, `external.github`) |
| AC-22 | T-1 (mobile move), T-4 (NFR-4 tests + D-2), T-9 (walkthrough selectors); reviewer diffs `site/test/` on every PR |
| AC-23 | T-8 (22 pages, count-check step); T-15 (amended: doc-page sample, 27 of 42) |
| AC-24 | Sign-off |
| AC-25 | T-4 |
| AC-26 | T-15 |
| AC-27 | T-15 |
| AC-28 | T-15; release PR and post-G5 PR keep using site routes for docs |
| AC-29 | T-15 |
| AC-30 | T-15 |
| NFR-1 | T-3, T-4, T-11, T-12; LHCI on every PR |
| NFR-2 | T-4 (budget test); T-11 (adds `pipeline.js`, still in budget) |
| NFR-3 | T-6 (`fonts.test` weight and CSS checks); every later CSS change stays under 30 KB; T-15 (doc pages ≤ 204,800 B) |
| NFR-4 | T-4 (one storage key); T-7 (third-party = 0); `mobile.test` cookies = 0 (T-1) |
| NFR-5 | T-1 (three engines in CI); Baseline-only features checked in review on every ticket |
| NFR-6 | T-2 (base worktree removed before the guard); guard stays on every PR |
| NFR-7 | T-3 (tokens), T-5 (one copy file), T-14 (README) |
| NFR-8 | T-1, T-2 and T-14 (checkpoints), T-15 (owner of the final measurement, A-3) |

## Visual check at G4 (AC-18)
Applies to every ticket marked "yes": any PR whose diff touches `site/assets/`, `site/_layouts/` or `site/_includes/` (AC-18, widened at G3).
1. CI on the PR uploads `site-screenshots` (from T-2 on), with `before/`, `after/` and `index.html`.
2. The orchestrator gives the owner the run link and the command: `gh run download <run-id> -n site-screenshots -D /tmp/site-shots && open /tmp/site-shots/index.html`.
3. The owner answers the 5 questions **before merging**: (1) no clipped or overlapping text on any image, WebKit included; (2) dark and light both look finished, no unstyled element; (3) one accent colour family used consistently; (4) the hero reads first at both widths; (5) code blocks, cards and timeline are distinct from body text.
4. The orchestrator records each answer as yes/no with the artifact link in the PR review. The reviewer and implementer agents don't answer them.
5. A "no" blocks the merge until it is fixed (new push, new artifact, questions asked again) or the owner waives it in writing on the PR.

The owner reviews and then merges; the merge is the G4 approval. Nothing is merged to be looked at afterwards.

## NFR-8 CI time budget
Budget: Playwright install + 3E tests + screenshots + base build + contact sheet + copy baseline ≤ 8 min more than the `build` job of the last v0.3.0 PR run. Design estimate: about 7.5 min.

| When | Ticket | What is measured |
|---|---|---|
| Baseline | T-1 | Records the `build` job time of the last v0.3.0 PR run (from its job log) in the T-1 PR as the reference. Measures Playwright install + `mobile.test` 3E. |
| Checkpoint | T-2 | Adds screenshots (after), base build + screenshots (before) and contact sheet. PR states the step timings. |
| Every later ticket | T-3 to T-13 | PR description gives the job time and the delta against the reference, one line. |
| Checkpoint | T-14 | All 3E tests are in place. T-14 measures the job on its own PR from the job log, per step, and records the table in `site/README.md` and the PR. |
| **Final, gating** | **T-15** | With 42 pages and the LHCI doc sample, T-15 measures the job on its own PR per step and updates the `site/README.md` table. The whole `build` job must be ≤ 11m11s (the working budget recorded on the epic; projection ≈ 10m40s, ADR 0013). Release notes copy the table. |

If a measurement goes over 8 min, in this order (design "Deployment"): (1) run Firefox only on the 3E list; (2) raise `node --test --test-concurrency` to 4 (the runner's vCPUs). Never drop a 3E check and never cut screenshots. Note the change in the PR. If it is still over after both, the ticket does not merge: the orchestrator brings the numbers to the owner, who decides between a spec change (docs PR) and more optimisation.

## Walkthrough data file ownership
- **Pages-showcase (`site/_data/walkthrough/pages-showcase.yml`):** moved by T-8 with `git mv`, plus `feature`, `epic` and per-artefact `gate` keys. No other line changes (migration check in `walkthrough.test`). Edited again only by T-15, which changes the 9 rendered-doc `url`s to site routes (A-2; the scrub report stays on GitHub).
- **This run (`site/_data/walkthrough/site-visual-design.yml`, epic #34):** T-8 creates it. It lists everything that exists when T-8 is built:
  - gates: G1 `2026-12-17` (docs PR #35), G2 `2026-12-17` (design PR #36), G3 = the plan PR merge date (from the epic comment); G4 and G5 empty;
  - artefacts: spec (G1), docs PR #35 (G1), design (G2), ADRs 0006–0012 (G2), docs PR #36 (G2), plan (G3), plan PR (G3), every ticket issue T-1 to T-14 (G3, all created at G3), and the PRs of tickets already merged when T-8 is built (T-1 to T-6, G4). Labels follow the pages-showcase form, for example "T-3 issue #NN: Design tokens and both themes" (D-1: data, not copy).
- **Later ticket PRs don't edit it** (P-2), except T-15 (A-2: 10 doc `url`s → site routes; appends ADR 0013 and the addendum docs PR under G4).
- **The release PR** appends the PR of every ticket not yet listed (T-8 onwards), sets the G4 date (date the last ticket PR merged) and adds the sign-off report with an empty `url` (P-3).
- **The post-G5 PR** sets the G5 date and fills the sign-off report URL. `/walkthrough/` then shows the G5 date instead of "in progress".
- Every URL points at `https://github.com/GritchJnr/claude-sdlc-agents/...` or, from T-15, at a site route of a rendered doc (`/docs/...`). It must point at something that already exists, because lychee checks it (pages-showcase AC-14). From T-15 the sign-off report's URL is `/docs/sdlc/site-visual-design/signoff/`. That page exists only once `signoff.md` is on `main`, so the post-G5 PR fills it in after the sign-off report has merged.
- `walkthrough.test`'s non-vacuous checks are written so they hold for both a finished run (pages-showcase: every gate dated, every artefact linked) and an in-progress one, so the release and post-G5 PRs change data only.

## Tickets

### T-1: Walking skeleton: Playwright harness on three engines in CI
- **Goal:** `npm test` drives the built site in Playwright on Chromium, WebKit (iPhone 13 profile, 390×844) and Firefox in the `site` workflow, with `mobile.test` moved off Puppeteer and the same assertions passing in all three engines.
- **ACs:** AC-6 (one theme: the OS default), pages-showcase AC-10 (kept), AC-22 (the move is named), NFR-5, NFR-8 (baseline + first checkpoint)
- **Size:** M
- **Depends on:** none
- **Visual check:** no (nothing under `site/assets/` or `site/_layouts/`)
- **Likely files:** `site/package.json` + `package-lock.json` (devDependency `playwright@1.65.2` exact; scripts `test:fast` = `SITE_ENGINES=chromium node --test test/*.test.mjs`), `site/test/browser.mjs` (new: `ENGINES`, `forEachEngine`, `openPage({theme, js, viewport, reducedMotion, storage})`, launch/goto retry once on `browserType.launch` or `net::ERR_` only), `site/test/helpers.mjs` (MIME `.js`, `.png`; `startServer(root)`), `site/test/mobile.test.mjs`, `.github/workflows/site.yml` (`actions/cache` for `~/.cache/ms-playwright` keyed on `site/package-lock.json`, reusing the pinned SHA; `npx playwright install --with-deps chromium webkit firefox` after `npm ci`)
- **Test approach:** `mobile.test.mjs` under `forEachEngine`: every page in `_site/**/*.html`, viewport 400×800, `scrollWidth <= 400`, computed `font-size >= 16px` for `body, p, li, td`, `context.cookies()` empty: the v0.3.0 assertions, unchanged. CI: the three engines show as three `describe` blocks in the `npm test` log; all other test files unchanged and green. `SITE_ENGINES=chromium` narrows locally.
- **Notes:** ADR 0009. Puppeteer and its cache stay for `mmdc` and LHCI; only the test import moves. No retries on assertion failures. The PR description names the Puppeteer → Playwright move (AC-22) and records the NFR-8 reference time and this PR's delta. axe-core is added in T-3, where it is first used.

### T-2: Screenshot artifact and before/after contact sheet
- **Goal:** every `site` run uploads `site-screenshots` with full-page PNGs of the key pages (Chromium 390 and 1440, WebKit 390, both themes) and an `index.html` contact sheet; on PRs it also holds the PR-base images under `before/`, and the job summary lists changed pages.
- **ACs:** AC-16 (42 images: 7 key pages until T-8 adds the 8th), AC-17, AC-18 (enabler), NFR-6, NFR-8 (checkpoint)
- **Size:** L
- **Depends on:** T-1
- **Visual check:** no (no change under `site/assets/` or `site/_layouts/`); the PR's own sheet should show 0 changed pages
- **Likely files:** `site/scripts/screenshots.mjs` (new: `--site`, `--out`; theme forced through both `colorScheme` and the stored key, so base builds without `theme.js` still render the right theme; `reducedMotion: "reduce"`, `animations: "disabled"`, `caret: "hide"`), `site/scripts/contact-sheet.mjs` (new: one Chromium page, `getImageData` byte compare, size change = changed, missing base = "new page"; writes static `index.html` with relative paths and no JS; appends a changed-pages table to `$GITHUB_STEP_SUMMARY`), `site/test/key-pages.json` (7 entries: `home`, `pipeline`, `phases`, `phase-1-requirements`, `agents`, `agent-sdlc-architect`, `walkthrough`), `site/package.json` (`screenshots` script), `site/.gitignore` (`.screenshots/`), `.github/workflows/site.yml` (checkout `fetch-depth: 0`; "Screenshots (after)"; PR-only "Build PR base and screenshot (before)" via `git worktree add --detach "$RUNNER_TEMP/base" <base sha>`, symlinked `node_modules`, head `BUNDLE_GEMFILE`, then `git worktree remove --force`; "Contact sheet and changed pages"; "Check screenshots" count/size step; upload with `if: always()` after the after-step ran, `if-no-files-found: error`, `retention-days: 14`)
- **Test approach:** `site/test/contact-sheet.test.mjs` (new): two generated tiny PNG sets: identical → not listed; one pixel different → listed; size different → listed; missing in `before/` → "new page". `site/test/content.test.mjs` (added test): `site.yml` top-level `permissions` is exactly `contents: read` and `build` has no `permissions` override (AC-17); every `key-pages.json` path exists in `_site`. CI "Check screenshots": every `<slug>--{chromium--390,chromium--1440,webkit--390}--{dark,light}.png` in `after/` (and `before/` on PRs, for pages in the base) exists and is > 0 bytes. AC-17 proof: on the ticket branch push one commit with a one-line CSS change, link that run (shows `before/`, `after/`, changed list), then revert it before review. NFR-6 guard stays green.
- **Notes:** ADR 0011. No new action, no new permission, no PR comment. The base build runs `main`'s code in `$RUNNER_TEMP` with no secrets. PR description: step timings (NFR-8 checkpoint) and the AC-17 proof run link.

### T-3: Design tokens and both themes, with contrast checks
- **Goal:** `site.css` starts with the three token blocks from design C1 (dark `:root` default, light by `prefers-color-scheme` without an attribute, light by `[data-theme="light"]`), every existing rule uses `var(--…)`, and axe reports 0 contrast violations on every page in both themes.
- **ACs:** AC-1, AC-2 (axe both themes; focus ring on links), AC-6 (both themes, set by `colorScheme` until T-4), NFR-1, NFR-7
- **Size:** M
- **Depends on:** T-2
- **Visual check:** **yes** (`site/assets/css/site.css`)
- **Likely files:** `site/assets/css/site.css` (token blocks: colour, `--font-sans`, `--font-mono`, `--step-*`, `--space-*`, `--radius-*`, `--measure`, `--container`, `--shadow-card`; today's 48rem layout kept, converted to tokens; `:focus-visible` outline), `site/package.json` + lockfile (devDependency `axe-core@4.14.1` exact), `site/test/browser.mjs` (`axe(page)` via `page.evaluate` of `node_modules/axe-core/axe.min.js`; contrast-ratio helper), `site/test/tokens.test.mjs` (new), `site/test/a11y.test.mjs` (new), `site/test/mobile.test.mjs` (per theme)
- **Test approach:** `tokens.test`: comment-stripped, brace-matched parse; colour literals outside the 3 blocks = 0; every `color`, `background*`, `border*`, `outline*`, `fill`, `stroke`, `box-shadow` value outside them uses `var(`; blocks 2 and 3 identical and hold only `--color-*` and `color-scheme`; font, size, space, radius tokens exist in block 1. `a11y.test` (Chromium): every page × dark/light, axe `color-contrast` = 0; focused link `outline-color` vs its background ≥ 3:1. `mobile.test`: now per engine × theme.
- **Notes:** ADR 0006. Values exactly as the design's token and contrast tables. No component styling yet; this is today's layout in the new colours, so the before/after sheet shows only the colour change. Motion rules come in T-7. UI pairs for the toggle, pipeline and cards are added by T-4, T-11 and T-12.

### T-4: Theme script, toggle and CSP `script-src 'self'`
- **Goal:** a blocking `theme.js` sets `<html data-theme>` and `class="js"` before first paint, a header toggle switches and stores the theme, and every page's CSP is `script-src 'self'` with first-party script files only.
- **ACs:** AC-4 (static part), AC-5, AC-20, AC-22 (named replacements), AC-25, NFR-2, NFR-4 (one storage key); AC-2 (toggle pair); AC-6 (themes now set by the toggle)
- **Size:** L
- **Depends on:** T-3
- **Visual check:** **yes** (`site/_layouts/default.html`, `site/assets/`)
- **Likely files:** `site/assets/js/theme.js` (new, ≤ 1 KB), `site/assets/js/site.js` (new: sync `aria-pressed`, click flips and stores, follows OS `change` while nothing is stored, all storage in `try/catch`), `site/_includes/theme-toggle.html` (new, `data-js-only`, label from copy), `site/_layouts/default.html` (head order: charset → CSP → viewport → `theme.js` → stylesheet → title; CSP `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'`; header = nav + toggle; `<main class="{{ page.width | default: 'prose' }}">`; `site.js` and each `page.scripts` entry with `defer`; run-page title hook), `site/_data/copy.yml` (new, `theme_toggle.label` only), `site/assets/css/site.css` (toggle, `:root:not(.js) [data-js-only]{display:none}`, `.wide` container), `site/test/browser.mjs` (`openPage({theme})` seeds `claude-sdlc-agents:theme`), `site/test/scripts.test.mjs` (new), `site/test/theme.test.mjs` (new), `site/test/content.test.mjs`, `site/test/a11y.test.mjs`
- **Test approach:** `scripts.test` (every page, HTML parse): the only `<head>` script is `theme.js`, before the stylesheet `<link>`, no `defer`/`async`/`type`; all other scripts `defer`; every `src` starts with `/claude-sdlc-agents/assets/js/` and exists; 0 inline scripts, 0 `on*=`, 0 `javascript:`; CSP `script-src 'self'` with no `unsafe-inline`/`unsafe-eval`; `theme.js` ≤ 1,024 B; per page referenced JS ≤ 10,240 B raw and ≤ 4,096 B gzip; `package.json` has no `dependencies`; no `_site` file has the SHA-256 of a file under `node_modules`; `assets/js/*.js` has no `import`/`require`, max line ≤ 120, has comments. `theme.test` 3E: AC-5 (a)–(f) and AC-25 as in the design map (`emulateMedia`, click and Tab+Enter/Space, reload, navigation, throwing storage with 0 console errors, `javaScriptEnabled: false`; init script records `dataset.theme` and `body` background at first `requestAnimationFrame` and at `readystatechange` → `interactive` on each key page, both orders of stored vs OS theme); after a toggle `Object.keys(localStorage)` = `["claude-sdlc-agents:theme"]`. `a11y.test`: toggle focus outline and border ≥ 3:1 in both themes. `content.test`: replaced assertions only (below).
- **Notes:** ADR 0007. The PR description names the three replaced assertions (AC-22): "NFR-4: no <script> elements on any page", "NFR-4: CSP meta forbids scripts", and the `<script` half of "AC-4: /pipeline/ has no script or inline event handlers" (D-2; `site.js` is on every page from this ticket, so the half goes here, not in T-11). The inline-handler half of that test stays. The nav keeps exactly its six links. Toggle label "Light theme" never changes; `aria-pressed="true"` = light. Scripts never use `innerHTML`, `eval` or `fetch`.

### T-5: Copy file and v0.3.0 copy-preservation check
- **Goal:** `copy.test` proves every v0.3.0 sentence is still on its mapped page and that every new visible string comes from an allowed source, so each later component ticket is held to AC-21.
- **ACs:** AC-21, NFR-7
- **Size:** M
- **Depends on:** T-4
- **Visual check:** no (test only)
- **Likely files:** `site/test/copy.test.mjs` (new), `site/test/helpers.mjs` (shared `<main>` text extraction if useful), `site/_data/copy.yml` (comment header only, if any)
- **Test approach:** `copy.test`: baseline = `git archive v0.3.0 site` into a temp dir, head `node_modules` symlinked, `_baseline.yml` with `sdlc_sources.root` = absolute repo root, built with the head `BUNDLE_GEMFILE` (ADR 0012). One extraction function for both builds: parse `<main>`, drop `svg`, `script`, `style`, `[data-js-only]`, normalise whitespace and quotes, split into sentences. (a) Every baseline sentence is a substring of its mapped new page(s); page map = identity, plus v0.3.0 `/walkthrough/` → new `/walkthrough/` ∪ `/walkthrough/pages-showcase/` (whichever exist). (b) Leftover new text after removing baseline sentences, `copy.yml` strings, walkthrough data values (D-1) and the README/agent/config values the components show = 0; every UI label in `copy.yml` ≤ 4 words; `built_by` ≤ 50 words once present. Fails with a clear message if the `v0.3.0` tag is missing; never skips.
- **Notes:** Needs `fetch-depth: 0` (T-2). The real checkout is never written (NFR-6 guard). The temp build reuses the mmdc hash cache. The `<thead>` exclusion is added by T-9 when the table goes. Manual at G4 for every later ticket that adds copy: the owner reads `copy.yml`.

### T-6: Mermaid clean look and `slim_svg`
- **Goal:** the `/pipeline/` diagram uses the classic look and system font, Mermaid's `<style>` and noise attributes are stripped at build time, site tokens colour it in both themes, and `/pipeline/` is ≤ 100 KB.
- **ACs:** AC-3, NFR-3, pages-showcase AC-4 (kept)
- **Size:** M
- **Depends on:** T-3
- **Visual check:** **yes** (`site/assets/css/site.css` `.diagram svg` rules)
- **Likely files:** `site/mermaid.json` (`look: "classic"`, `theme: "base"`, font = the `--font-sans` stack, 16px, `securityLevel: "strict"`, `htmlLabels: false`, `handDrawnSeed` removed), `site/_plugins/sdlc_sources.rb` (`slim_svg` after `render_mermaid`: drop `<style>`, noise attributes, round coordinates; fail the build above 60 KB or on any `@font-face`), `site/assets/css/site.css` (`.diagram svg` rules from design "Mermaid"), `site/test/fonts.test.mjs` (new, includes the weight checks), `site/test/pipeline-failure.test.mjs` (added cases)
- **Test approach:** `fonts.test`: `@font-face` count over `_site/**/*.{html,css}` = 0; SVG has no `font-family` except through CSS; Chromium: computed `font-family` of `.diagram svg text` equals `--font-sans`; request log on every page has 0 `font` resources; total CSS ≤ 30 KB; each page's HTML + linked CSS + JS + images ≤ 102,400 B (NFR-3). `pipeline-failure.test` (new cases, temp build): an SVG over 60 KB fails the build; an SVG with `@font-face` fails the build; messages name the cause. `content.test` AC-4 tests (figure, aria-label, no raw Mermaid text, gates table) unchanged and green.
- **Notes:** ADR 0008. Fix a missed 60 KB guard by adding attribute rules, never by raising the budget. Removing `handDrawnSeed` changes the cache key, so no stale SVG.

### T-7: Guard rails: no-JS parity, same-origin network, motion
- **Goal:** CI proves, on every page, that JS-off shows the same links and text as JS-on, that every request goes to the page's own origin, and that motion respects `prefers-reduced-motion`; the motion rules are in `site.css`.
- **ACs:** AC-4 (network part), AC-7, AC-19, NFR-4 (third-party = 0)
- **Size:** M
- **Depends on:** T-4, T-6 (Mermaid keyframes already gone)
- **Visual check:** **yes** (`site/assets/css/site.css` motion block)
- **Likely files:** `site/assets/css/site.css` (150 ms `ease-out` transitions on `border-color`, `background-color`, `color`; `scroll-behavior: smooth` only under `prefers-reduced-motion: no-preference`; the `reduce` block from the design), `site/test/nojs.test.mjs` (new), `site/test/network.test.mjs` (new), `site/test/motion.test.mjs` (new), `site/test/browser.mjs` (shared "run interactions" helper that later tickets extend)
- **Test approach:** `nojs.test` 3E, every page: set of `main a[href]` JS-on = JS-off; every non-empty text node in `<main>` with JS on (outside `[data-js-only]`) is in the JS-off text. `network.test` (Chromium): `page.on("request")` during load and the AC-5 toggle; every request origin = server origin. `motion.test` 3E: with `reducedMotion: "reduce"`, after load and the toggle, every `document.getAnimations()` entry animates only `opacity` or has duration ≤ 1 ms; computed `html` `scroll-behavior` = `auto`. Without the preference: no `iterations === Infinity`, every duration ≤ 5,000 ms.
- **Notes:** The interaction helper starts with the AC-5 toggle. T-9 adds the timeline (AC-13) and T-11 the pipeline (AC-10) to it, so `network.test` and `motion.test` cover them without new files. Mermaid's looping `dash` animation is already gone (T-6), so `motion.test` needs no exception on `/pipeline/`.

### T-8: Walkthrough runs: data directory, index and run pages
- **Goal:** `/walkthrough/` is an index of both runs (newest first), `/walkthrough/pages-showcase/` and `/walkthrough/site-visual-design/` each render their own data file, and this run's data file exists.
- **ACs:** AC-14, AC-15, AC-16 (8th key page, 48 images), AC-23, pages-showcase AC-1, AC-7 and AC-8 (kept per run)
- **Size:** M
- **Depends on:** T-5, T-7
- **Visual check:** **yes** (`site/_layouts/`)
- **Likely files:** `site/_data/walkthrough.yml` → `site/_data/walkthrough/pages-showcase.yml` (`git mv`; add `feature`, `epic`, per-artefact `gate`; nothing else changes), `site/_data/walkthrough/site-visual-design.yml` (new; see "Walkthrough data file ownership"), `site/walkthrough.md` (`layout: walkthrough-index`, `permalink: /walkthrough/` kept), `site/walkthrough/pages-showcase.md` and `site/walkthrough/site-visual-design.md` (stubs: `layout: walkthrough-run`, `run`, `permalink`; pages-showcase keeps the existing intro sentence as its body), `site/_layouts/walkthrough-index.html` (new), `site/_layouts/walkthrough-run.html` (new; renders today's gates table and artefact list for now; `site/_layouts/walkthrough.html` deleted), `site/_data/copy.yml` (`runs.*.title`, `runs.site-visual-design.intro`, `walkthrough.in_progress`, `walkthrough.epic`), `site/assets/css/site.css` (run-entry cards, `.wide`), `site/test/walkthrough.test.mjs`, `site/test/content.test.mjs` (route list: 22 pages), `site/test/key-pages.json` (adds `walkthrough-site-visual-design`), `.github/workflows/site.yml` (new step after LHCI: page count in the LHCI log = `find _site -name '*.html' | wc -l`)
- **Test approach:** `walkthrough.test`, once per data file: the existing AC-7 / AC-8 assertions (5 gates in order, date or "pending", link iff `url`, this-repo URLs), still on today's table selectors; non-vacuous checks valid for both a finished and an in-progress run. Migration check: `git show v0.3.0:site/_data/walkthrough.yml` vs `pages-showcase.yml`, every gate and `{kind, label, url}` present in order. Index: 2 `li.run-entry`, epic 34 then 3, each with run id, `Epic #n`, title, G5 date or "in progress", href to `/walkthrough/<feature>/`. `content.test`: every route in design "Interfaces" exists (22 pages). CI: "Check screenshots" now expects 48; the LHCI count step passes with 22. `copy.test` passes with the `/walkthrough/` page map.
- **Notes:** ADR 0010. Lychee checks every URL in the new data file, so list only things that exist (P-3). `/walkthrough/` still resolves; no redirect.

### T-9: Walkthrough timeline
- **Goal:** each run page shows its gates and artefacts as an `<ol class="timeline">` with artefacts grouped under their gate, no table, and the same information as before.
- **ACs:** AC-13, pages-showcase AC-7 (changed: table → timeline), AC-22 (selectors named), AC-21 (`<thead>` exclusion)
- **Size:** M
- **Depends on:** T-8
- **Visual check:** **yes** (`site/_layouts/walkthrough-run.html`, `site/assets/css/site.css`)
- **Likely files:** `site/_includes/timeline.html` (new, markup from design C10), `site/_layouts/walkthrough-run.html` (uses it; "Gates" heads the timeline, "Artefacts" always rendered for ungrouped items; pending items stay `{{label}} (pending)`), `site/assets/css/site.css` (rail, dots in `--color-success` / `--color-pending`, mono artefact rows), `site/test/walkthrough.test.mjs` (new selectors), `site/test/copy.test.mjs` (exclude v0.3.0 `<thead>` text `Gate`, `Name`, `Passed`), `site/test/browser.mjs` interaction helper (timeline load for AC-4 / AC-7)
- **Test approach:** `walkthrough.test` per run: same assertions, new selectors (`li.gate` ×5 in data order, `.gate__id`, `.gate__date` = date or "pending", `li.artefact` count = data count, link iff `url`); `ol.timeline` exists; no `<table>` on run pages; gate dates non-decreasing. `copy.test`: the only exclusion is the `<thead>` text. `network.test`, `motion.test`: pass with the timeline in the interaction helper. `nojs.test` unchanged and green.
- **Notes:** The PR description names the replaced table selectors (AC-22) and the `<thead>` exclusion (design "AC-21 page map"). Status is never colour alone: the date or "pending" is always next to the dot.

### T-10: Landing hero and "built by these agents" statement
- **Goal:** the landing page opens with a hero (eyebrow, `<h1>`, plugin.json description, version chips, Quick start and this-run CTAs, decorative pipeline glyph) and the built-by statement linking both run pages, all inside the first viewport as AC-8 and AC-9 require.
- **ACs:** AC-8, AC-9, AC-21 (new keys), pages-showcase AC-2 (every landing item kept)
- **Size:** M
- **Depends on:** T-8 (both run pages exist, so the links pass lychee)
- **Visual check:** **yes** (`site/assets/css/site.css`)
- **Likely files:** `site/index.md` (`width: wide`; hero include; "Explore" `<ul><li>` styled as a 2–3 column tile grid at ≥ 48rem, same sentences), `site/_includes/hero.html` (new), `site/_includes/pipeline-glyph.svg` (new, `aria-hidden="true"`, `currentColor`/token strokes, no text; shown at ≥ 64rem, hidden below 40rem), `site/_data/copy.yml` (`hero.eyebrow`, `hero.cta_quick_start`, `hero.cta_run`, `built_by.*` as `before`/`link_a`/`between`/`link_b`/`after`, `built_by.aria`), `site/assets/css/site.css` (hero band, glow via `--color-glow`, 24px grid, CTA buttons, entrance animation `opacity` + `translate` 400 ms once), `site/test/hero.test.mjs` (new)
- **Test approach:** `hero.test` 3E at 390×844 and 1440×900 × both themes: `h1`, description, version chip and both CTAs have `bottom <= innerHeight` at scroll 0 and no pairwise rect overlap; `.built-by` bottom ≤ `innerHeight` at 1440×900 and ≤ 1.5 × `innerHeight` at 390×844. HTML parse: built-by ≤ 50 words, hrefs to `/walkthrough/pages-showcase/` and `/walkthrough/site-visual-design/`. `content.test` AC-2 landing assertions unchanged and green. `copy.test`: built-by text comes from `copy.yml`, no leftover text. `motion.test`, `nojs.test`, `a11y.test` green with the hero.
- **Notes:** Design C6, C7. No gradient text (axe can't measure it). No sticky header. The landing "The agents" list keeps its v0.3.0 markup. The pipeline is not added to the landing page (optional, not chosen).

### T-11: Interactive pipeline
- **Goal:** `/pipeline/` has the 8-phase pipeline component: with JS off every phase's skill, agents, gate and phase link are visible; with JS on it is a single-open accordion that works by click and by Tab + Enter/Space.
- **ACs:** AC-10, AC-11, AC-19 (move-not-copy), AC-2 (step border and focus pair), AC-21 (new key), NFR-2 (`pipeline.js` within budget)
- **Size:** L
- **Depends on:** T-6, T-7
- **Visual check:** **yes** (`site/assets/`)
- **Likely files:** `site/_includes/pipeline.html` (new; `<ol class="pipeline" data-pipeline>` from `site.data.readme.phases`, markup from design C8), `site/assets/js/pipeline.js` (new; wraps each title's existing nodes in a `<button aria-expanded aria-controls>`, `role="region"` + `aria-labelledby` on panels, `hidden` on all but the selected one, phase 0 selected at start, optional Arrow/Home/End focus moves; no `innerHTML`), `site/pipeline.html` (`width: wide`, `scripts: [pipeline]`, include between the intro paragraph and the Mermaid figure), `site/assets/css/site.css` (rail, number circles, selected step on `--color-accent-subtle` with accent border, 2-column sticky layout at ≥ 64rem only on `.pipeline[data-enhanced]`), `site/_data/copy.yml` (`pipeline.open_phase`), `site/test/pipeline.test.mjs` (new), `site/test/a11y.test.mjs`, `site/test/browser.mjs` interaction helper
- **Test approach:** `pipeline.test` 3E, for each of the 8 README rows read by `sources.mjs`: Tab to the step button, Enter (Space on alternate rows), then click; exactly 1 `aria-expanded="true"`; the visible panel's Skill / Agents / Gate text equals the README cells and its link goes to `/phases/<slug>/`; `outline-style` not `none` on focus in both themes. Chromium: axe full run on `/pipeline/` = 0 violations. JS off (3E): every row's skill, agents, gate and link in elements with a non-zero box; `figure.diagram svg` and the gates table still present. `a11y.test`: `.pipeline__step` border and focused button outline ≥ 3:1 in both themes. `scripts.test` budget passes on `/pipeline/`. `nojs.test`, `network.test` (AC-10 interactions), `motion.test` (panel open, `opacity` only) green.
- **Notes:** Accordion, not tabs, so plain Tab reaches every phase. Hover only changes the border colour. The panel open transition is `opacity` 150 ms.

### T-12: Agent cards and icons
- **Goal:** `/agents/` shows one card per `agents/*.md` with name, model badge (and escalation badge where the config has one), summary, a decorative inline-SVG icon and a link, in ≥ 2 columns at 1440 and 1 column at 390; a new agent file gets a card with the default icon.
- **ACs:** AC-12, AC-2 (card border and focus pair), AC-21 (new key), pages-showcase AC-11 and AC-12 (kept)
- **Size:** M
- **Depends on:** T-7
- **Visual check:** **yes** (`site/assets/css/site.css`)
- **Likely files:** `site/agents/index.md` (`width: wide`; intro sentence kept; `<ul class="cards">`), `site/_includes/agent-card.html` (new; title paragraph keeps "name (model …):" contiguous for AC-21), `site/_includes/icon.html` (new; Liquid `case` for the 5 agents plus `else` default; `data-icon`; hand-drawn paths, `aria-hidden="true"`, `focusable="false"`), `site/_data/copy.yml` (`agent_card.escalates_to`), `site/assets/css/site.css` (card grid `repeat(auto-fill, minmax(min(100%, 20rem), 1fr))`, stretched link, `--color-control` border, badges), `site/test/cards.test.mjs` (new), `site/test/sync.test.mjs`, `site/test/a11y.test.mjs`
- **Test approach:** `cards.test`: card count = `agents/*.md` count = agent page count; per card the name, `.badge` = the `config/sdlc.json` model, escalation badge where present, summary, `svg[aria-hidden=true]`, no `<img>`, one link to `/agents/<slug>/`. 3E: card `x` positions give ≥ 2 distinct columns at 1440×900 and 1 at 390×844, `scrollWidth ≤ 390`. `sync.test` (extended, temp copy only): probe `agents/sdlc-zz-probe.md` gets a card with `data-icon="default"`. `a11y.test`: card border and focused link outline ≥ 3:1 in both themes. `duplicates.test` green (no source paragraph copied under `site/`).
- **Notes:** Design C9. Only one link per card (no nested links). Cards live on `/agents/` only.

### T-13: Dev-tool polish on phase, agent and remaining pages
- **Goal:** phase pages, agent pages, `/phases/`, `/quick-start/` and `404` share the dev-tool look (key/value meta panels, model badge, code blocks on `--color-surface`, mono eyebrows), with no text or order change.
- **ACs:** pages-showcase AC-5 and AC-6 (kept), AC-1, AC-2, NFR-3 (CSS ≤ 30 KB)
- **Size:** M
- **Depends on:** T-9, T-10, T-11, T-12
- **Visual check:** **yes** (`site/_layouts/phase.html`, `site/_layouts/agent.html`, `site/assets/css/site.css`)
- **Likely files:** `site/_layouts/phase.html`, `site/_layouts/agent.html` (classes only: meta `dl` as a key/value panel, model as a badge), `site/assets/css/site.css` (code blocks, tables, `dl` panels, headings, list rhythm, final pass on spacing and the one accent family), `site/phases/index.md` and `site/quick-start.md` (classes or `width` front matter only, if needed)
- **Test approach:** No new test file. `content.test` AC-5 / AC-6 assertions unchanged and green (text and order). `tokens.test`, `a11y.test` (both themes), `mobile.test` (3E, both themes), `fonts.test` (CSS ≤ 30 KB, page weight), `copy.test` (no new text), `nojs.test` green. LHCI ≥ 0.9 on all 22 pages.
- **Notes:** Text and markup order don't change; only classes and CSS. This is the last visual ticket, so its contact sheet is the one closest to the G5 review.

### T-14: `site/README.md` and the NFR-8 CI time measurement
- **Goal:** `site/README.md` explains the tokens, the copy file, the run data files, the 3E tests and the contact sheet, and records the measured NFR-8 step timings.
- **ACs:** NFR-7, NFR-8 (final measurement)
- **Size:** S
- **Depends on:** T-13
- **Visual check:** no
- **Likely files:** `site/README.md` (C19: change colours in the token blocks only; new text only in `_data/copy.yml`; adding a run = one data file + one stub; `npx playwright install --with-deps chromium webkit firefox`; `npm test`, `npm run test:fast`, `npm run screenshots`; opening a CI contact sheet with `gh run download … -n site-screenshots`; the walkthrough update rule: release PR and post-G5 PR; the NFR-8 timing table)
- **Test approach:** `duplicates.test` green (the README must not quote any README, agent or skill paragraph). Manual: follow `site/README.md` on a clean checkout with tags (`npm ci && bundle install`, Playwright install, `npm run build`, `npm test`), exit 0. NFR-8: per-step timings from this PR's job log against the T-1 reference, total ≤ 8 min; if over, see "NFR-8 CI time budget".
- **Notes:** `site/README.md` is excluded from the build. The repo-root `README.md` is not touched.

### T-15: Run documents and ADRs as site pages, with a "↗ GitHub" cue (addendum 2026-12-18)
- **Goal:** each walkthrough run's spec, design, plan and sign-off (where it exists), and every ADR, is a page under `/docs/`. Walkthrough and doc-to-doc links to them stay on the site, and every remaining GitHub link on run and doc pages shows a visible "↗ GitHub" cue.
- **ACs:** AC-26, AC-27, AC-28, AC-29, AC-30; AC-23 (amended: LHCI doc sample), AC-21 (doc-page rule, new key `external.github`), NFR-3 (amended: doc pages ≤ 204,800 B), NFR-6, NFR-8 (final measurement, A-3); kept: AC-13, AC-14, AC-15, pages-showcase AC-7/AC-8 migration check
- **Size:** L
- **Depends on:** T-9 (`timeline.html` renders the artefact links that get the cue), T-14 (owner's order; the README timing table it updates)
- **Visual check:** **yes** (`site/_layouts/doc.html`, `site/_includes/ext.html`, `site/_includes/timeline.html`, `site/assets/css/site.css`). Use the review commit (A-4): two doc pages are added to `key-pages.json` for one CI run, the owner reviews that contact sheet, and the commit is reverted before merge.
- **Likely files:** `site/_plugins/sdlc_sources.rb` (`doc_index` first in `generate`; `rewrite_links` with the doc map and baseurl; `render_markdown` keyword args `header_offset:`, `mark_external:`; `generate_doc_pages`; build fails on a missing `# ` line, a duplicate title, an id clash with `main` or a taken route), `site/_layouts/doc.html` (new), `site/_includes/ext.html` (new), `site/_includes/timeline.html` and `site/_layouts/walkthrough-run.html` (absolute `url` → cue; `/…` → `relative_url`; cue on the epic link), `site/_data/copy.yml` (`external.github: "GitHub"`), `site/_data/walkthrough/pages-showcase.yml` (9 `url`s) and `site-visual-design.yml` (10 `url`s, plus ADR 0013 and the addendum docs PR under `G4`), `site/assets/css/site.css` (`.ext`, `.doc-meta`, `.doc-body`), `site/scripts/lhci.mjs` (sample: largest page per kind under `/docs/`; new log line), `.github/workflows/site.yml` (AC-23 count step: `N = built − T + D`, read from the log), `site/test/doc-routes.mjs` (new: the ADR 0013 rule, `blobToRoute`), `site/test/docs.test.mjs` (new), `site/test/docs-injection.test.mjs` (new), `site/test/walkthrough.test.mjs`, `site/test/copy.test.mjs` + `copy-page-map.mjs` (doc-page rule, mapping-aware baseline fill), `site/test/fonts.test.mjs` (doc weight), `site/test/content.test.mjs` (42 routes), `site/test/sync.test.mjs`, `site/test/sources-failure.test.mjs`, `site/README.md` (how docs become pages; NFR-8 table)
- **Test approach:** `docs.test`: the route set from `doc-routes.mjs` over the repo equals the `_site` doc pages (20); no `interview.md` page; h1 and `<title>` = source `# ` text + ` · sdlc`; source `##`–`####` headings appear in order in `[data-source]`; design.md's ADR links resolve to `/claude-sdlc-agents/docs/adr/…/`; site-visual-design spec → pages-showcase spec route; no `_site` page has an href to `blob/main/<rendered doc path>`; every `a[href^="https://github.com/"]` on run and doc pages has one `.ext` (`↗` in `aria-hidden`, text "GitHub"); site links have no `.ext`; no `target` attribute; source and back links present; axe-core all rules on every doc page (Chromium) = 0 violations. `docs-injection.test` (temp copy): `<script>`, `onerror=`, `javascript:` link, `{{ site.title }}` and `{: onclick="x"}` in a probe ADR all come out inert; a `mermaid` fence → `pre code.language-mermaid`, no `<svg>`. `sync.test`: probe `docs/adr/9999-probe.md` and a probe `signoff.md` get pages with no `site/` edit. `sources-failure.test`: no `# ` line, duplicate title and heading id `main` each fail the build, naming the file. `walkthrough.test`: each artefact whose blob path is a rendered doc has `url` = route, and the route exists; the migration check accepts only `new === blobToRoute(old)` changes. `copy.test`: baseline fill accepts the same mapping; on `/docs/` routes `[data-source]` and the title are source text, and the meta line passes the normal rule. `fonts.test`: doc pages ≤ 204,800 B, others ≤ 102,400 B. `content.test`: 42 routes, titles unique. All every-page tests (mobile, nojs, network, motion, a11y, scripts, smoke) green on 42 pages. CI: lychee green; LHCI "over 27 pages (22 site + 5 of 20 doc pages sampled)", count step green; `key-pages.json` back to 8 entries after the review commit is reverted (48 images).
- **Notes:** ADR 0013. Exception A-2 to P-2. The PR description names the changed assertions (AC-22): the migration check's `url` equality and the `walkthrough.test` "this-repo URLs" check now accept site routes; `copy.test`'s `fillBaselineData` allowance; the AC-23 count formula. Nothing in `docs/` is edited by the build (NFR-6 guard). `interview.md` stays off the site (spec addendum). PR description: the per-step job time against 11m11s (A-3). If it is over, the PR doesn't merge and the owner decides (see "NFR-8 CI time budget"). The cue is text inside the link, never an icon alone, and never `target="_blank"`.

## Release phase (not a ticket)
- The release PR updates `site/_data/walkthrough/site-visual-design.yml`: URLs of every ticket PR not yet listed (T-8 onwards, T-15 included), the G4 date, and the sign-off report with an empty `url` (P-3). It touches `site/`, so the full CI runs, including the link check.
- Release notes include the NFR-8 timing table from T-14.
- The scribe's changelog and version bump touch `README.md` / `plugin.json`; that rebuilds the site from source, which is expected.

## Sign-off (not a ticket)
- AC-24: the verifier re-runs the pages-showcase AC-18 to AC-20 commands (ADR 0005, S1–S4) over this run's commits, issues and PRs, and records the commands and results in `docs/sdlc/site-visual-design/signoff.md`, 0 matches.
- AC-18 (G5): the owner answers the 5 questions on the contact sheet of the latest `main` run; the orchestrator records the answers with the artifact link in `signoff.md`.
- AC-15: count the artefacts on the live `/walkthrough/site-visual-design/` against `gh issue list --milestone` and `gh pr list` for #34. AC-14: index shows both runs, #34 "in progress". Pages-showcase AC-16: workflow green, landing 200, the JS files under `/assets/js/` return 200 on the live site, lychee against the live URL 0 broken. AC-23 (amended): LHCI log count = built pages − doc pages + 5 (27 with 42 built; still 27 once this run's `signoff.md` makes 43). AC-26 to AC-29: the doc pages and the "↗ GitHub" cue on the live run pages.

## After G5 (not a ticket)
A small follow-up PR, opened after the user says "sign off", sets the G5 `passed` date in `site/_data/walkthrough/site-visual-design.yml` and fills the sign-off report URL. It runs the normal CI and goes through G4 (user merges); it changes data only, so no visual check. Once merged and deployed, the orchestrator confirms the live run page shows the G5 date and `/walkthrough/` shows it instead of "in progress", then the scribe closes the milestone and epic.

## Constraints for every ticket
- Never write the scrub patterns into any committed file, issue body, PR body, comment or brief. Refer only to "the patterns in `.sdlc/scrub-patterns.txt`".
- Don't edit `agents/`, `skills/`, `config/`, `.claude-plugin/`, `README.md` or `plugin.json`. Changes stay in `site/` and `.github/workflows/site.yml` (NFR-6).
- Commits carry the repo-local email (pages-showcase AC-19).
- Workflow: `permissions: contents: read` stays; no new GitHub Actions; every action stays SHA-pinned; new npm devDependencies exact-pinned; no `dependencies` (AC-20).
- New visible text goes only in `site/_data/copy.yml` (AC-21); aria labels may live in templates. Walkthrough labels are data (D-1).
- No CSS or JS build step, no frameworks, no third-party fonts, scripts or CDNs; Baseline "widely available" features only (no `:has()`, `light-dark()`, container queries, CSS nesting).
- Every PR states its NFR-8 job-time delta and names any replaced or moved assertion (AC-22). A PR touching `site/assets/`, `site/_layouts/` or `site/_includes/` waits for the owner's AC-18 answers before merge.

<!-- The scribe appends the ticket → issue table below after creation. -->

## Owner decisions before the plan PR (2026-12-17)
1. The post-G5 PR is two lines (G5 date and sign-off report URL), as in pages-showcase (P-3).
2. ADR 0010 gets a one-line note matching P-2.
3. AC-18 also covers `site/_includes/`. Any PR touching `site/assets/`, `site/_layouts/` or `site/_includes/` waits for the owner's answers. Check each ticket's "Visual check" line against this rule when you build it.
