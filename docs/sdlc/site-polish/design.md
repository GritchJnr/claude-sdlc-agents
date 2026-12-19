# Design: Site polish (home tiles, pipeline pan window, nav bar)

Spec: [`spec.md`](spec.md) (G1 approved; 24 ACs, 11 NFRs) · ADRs: [0021](../../adr/0021-pipeline-diagram-window-viewbox-pan-zoom.md), [0022](../../adr/0022-pipeline-targets-from-readme-ids.md), [0023](../../adr/0023-sticky-header-scroll-padding-and-disclosure-menu.md) · Epic: #96 · Builds on: [site-visual-design design](../site-visual-design/design.md) (cited as **SVD**; its component ids C1–C24, tokens, `copy.yml` approach and 3E harness are reused and extended)

## Overview
The stack, generator, deploy and workflow stay as they are. Three changes, all fed from data the generator already makes:
- **Home page:** the phases and agents lists become compact tile grids. The markup stays in `index.md`, and the link texts are kept word for word.
- **Header:** a brand, a sticky bar sized by a `--header-h` token, `scroll-padding-top` so nothing is covered, a disclosure menu that collapses only when JS runs, and `aria-current` set at build time from a small nav data file.
- **`/pipeline/`:** the Mermaid figure moves into a window. The DOM order stays as today (steps, diagram, Gates). At wide, the steps are on the left and the window on the right. On JS-on phones, CSS `order` lifts the sticky window above the steps. CSS lays it out from the first frame (under `html.js`). `pipeline.js` pans and zooms by rewriting the SVG `viewBox`. The generator marks the 13 targets with `data-target` and fails the build if one is missing.

JS stays hand-written and inside the NFR-2 budget. JS-off views stay as today.

## Context
- **Stack (unchanged):** Ruby 3.3 + Jekyll 4.3, one generator `site/_plugins/sdlc_sources.rb` (ADR 0001), Mermaid rendered at build time by `mmdc` and slimmed (ADR 0002, 0008), Node 22 devDependencies (Playwright 1.65.2, axe-core 4.14.1, LHCI 0.17.0), `node --test test/*.test.mjs` on Chromium, WebKit (iPhone, 390×844) and Firefox (ADR 0009). Workflow `.github/workflows/site.yml`: `build` + `deploy`, screenshots and contact sheet, lychee, LHCI over every page with a doc sample (ADR 0013).
- **Today:** `_includes/nav.html` is a plain list of six links. `.site-header` shares the `max-width: var(--measure)` rule with `main` and holds the nav and `theme-toggle.html`. `index.md` lists phases and agents as bullets. `pipeline.html` is: intro, C8 `ol.pipeline[data-pipeline]`, `figure.diagram`, `h2` Gates, table. At ≥ 64rem, `.pipeline[data-enhanced]` is a 2-column grid with a sticky panel.
- **Measured budgets today:** `/pipeline/` JS 3,381 B raw / 1,650 B gzip (limit 10,240 / 4,096). `site.css` 20,620 B (limit 30 KB). `/pipeline/` HTML about 58.6 KB, and the page total about 83 KB (limit 102,400 B). CI `build` job 7m54s to 8m50s (working budget 11m11s, `site/README.md` "CI time").
- **Diagram facts (deployed SVG):** `viewBox="4 4 772.6 3060.7"`. Subgraphs `id="my-svg-P1"`, `P2`, `P3`, `P6`, `P7` and `LOOP`. Nodes `id="my-svg-flowchart-P0-5"`, `P4-29`, `P5-31` and `G1-13` … `G5-54`. The README flowchart ids `P0`–`P7` and `G1`–`G5` match the README tables (ADR 0022).

## Components
Existing ids are kept. New ids continue from SVD C24.

| # | Component | New/changed | Responsibility |
|---|---|---|---|
| C1 | `site/assets/css/site.css` | Changed | Adds the `--header-h` token, sticky header and menu, `scroll-padding-top`, `aria-current` marks, `.tile-grid`/`.tile`, the pipeline window layout, and the highlight rule. Removes the C8 ≥ 64rem 2-column `.pipeline[data-enhanced]` grid and sticky panel. Target: ≤ 25 KB (limit 30 KB). Colour only through tokens |
| C3 | `site/assets/js/site.js` | Changed | Theme toggle as today, plus the menu: flips `aria-expanded`, and Escape closes the menu and returns focus (ADR 0023). ≤ 2,000 B raw / 900 B gzip |
| C4 | `site/_layouts/default.html` | Changed | Header markup (below). `<html>` gets `data-sticky-diagram` when `page.sticky_diagram` is set |
| C5 | `site/_data/copy.yml` | Changed | 6 new UI labels (Data) |
| C6 | `site/index.md` | Changed | "The phases" and "The agents" become tile grids (C27). Hero and Explore unchanged |
| C8 | `_includes/pipeline.html` + `assets/js/pipeline.js` | Changed | Steps get `data-target="phase-N"`. `pipeline.js` keeps the accordion and adds pan/zoom, go-to-target, highlight and gate-row buttons (ADR 0021). ≤ 6,000 B raw / 2,300 B gzip |
| C9 | `_includes/icon.html` | Reused | Agent tile icon (same source as the cards; the default icon for new agents) |
| C12 | Generator `sdlc_sources.rb` | Changed | `check_target_ids` (Mermaid source, before `mmdc`) and `mark_targets` (SVG, after the cache) in `generate_pipeline_svg` (ADR 0022) |
| C15 | Test harness and test files | Changed / new | Test strategy below |
| C19 | `site/README.md` | Changed | Header, menu and pan notes. "Pipeline diagram ids" rule. Updated "CI time" table. AC-23 Lighthouse baseline |
| C20 | `_includes/nav.html` | Changed (was unchanged) | Loops over `site.data.nav` (C25). Adds the menu button and `aria-current`. Still exactly six links inside `<nav aria-label="Main">` |
| C25 | `site/_data/nav.yml` | New | The six links (`label`, `path`, optional `also` prefixes) and the section map for AC-5 |
| C26 | Pipeline window: `site/pipeline.html` | Changed | Wrapper `.pipeline-layout` holding, in today's order, the C8 list, `.diagram-window` (controls + figure), the Gates `h2` and the table with `tr[data-target]`. Front matter `sticky_diagram: true` (ADR 0021) |
| C27 | Home tiles (in `index.md`) | New markup | Phase tiles and agent tiles (below) |
| C28 | `site/_includes/brand.html` | New | Brand link: small decorative mark (inline SVG, `aria-hidden`) and `copy.header.brand` text |

