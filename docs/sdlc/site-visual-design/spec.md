# Spec: Visual redesign of the showcase site

Status: Draft (rev 2: Round 3 answers applied) · Epic: #34 · Run: `claude-sdlc-agents--site-visual-design` · Builds on: [pages-showcase spec](../pages-showcase/spec.md) (epic #3, v0.3.0)

## Problem
The showcase site (https://gritchjnr.github.io/claude-sdlc-agents/) has the right content but looks plain: one 94-line stylesheet, a system font, a single 48rem column. The owner links it from their CV to show their skill with AI agents, so the first screen has to look like a current developer tool and say plainly that these agents built the site. Every gate the site passes today has to keep passing.

## Users
| User | Goal |
|---|---|
| Potential employer / recruiter (CV reader) | In one screen, see what the plugin is and that agents built the site. Then explore the pipeline, agents and runs on a phone or desktop. |
| Repo owner | Get a better-looking site with no hand-copied content, no new maintenance steps, and visual evidence on each PR. |

## Scope
**In:**
- A dark-first visual system for every page: design tokens, a dark theme (default), a light theme, and a theme toggle.
- Four new components: a hero on the landing page, an interactive pipeline, agent cards, and a walkthrough timeline.
- A walkthrough that covers two runs: pages-showcase (#3) and this run (#34).
- A "built by these agents" statement on the landing page.
- Small, first-party, progressive JavaScript (budget in NFR-2).
- Screenshot evidence in CI, with before and after images on PRs.
- Updating the existing tests to fit the new markup, without weakening what they check.

**Out:**
- Content rewrites. Existing page text stays word for word, and content is still generated from repo sources. New copy is limited to the list in AC-21.
- A custom domain.
- Anything personal: no About page, no new personal links (plugin only).
- Run statistics (not chosen at the interview).
- Stricter Lighthouse thresholds. The bar stays at ≥ 0.9.
- Changes to plugin behaviour (`agents/`, `skills/`, `config/`, `.claude-plugin/`).
- JS frameworks, third-party scripts, third-party fonts, icon fonts, CDNs.

## Existing gates (pages-showcase spec)
The pages-showcase spec's ACs and NFRs stay in force and must pass on every PR in this run. Where an item changes, this table says how. "Every page" now also covers the pages this run adds.

| ID | Status in this run |
|---|---|
| AC-1 | Unchanged. The page list grows by the run walkthrough pages (AC-15). |
| AC-2 | Unchanged. Every listed item stays on the landing page. The hero (AC-8) may move items, but must not drop any. |
| AC-3 | Unchanged. The nav keeps its six links, and the theme toggle (AC-5) is added beside them. Titles stay unique. |
| AC-4 | Unchanged as a check. The Mermaid SVG and the gates table stay on `/pipeline/`. The SVG's look changes (AC-3): it uses the system font stack and theme colours, the hand-drawn look goes, and there is no inlined `@font-face`. ADR 0002's build-time SVG decision stands; only the Mermaid config and styling change. |
| AC-5, AC-6 | Unchanged. Phase and agent pages keep the same information. The agent index now uses cards (AC-12). |
| AC-7 | **Changed.** The gates table and artefact list become a timeline (AC-13). The information and the checks stay the same: 5 gates, each with its date or "pending", and every artefact linked. The AC now applies to each run (AC-14, AC-15). |
| AC-8 | Unchanged. It now applies to both runs' walkthrough links. |
| AC-9 | Unchanged. |
| AC-10 | Unchanged: 400px, no horizontal scroll, text ≥ 16px. It now runs in both themes and in all three engines (AC-6). `mobile.test` moves from Puppeteer to Playwright with the same assertions. |
| AC-11, AC-12 | Unchanged. New components get their content from repo sources and data files. A new `agents/<x>.md` still produces a page and a card, with no edit under `site/` (AC-12 here). |
| AC-13 | Unchanged. The new checks in this spec join the same workflow. |
| AC-14 | Unchanged. |
| AC-15 | Unchanged: mobile Performance and Accessibility ≥ 0.9 on every page. Baseline at v0.3.0 is 1.0 and 1.0 on all 20 pages. |
| AC-16 | Unchanged. It also covers the new JS files loading on the live site. |
| AC-17 to AC-20 | Not re-run as written. AC-24 re-runs AC-18 to AC-20 at sign-off, because this run adds public issues and PRs. |
| NFR-1 to NFR-3, NFR-5, NFR-6 | Unchanged. |
| NFR-4 | **Changed.** It still allows no analytics, no tracking and no cookies. The test "0 `<script>` elements" and the CSP `script-src 'none'` are replaced by NFR-2 and AC-4: first-party script files only, including the `<head>` theme script (AC-25), with no inline script. |

## User stories
- **US-1** As a CV reader, I want a first screen that shows what the plugin is and that agents built the site, so that I get the point in seconds. → AC-8, AC-9, AC-21
- **US-2** As a CV reader, I want a dark, consistent look that also has a light theme, so that the site reads as a modern tool in my preferred theme. → AC-1, AC-2, AC-3, AC-5, AC-6, AC-25
- **US-3** As a CV reader, I want to explore the pipeline by clicking or by keyboard, so that I can see each phase's skill, agents and gate. → AC-10, AC-11
- **US-4** As a CV reader, I want the agents shown as cards, so that I can compare roles and models at a glance. → AC-12
- **US-5** As a CV reader, I want each run shown as a timeline of gates and PRs, so that the proof of a real run is easy to follow. → AC-13, AC-14, AC-15
- **US-6** As a reader who is sensitive to motion, uses a keyboard, or has JS off, I want the site to work fully for me. → AC-4, AC-7, AC-10, AC-11
- **US-7** As the owner, I want screenshots of key pages on every PR, before and after, so that I can review the visual change at the merge gate. → AC-16, AC-17, AC-18
- **US-8** As the owner, I want the existing gates kept and existing copy unchanged, so that the redesign adds no regressions or drift. → AC-19, AC-20, AC-21, AC-22, AC-23, AC-24

## Acceptance criteria
"Every page" means every HTML page in the built site (`_site/**/*.html`), including 404.html and the pages this run adds. "Both themes" means the dark and light themes, each set by the toggle (AC-5). "Key pages" are: `/`, `/pipeline/`, `/phases/`, `/phases/1-requirements/`, `/agents/`, `/agents/sdlc-architect/`, `/walkthrough/` and this run's walkthrough page (AC-15). Every "test" below runs in `npm test` in the `site` workflow, so it gates every PR (pages-showcase AC-13).

**Browser engines.** Browser-driven tests use Playwright. **3E** in a Verify cell means the check runs in Playwright on Chromium, WebKit and Firefox, and fails if any engine fails. WebKit runs with Playwright's iPhone device profile at 390×844. The 3E checks are AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12 (layout part), AC-19 and AC-25. All other browser checks run on Playwright Chromium only. Puppeteer stays only for the Mermaid render (`mmdc`) and Lighthouse CI.

### Visual system
| ID | Criterion | Verify |
|---|---|---|
| AC-1 | **Design tokens.** `site/assets/css/` defines CSS custom properties on `:root` for colour, font family, font size scale, spacing and radius. Each theme (AC-5) redefines only the colour tokens. Outside the token blocks, the CSS contains 0 colour literals (`#hex`, `rgb()`, `hsl()`, `oklch()`, or named colours other than `transparent`/`currentColor`). Every colour declaration uses `var(--…)`. | test: CSS parse; list of colour literals outside token blocks = empty |
| AC-2 | **Contrast.** In both themes, on every page, axe-core's `color-contrast` rule reports 0 violations: text ≥ 4.5:1, or ≥ 3:1 for large text. The focus indicator and the borders of interactive controls (theme toggle, pipeline phase controls, cards) are ≥ 3:1 against their background, checked as computed colour pairs. | test: Playwright Chromium + axe-core per page per theme; contrast calculation for the listed UI pairs |
| AC-3 | **Fonts, including the diagram.** The built HTML and CSS contain 0 `@font-face` rules anywhere, including the inline Mermaid SVG on `/pipeline/`. Loading any page makes 0 requests of resource type `font`. Text uses system sans and system mono stacks, and the Mermaid SVG uses the same system sans stack, not the hand-drawn look. `/pipeline/` is ≤ 100 KB (NFR-3; 343 KB at v0.3.0). Body text stays ≥ 16px (pages-showcase AC-10). | test: grep `@font-face` over `_site/**/*.{html,css}` = 0; SVG `font-family` values are all system stack; Playwright Chromium request log per page; `/pipeline/index.html` byte size |
| AC-4 | **JavaScript and CSP.** The only script in `<head>` is `theme.js` (AC-25), loaded without `defer` or `async`. Every other script is `defer` or `type="module"`. Every `<script>` element has a `src` that starts with `/claude-sdlc-agents/assets/js/` and points to a file in the build. There are 0 inline scripts, 0 `on*=` attributes and 0 `javascript:` URLs. Each page's CSP meta has `script-src 'self'`, with no `'unsafe-inline'` and no `'unsafe-eval'` for scripts. During load and the interactions in AC-5, AC-10 and AC-13, every network request goes to the page's own origin. Third-party requests = 0. | test: HTML parse of every page; Playwright Chromium request interception during load + interactions |
| AC-5 | **Theme.** (a) With the OS at `prefers-color-scheme: dark` or no preference, and nothing stored, the page renders dark. (b) With the OS at `light`, and nothing stored, it renders light. (c) A toggle in the header switches theme on click and on Enter/Space. Its accessible name or `aria-pressed` state reflects the current theme. (d) After a toggle, the choice holds across a reload and on another page. (e) With storage unavailable (it throws), the toggle still works for the current page and no error reaches the console. (f) With JS off, (a) and (b) still hold, and no toggle that cannot work is shown. The current theme is exposed as `data-theme` on `<html>`, so tests can read it. | test 3E: Playwright `emulateMedia`, keyboard + click, reload, navigation, storage stub, `javaScriptEnabled: false` context |
| AC-6 | **Both themes pass existing checks.** The pages-showcase AC-10 check (400px, `scrollWidth <= 400`, text ≥ 16px) and AC-2 run on every page in both themes. | test 3E: `mobile.test` (moved to Playwright) per theme per engine |
| AC-7 | **Motion.** (a) With `prefers-reduced-motion: reduce` emulated, after load and after the interactions in AC-5, AC-10 and AC-13, every running animation or transition (`document.getAnimations()`) changes only `opacity`, or has a duration ≤ 1 ms. Smooth scrolling is off. (b) With no motion preference, no animation loops forever, and none runs longer than 5 s. | test 3E: Playwright, `getAnimations()` keyframe properties, `iterations`, `duration`, computed `scroll-behavior` |
| AC-25 | **No theme flash.** `site/assets/js/theme.js` is loaded by a `<script src>` in `<head>`, before the stylesheet link, with no `defer`, `async` or `type="module"`. It is ≤ 1 KB uncompressed and counts toward the NFR-2 budget. Given a stored theme that differs from the OS preference (stored light with OS dark, and stored dark with OS light), when any key page loads, then `<html data-theme>` already holds the stored theme before `DOMContentLoaded` and before first paint, and the first painted frame shows that theme's background colour. | test 3E: Playwright init script records `document.documentElement.dataset.theme` and the computed `body` background on the first `requestAnimationFrame` and at `readystatechange` to `interactive`; both equal the stored theme. HTML parse for placement and attributes; file size check |

### Components
| ID | Criterion | Verify |
|---|---|---|
| AC-8 | **Hero.** The landing page opens with a hero holding the `<h1>` (plugin name), the `plugin.json` description, the version, and at least two call-to-action links: Quick start, and this run's walkthrough. At viewports 390×844 and 1440×900, in both themes, the bounding box of each of those elements sits fully inside the first viewport (`bottom <= innerHeight`, no scroll) and does not overlap any other of them. | test 3E: Playwright `getBoundingClientRect` at both viewports |
| AC-9 | **Built by the agents.** The landing page shows, inside the first viewport at 1440×900 and within 1.5 viewport heights at 390×844, one statement (≤ 50 words) saying the site and its redesign were specified, built, reviewed and released by these agents. It links to both run walkthrough pages (AC-15). The statement's text lives in one site data or page file, not in a layout. | test 3E: Playwright position; word count and both hrefs from HTML parse |
| AC-10 | **Interactive pipeline, JS on.** A pipeline component (on `/pipeline/`, and optionally on the landing page) shows the 8 phases of the README phase table in order. Selecting a phase by pointer click, or by Tab focus then Enter/Space, shows that phase's skill, agents and gate (README values, cell for cell) and a link to its phase page. Hover alone is never the only way to reveal anything. Exactly one phase is selected at a time, and the selection is exposed to assistive tech (`aria-selected`, `aria-expanded` or `aria-current`). The focus indicator is visible in both themes. | test 3E: Playwright: for each of the 8 phases, keyboard-only select and click select; assert panel text equals the README row. Chromium: axe-core 0 violations on the page |
| AC-11 | **Interactive pipeline, JS off.** With JS disabled, the same component shows, for all 8 phases at once, the skill, agents, gate and phase-page link. The pages-showcase AC-4 Mermaid SVG and gates table stay on `/pipeline/` with both JS on and JS off. | test 3E: Playwright context with `javaScriptEnabled: false`; every README phase row's values visible (non-zero box); AC-4 test unchanged |
| AC-12 | **Agent cards.** `/agents/` shows one card per `agents/*.md` file: card count = agent page count. Each card has the agent name, a model badge with the model string from `config/sdlc.json` (plus the escalation model where the config has one), the summary/role text the agent page already uses, a decorative icon (inline SVG with `aria-hidden="true"`, no external image or icon font), and a link to the agent page. A new `agents/<x>.md` gets a card with a default icon and no edit under `site/` (extends pages-showcase AC-12). At 1440×900 the cards sit in ≥ 2 columns. At 390×844 they sit in 1 column with no horizontal scroll. | test: HTML parse (counts, strings); `sync.test` probe agent; 3E: Playwright card x-positions at both viewports |
| AC-13 | **Walkthrough timeline.** Each run page shows its gates and artefacts as an ordered list (`<ol>`) in timeline form, not a table. It carries exactly the information pages-showcase AC-7 requires: G1 to G5, each with its date or "pending", and every artefact in the data file, linked when it has a URL and plain text when it does not. Gate dates appear in non-decreasing order. Every pages-showcase AC-7 assertion in `walkthrough.test` still passes, with only its selectors changed. | test: updated `walkthrough.test` per run page (same assertions, new selectors) + date-order check |
| AC-14 | **Two runs.** `/walkthrough/` stays the walkthrough URL (it is linked from the nav and possibly from outside). It becomes an index that lists both runs, newest first. Each entry shows the run id, epic number, a one-line title, and the run's G5 date or "in progress", and links to that run's page. | test: HTML parse of `/walkthrough/`: 2 entries, order, hrefs |
| AC-15 | **Run pages.** There is one page per run: `/walkthrough/pages-showcase/` (epic #3, the same data as today) and `/walkthrough/site-visual-design/` (epic #34). Each is driven by its own data entry (ADR 0004 pattern) and meets pages-showcase AC-7 and AC-8 for its run. This run's page lists this run's spec, design, ADRs, plan, every ticket issue and PR, and the sign-off report. As before, its G5 date is added by a one-line follow-up PR after final sign-off. | test: `walkthrough.test` per run; manual at sign-off: compare artefact count with `gh issue list --milestone` / `gh pr list` for #34, then check the G5 date on the live page once the follow-up PR merges |

### Evidence and guard rails
| ID | Criterion | Verify |
|---|---|---|
| AC-16 | **Screenshot artifact.** Every run of the `site` workflow uploads an artifact named `site-screenshots`. Screenshots are taken with Playwright, the same tool as the browser tests. It holds full-page PNGs of every key page: in Chromium at 390×844 and 1440×900, and in WebKit (iPhone profile) at 390×844, each in both themes (8 × 3 × 2 = 48 images). They are named `<page-slug>--<engine>--<width>--<theme>.png`, plus one `index.html` contact sheet that shows them all. The step fails if any image is missing or 0 bytes. | pipeline: artifact present; a file-count/size step in the job |
| AC-17 | **Before and after on PRs.** On `pull_request` runs, the artifact also holds the same 48 images built from the PR's base commit, under `before/`, with the PR build under `after/`. The contact sheet shows each before and after pair side by side. The job summary (`$GITHUB_STEP_SUMMARY`) names the artifact and lists the pages that changed (any pixel difference). The workflow keeps `permissions: contents: read`. | pipeline: open a PR with a one-line CSS change; artifact has `before/` and `after/`; summary lists the changed pages |
| AC-18 | **Visual review at the gate.** At G4, for every ticket PR that changes `site/assets/`, `site/_layouts/` or `site/_includes/`, and again at G5, the owner reviews the contact sheet against this checklist **before merging** (G4) or before signing off (G5). The owner gives each answer; the orchestrator records it as yes or no with the artifact link. The reviewer and verifier agents do not answer these questions: (1) no clipped or overlapping text on any image, including the WebKit ones; (2) dark and light both look finished, with no unstyled element; (3) one accent colour family is used consistently; (4) the hero reads as the first thing on the page at both widths; (5) code blocks, cards and timeline are visually distinct from body text. A "no" blocks the gate until it is fixed or the owner waives it in writing. | manual: checklist table in the PR review (G4) and in `signoff.md` (G5) |
| AC-19 | **No JS is needed to read the site.** With JS disabled, on every page, the set of `href`s inside `<main>` equals the set with JS enabled. Every text node inside `<main>` with JS enabled is also present with JS off, except elements marked as JS-only UI (such as the theme toggle label). | test 3E: Playwright, JS-on and JS-off loads per page, set comparison |
| AC-20 | **No new runtime dependencies.** `site/package.json` gains no `dependencies` (only `devDependencies`). The built site contains no file copied from `node_modules`, except the Mermaid SVG inlined at build time. Each JS file under `site/assets/js/` is hand-written, unminified source with no `import` from a package. | test: package.json check; built file list vs `node_modules` paths; grep for bare-specifier imports |
| AC-21 | **Copy is preserved, and new copy is limited.** (a) Every sentence of visible text on every page of the v0.3.0 build (tag `v0.3.0`) still appears on the matching page of the new build, word for word. Whitespace may differ. Content moved into a card or timeline still counts. (b) The only new visible text allowed is: the AC-9 statement; the run titles and one intro sentence per run on the walkthrough pages (AC-14, AC-15); and UI labels of ≤ 4 words each (theme toggle, buttons, badges, timeline/card labels, aria labels). All new strings except aria labels live in one data file, so the gate reviewer can read them in one place. | test: text-preservation script (v0.3.0 page text vs new build); manual at G1/G4: review the new-strings file |
| AC-22 | **The existing tests stay as strict.** Every existing `site/test/*.test.mjs` file still runs and passes. No assertion is removed or loosened, except those this spec replaces: the NFR-4 "no `<script>`" and "`script-src 'none'`" tests (replaced by AC-4), and the AC-7 table selectors (replaced by AC-13). Moving a Puppeteer test to Playwright with the same assertions is not a loosening. Each such change is named in the PR description. | manual at G4: reviewer diffs `site/test/` against `main` |
| AC-23 | **Lighthouse on new pages.** Pages-showcase AC-15 (mobile Performance and Accessibility ≥ 0.9) covers every page, including the new walkthrough pages. `lhci.mjs` still discovers pages automatically, and its log reports a page count equal to the built page count (22 expected). | pipeline: LHCI step green; count in the log equals `find _site -name '*.html' \| wc -l` |
| AC-24 | **Scrub re-run.** At sign-off, the pages-showcase AC-18 to AC-20 commands are re-run, covering this run's commits, issues and PRs. Results go in `docs/sdlc/site-visual-design/signoff.md`, with 0 matches. | manual at G5: commands and results recorded |

## Non-functional requirements
The pages-showcase NFR-1 to NFR-6 still apply, with NFR-4 changed as described in the gates table above.

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Accessibility | Lighthouse Accessibility ≥ 0.9 on every page (pages-showcase AC-15). axe-core reports 0 violations of the `color-contrast` rule in both themes (AC-2). Every component works by keyboard (AC-5, AC-10). Decorative icons have `aria-hidden`. |
| NFR-2 | JS budget | Total first-party JS loaded by any one page, including `theme.js`, ≤ 10 KB uncompressed and ≤ 4 KB gzip, measured on the built files. `theme.js` alone is ≤ 1 KB (AC-25). Third-party scripts = 0 (AC-4). No frameworks (AC-20). |
| NFR-3 | Page weight | All CSS ≤ 30 KB uncompressed. Every page, `/pipeline/` included, is ≤ 100 KB in total (HTML + CSS + JS + images, uncompressed). `/pipeline/` was 343 KB at v0.3.0, almost all of it inlined fonts. 0 `@font-face` anywhere in the built HTML and CSS (AC-3). Lighthouse Performance ≥ 0.9 on every page. |
| NFR-4 | Privacy | 0 cookies. 0 analytics or tracking. `localStorage` holds one key, for the theme choice, and nothing else. |
| NFR-5 | Browser support | The latest two major versions, as of the release date, of Chrome, Edge, Firefox and Safari (macOS and iOS). CSS and JS use only features that are Baseline "widely available". In older browsers the content stays readable, though the styling may be plainer. CI runs the browser-dependent checks (the 3E list above the AC tables) in Playwright on Chromium, WebKit and Firefox. There is no manual real-device check: Playwright's WebKit with the iPhone profile covers layout, the theme script and keyboard paths, and the WebKit screenshots (AC-16) go through the AC-18 visual review. Playwright and its browsers are a new devDependency, which the owner has accepted. |
| NFR-6 | Isolation | Unchanged from pages-showcase NFR-6. The build and checks touch only `site/` and `.github/workflows/`. |
| NFR-7 | Maintainability | No CSS or JS build step (no bundler, no preprocessor). Colours change in one place (the AC-1 tokens). New copy sits in one file (AC-21). |
| NFR-8 | CI time | The Playwright steps (3E tests, screenshots, before/after) together add ≤ 8 minutes to the `site` job on a PR run, measured from the job log. Playwright browsers are cached between runs, as the Puppeteer Chrome is today. |

## Decisions this spec settles
| Topic | Decision |
|---|---|
| Two runs in the walkthrough | `/walkthrough/` becomes an index of runs, newest first (AC-14). Each run gets its own page under `/walkthrough/<feature>/` (AC-15), driven by its own data entry, following ADR 0004. The landing page's "this run's walkthrough" link (AC-8, AC-9) goes to `/walkthrough/site-visual-design/`, and the built-by statement links to both runs. |
| New copy | Limited to the list in AC-21(b). All existing text is preserved word for word, and a test checks it against v0.3.0 (AC-21(a)). |
| Fonts | System font stacks only, for the page and for the Mermaid diagram. 0 `@font-face` anywhere in the build (AC-3). The 343 KB was only ever on `/pipeline/`, where the hand-drawn Mermaid look inlined 4 `@font-face` rules for "Recursive Variable". Dropping that look brings `/pipeline/` to ≤ 100 KB (NFR-3). |
| Mermaid SVG | It stays on `/pipeline/`, rendered at build time (ADR 0002 stands), with both JS on and JS off (pages-showcase AC-4 unchanged). Its look changes to the clean style: system font and theme colours, no hand-drawn look. The interactive pipeline is a separate HTML component that is fully readable with JS off (AC-11), so it is not a fallback for the SVG, and the SVG is not a fallback for it. |
| Browser baseline and test tool | NFR-5. Playwright on Chromium, WebKit and Firefox for the 3E checks and for all screenshots. Puppeteer stays only for `mmdc` and Lighthouse CI. |
| CSP | `script-src 'self'`, with no inline script (AC-4). This replaces `script-src 'none'`. |
| Theme flash | Prevented by a blocking first-party `theme.js` (≤ 1 KB) in `<head>` (AC-25). |

## Assumptions
- ASSUMPTION: With no OS preference, the site is dark (AC-5(a)), because the user chose "dark-first".
- ASSUMPTION: The theme choice is stored in `localStorage`, not a cookie, so NFR-4 "0 cookies" still holds.
- ASSUMPTION: The "before" build for screenshots checks out the PR base commit in the same job. No PR comment is posted, so the workflow needs no write permission (AC-17).
- ASSUMPTION: Showing the interactive pipeline on the landing page is optional. AC-10 requires it on `/pipeline/` only.
- ASSUMPTION: The v0.3.0 tag is the baseline for the copy-preservation check (AC-21) and for the page-weight figures (NFR-3).
- ASSUMPTION: Moving the pages-showcase walkthrough from `/walkthrough/` to `/walkthrough/pages-showcase/` is acceptable, because `/walkthrough/` itself still resolves and links to it. No redirect is needed.

## Risks
| Risk | Impact | Mitigation |
|---|---|---|
| The blocking `theme.js` in `<head>` delays first paint. | Lighthouse Performance drops. | ≤ 1 KB, same origin, no work beyond reading storage and setting one attribute (AC-25). LHCI ≥ 0.9 still gates (pages-showcase AC-15). |
| Playwright adds three browser downloads and three engines' test time. | Slow or flaky CI. | Cache the browsers. Run only the 3E list in all engines (NFR-8). Retry once on infrastructure errors only, not on assertion failures. |
| WebKit on Linux is not identical to Safari on iOS. | A Safari-only issue gets through. | WebKit screenshots go through the AC-18 review. Features are limited to Baseline widely available (NFR-5). |
| Glow, gradients and large hero type cost Lighthouse Performance or contrast. | AC-15 / AC-2 fail. | CSS-only effects, no images for decoration, axe in both themes, per-page weight budget (NFR-3). |
| Copy-preservation check (AC-21) is brittle against markup moves. | False failures. | Compare normalised sentence text per page, not HTML. |
| Before/after screenshots double the screenshot time on PRs. | Slow CI. | Measured budget (NFR-8). Screenshot only the 8 key pages. |
| The CSP change from `'none'` to `'self'` widens the attack surface. | A script injection could run. | No inline script and no `unsafe-inline` (AC-4). Sources stay escaped (the existing injection tests). Only files under `assets/js/` load. |
| This run's walkthrough is incomplete until sign-off. | The landing page links to a partial page. | A living page, as in pages-showcase: missing items show "pending". The G5 date is added by a follow-up PR. |

## Open questions
None. The four questions from rev 1 were answered in interview Round 3 and are applied above: the diagram font is dropped (AC-3, NFR-3), the copy allowance stands (AC-21), Playwright runs on three engines (NFR-5, 3E checks), and the head theme script prevents the flash (AC-25).
