# Plan: Site polish (home tiles, pipeline pan window, nav bar)

Spec: `spec.md` (G1, 24 ACs, 11 NFRs) · Design: `design.md` (G2) · ADRs 0021–0023 (amend 0007, 0008) · Epic: #96 · Builds on: site-visual-design (cited as **SVD**)

## Pre-req fix (owner-approved, 2026-12-19)
T-1 is not in `spec.md`. It fixes a CI bug from SVD T-15 and goes first. It sits outside the AC coverage table.

| Item | Detail |
|---|---|
| Bug | Generated source links are `<repo_url>/blob/main/<path>`. On a PR that adds a file the site links to, the file is not on `main` yet, so lychee gets a 404 and `build` fails (PR #98). |
| Where `blob/main` is built | (1) `sdlc_sources.rb` `doc_entry`, line 453: the doc page "source" link (`page.doc.source_url`, shown by `_layouts/doc.html`). (2) `sdlc_sources.rb` `rewrite_links`, line 345: relative links in rendered Markdown (skills, agents, docs) to repo files that are not doc pages. (3) `_layouts/agent.html` line 10: the agent page's link to `agents/<x>.md`. All three get the same fix. |
| Fix | One source ref for the build: `SITE_SOURCE_REF`, set at `build` job level in `site.yml`, read by the generator as `ENV.fetch("SITE_SOURCE_REF", "main")` and exposed to Liquid as `site.source_ref`. PR builds link to the commit that was built. Pushes to `main`, `workflow_dispatch` and the deployed site keep `blob/main`. |
| Which commit | The checked-out commit, `github.sha` (decided: owner, 2026-12-19) (`${{ github.event_name == 'pull_request' && github.sha \|\| 'main' }}`), not `pull_request.head.sha`. On `pull_request` the job builds the merge commit `refs/pull/N/merge`. If the branch is behind `main`, a file merged to `main` after the branch point is built and linked, but it is not in the head commit, so a head-sha link would 404. The merge commit holds exactly the built files. |
| Forks | The merge ref `refs/pull/N/merge` (and `refs/pull/N/head`) lives in the base repo for fork PRs too, so `github.com/<base>/blob/<sha>/…` resolves (GitHub shows a "does not belong to any branch" banner, status 200). Caveats: fork PRs from first-time contributors wait for workflow approval as today, and a URL for a merge commit that GitHub later recreates (base moved) can 404 after the run. That only affects old PR artifacts, never `main` or the deployed site. |
| Validation | The generator accepts only `main` or `/\A[0-9a-f]{40}\z/`. Anything else fails the build naming `SITE_SOURCE_REF`, so no env text reaches an attribute. |

The plan PR itself adds only `docs/sdlc/site-polish/plan.md`. That file is not a site page (there is no `site/_data/walkthrough/site-polish.yml`, and ADR 0013 renders run docs only for runs with a data file), so this plan PR should not hit the bug. ADRs are always rendered, so a PR that adds an ADR would hit it. Once T-10 adds `site-polish.yml`, this run's spec, design and plan (and later its sign-off) become doc pages, and on PR builds they link their source to the merge sha through T-1.

## Planning decisions
| # | Decision | Why |
|---|---|---|
| P-1 | The header (design step 1) is three tickets: T-2 nav data and active-section marks, T-3 brand plus sticky header and scroll padding at ≥ 56rem, and T-4 the phone menu with the sticky header below 56rem. | Design step 1 is bigger than L. Each slice ships something whole: T-3 matches the design's JS-off rule (sticky only at ≥ 56rem), so nothing on phones changes until T-4 adds the menu. |
| P-2 | Pan/zoom (design step 5) is two tickets: T-8 window input (pan, zoom, buttons, reset, keys, wheel) and T-9 selection (step and gate pans, highlight, gate buttons). | Keeps each at L. T-8 is useful alone (a reader can explore the diagram), and T-9 adds the link to the steps. |
| P-3 | The AC-23 Lighthouse baseline is taken by T-2 from the `main` run of `dcbd39a` (the last `main` before this run's first PR, T-1) and recorded in `site/README.md`. | Spec AC-23 says "before this run's first PR". T-1 is outside the ACs, so the first AC ticket records it, pinned to the right run. |
| P-4 | Every test file named in the design for a later interaction is extended by the ticket that adds that interaction (for example `motion.test` gets the menu in T-4, reset in T-8, step and gate pans in T-9). | Same as SVD P-4: each component is held to the guard rails in its own PR. |
| P-5 | This run gets its own walkthrough run page: T-10 adds `site/_data/walkthrough/site-polish.yml`, the stub `site/walkthrough/site-polish.md` and its `copy.yml` run title and intro (decided: owner, 2026-12-19). This is an owner-approved addition beyond the spec's "no new pages". It adds `/walkthrough/site-polish/` and, through ADR 0013, doc pages for this run's spec, design and plan (sign-off later). It is not a key page, so SVD AC-16 stays at 48 images. | Owner decision. It follows the pages-showcase and site-visual-design pattern (data file, stub, copy keys). T-10 is last, so the data file lists ticket PRs that already exist. |
| P-6 | Diagrams-in-sync rule: this run changes no pipeline or gate data (README phases, gates, flowchart). T-6 adds derived-count tests (13 targets = README phase rows + README gate rows, read by `sources.mjs`). Any later PR that changes pipeline or gate data updates the README flowchart in the same PR, or the T-6 build check fails, naming the target. | Repo rule. The target check makes it enforced, not remembered. |

## Build order
T-1 → T-2 → T-3 → T-4 → T-5 → T-6 → T-7 → T-8 → T-9 → T-10 → release phase → sign-off → G5

Dependency graph (no cycles; tickets run one at a time in the order above):
- T-1 → T-2 → T-3 → T-4 → T-7 → T-8
- T-1 → T-5 (order only: tiles are independent of the header)
- T-1 → T-6 (order only: targets have no visual change)
- T-6 + T-8 → T-9
- T-2 … T-9 → T-10

T-1 goes first (owner). The header goes next because every page changes and its sticky height (`--header-h`) is used by the pipeline window. The tiles and targets slot in before the window so the pipeline tickets run back to back.

## Ticket summary
| Ticket | Title | Size | Depends on | ACs / NFRs | Visual check (AC-24) |
|---|---|---|---|---|---|
| T-1 | Pre-req fix: source links use the built commit on PR builds | M | none | pre-req fix (owner-approved); NFR-1 | **yes** (`_layouts/agent.html`; expect 0 changed pages) |
| T-2 | Nav data file and active-section marks | M | T-1 | AC-5, AC-22, AC-23 (baseline), NFR-4, NFR-10 | **yes** |
| T-3 | Brand, sticky header and scroll padding (≥ 56rem) | L | T-2 | AC-4 (brand, wide), AC-8 (wide), AC-9 (wide), AC-20 (1), AC-21, AC-22, NFR-3, NFR-7 | **yes** |
| T-4 | Phone menu and sticky header below 56rem | L | T-3 | AC-4 (phone), AC-6, AC-7, AC-8 (phone), AC-9 (phone), AC-18 (menu), AC-19 (menu), AC-20 (2), AC-21, AC-22 (menu open), NFR-2, NFR-5, NFR-11 | **yes** |
| T-5 | Home phase and agent tiles | M | T-1 | AC-1, AC-2, AC-3, AC-21 (gate-chip allowance), NFR-10 | **yes** |
| T-6 | Pipeline targets from README ids | M | T-1 | AC-16, NFR-10 | **yes** (`site.css` gate selector; expect 0 changed pages) |
| T-7 | Pipeline window layout | L | T-4 | AC-10, AC-11, AC-17, AC-9 (`/pipeline/` phone), AC-20 (3), NFR-3, NFR-4 | **yes** |
| T-8 | Diagram pan and zoom | L | T-7 | AC-12, AC-18 (buttons, reset), AC-19 (window), AC-21, NFR-2, NFR-6, NFR-9, NFR-11 | **yes** |
| T-9 | Step and gate pans with highlight | L | T-6, T-8 | AC-13, AC-14, AC-15, AC-18 (step, gate), AC-19 (axe), NFR-2, NFR-5 | **yes** |
| T-10 | Walkthrough run page, `site/README.md` notes and final NFR-8 measurement | M | T-2 to T-9 | P-5 (owner-approved addition), NFR-8 (final), NFR-10; kept: SVD AC-14, AC-15, AC-23, AC-26 to AC-29 | no |

Counts: M = 5 (T-1, T-2, T-5, T-6, T-10), L = 5. 10 implementer tickets. Visual check on 9 tickets (T-1 to T-9). T-1 and T-6 touch `site/_layouts/` or `site/assets/` with no intended visual change; their contact sheet must show 0 changed pages.

## AC coverage
| AC / NFR | Tickets |
|---|---|
| AC-1 | T-5 |
| AC-2 | T-5 |
| AC-3 | T-5 |
| AC-4 | T-3 (brand, sticky at ≥ 56rem, skip link, CLS); T-4 (sticky and one row on phones) |
| AC-5 | T-2 |
| AC-6 | T-4 |
| AC-7 | T-4 |
| AC-8 | T-3 (wide); T-4 (phone, menu closed) |
| AC-9 | T-3 (wide, every page); T-4 (phone, every page); T-7 (`/pipeline/` phone with the sticky window) |
| AC-10 | T-7 |
| AC-11 | T-7 |
| AC-12 | T-8 |
| AC-13 | T-9 |
| AC-14 | T-9 |
| AC-15 | T-9 |
| AC-16 | T-6 |
| AC-17 | T-7 (layout, no sticky); T-8 (no zoom controls); T-9 (no gate buttons) |
| AC-18 | T-4 (menu); T-8 (buttons, reset, tween); T-9 (step and gate pans) |
| AC-19 | T-4 (menu button keys and focus); T-8 (window Tab walk, wheel, touch, arrow keys, focus outlines); T-9 (gate buttons, axe after selections) |
| AC-20 | T-3 (replacement 1, `hero.test`); T-4 (replacement 2, `mobile.test`); T-7 (replacement 3, `pipeline.test` layout half); reviewer diffs `site/test/` on every PR |
| AC-21 | T-3 (`header.brand`); T-4 (`header.menu`); T-5 (landing gate-chip allowance); T-8 (`diagram.*`); owner reads `copy.yml` at G4 |
| AC-22 | T-2 (marks on every page); T-3 (every-page tests with the new header); T-4 (menu-open contrast and parity pass) |
| AC-23 | T-2 (baseline recorded, P-3); LHCI on every PR; manual compare at G4 (T-3, T-4, T-5, T-7, T-9) and G5 |
| AC-24 | Every ticket marked "yes" above, at G4; `signoff.md` and the owner's real-phone check at G5 |
| NFR-1 | Every ticket (all `site.yml` steps green); T-1 (link check no longer fails on new files) |
| NFR-2 | T-4 (`site.js` menu); T-8, T-9 (`pipeline.js`); `scripts.test` unchanged on every PR |
| NFR-3 | T-3, T-5, T-7 (CSS and page weight recorded in the PR); `fonts.test` on every PR |
| NFR-4 | T-2 (marks in built HTML); T-4 (AC-7); T-7, T-8, T-9 (AC-17, `data-js-only`) |
| NFR-5 | T-4 (axe menu open); T-9 (axe on `/pipeline/` after selections); T-3, T-4, T-7 (AC-9) |
| NFR-6 | T-4, T-8, T-9 (`motion.test`) |
| NFR-7 | T-3, T-4, T-7 (CLS from the LHCI report); LHCI on every PR |
| NFR-8 | Every UI ticket records the job time (T-1 to T-9); T-10 final table |
| NFR-9 | T-8 (Pointer Events, `vector-effect`, `svh`); Baseline-only check in review on every ticket |
| NFR-10 | T-2 (`nav.yml`), T-5 (tiles from data), T-6 (targets from README), T-10 (README rule) |
| P-5 run page (owner-approved, not a spec AC) | T-10 (data file, stub, copy keys); release PR (G4 date, sign-off entry); post-G5 PR (G5 date, sign-off URL) |
| NFR-11 | T-4 (menu not stored), T-8 (pan state not stored); `theme.test` one-key check unchanged |

## Visual check at G4 (AC-24, SVD AC-18)
Applies to every ticket marked "yes": any PR whose diff touches `site/assets/`, `site/_layouts/` or `site/_includes/`.
1. CI on the PR uploads `site-screenshots` with `before/`, `after/` and `index.html`.
2. The orchestrator gives the owner the run link and the command: `gh run download <run-id> -n site-screenshots -D /tmp/site-shots && open /tmp/site-shots/index.html`.
3. The owner answers the questions **before merging**:
   1. No clipped or overlapping text on any image, WebKit included.
   2. Dark and light both look finished, with no unstyled element.
   3. One accent colour family is used consistently.
   4. The hero reads first at both widths.
   5. Code blocks, cards and timeline are distinct from body text.
   6. The sticky header covers no heading or text on any screenshot.
   7. Home tiles line up, with no clipped text, at both widths.
   8. On `/pipeline/` the diagram window shows beside the steps (wide) or above them (phone).
4. The orchestrator records each answer as yes/no with the artifact link in the PR review. The reviewer and implementer agents don't answer them.
5. A "no" blocks the merge until it is fixed (new push, new artifact, questions asked again) or the owner waives it in writing on the PR.
6. For T-3, T-4, T-5, T-7 and T-9 the orchestrator also gives the owner the Accessibility scores of `/`, `/pipeline/` and `/agents/` and the CLS of `/` and `/pipeline/` from that run's `lighthouse-reports` artifact, next to the T-2 baseline (AC-4, AC-23).

The menu-open view and pan behaviour are not screenshot states (spec assumption). The owner checks them on a real phone on the deployed site at G5.

## NFR-8 CI time budget
Budget: the whole `site` `build` job on a PR ≤ 11m11s. Today 7m54s to 8m50s (`site/README.md` "CI time", SVD T-15). Design estimate after this run: 9m25s to 11m00s.

| When | Ticket | What is measured |
|---|---|---|
| Reference | T-1 | The PR states the job time and per-step times against the 7m54s table, and notes any lychee change (sha links miss the lychee cache on each new commit). |
| Every UI ticket | T-2 to T-9 | The PR description gives the job time, the `npm test` step time and the delta against the reference, one line each. |
| Final, gating | T-10 | All new tests are in. T-10 measures its own PR per step and updates the `site/README.md` table. Release notes copy it. |

If a run goes over 11m11s, the PR does not merge and the orchestrator brings the numbers to the owner. Design rules: keep one browser context per engine and viewport across pages, never drop a 3E check. The pre-costed fallback (needs a spec change, owner decides): run AC-9 (a) on every page in Chromium only and on key pages in WebKit and Firefox.

## Tickets

### T-1: Pre-req fix: source links use the built commit on PR builds
- **Goal:** on PR builds every generated GitHub source link points at the commit that was built, so a PR that adds a linked file passes lychee. Builds on `main` and the deployed site still link `blob/main`.
- **ACs:** pre-req fix (owner-approved, 2026-12-19), outside the AC coverage table; NFR-1
- **Size:** M
- **Depends on:** none
- **Visual check:** **yes** (`site/_layouts/agent.html`). The contact sheet must show 0 changed pages: `before/` is built in the same job with the same env, so agent-page links match.
- **Likely files:** `.github/workflows/site.yml` (`build` job `env: SITE_SOURCE_REF: ${{ github.event_name == 'pull_request' && github.sha || 'main' }}`, job level so `npm run build`, `npm test` and its temp builds all see the same value), `site/_plugins/sdlc_sources.rb` (`source_ref` helper: `ENV.fetch("SITE_SOURCE_REF", "main")`, validated as `main` or 40 hex chars, else `fail!` naming `SITE_SOURCE_REF`; used in `doc_entry` line 453 and `rewrite_links` line 345; sets `site.config["source_ref"]` in `generate`), `site/_layouts/agent.html` (`blob/{{ site.source_ref }}/`), `site/test/doc-routes.mjs` (new `SOURCE_PREFIX` = `…/blob/${process.env.SITE_SOURCE_REF || "main"}/` for generated links; `BLOB_PREFIX` stays `blob/main` for hand-written walkthrough data URLs), `site/test/docs.test.mjs`, `site/test/agents-injection.test.mjs`, `site/test/phases-injection.test.mjs`, `site/test/docs-injection.test.mjs` line 59 (expected generated links use `SOURCE_PREFIX`), `site/test/source-ref.test.mjs` (new)
- **Test approach:** `source-ref.test` (temp-copy builds, as `sources-failure.test` does): (1) `SITE_SOURCE_REF` unset → a doc page source link, an agent page source link and a rewritten non-doc link in a rendered doc all start with `…/blob/main/`; (2) set to a fixed 40-hex value → all three start with `…/blob/<value>/`, and 0 `blob/main` hrefs remain in that build's `_site`; (3) set to `main"><x` and to `../x` → build fails and the output names `SITE_SOURCE_REF`. Existing tests: `docs.test` AC-27 and AC-29 checks compare against `SOURCE_PREFIX` (exact prefix, same strictness), and the AC-27 "no link to a rendered doc's blob" check matches `blob/<any ref>/`, which is stricter. Every other test unchanged. CI proof: this PR's own lychee step passes with sha links (they resolve against the merge commit).
- **Notes:** Commit choice decided: owner, 2026-12-19 (`github.sha`, the built merge commit). The PR description names each changed assertion and why it is not loosened (expected value comes from the same env as the build). Walkthrough data URLs are hand-written and stay `blob/main`; the release PR adds new artefacts only after they are on `main`, as today. The PR-base build for screenshots inherits the env, which keeps before/after agent pages identical. Lychee caches by URL, so sha links are re-fetched on each new commit; record the lychee step time (NFR-8 reference). If GitHub rate-limits (429), lychee already retries 3×; note the result in the PR.

### T-2: Nav data file and active-section marks
- **Goal:** the six nav links come from `site/_data/nav.yml`, and the built HTML marks the current section on every page with `aria-current`, shown by more than colour.
- **ACs:** AC-5, AC-22 (every-page tests with marks), AC-23 (baseline, P-3), NFR-4, NFR-10
- **Size:** M
- **Depends on:** T-1
- **Visual check:** **yes** (`site/_includes/nav.html`, `site/assets/css/site.css`)
- **Likely files:** `site/_data/nav.yml` (new, C25: six `{label, path, also?}`; Walkthrough `also: ["/docs/"]`), `site/_includes/nav.html` (C20: loop over `site.data.nav`, `relative_url`, `aria-current` Liquid from design C4/C20), `site/assets/css/site.css` (mark: `color: var(--color-fg)`, `box-shadow: inset 0 -3px 0 var(--color-accent)`, `font-weight: 600`), `site/test/header.test.mjs` (new; starts with AC-5), `site/test/a11y.test.mjs` (mark pair), `site/README.md` (AC-23 baseline: run id, the three scores)
- **Test approach:** `header.test` static over every `_site/**/*.html`: the test's own section map (spec AC-5 table, written in the test, not read from `nav.yml`) gives the expected link; exactly one `aria-current` in `nav[aria-label=Main]`, `"page"` iff the route equals the link path, else `"true"`; none on `404.html`; doc pages mark Walkthrough. Chromium: a marked link's computed `box-shadow` or `text-decoration` differs from an unmarked one's. `a11y.test`: mark colour vs header background ≥ 3:1 per theme. `content.test` "six top-level routes" unchanged. `nojs.test` unchanged (marks are in the HTML).
- **Notes:** Labels in `nav.yml` are the v0.3.0 nav texts, not new copy (design Data). Baseline: download `lighthouse-reports` from the `main` run of `dcbd39a` and record the Accessibility scores of `/`, `/pipeline/`, `/agents/` with the run link.

### T-3: Brand, sticky header and scroll padding (≥ 56rem)
- **Goal:** every page's header bar shows the brand at the left, the six links and the theme toggle, and at ≥ 56rem it sticks to the top with `scroll-padding-top` so no anchor target or focused element is covered.
- **ACs:** AC-4 (brand on every page; sticky, one row and skip link at wide; CLS), AC-8 (toggle in the bar at wide), AC-9 (wide, every page), AC-20 replacement (1), AC-21 (`header.brand`), AC-22, NFR-3, NFR-7
- **Size:** L
- **Depends on:** T-2
- **Visual check:** **yes** (`site/_layouts/default.html`, `site/_includes/brand.html`, `site/assets/css/site.css`)
- **Likely files:** `site/_includes/brand.html` (new, C28: link to `/`, decorative mark `aria-hidden="true" focusable="false"`, `copy.header.brand` text), `site/_layouts/default.html` (C4 markup: `.site-header__bar` holding brand, nav, toggle; skip link first), `site/_data/copy.yml` (`header.brand`), `site/assets/css/site.css` (`--header-h: 3.75rem` in token block 1; `.site-header` sticky at `@media (min-width: 56rem)`; `.site-header__bar` flex on `--container`; `scroll-padding-top: calc(var(--header-h) + var(--space-2))` at ≥ 56rem; skip link `position: fixed; z-index: 30` on focus), `site/test/browser.mjs` (`stickyRects(page)`, `waitScrollEnd(page)`), `site/test/header.test.mjs`, `site/test/hero.test.mjs`
- **Test approach:** `header.test` 3E at 1440×900, every key page: `.brand` href = `/claude-sdlc-agents/`, accessible name contains "Claude SDLC Agents", left of the first nav link; after `scrollTo(0, 2000)` (or to the bottom) header `top == 0` and `bottom ≤ innerHeight`; header height ≤ `--header-h` + 1 px and every visible header child on one row (`top` within 4 px); Tab once → skip link focused, visible, and the element at its centre is the skip link. At 390×844: brand present and linked (stickiness comes in T-4). AC-9 (a) at 1440: every page × every `a[href^="#"]` and `#main`, `reducedMotion: "reduce"`; smooth (`"no-preference"`) on key pages; target `top ≥` bottom of every sticky rect. AC-9 (b) at 1440: Tab walk of every focusable element on key pages, never fully inside a sticky rect. `hero.test`: replacement (1), the sticky-header regex goes and the gradient-text half stays. Every-page tests (`a11y` contrast both themes, `scripts`, `mobile`, `motion`, `nojs`, `docs` axe) green. CLS for `/` and `/pipeline/` from the LHCI report ≤ 0.1 (G4 step 6).
- **Notes:** ADR 0023. The brand sits outside `<nav>`, so "six top-level routes" stays unchanged. `mobile.test` "toggle beside the first nav line at 390x844" must still pass unchanged in this ticket; it is replaced in T-4. If the brand alone breaks it at 390, show the brand's text only at ≥ 56rem until T-4 (the link and mark stay) and say so in the PR. PR description names replacement (1) (AC-20), CSS size and `/` and `/pipeline/` page weight (NFR-3), and the job time (NFR-8).

### T-4: Phone menu and sticky header below 56rem
- **Goal:** with JS on below 56rem the six links collapse behind one disclosure button, the header sticks at every width and stays one row with the menu closed, and with JS off all links stay visible.
- **ACs:** AC-4 (phone: sticky, one row), AC-6, AC-7, AC-8 (phone, menu closed), AC-9 (phone, every page), AC-18 (menu), AC-19 (menu keys and focus), AC-20 replacement (2), AC-21 (`header.menu`), AC-22 (menu-open pass), NFR-2, NFR-5, NFR-11
- **Size:** L
- **Depends on:** T-3
- **Visual check:** **yes** (`site/_includes/nav.html`, `site/assets/`)
- **Likely files:** `site/_includes/nav.html` (`<button type="button" class="site-nav__toggle" data-js-only aria-expanded="false" aria-controls="site-nav-list">`, hamburger SVG `aria-hidden`, `<span>{{ site.data.copy.header.menu }}</span>`; `<ul id="site-nav-list">`), `site/assets/js/site.js` (toggle `aria-expanded`; Escape anywhere in the nav closes and focuses the button; no storage; ≤ 2,000 B raw / 900 B gzip), `site/_data/copy.yml` (`header.menu`), `site/assets/css/site.css` (`html.js` sticky below 56rem; `html.js` `scroll-padding-top`; list hidden unless `[aria-expanded="true"]`; open list `position: absolute; top: 100%; inset-inline: 0`, rows ≥ 44 px; button and toggle ≥ 2.75rem; reduce block covers the menu), `site/test/header.test.mjs`, `site/test/mobile.test.mjs`, `site/test/motion.test.mjs`, `site/test/a11y.test.mjs`, `site/test/nojs.test.mjs`, `site/test/pipeline.test.mjs` (innerHTML grep extends to `site.js`)
- **Test approach:** `header.test` 3E at 390×844: button visible, name = `copy.header.menu`, `aria-controls` = `site-nav-list`, no `role="menu"` in the header; click, Enter and Space each toggle `aria-expanded` and list visibility; open: six links visible in DOM order, Tab from the button visits the six links then the toggle then leaves the header (no trap); Escape → closed and focus on the button; `scrollWidth ≤ 400` at 400×800 open; button and toggle rects ≥ 44×44; with the menu closed header one row and sticky after scroll; toggle visible in the bar. At 1440: button `display: none`, six links visible. JS off (`javaScriptEnabled: false`) at 390 and 1440: no visible button, six links with non-zero boxes, `scrollWidth ≤ 400` at 400, toggle `display: none`. AC-9 (a) and (b) as T-3, now at 390×844 too. Chromium: axe all rules with the menu open, both themes. `motion.test`: menu open in the interaction list; with `reduce`, no animation on the menu. `a11y.test` and `nojs.test`: contrast and parity once per key page at 390×844 with the menu open (Chromium). `mobile.test`: replacement (2), the "toggle beside the first nav line" test goes, covered by `header.test` one row, 44 px and toggle visible. `scripts.test` budget unchanged and green; `theme.test` unchanged (one storage key).
- **Notes:** ADR 0023. Disclosure pattern, never `role="menu"`. Tab order (G2 decision 3): brand → button → six links → toggle → `<main>`. PR description names replacement (2), JS size, CLS and the job time.

### T-5: Home phase and agent tiles
- **Goal:** under "The phases" and "The agents" the landing page shows compact tiles built from the README and `agents/*.md`, each one link with a whole-tile click, keeping the v0.3.0 link texts word for word.
- **ACs:** AC-1, AC-2, AC-3, AC-21 (landing gate-chip allowance, G2 decision 1), NFR-10
- **Size:** M
- **Depends on:** T-1 (order only)
- **Visual check:** **yes** (`site/assets/css/site.css`; `site/index.md` uses `site/_includes/icon.html`)
- **Likely files:** `site/index.md` (C27: `ol.tile-grid--phases` from `site.data.readme.phases`; `ul.tile-grid--agents` from `site.data.agents` with `{% include icon.html name=agent.slug %}`; hero and Explore unchanged), `site/assets/css/site.css` (`.tile-grid`, `.tile`, `.tile__link::after` stretched link, `.chip`; phases 2 columns below 48rem and 4 at ≥ 48rem; agents `auto-fill, minmax(min(100%, 13rem), 1fr)`; `--color-control` border; hover changes `border-color` and `background-color` only), `site/test/tiles.test.mjs` (new), `site/test/sync.test.mjs`, `site/test/copy.test.mjs`, `site/test/a11y.test.mjs`, `site/test/motion.test.mjs`
- **Test approach:** `tiles.test` HTML parse of `/`: `ol.tile-grid--phases > li` count = README phase rows (`sources.mjs`), in order; one `a` per tile, href `/phases/<slug>/`, text contains "Phase N: Name"; `.chip` text = README Gate cell. Agents: tile count = `agents/*.md` = agent page count; `svg[aria-hidden=true]`; `code.badge` = `config/sdlc.json` model; one link; text "`<name>` (model `<model>`)". 3E: click at (right − 4, bottom − 4) of a phase tile and an agent tile navigates to its page. 3E both viewports: phase tile distinct `top` values ≤ 2 at 1440 and distinct `left` ≥ 2 at 390; agent rows ≤ 2 at 1440; `scrollWidth ≤ innerWidth`; tile text ≥ 16px; max tile height < min `.card` height on `/agents/` at the same viewport. `a11y.test` (Chromium, both themes): tile border and focused `::after` outline vs page background ≥ 3:1. `motion.test` hover check covers `.tile`. `sync.test`: probe `agents/sdlc-zz-probe.md` gets a landing tile with `data-icon="default"`. `copy.test`: the landing allow-list gains the README Gate cells (`G1`…`G5`, `none`), read from the README, for chip text on `/` only. `content.test` landing tests and `mobile.test` unchanged.
- **Notes:** No summary and no escalation badge on agent tiles (spec assumption). The PR description names the `copy.test` allowance (adds data only, loosens nothing) and the page weight of `/`.

### T-6: Pipeline targets from README ids
- **Goal:** the build checks that each of the 13 targets (8 phases, 5 gates) has exactly one id in the README flowchart and one `<g>` in the SVG, marks each with `data-target`, and fails naming any missing or duplicate target.
- **ACs:** AC-16, NFR-10; diagrams-in-sync rule (P-6)
- **Size:** M
- **Depends on:** T-1 (order only)
- **Visual check:** **yes** (`site/assets/css/site.css` gate selector, `site/_includes/pipeline.html`). Expect 0 changed pages.
- **Likely files:** `site/_plugins/sdlc_sources.rb` (`check_target_ids(mermaid_source, phases, gates)` before `render_mermaid`; `mark_targets(svg, phases, gates)` after it, outside the render cache; `Regexp.escape` on table ids; only `phase-<int>` / `gate-G<int>` inserted), `site/_includes/pipeline.html` (`data-target="phase-N"` on each `.pipeline__step`), `site/pipeline.html` (`tr[data-target="gate-Gn"]` on each Gates row), `site/assets/css/site.css` (`[id*="-G"] polygon` → `[data-target^="gate-"] polygon`), `site/test/pipeline.test.mjs`, `site/test/pipeline-failure.test.mjs`
- **Test approach:** `pipeline.test` static: `/pipeline/` SVG has 13 `[data-target]`, one per README phase number and gate id (counts derived from `sources.mjs`, nothing hard-coded), each unique; each step `li` and gate `tr` has the matching value. `pipeline-failure.test` temp-copy probes: README flowchart with `G3` renamed to `GX3` → build fails and the output contains `G3`; subgraph `P6` renamed → fails naming phase 6; a duplicated id → fails naming it. `content.test` AC-4 (gates table equals README) and `fonts.test` SVG rules unchanged.
- **Notes:** ADR 0022 (amends 0008). The probes fail at the source check, before `mmdc`, so they are cheap. No visible change; the contact sheet should list 0 changed pages.

### T-7: Pipeline window layout
- **Goal:** with JS on, the diagram sits in a window to the right of the steps at wide and sticky above them on phones; with JS off `/pipeline/` looks as today.
- **ACs:** AC-10, AC-11, AC-17 (layout and no sticky with JS off), AC-9 (`/pipeline/` on phones with the sticky window), AC-20 replacement (3), NFR-3, NFR-4
- **Size:** L
- **Depends on:** T-4 (`--header-h` and the phone sticky header)
- **Visual check:** **yes** (`site/_layouts/default.html`, `site/assets/css/site.css`)
- **Likely files:** `site/pipeline.html` (C26: `.pipeline-layout` wrapper in today's DOM order: `ol.pipeline`, `.diagram-window` holding `figure.diagram`, `h2` Gates, table; front matter `sticky_diagram: true`), `site/_layouts/default.html` (`data-sticky-diagram` on `<html>` when `page.sticky_diagram`), `site/assets/css/site.css` (`html.js` only: below 64rem flex column, window `order: -1`, `position: sticky; top: var(--header-h)`, `height: 40svh; min-height: 200px`; at ≥ 64rem grid `minmax(22rem, 28rem) minmax(0, 1fr)`, window in column 2 spanning all rows, sticky, `height: min(100svh − header − 2 × space-4, 52rem)`; window chrome; `html.js[data-sticky-diagram]` scroll padding below 64rem; retire the C8 ≥ 64rem 2-column `.pipeline[data-enhanced]` grid and sticky panel), `site/assets/js/pipeline.js` (sets `[data-enhanced]` on `.pipeline-layout`), `site/test/pan.test.mjs` (new; layout part), `site/test/pipeline.test.mjs`, `site/test/header.test.mjs`
- **Test approach:** `pan.test` 3E at 1440×900: window and `ol.pipeline` x-ranges disjoint, `window.left ≥ ol.right`; both tops between header bottom and `innerHeight`; after scrolling the last step into view the window is within `[header bottom, innerHeight]`. At 390×844: window width ≥ main content width − 1; `window.bottom ≤ ol.top` at scroll top; at scroll top, mid-steps and at the Gates table its `top == header bottom`; `200 ≤ height ≤ 0.4 × 844`. JS off, both viewports: `figure.diagram svg` box inside `<main>`, height > 0; window `position` `static`; all 8 panels and the table visible. `header.test` AC-9 (a)/(b) on `/pipeline/` at 390×844 includes the sticky window in `stickyRects`. `pipeline.test` replacement (3): the layout-rule half becomes "grid and sticky rules only under `html.js` at ≥ 64rem, `order` only under `html.js` below 64rem"; its innerHTML half stays; "the component comes before the Mermaid figure" stays and gains "window before the Gates `h2`". Existing SVD AC-10 accordion tests, `nojs.test` and pipeline JS-off tests unchanged.
- **Notes:** ADR 0021. Fit view comes from CSS (the SVG keeps its `viewBox`), so there is no shift on enhance; check CLS for `/pipeline/` in the LHCI report. No controls yet (T-8). PR description names replacement (3), CSS size and `/pipeline/` page weight (design estimate ≈ 93 KB of 102,400 B).

### T-8: Diagram pan and zoom
- **Goal:** inside the window a reader can drag, pinch, Ctrl+wheel, use arrow keys when the figure has focus, and use zoom in, zoom out and reset buttons, all by rewriting the SVG `viewBox` within `[fit, zMax]`, while a plain wheel and drags outside the window scroll the page.
- **ACs:** AC-12, AC-17 (no controls with JS off), AC-18 (buttons and reset), AC-19 (window Tab walk, wheel, touch, keys, focus outline), AC-21 (`diagram.*`), NFR-2, NFR-6, NFR-9, NFR-11
- **Size:** L
- **Depends on:** T-7
- **Visual check:** **yes** (`site/assets/`)
- **Likely files:** `site/pipeline.html` (`data-js-only` controls group, `aria-label` = `copy.diagram.controls`, buttons `[data-zoom="in|out|reset"]` with `.visually-hidden` labels), `site/_data/copy.yml` (`diagram.controls`, `diagram.zoom_in`, `diagram.zoom_out`, `diagram.reset`), `site/assets/js/pipeline.js` (`viewBox` state, fit from `V0`, `zMax = max(4, 1.5 / (W / fit.w))`, ×1.5 step, clamp centre inside `V0`, Pointer Events drag and two-pointer pinch with `touch-action` scoped to the window, Ctrl+wheel only, arrow keys 10% while focused, `tabindex="0"` on the figure, 300 ms rAF tween and 0 ms with `prefers-reduced-motion`, `ResizeObserver` refit; no storage), `site/assets/css/site.css` (controls ≥ 44×44, styled like `.theme-toggle`; focus outline), `site/test/pan.test.mjs`, `site/test/motion.test.mjs`, `site/test/a11y.test.mjs`
- **Test approach:** `pan.test` 3E: on load `viewBox` = fit; mouse drag changes x/y; `+` and `−` ×10 each stay within `[1, zMax]`; reset = fit; drag far past the edge keeps the centre inside `V0`; button names = `copy.yml` values; figure focused + ArrowRight changes x, unfocused arrows do nothing. Chromium and WebKit: two synthesised touch pointers moving apart lower the `viewBox` width. Wide: `mouse.wheel` over the window changes `scrollY` and not `viewBox`; Ctrl+wheel the reverse. Phone: a touch drag starting on the steps scrolls the page. Both viewports: Tab from the last focusable in `ol.pipeline` → `+`, `−`, reset, figure → the next focusable, and Shift+Tab back (DOM order, no trap); on a phone each control is in the viewport and not covered when focused. JS off: no visible `.diagram-controls`. `motion.test`: with `reduce`, `viewBox` read in the click's task equals the value 500 ms later after `+` and reset; without, it stops changing within 400 ms; no `iterations === Infinity`. `a11y.test`: control focus outline ≥ 3:1 both themes. `scripts.test` budget green (record `/pipeline/` raw and gzip).
- **Notes:** ADR 0021 (amends 0007). Hand-written, no `innerHTML`, no library. NFR-9: Baseline features only (Pointer Events, `vector-effect`, `svh`, `ResizeObserver`, `getScreenCTM`). PR description: JS size against ≤ 6,000 B raw / 2,300 B gzip for `pipeline.js`, job time.

### T-9: Step and gate pans with highlight
- **Goal:** selecting a step or a Gates row pans and zooms the window to that target, highlights its region by width and token colour, and exposes the selection; reset clears it.
- **ACs:** AC-13, AC-14, AC-15, AC-17 (no gate buttons with JS off), AC-18 (step and gate pans), AC-19 (gate-button keys, axe after selections), NFR-2, NFR-5
- **Size:** L
- **Depends on:** T-6 (`data-target`), T-8 (pan engine)
- **Visual check:** **yes** (`site/assets/`)
- **Likely files:** `site/assets/js/pipeline.js` (`goTo(target)` with 15% padding and the AC-13 fill rule; step click calls `select(i)` then `goTo("phase-N")`; on load `select(0)` with no pan and no highlight; gate rows: move the first cell's child nodes into `<button type="button" class="gate-btn" aria-pressed="false">`; one `current` target; `data-hl` on one region; reset clears `data-hl` and every `aria-pressed`), `site/assets/css/site.css` (`.diagram svg [data-hl] > rect|polygon|path { stroke: var(--color-focus); stroke-width: 3px; vector-effect: non-scaling-stroke }`; `.gate-btn` styles), `site/test/pan.test.mjs`, `site/test/motion.test.mjs`, `site/test/a11y.test.mjs`, `site/test/browser.mjs` (interaction helper gains a step pan, a gate pan and reset)
- **Test approach:** `pan.test` 3E, each of the 8 phases by Tab+Enter/Space and by click: SVD AC-10 assertions still pass (panel text = README cells, one `aria-expanded="true"`); after the pan settles the region rect is inside the window rect, centre within 10% per axis, width or height ≥ 0.5 of the window unless zoom = `zMax`; `[data-hl]` = that region. Each of the 5 gates by keyboard and click: same rect rule; `aria-pressed="true"` on that row only; a step selection clears every `aria-pressed`. On load: `viewBox` = fit, 0 `[data-hl]`, phase 0 open. `[data-hl]` count = 1 after each selection and 0 after reset. JS off: 0 `.gate-btn`. Chromium per theme: highlighted `stroke-width` ≥ 2 × unhighlighted; `stroke` vs region fill and window background ≥ 3:1. Chromium: axe all rules on `/pipeline/`, both themes, after one step and one gate selection. `motion.test`: step pan and gate pan under `reduce` (no animation) and without (≤ 400 ms, no loop). `content.test` AC-4 gates table (cell for cell) and `fonts.test` SVG rules unchanged. `network.test` passes with the new interactions.
- **Notes:** ADRs 0021, 0022. The gate button's name is the README cell text, so no new copy. PR description: final `/pipeline/` JS size (design plan ≈ 8.6 KB raw / ≈ 3.6 KB gzip of 10,240 / 4,096), page weight, Accessibility and CLS (G4 step 6), job time.

### T-10: Walkthrough run page, `site/README.md` notes and final NFR-8 measurement
- **Goal:** `/walkthrough/` lists this run (epic #96) first, `/walkthrough/site-polish/` shows its gates and artefacts, this run's spec, design and plan are doc pages, and `site/README.md` explains the new header, menu, pipeline window, diagram-id rule and source-ref env, with the final measured CI time.
- **ACs:** P-5 (owner-approved addition beyond the spec's "no new pages", decided: owner, 2026-12-19); NFR-8 (final), NFR-10; kept: SVD AC-14 (index), AC-15 (artefacts), AC-23 (LHCI count), AC-26 to AC-29 (doc pages, cue, source links)
- **Size:** M
- **Depends on:** T-2 to T-9
- **Visual check:** no (no change under `site/assets/`, `site/_layouts/` or `site/_includes/`; the run page uses the existing `walkthrough-run` layout and is not a key page)
- **Likely files:**
  - `site/_data/walkthrough/site-polish.yml` (new, same shape as `site-visual-design.yml`: `feature: "site-polish"`, `epic: 96`, `run: "claude-sdlc-agents--site-polish"`, `epic_url`; gates G1 to G5 with G1, G2 and G3 dated from the epic's gate comments, G4 and G5 `passed: ""`; artefacts: spec (G1), the docs PR(s) for spec and design (G1/G2, numbers from the epic), design (G2), ADRs 0021 to 0023 (G2, site routes `/docs/adr/…/`), plan (G3), plan PR (G3), ticket issues T-1 to T-10 (G3), ticket PRs T-1 to T-9 (G4), and T-10's own PR once it is open (G4, added by a follow-up push). Run docs use site routes (`/docs/sdlc/site-polish/spec/` etc.); everything else uses `https://github.com/GritchJnr/claude-sdlc-agents/...` URLs that already exist, because lychee checks them)
  - `site/walkthrough/site-polish.md` (new stub: `layout: walkthrough-run`, `run: site-polish`, `title`, `width: wide`, `permalink: /walkthrough/site-polish/`)
  - `site/_data/copy.yml` (`runs.site-polish.title` and `runs.site-polish.intro`, in the same form as the site-visual-design run keys; the owner reads them at G4)
  - `site/test/walkthrough.test.mjs` (AC-14 index: 3 entries, epics `[96, 34, 3]`)
  - `site/test/content.test.mjs` (route list gains `walkthrough/site-polish/index.html`: 23 site pages)
  - `site/README.md` (C19: "Header and menu": `nav.yml`, `--header-h`, scroll padding; "Pipeline window": pan/zoom, `zMax`, JS budget headroom of about 0.5 KB; "Pipeline diagram ids": README flowchart ids `P<N>`/`G<n>` must match the tables, the build fails naming a missing one, and pipeline or gate data changes update the flowchart in the same PR (P-6); "Source links": `SITE_SOURCE_REF` from T-1; "CI time" table updated from this PR's job log; AC-23 baseline kept)
- **Test approach:**
  - **`walkthrough.test`:** the run is checked per data file, so the new file runs through every existing per-run assertion with no test edit: 5 gates in order, date or "pending", link iff `url`, `li.artefact` count = data count, gate dates non-decreasing, this-repo URLs, and doc-route URLs that exist in `docRoutes()`. The index test's two hard-coded values change from 2 entries to 3 and from `[34, 3]` to `[96, 34, 3]`. That is a data update and stays exact (newest first, title from `copy.runs`, `Epic #96`, "in progress").
  - **`docs.test`:** derives the doc set from `docRoutes()`, which now includes `docs/sdlc/site-polish/{spec,design,plan}.md`. Every AC-26 to AC-29 check runs on them unchanged: h1 and title, headings in order, no blob link to a rendered doc, one source link with the cue, back link, axe all rules. On this PR the source links use the merge sha (T-1), and lychee resolves them.
  - **Other test files:** `content.test`: 23 site pages plus one per doc, unique titles. `copy.test` green: the run title and intro come from `copy.yml`, and data values are removed as today. `fonts.test`: doc pages ≤ 204,800 B. LHCI count step unchanged and green: its log line now reads 23 site pages + 5 sampled doc pages. Every-page tests (mobile, nojs, network, motion, a11y, scripts, header) are green on the new pages. `hero.test` is unchanged: the built-by links still name the two earlier runs. Key pages stay 8 (48 images). `duplicates.test` is green (the README quotes no README, agent or skill paragraph).
  - **NFR-8:** per-step times from this PR's `build` job log, with the whole job ≤ 11m11s. This is the last change to the page count, so it is the final measurement. If it is over, see "NFR-8 CI time budget".
- **Notes:** Follows SVD P-2/P-3. After T-10 only the release PR (G4 date and the sign-off report entry with an empty `url`) and the post-G5 PR (G5 date and sign-off URL `/docs/sdlc/site-polish/signoff/`) edit the data file. The PR description names the two `walkthrough.test` index values, the `content.test` route-list addition and the new copy keys. `site/README.md` is excluded from the build. The repo-root `README.md` is not touched.

## Release phase (not a ticket)
- Changelog, release notes and version bump (scribe). Release notes copy the T-10 CI time table and name the three AC-20 replacements and the T-1 pre-req fix.
- The release PR updates `site/_data/walkthrough/site-polish.yml`: it sets the G4 date (the date the last ticket PR merged) and adds the sign-off report with an empty `url` (P-5, SVD P-3). It touches `site/`, so the full CI runs, including the link check.

## Sign-off (not a ticket)
- AC-24 (G5): the owner answers checklist items 1–8 on the contact sheet of the latest `main` run, and on a real phone on the deployed site opens the menu, pans and pinches the diagram. The orchestrator records the answers with the artifact link in `docs/sdlc/site-polish/signoff.md`.
- AC-23 (G5): Accessibility of `/`, `/pipeline/`, `/agents/` in the latest `main` `lighthouse-reports` ≥ the T-2 baseline.
- AC-20: the verifier diffs `site/test/` from `dcbd39a` to `main`: only the three named replacements plus the T-1 expected-prefix changes.
- NFR-1: `site` workflow green on `main`; the deployed site still links `blob/main` (T-1).
- P-5: the live `/walkthrough/` lists epic #96 first, "in progress" until the post-G5 PR. The artefacts on `/walkthrough/site-polish/` match `gh issue list --milestone` and `gh pr list` for #96.

## After G5 (not a ticket)
A small follow-up PR sets the G5 `passed` date in `site/_data/walkthrough/site-polish.yml` and fills the sign-off report URL. That URL works only once `signoff.md` is on `main`. The PR runs the normal CI and goes through G4. It changes data only, so it needs no visual check.

## Constraints for every ticket
- Changes stay in `site/` and `.github/workflows/site.yml` (only T-1 touches the workflow). Only T-10, the release PR and the post-G5 PR edit `site/_data/walkthrough/site-polish.yml`. Don't edit `agents/`, `skills/`, `config/`, `.claude-plugin/`, `README.md` or `plugin.json`.
- New visible text goes only in `site/_data/copy.yml`, ≤ 4 words per UI label (AC-21). Aria labels may live in templates.
- No test is removed or loosened except the three AC-20 replacements, each in its named ticket and named in the PR. T-1's expected-prefix changes are named too.
- Colours only through tokens (`tokens.test`). No CSS or JS build step, no frameworks, no third-party scripts or fonts, no new dependencies. Baseline "widely available" features only (no `:has()`, popover, container queries, CSS nesting).
- Scripts: no `innerHTML`, `eval`, `fetch` or storage beyond the one theme key. CSP stays `script-src 'self'`.
- Workflow: `permissions: contents: read` stays; no new actions; every action stays SHA-pinned.
- Every PR states its job time (NFR-8). A PR touching `site/assets/`, `site/_layouts/` or `site/_includes/` waits for the owner's checklist answers before merge (AC-24).
- Never write the scrub patterns into any committed file, issue, PR or comment. Refer only to "the patterns in `.sdlc/scrub-patterns.txt`".

<!-- The scribe appends the ticket → issue table below after creation. -->

## Open questions
none. Owner answers (2026-12-19) are recorded in the pre-req fix table, T-1 and P-5.