### C4 / C20 / C28 header markup
```
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="site-header__bar">
    {% include brand.html %}            <!-- <a class="brand" href="/claude-sdlc-agents/"><svg aria-hidden="true" focusable="false">…</svg><span>Claude SDLC Agents</span></a> -->
    {% include nav.html %}              <!-- <nav aria-label="Main" class="site-nav"> button + <ul id="site-nav-list"> -->
    {% include theme-toggle.html %}     <!-- unchanged markup -->
  </div>
</header>
```
- **Nav (C20):** `<button type="button" class="site-nav__toggle" data-js-only aria-expanded="false" aria-controls="site-nav-list">` (hamburger SVG `aria-hidden`, then `<span>{{copy.header.menu}}</span>`), then `<ul id="site-nav-list">` with six `<li><a href>`. The brand sits outside `<nav>`, so `content.test` "six top-level routes" reads exactly the six links.
- **Active section (AC-5), Liquid over `site.data.nav`:** `aria-current="page"` when `page.url == link.path`. Otherwise `aria-current="true"` when `link.path != "/"` and `page.url` starts with `link.path` or with any `link.also` prefix. `nav.yml`: Home `/`; Pipeline `/pipeline/`; Phases `/phases/`; Agents `/agents/`; Walkthrough `/walkthrough/` with `also: ["/docs/"]`; Quick start `/quick-start/`. The 404 page (`/404.html`) matches nothing. Mark: `color: var(--color-fg)`, `box-shadow: inset 0 -3px 0 var(--color-accent)` (a non-colour cue; accent vs surface 6.71 dark / 7.10 light), `font-weight: 600`.
- **Layout (C1):** `.site-header { position: sticky; top: 0; z-index: 20; background: var(--color-surface); border-bottom: 1px solid var(--color-border) }`. With JS off it sticks only at ≥ 56rem (ADR 0023). `.site-header__bar { max-width: var(--container); margin: 0 auto; padding: var(--space-2) var(--space-4); block-size: var(--header-h); display: flex; align-items: center; gap: var(--space-4) }`, with `--header-h: 3.75rem` in token block 1. The brand is first, the nav takes `flex: 1` with links right-aligned at ≥ 56rem, and the toggle comes last. Below 56rem with `html.js`: the toggle and the menu button sit at the right, `ul` is `display: none` unless the button is `[aria-expanded="true"]`, and the open list is `position: absolute; top: 100%; inset-inline: 0`, one link per row, each ≥ 44 px tall, on `--color-surface` with a bottom border. The menu button and the toggle are each ≥ 2.75rem square.
- **Scroll padding (AC-9):** `html.js` and, with JS off, `@media (min-width: 56rem) html` get `scroll-padding-top: calc(var(--header-h) + var(--space-2))`. On `/pipeline/` below 64rem: `html.js[data-sticky-diagram] { scroll-padding-top: calc(var(--header-h) + max(200px, 40svh) + var(--space-2)) }`.
- **Skip link:** `position: fixed; z-index: 30` when focused, so it shows above the header.
- **Tab order (phone, menu open):** brand → menu button → six links → theme toggle → `<main>`. No trap. Escape anywhere in the nav closes the menu and focuses the button.

### C27 home tiles
- **Phases** (`site.data.readme.phases`, README order): `<ol class="tile-grid tile-grid--phases">`. Each `<li class="tile">` holds `<a class="tile__link" href="/phases/<slug>/"><span class="tile__eyebrow">Phase N:</span> <span class="tile__name">Name</span></a>` and `<span class="chip">{{ phase.gate }}</span>`. The link's text content stays "Phase N: Name" word for word, with "Phase N:" shown as a mono eyebrow. The gate chip is the README Gate cell, the same value as `.pipeline__gate`.
- **Agents** (`site.data.agents`): `<ul class="tile-grid tile-grid--agents">`. Each `<li class="tile tile--agent">` holds `{% include icon.html name=agent.slug %}` and `<p class="tile__title"><a class="tile__link" href="/agents/<slug>/">name</a> (model <code class="badge">model</code>)</p>`. This keeps the v0.3.0 text "`<name>` (model `<model>`)". There is no summary and no escalation badge.
- **Whole-tile click:** the same stretched-link pattern as `.card` (`.tile__link::after { position: absolute; inset: 0 }`, focus outline on `::after`). There is one link per tile and no nested links.
- **Grid:** phases `repeat(2, minmax(0, 1fr))` below 48rem and `repeat(4, …)` at ≥ 48rem, which gives 2 rows at 1440. Agents `repeat(auto-fill, minmax(min(100%, 13rem), 1fr))`, which gives 5 across (1 row) at 1440 and 1 column at 390. Tile padding is `--space-3`, half the card's vertical padding, with no summary, so each tile is shorter than the shortest `/agents/` card. The border is `--color-control` (≥ 3.45:1). Hover changes `border-color` and `background-color` only.

### C26 / C8 pipeline window
Layout, input and maths are in ADR 0021. The summary:

DOM order (unchanged from today): `ol.pipeline` → `.diagram-window` → `h2` Gates → table, all inside `.pipeline-layout`.

| Width | JS on | JS off |
|---|---|---|
| < 64rem | Flex column. The window has `order: -1`, so it shows above the steps. It is full width, `position: sticky; top: var(--header-h)`, `height: 40svh; min-height: 200px`, and the steps, Gates heading and table scroll under it | Today's view: the steps (all panels open), then the figure (`min-width: 40rem`, sideways scroll), then the table. Nothing sticks, no controls, no reordering |
| ≥ 64rem | Grid `minmax(22rem, 28rem) minmax(0, 1fr)`, rows `auto auto 1fr`. Steps, `h2` Gates and the table in column 1 (left). The window in column 2 (right), spanning all rows, sticky below the header, `height: min(100svh − header − 2 × space-4, 52rem)`. Panels open inline under their step (decided: owner, 2026-12-19: steps left, diagram right) | Same single column as above |

**Phone order mismatch (WCAG 1.3.2, 2.4.3, AC-19).** On JS-on phones only, the window shows above the steps but follows them in the DOM. This is acceptable:
- **1.3.2:** the reading order (steps, then the diagram, a `role="img"` summary whose label points to the table "below", then the gates) is meaningful. It is the same as JS-off and today.
- **2.4.3:** the focus order follows the task: pick a step, adjust the view, pick a gate. The window is sticky below the header, so its controls are on screen when they get focus. Nothing jumps, and AC-9 (b) checks that nothing is covered.
- **AC-19:** Tab and Shift+Tab move through the window in DOM order (last step focusable → `+`, `−`, reset → figure → first gate button) with no trap.
- **Scope:** `order` is set only under `html.js` below 64rem. At wide and with JS off, DOM order equals visual order. The full argument is in ADR 0021.

- **Controls:** `+`, `−` and reset are icon buttons with `.visually-hidden` labels from `copy.diagram.*`, in a `data-js-only` group (`aria-label` = `copy.diagram.controls`) at the window's top right, each ≥ 44×44 px, styled like `.theme-toggle`.
- **Gate rows:** `pipeline.js` moves the first cell's child nodes into `<button type="button" class="gate-btn" aria-pressed="false">`, the same move-not-copy pattern as the C8 titles. So the cell text still equals the README cell (`content.test` AC-4), and with JS off there is no control. The button's name is the gate cell ("G1 Spec approved"), so no new copy is needed.
- **Selection state:** one `current` target. A step click calls `select(i)` (accordion, as SVD AC-10) and then `goTo("phase-N")`. A gate click calls `goTo("gate-Gn")`, sets that button's `aria-pressed="true"` and the others to false. A step selection sets every gate button to false. Reset goes to fit, clears the highlight and every `aria-pressed`, and leaves the open panel as it is. On load, `select(0)` opens phase 0 with no pan and no highlight (AC-13).
- **Highlight (AC-15):** `data-hl` on the one region `g[data-target]`. CSS: `.diagram svg [data-hl] > rect, .diagram svg [data-hl] > polygon, .diagram svg [data-hl] > path { stroke: var(--color-focus); stroke-width: 3px; vector-effect: non-scaling-stroke }`. That is a width change from 1px to 3px, not only colour. Contrast: focus vs surface 9.89 / 7.10 and vs raised ≥ 6.3 in both themes. No `<style>` in the SVG and no colour literal.
- **Gate colour rule:** `[id*="-G"] polygon` becomes `[data-target^="gate-"] polygon` (ADR 0022).
- **Window chrome:** `--color-surface` background, `1px solid var(--color-control)`, `--radius-3`. The figure keeps `role="img"` and its `aria-label` unchanged. JS adds `tabindex="0"`, and the arrow keys pan while it has focus, with the SVD `:focus-visible` outline.

## Data
No database and no runtime data. Everything is built from the repo and public.

**`site/_data/copy.yml` additions (C5; each ≤ 4 words; the owner reviews them at G4):**

| Key | Value | Words |
|---|---|---|
| `header.brand` | Claude SDLC Agents | 3 |
| `header.menu` | Menu | 1 |
| `diagram.controls` | Diagram controls | 2 |
| `diagram.zoom_in` | Zoom in | 2 |
| `diagram.zoom_out` | Zoom out | 2 |
| `diagram.reset` | Show whole diagram | 3 |

**`site/_data/nav.yml` (C25):** a list of `{label, path, also?}`. The labels are the existing six nav texts (v0.3.0 baseline text, not new copy). The paths are site-relative and pass through `relative_url`.

**Generated attributes (C12, ADR 0022):** in the SVG, `data-target="phase-<number>"` ×8 and `data-target="gate-<id>"` ×5, plus the same values on the step `li` and the gate `tr`. The values are built from the parsed integer `number` and from gate ids that already match `/\AG\d+\z/`, so nothing user-controlled reaches an attribute.

No migration. To reverse, revert the PRs.

## Interfaces
- **Routes:** unchanged (42 pages). No new URLs.
- **Front matter:** `sticky_diagram: true` (only `pipeline.html`). Existing keys `width`, `scripts` and `run` are unchanged.
- **DOM contract (JS ↔ markup):** `[data-pipeline]`, `.pipeline__step[data-target]`, `.pipeline__title`, `.pipeline__panel` (as SVD). New: `.pipeline-layout`, `.diagram-window`, `figure.diagram svg [data-target]`, `[data-zoom="in|out|reset"]`, `tr[data-target]`, `.site-nav__toggle[aria-controls]`, `#site-nav-list`. JS sets `[data-enhanced]` on `.pipeline-layout`, `data-hl` on one region, and `aria-pressed` on `.gate-btn`. Scripts never use `innerHTML`, `eval` or `fetch`, and never write storage for the menu or the pan state (NFR-11).
- **Generator:** `SdlcSources.check_target_ids(mermaid_source, phases, gates)` raises `fail!` naming the first missing or duplicate id. `SdlcSources.mark_targets(svg, phases, gates) → svg` requires exactly one matching `<g` per target and raises `fail!` naming it otherwise. Both run in `generate_pipeline_svg`: the check before `render_mermaid`, the mark after it (outside the render cache).
- **Pan maths constants (ADR 0021):** zoom step ×1.5, `zMax = max(4, 1.5 / (W / fit.w))`, target padding 15%, tween 300 ms ease-out (0 ms with reduced motion), arrow-key step 10% of the window.

## AC → design map
"3E" = Playwright on Chromium, WebKit (iPhone, 390×844) and Firefox. "Phone" = 390×844 and "wide" = 1440×900. Test files are in `site/test/`. New files: `tiles.test.mjs`, `header.test.mjs`, `pan.test.mjs`.

| AC | Satisfied by | How it will be tested |
|---|---|---|
| AC-1 | C27 phase tiles, C6 | `tiles.test` HTML parse of `/`: `ol.tile-grid--phases > li` count = README phase rows (own parser, `sources.mjs`), in order; one `a` per tile, href `/phases/<slug>/`, text contains "Phase N: Name"; `.chip` text = README Gate cell. 3E: click at (tile right − 4, tile bottom − 4) navigates to the phase page |
| AC-2 | C27 agent tiles, C9 icons | `tiles.test`: tile count = `agents/*.md` = agent page count; `svg[aria-hidden=true]` from `icon.html`; `code.badge` = `config/sdlc.json` model; one link; text "`<name>` (model `<model>`)". `sync.test` probe agent `sdlc-zz-probe` also gets a landing tile with `data-icon="default"`. `content.test` landing-agent test unchanged. 3E corner click as AC-1 |
| AC-3 | C1 `.tile-grid` | `tiles.test` 3E both viewports: distinct `top` values of phase tiles ≤ 2 at wide and distinct `left` values ≥ 2 at phone; agent rows ≤ 2 at wide; `scrollWidth ≤ innerWidth`; tile text ≥ 16px; max tile height < min `.card` height on `/agents/` at the same viewport. `a11y.test` (Chromium, both themes): tile `border-color` and focused `::after` outline vs page background ≥ 3:1. `motion.test` hover check covers `.tile`. `mobile.test` unchanged |
| AC-4 | C4/C28 brand, C1 sticky header, `--header-h` | `header.test` 3E, every key page, both viewports: `.brand` href = `/claude-sdlc-agents/`, accessible name contains "Claude SDLC Agents", left of the first nav link; after `scrollTo(0, 2000)` (or to the bottom) header `top == 0` and `bottom ≤ innerHeight`; with the menu closed, header height ≤ `--header-h` + 1 px, and every visible header child has the same row (`top` within 4 px); Tab once → `.skip-link` focused, its rect is visible and the element at its centre is the skip link (above the header). CLS: from the `lighthouse-reports` artifact, `/` and `/pipeline/` ≤ 0.1 (manual at G4) |
| AC-5 | C25 `nav.yml`, C20 Liquid | `header.test` static, every page in `_site`: the test's own section map (spec AC-5 table) gives the expected link; exactly one `aria-current` (`"page"` iff the route equals the link path, else `"true"`); none on `404.html`. Chromium: a marked link's `box-shadow` or `text-decoration` differs from an unmarked link's; mark colour vs header background ≥ 3:1 per theme |
| AC-6 | C20 button, C3 `site.js`, C1 menu CSS | `header.test` 3E phone: button visible, name = `copy.header.menu`, `aria-controls` = list id, no `role="menu"` in the header; click, Enter and Space each toggle `aria-expanded` and visibility; open: links visible in DOM order, Tab from the button visits the six links then leaves the nav (no trap); Escape → closed and `document.activeElement` is the button; `scrollWidth ≤ 400` at 400×800 open; button and toggle rects ≥ 44×44. Wide: button `display: none`, six links visible. Chromium: axe all rules with the menu open, both themes |
| AC-7 | C1 `html.js` scoping | `header.test` 3E `javaScriptEnabled: false` at 390 and 1440: no visible `.site-nav__toggle`; six links visible with a non-zero box; at 400px `scrollWidth ≤ 400` |
| AC-8 | C4 bar, theme toggle outside the list | `theme.test` unchanged. `header.test` 3E: toggle visible inside `.site-header__bar` with the menu closed at phone and wide; with JS off it is `display: none` (SVD AC-5f) |
| AC-9 | C1 `scroll-padding-top` (ADR 0023) | `header.test` 3E both viewports. (a) Every page × every `a[href^="#"]` (and `#main` via the skip link): click, wait for `scrollend` or 2 frames, then target `top ≥ max(bottom of every sticky element)`. Run with `reducedMotion: "reduce"` on every page and with `"no-preference"` (smooth) on the key pages. (b) Tab walk of every focusable element on the key pages (including `/pipeline/` with its sticky window on phone): the focused rect is not fully inside any sticky element's rect |
| AC-10 | C26 grid, C1 | `pan.test` 3E at 1440×900: `.diagram-window` and `ol.pipeline` x-ranges are disjoint, with the window to the right (`window.left ≥ ol.right`); both `top < innerHeight` and `> header bottom`; after scrolling the last step into view, the window rect is within `[header bottom, innerHeight]` |
| AC-11 | C26 phone sticky | `pan.test` 3E at 390×844: window full width (`width ≥ main content width − 1`), shown above `ol.pipeline` (`window.bottom ≤ ol.top` at scroll top) although after it in the DOM; at scroll top, mid-steps and at the Gates table its `top == header bottom`; `200 ≤ height ≤ 0.4 × 844` |
| AC-12 | C8 pan/zoom (ADR 0021) | `pan.test` 3E: on load `viewBox` = fit; mouse drag changes `viewBox` x/y; `+` and `−` change the zoom within `[1, zMax]` (repeat 10× and assert the clamps); reset = fit; drag far beyond the edge keeps the `viewBox` centre inside `V0`; buttons' names = `copy.yml` values; figure focused + ArrowRight changes x, and unfocused arrows do nothing. Chromium and WebKit: two synthesised touch pointers moving apart lower `viewBox` width. Manual on a real phone at G5 |
| AC-13 | C8 `goTo`, C26 | `pan.test` 3E, each of the 8 phases by Tab+Enter/Space and by click: SVD AC-10 assertions still pass (panel text = README cells, one `aria-expanded="true"`); after the pan settles, the region rect is inside the window rect, its centre within 10% of the window's centre (per axis, as a fraction of the window size), and its width/window ≥ 0.5 or height/window ≥ 0.5 unless zoom = `zMax`; `[data-hl]` = that region. On load: `viewBox` = fit, 0 `[data-hl]`, phase 0 open |
| AC-14 | C8 gate buttons | `pan.test` 3E, each of the 5 gates by keyboard and click: same rect rule; `aria-pressed="true"` on that row only; JS off: 0 `.gate-btn`. `content.test` AC-4 gates table unchanged |
| AC-15 | C1 `[data-hl]` rule, C8 | `pan.test`: `[data-hl]` count = 1 after each step or gate selection and 0 after reset; Chromium per theme: computed `stroke-width` of the highlighted shape ≥ 2 × unhighlighted, and `stroke` vs the region's fill and the window background ≥ 3:1 (contrast helper in `browser.mjs`). `fonts.test` SVG rules unchanged |
| AC-16 | C12 `check_target_ids` + `mark_targets` (ADR 0022) | `pipeline.test` static: `/pipeline/` SVG has 13 `[data-target]`, one per README phase number and gate id (own parser), each unique; each step `li` and gate `tr` has the matching value. `pipeline-failure.test` temp-copy probe: README with `G3` renamed to `GX3` in the flowchart → build fails and output contains `G3`; a second probe with subgraph `P6` renamed → fails naming phase 6 |
| AC-17 | C1 scoping under `html.js`, `data-js-only` | `pan.test` 3E `javaScriptEnabled: false` both viewports: `figure.diagram svg` box inside `<main>`, height > 0; no visible `.diagram-controls`, 0 `.gate-btn`; window `position` computed `static`; all 8 panels and the table visible. Existing `nojs.test` and pipeline JS-off tests unchanged |
| AC-18 | C8 tween honours `matchMedia`, C1 reduce block | `motion.test` extended with the menu open, a step pan, a gate pan and reset. With `reduce`: `viewBox` read in the same task as the click equals the value 500 ms later; `getAnimations()` entries are opacity-only or ≤ 1 ms; the menu has no animation. Without the preference: `viewBox` stops changing within 400 ms (sampled every frame); no `iterations === Infinity` |
| AC-19 | C8 input rules, C1 focus styles, C26 DOM order | `pan.test` 3E at both viewports: Tab walk from the last focusable in `ol.pipeline` through `+`, `−`, reset and the figure to the first gate button, and Shift+Tab back (no trap; order = DOM order); on a phone each window control is inside the viewport and not covered when it gets focus; step Up/Down/Home/End unchanged (existing test); wide: `mouse.wheel` over the window changes `scrollY` and not the `viewBox`, and Ctrl+wheel changes the `viewBox` and not `scrollY`; phone: a touch drag starting on the steps scrolls the page; focus outline on every new control ≥ 3:1 both themes (`a11y.test`). Chromium: axe all rules on `/pipeline/`, both themes, after one step and one gate selection |
| AC-20 | Named replacements only | Manual at G4: the reviewer diffs `site/test/` against `main`. The only replacements: (1) `hero.test` "AC-8: no gradient text and no sticky header": its sticky-header regex goes, the gradient-text half stays, covered by `header.test` AC-4 and AC-9. (2) `mobile.test` "header: the theme toggle sits beside the first nav line at 390x844, never below the nav" → `header.test` AC-4 one row, AC-6 44 px, AC-8 toggle visible. (3) `pipeline.test` "NFR-2: pipeline.js has no innerHTML and the CSS limits the two-column layout to [data-enhanced]": its layout-rule half → "the grid and sticky rules are only under `html.js` at ≥ 64rem, and `order` only under `html.js` below 64rem", plus the AC-17 browser check of the JS-off single column. Its innerHTML half stays. `pipeline.test` "the component comes before the Mermaid figure" is **not** replaced: the DOM order is unchanged, and it gains a sibling assertion (window before the Gates `h2`). Each change is named in its PR |
| AC-21 | C5 `copy.yml`, C27 keeps the link texts | `copy.test` unchanged and green. Its length rule covers the 6 new keys. The landing allow-list gains the README gate cells for the tile chips (README data, like the T-11 `/pipeline/` rule; decided: owner, 2026-12-19). Manual at G4: read the new keys |
| AC-22 | All header and pipeline components | Existing every-page tests (`a11y` contrast × themes, `scripts`, `mobile`, `motion`, `nojs`, `scripts` deps, `docs` axe) run unchanged against the new header. Added: `a11y.test` contrast and `nojs.test` parity once per key page at 390×844 with the menu open (Chromium) |
| AC-23 | No new pages; JS/CSS within budgets | LHCI and count steps green (pipeline). Manual at G4 and G5: Accessibility of `/`, `/pipeline/`, `/agents/` ≥ the baseline that the first ticket records in `site/README.md` from the last `main` run |
| AC-24 | Contact sheet (SVD ADR 0011) | Manual: checklist items 6–8 in each UI ticket PR review (G4) and `signoff.md` (G5); owner real-phone check at G5 |

| NFR | Satisfied by | Measure / test |
|---|---|---|
| NFR-1 | All | Every `site.yml` step green on each PR and on `main` |
| NFR-2 | ADR 0021 / 0023 file budgets | `scripts.test` unchanged: ≤ 10,240 B raw, ≤ 4,096 B gzip per page. Plan: `/pipeline/` ≈ 8.6 KB raw / ≈ 3.6 KB gzip; other pages ≈ 2.5 KB / ≈ 1.25 KB. No `innerHTML` (the existing `pipeline.test` grep extends to `site.js`) |
| NFR-3 | C1 ≤ 25 KB; HTML adds ≈ 2 KB | `fonts.test` weight unchanged: `/pipeline/` estimate ≈ 93 KB ≤ 102,400 B. Each UI ticket PR records the number |
| NFR-4 | `html.js` scoping, `data-js-only`, move-not-copy | `nojs.test` 3E every page, AC-7, AC-17 |
| NFR-5 | Disclosure ARIA, focus styles, `scroll-padding` | axe tests (AC-6, AC-19, AC-22); LHCI a11y ≥ 0.9 and no drop (AC-23); AC-9 tests |
| NFR-6 | 300 ms tween, reduce → 0, no loops | `motion.test` (AC-18) |
| NFR-7 | Sticky in flow; fit view in CSS (no shift on enhance) | LHCI Performance ≥ 0.9; CLS ≤ 0.1 on `/` and `/pipeline/` from the LHCI report |
| NFR-8 | Test design below (shared contexts, scoped smooth-scroll runs) | `build` job time from the job log on each UI ticket PR, recorded in `site/README.md` "CI time"; ≤ 11m11s |
| NFR-9 | Baseline features only: `position: sticky`, `svh`, Pointer Events, `ResizeObserver`, `getScreenCTM`, `vector-effect`, `scroll-padding`. No `:has()`, popover or container queries | 3E in CI |
| NFR-10 | No build step; tokens only; `copy.yml`; targets, tiles, steps and gates from generator data | `tokens.test`, `copy.test`, AC-16 probe |
| NFR-11 | No storage for menu or pan | `theme.test` storage-keys assertion unchanged (one key); `mobile.test` cookies = 0 |

## Security
- CSP unchanged (`script-src 'self'`, no inline script, SVD ADR 0007). No new origins, so `network.test` stays 0 third-party.
- JS moves existing nodes and sets attributes from a fixed set (`aria-expanded`, `aria-pressed`, `data-hl`, `tabindex`, `viewBox`). There is no `innerHTML`, `eval`, `fetch` or storage.
- Generator: `check_target_ids` builds its regexes with `Regexp.escape` on ids from the parsed tables. `mark_targets` only inserts `data-target="phase-<int>"` or `"gate-G<int>"` (validated shapes) and never removes markup. `securityLevel: "strict"` and `slim_svg` are unchanged.
- Threats considered: a hostile README cell reaching an attribute (blocked by the validated shapes and Liquid `escape`), a focus trap or hidden content (AC-6, AC-9, AC-19 tests), and clickjacking-style overlays from sticky layers (z-index order: skip link 30 > header 20 > window 10; the tests check coverage).

## Deployment and operations
- **Workflow (`site.yml`): no change.** The new tests run inside the existing `npm test` step. The screenshot set and key pages are unchanged (48 images). LHCI page count unchanged.
- **GitHub Pages:** same static deploy on `main`. No new URLs. Every page gets the new header. The theme key is unchanged, and nothing else is stored.
- **CI time (NFR-8):** today 7m54s to 8m50s. Estimated additions inside `npm test` (files run concurrently, engines in parallel per file):

  | Addition | Estimate |
  |---|---|
  | `header.test` (AC-9a every page × 2 viewports in one context per engine; smooth runs and Tab walks on 8 key pages only) | +40 to 60 s |
  | `pan.test` (8 phases × 2 inputs + 5 gates × 2, 3 engines) | +25 to 35 s |
  | `tiles.test`, `motion` additions, `a11y`/`nojs` menu-open pass | +15 to 20 s |
  | `pipeline-failure` probes (fail at the source check, before `mmdc`) | +10 to 15 s |

  Total ≈ +1.5 to 2.2 min, giving ≈ 9m25s to 11m00s. That is inside 11m11s, but the top of the range is tight. Rules: measure on every UI ticket PR, keep one browser context per engine/viewport across pages, and never drop a 3E check. If a run is over 11m11s, the PR does not merge and the owner decides. The pre-costed fallback (needs a spec change) is to run AC-9 (a) on every page in Chromium only and on key pages in WebKit and Firefox.
- **AC-23 baseline:** the first ticket copies the Accessibility scores of `/`, `/pipeline/` and `/agents/` from the last `main` run's `lighthouse-reports` artifact into `site/README.md`.
- **Rollback:** revert the merge commit(s). The workflow redeploys. Each ticket PR is independently revertible: header, tiles and pipeline window are separate slices. Kill switch as before: disable Pages.
- **Monitoring:** workflow status, the screenshot contact sheet, and the LHCI reports.

## Test strategy
| AC type | Where | Tool | ACs / NFRs |
|---|---|---|---|
| Static HTML/CSS/JS parse of `_site` (unit-level) | `npm test`, every PR | `node:test` | AC-1, AC-2 (structure), AC-5 (map), AC-16 (13 targets), AC-21, NFR-2, NFR-3, NFR-10 |
| Generator failure probes (temp copy) | `npm test` | `node:test` + temp Jekyll build | AC-16 (renamed `G3`, renamed `P6`), AC-2 (`sync.test` probe agent tile) |
| Browser, 3 engines (3E Playwright) | `npm test` | Playwright, ADR 0009 | AC-1/2 (corner click), AC-3, AC-4, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13, AC-14, AC-17, AC-18, AC-19 |
| Browser, Chromium only (computed style, axe) | `npm test` | Playwright + axe-core | AC-3 (contrast), AC-5 (non-colour mark, contrast), AC-6 (axe menu open), AC-15 (stroke contrast), AC-19 (axe after selections), AC-22 (menu-open contrast and parity) |
| Lighthouse (LHCI) | `site` workflow | LHCI, existing step | AC-4 CLS, AC-23, NFR-5, NFR-7 |
| CI artifact | `site` workflow | screenshots + contact sheet | AC-24, NFR-8 timings |
| Manual | G4 / G5 | reviewer diff, contact sheet, real phone | AC-20, AC-21 (copy review), AC-23 (score compare), AC-24 |

- **New files:** `tiles.test.mjs`, `header.test.mjs`, `pan.test.mjs`.
- **Extended (additions only):** `motion.test` (menu, step pan, gate pan, reset), `a11y.test` (tile, menu, highlight and new-control pairs; menu-open pass), `nojs.test` (menu-open parity), `sync.test` (landing tile), `pipeline.test` (targets), `pipeline-failure.test` (probes), `copy.test` (landing gate-chip data allowance).
- **Replaced:** only the three AC-20 assertions named in the map above.
- **Unchanged:** everything else, including `content`, `theme`, `scripts`, `fonts`, `docs`, `walkthrough`, `cards` and `smoke`.
- **Test data:** test data is the real repo sources. No test hard-codes a README value: each reads it with `sources.mjs`. Probes live only in temp copies.
- **Shared helpers:** in `browser.mjs`, `stickyRects(page)` (rects of every element whose computed `position` is `sticky` or `fixed`) and `waitScrollEnd(page)`.

## Decisions
| ADR | Decision |
|---|---|
| [0021](../../adr/0021-pipeline-diagram-window-viewbox-pan-zoom.md) | Pan/zoom by rewriting the SVG `viewBox` from `pipeline.js` (rAF tween, 0 ms with reduced motion). The window is laid out by CSS under `html.js`, so the fit view needs no JS. The window comes first in the DOM. Budgets per file |
| [0022](../../adr/0022-pipeline-targets-from-readme-ids.md) | Targets come from the README ids `P<N>`/`G<n>` matched to the parsed tables. The source is checked before `mmdc`, the SVG is checked and marked `data-target` after it, and a miss fails the build naming the target |
| [0023](../../adr/0023-sticky-header-scroll-padding-and-disclosure-menu.md) | Sticky header sized by `--header-h`. `scroll-padding-top` covers anchors and focus. A disclosure menu button that collapses the list only under `html.js` below 56rem |

**Existing ADRs:** 0007 gains an "Amended by 0021, 0023" note (more behaviour in `pipeline.js` and `site.js`; budget and CSP unchanged). 0008 gains "Amended by 0022" (the generator also adds `data-target`). None is superseded.

**Design-level choices with no ADR:** the nav links move into `_data/nav.yml`; 300 ms tween; gate controls made by moving the first cell's nodes into a button; the C8 sticky side panel is retired in favour of inline panels.

**New dependencies:** none (no npm, gem, action or runtime dependency).

## Alternatives considered
- **CSS transform pan/zoom, a library, or a native scroll box:** rejected in ADR 0021 (blur on WebKit, layout shift, NFR-2, scroll trapping).
- **Label-text matching or runtime matching for targets:** rejected in ADR 0022 (fragile, silent failure).
- **`<details>`, popover or checkbox menu, fixed header, JS scroll offsets:** rejected in ADR 0023 (break AC-7, wrong semantics, CLS, JS-off coverage).
- **Window first in the DOM, placed in the right column at wide:** rejected. At wide, the width most readers use, focus and reading order would go right then left, and with JS off the diagram would move above the steps. The chosen order differs from the visual order only on JS-on phones, which is argued under C26 and in ADR 0021.
- **Two copies of the window, one per breakpoint:** rejected. Duplicate content and ids, double SVG weight (NFR-3).
- **Gate buttons in a new table column:** rejected. It changes the table text that `content.test` compares cell for cell to the README.
- **Separate `diagram.js` file:** rejected. One more request, and worse gzip than one `pipeline.js`.

## Build order hints for planning
1. **Header slice** (C1 header CSS, C4, C20, C25, C28, C3 menu, `copy.yml` header keys, `header.test`, `hero.test`/`mobile.test` replacements, AC-23 baseline recorded). Every page changes, so it goes first and gets its own contact-sheet review.
2. **Home tiles** (C27, C1 tiles, `tiles.test`, `sync.test`, `copy.test` landing allowance). Independent of 1 apart from screenshots.
3. **Targets** (C12 `check_target_ids` + `mark_targets`, `data-target` on steps and rows, gate CSS selector, `pipeline.test` targets, `pipeline-failure` probes). No visual change.
4. **Pipeline window layout** (C26 wrapper with today's DOM order, C1 window CSS with the phone `order` rule, controls markup, the `pipeline.test` layout-rule replacement, AC-10/11/17 tests). Blocked by 1 (needs `--header-h`).
5. **Pan/zoom and selection** (C8 `pipeline.js`: `viewBox`, input, `goTo`, highlight, gate buttons; `pan.test` AC-12–15/19; `motion.test`; `a11y` additions). Blocked by 3 and 4.
6. **Release** (README "CI time", "Pipeline diagram ids", walkthrough data, changelog).

## Risks and assumptions
- ASSUMPTION: browsers apply `scroll-padding-top` when scrolling a newly focused element into view (Chromium, Firefox and WebKit do today). If an engine fails the AC-9 (b) walk, add `:focus-visible { scroll-margin-top: … }` (CSS only).
- ASSUMPTION: Mermaid's inline `style="max-width: 772.6px"` on the SVG stays. The wide window column is ≤ about 700 px at 1440, so it never limits the window. On wider containers the fit view is letterboxed, not distorted.
- Risk: `/pipeline/` weight reaches about 93 KB of 102,400 B. Each UI PR records it. If it goes over, trim CSS or comments, never raise the budget.
- Risk: the JS gzip headroom on `/pipeline/` is about 0.5 KB after this work. Future features on that page will need budget work.
- Risk: CI time close to 11m11s (see Deployment).
- Risk: ADR numbers collide with another open run (next section).

**ADR numbering risk.** `main` ends at 0019. The open branches (`sdlc/epic-ticket-ids/docs`, PR #97; `sdlc/site-visual-design/release`, PR #95) add no ADRs yet. But the epic-ticket-ids spec (D-1) says its design will add one ADR amending 0014, and an architect working off `main` would number it 0020. This design takes 0021–0023 and leaves 0020 free for that run. If epic-ticket-ids needs more than one ADR, or both docs PRs are open at once, the orchestrator should tell that run to use 0020 and then 0024 or higher. A clash is caught at the docs PR merge (same file path) and fixed by renumbering the later PR.

## Decisions at G2 (owner, 2026-12-19)
1. The `copy.test` landing allowance for README gate cells (`G1`…`G5`, `none`) as tile chip text on `/` is approved (decided: owner, 2026-12-19). It adds README data only, like the T-11 `/pipeline/` allowance, and is named in its PR.
2. The maximum zoom is `max(4× fit, 1.5 screen px per SVG unit)` (decided: owner, 2026-12-19). On a phone a gate then fills about 71% of the window width, against about 21% with plain 4× fit.
3. Menu Tab order: after the sixth link, focus goes to the theme toggle, then to `<main>`. This meets AC-6 (decided: owner, 2026-12-19).
4. At wide, the steps are on the left and the diagram on the right (decided: owner, 2026-12-19). So the DOM keeps today's order (steps, window, Gates). On JS-on phones only, CSS `order` shows the sticky window above the steps (C26, ADR 0021). `pipeline.test` "the component comes before the Mermaid figure" is no longer a replacement.

## Open questions
none.
