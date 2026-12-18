# Design: Visual redesign of the showcase site

Spec: `spec.md` (G1 approved; 25 ACs, 8 NFRs; addendum 2026-12-18 adds AC-26 to AC-30) · ADRs: [0006](../../adr/0006-design-tokens-and-theme-attribute.md), [0007](../../adr/0007-first-party-js-and-csp-self.md), [0008](../../adr/0008-mermaid-clean-look-and-svg-slimming.md), [0009](../../adr/0009-playwright-library-under-node-test.md), [0010](../../adr/0010-walkthrough-runs-data-directory.md), [0011](../../adr/0011-screenshots-and-before-after.md), [0012](../../adr/0012-copy-file-and-v030-baseline.md), [0013](../../adr/0013-run-docs-and-adrs-as-site-pages.md) (addendum) · Epic: #34 · Builds on: [pages-showcase design](../pages-showcase/design.md)

## Overview
The Jekyll site, its generator and its deploy stay as they are. The redesign is a new token-based stylesheet (dark by default, light by toggle or OS) and four components in layouts and includes, all fed from the data the generator already makes. Three tiny first-party scripts add the theme toggle, a no-flash head script and the pipeline accordion. Every page works with JS off. The Mermaid diagram drops its inlined font and Mermaid's own CSS, so site tokens style it and `/pipeline/` goes from 343 KB to under 100 KB. Browser checks move to the Playwright library on three engines, still under `node:test`. Each CI run uploads screenshots, with the PR base built in the same job for a before/after contact sheet.

## Context
- **Stack (unchanged):** Ruby 3.3 + Jekyll 4.3 (`site/Gemfile`), one generator `site/_plugins/sdlc_sources.rb` (ADR 0001), Node 22 devDependencies (`@mermaid-js/mermaid-cli` 12.2.0, `puppeteer` 25.19.0, `@lhci/cli` 0.17.0), `node --test test/*.test.mjs`, lychee, LHCI over every page via `scripts/lhci.mjs`. Build goes to `site/_site/claude-sdlc-agents/`. Workflow `.github/workflows/site.yml`: one `build` job plus a `deploy` job on `main`, `permissions: contents: read`, SHA-pinned actions, NFR-6 guard `git status --porcelain -- . ':!site'`.
- **Today's look:** `site/assets/css/site.css` (94 lines; tokens `--bg --fg --muted --link --border --code-bg`; `prefers-color-scheme` only), 48rem column, layouts `default`, `phase`, `agent`, `walkthrough`, include `nav.html`.
- **CSP today:** a `<meta http-equiv="Content-Security-Policy">` in `_layouts/default.html` (Pages can't set headers): `default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`.
- **Mermaid today:** `mermaid.json` has `handDrawnSeed: 1` but no `look`. mermaid 12.4.1 then inlines 4 `@font-face` "Recursive Variable" rules (190 KB of `<style>` inside the 341 KB SVG). Measurements: ADR 0008.
- **Tests that must keep passing (AC-22):** `smoke`, `content`, `duplicates`, `sync`, `walkthrough`, `mobile` (only Puppeteer test), `agents-injection`, `phases-injection`, `pipeline-failure`, `sources-failure`.
- **Data the components use (no new sources):** `site.data.plugin` (name, version, description), `site.data.readme.phases[]` (8 rows: number, name, slug, skill, agents, gate), `site.data.readme.gates[]`, `site.data.agents[]` (name, slug, file, model, summary, escalation), `site.data.sdlc_config`.

## Visual system (C1, ADR 0006)
**Look.** A dark developer-tool canvas: near-black blue-grey background, one step lighter surfaces for cards and code, hairline dividers, and stronger 1px borders on anything you can click. One accent family, **violet**, is used for links, focus rings, the selected pipeline step, CTA fills and a soft radial glow behind the hero. Headings are tight and heavy in the system sans. Mono is used for eyebrows, badges, phase numbers, gate ids, dates and code, which gives the "code-forward" feel. No images, no web fonts, no gradient text (axe can't measure it). Decoration is CSS only: radial gradients, a faint 24px grid in the hero, and inline SVG icons drawn with `currentColor` strokes. The light theme is the same layout on an off-white canvas with white cards and a deeper violet.

**Colour tokens** (the only colour literals in the CSS):

| Token | Dark (default) | Light | Use |
|---|---|---|---|
| `--color-bg` | `#0b0d12` | `#fafafb` | page background |
| `--color-surface` | `#12151c` | `#ffffff` | cards, header, code blocks |
| `--color-raised` | `#191d27` | `#f1f2f6` | hover, table header, timeline rail |
| `--color-fg` | `#e6e8ee` | `#0f1117` | body text, headings |
| `--color-fg-muted` | `#9ba3b4` | `#4b5263` | secondary text, meta |
| `--color-border` | `#262b36` | `#e2e4ea` | decorative dividers only (never the only cue) |
| `--color-control` | `#6b7385` | `#7a8293` | borders of toggle, pipeline steps, cards |
| `--color-accent` | `#a78bfa` | `#6d28d9` | links, selected step text, badges |
| `--color-accent-strong` | `#7c3aed` | `#6d28d9` | decorative fills (rail dot, glow source) |
| `--color-accent-subtle` | `#1e1a3a` | `#ede9fe` | selected step and badge background |
| `--color-on-accent` | `#0b0d12` | `#ffffff` | text on an accent-filled CTA |
| `--color-accent-hover` | `#c4b5fd` | `#5b21b6` | CTA hover fill |
| `--color-focus` | `#c4b5fd` | `#6d28d9` | 2px focus outline, 2px offset |
| `--color-success` | `#4ade80` | `#166534` | passed-gate dot and date |
| `--color-pending` | `#fbbf24` | `#92400e` | pending gate dot and label |
| `--color-glow` | `rgba(124,58,237,0.28)` | `rgba(109,40,217,0.12)` | hero radial gradient |
| `--color-code-fg` | `#d4d8e2` | `#1f2330` | code text |

**Contrast** (WCAG relative luminance, worked out while writing this design):

| Pair | Dark | Light | Need |
|---|---|---|---|
| fg on bg / surface / raised | 15.86 / 14.91 / 13.75 | 18.09 / 18.87 / 16.87 | 4.5 |
| fg-muted on bg / surface / raised | 7.67 / 7.21 / 6.65 | 7.49 / 7.82 / 6.99 | 4.5 |
| accent on bg / surface / raised | 7.14 / 6.71 / 6.19 | 6.81 / 7.10 / 6.35 | 4.5 |
| accent on accent-subtle (selected step) | 6.10 | 5.98 | 4.5 |
| fg on accent-subtle | 13.56 | 15.89 | 4.5 |
| on-accent on accent (CTA) | 7.14 | 7.10 | 4.5 |
| on-accent on accent-hover | 10.53 | 8.98 | 4.5 |
| code-fg on surface | 12.80 | 15.66 | 4.5 |
| success on surface / raised | 10.48 / 9.67 | 5.02 / 6.37 | 4.5 |
| pending on surface / raised | 10.94 / 10.09 | 6.34 (raised) | 4.5 |
| focus vs bg / surface / accent-subtle | 10.53 / 9.89 / 9.00 | 6.81 / 7.10 / 5.98 | 3.0 |
| control border vs bg / surface / raised | 4.09 / 3.84 / 3.54 | 3.70 / 3.86 / 3.45 | 3.0 |
| control border vs accent-subtle | 3.49 | n/a (selected uses accent border, 5.98) | 3.0 |

Do not use `--color-accent-strong` (dark: 3.41 with on-accent) for text or text backgrounds. Status is never shown by colour alone: there is always a date or the word "pending" next to the dot.

**Type** (system stacks only, AC-3):
- `--font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`
- `--font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`
- Scale (ratio 1.25): `--step--1: 0.875rem` (badge/eyebrow `span`s only, never `p, li, td, body`), `--step-0: 1rem` (body, minimum for all prose, AC-10), `--step-1: 1.25rem`, `--step-2: 1.5625rem`, `--step-3: clamp(1.75rem, 1.4rem + 1.5vw, 2.25rem)` (page `h1`), `--step-4: clamp(2.25rem, 1.5rem + 4vw, 4rem)` (hero `h1`). Line height 1.6 body, 1.15 headings, `font-weight: 700` headings, `letter-spacing: -0.02em` on `--step-3`/`--step-4`.

**Space, radius, layout:** `--space-1 .25rem`, `--space-2 .5rem`, `--space-3 .75rem`, `--space-4 1rem`, `--space-5 1.5rem`, `--space-6 2rem`, `--space-7 3rem`, `--space-8 4rem`. `--radius-1 4px` (inline code), `--radius-2 8px` (buttons, steps, code blocks), `--radius-3 12px` (cards, hero panel), `--radius-pill 999px` (badges, toggle). `--measure 48rem` (prose pages, as today), `--container 72rem` (landing, `/agents/`, `/pipeline/`, walkthrough pages). Side gutter `--space-4`. `--shadow-card: 0 1px 0 var(--color-border)` (no blur shadows; they look muddy on dark).

**Motion:** hover/focus transitions on `border-color`, `background-color` and `color`, 150 ms `ease-out`. Hero entrance once: `opacity` 0→1 plus `translate` 8px→0, 400 ms. Pipeline panel open: `opacity` 0→1, 150 ms. `scroll-behavior: smooth` only inside `@media (prefers-reduced-motion: no-preference)`. `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; } }`. Nothing loops (AC-7). Mermaid's own `@keyframes` are removed with its `<style>` (ADR 0008).

**Token blocks and AC-1 parsing:** exactly three blocks, in this order at the top of `site.css`: `:root{…}`, `@media (prefers-color-scheme: light){:root:not([data-theme="dark"]){…}}` and `:root[data-theme="light"]{…}`. Blocks 2 and 3 hold only `--color-*` and `color-scheme`, and must be identical. Everything after them is component CSS with `var(--…)` only.

## Theme mechanism (C2, C3, ADR 0007)
| Piece | Contract |
|---|---|
| Attribute | `<html data-theme="dark|light">`, set by `theme.js` before `<body>` is parsed. With JS off it is absent and CSS falls back to `prefers-color-scheme` (block 2). `theme.js` also adds `class="js"` to `<html>` |
| Storage | `localStorage["claude-sdlc-agents:theme"]` = `"light"` or `"dark"`. It is the only key (NFR-4). Every read and write sits in `try/catch`, and errors are swallowed silently (AC-5 e) |
| Resolve order | stored valid value → `matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"` (so no preference gives dark) |
| `<head>` order | `meta charset` → CSP meta → `meta viewport` → `<script src="/claude-sdlc-agents/assets/js/theme.js"></script>` → stylesheet `<link>` → `<title>` |
| Toggle markup | `_includes/theme-toggle.html`, in `.site-header` after `<nav>` (the nav keeps exactly its six links): `<button type="button" class="theme-toggle" data-js-only aria-pressed="false"><svg aria-hidden="true" …sun/moon…/><span class="visually-hidden">{{ site.data.copy.theme_toggle.label }}</span></button>`. The label is "Light theme" and never changes. `aria-pressed="true"` means light is on (AC-5 c) |
| JS-off | CSS `:root:not(.js) [data-js-only]{display:none}`, so the toggle never shows without JS (AC-5 f). Because `theme.js` sets `.js` before paint, the toggle takes its space from the first frame (no layout shift) |
| `site.js` | On load: sync `aria-pressed` with `data-theme`. On click (Enter/Space come free with `<button>`): flip `data-theme`, update `aria-pressed`, `try { setItem }`. While nothing is stored, `matchMedia(...).addEventListener("change")` follows the OS |
| CSP | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'`. No `'unsafe-inline'` or `'unsafe-eval'` for scripts (AC-4) |

## Components
| # | Component | New/changed | Responsibility |
|---|---|---|---|
| C1 | `site/assets/css/site.css` | Changed (rewrite) | Token blocks (ADR 0006), base, header, layout containers, and the component CSS below. ≤ 30 KB (NFR-3). Keeps the AC-10 rules: 16px minimum, `max-width:100%` on media, `overflow-x:auto` wrappers for `pre`, `.diagram`, `table` |
| C2 | `site/assets/js/theme.js` | New | Blocking theme resolve, ≤ 1 KB (AC-25) |
| C3 | `site/assets/js/site.js` + `_includes/theme-toggle.html` | New | Theme toggle (AC-5) |
| C4 | `site/_layouts/default.html` | Changed | New `<head>` order and CSP; header = nav + toggle; `<main>` gets `class="{{ page.width \| default: 'prose' }}"` (`prose` = 48rem, `wide` = 72rem); adds `<script defer>` for `site.js` plus each `page.scripts` entry; run pages take their `<title>` from `site.data.copy.runs[page.run].title` |
| C5 | `site/_data/copy.yml` | New | Every new visible string (AC-21 b). Keys listed under Data |
| C6 | Hero: `site/index.md` + `_includes/hero.html` | Changed / new | AC-8, AC-9 |
| C7 | `site/_includes/pipeline-glyph.svg` | New | Decorative hero art: 8 nodes on a rail with 5 diamond gates, `aria-hidden="true"`, `currentColor`/token strokes, no text |
| C8 | Interactive pipeline: `_includes/pipeline.html` + `assets/js/pipeline.js` | New | AC-10, AC-11; placed on `pipeline.html` between the intro paragraph and the Mermaid figure |
| C9 | Agent cards: `site/agents/index.md` + `_includes/agent-card.html` + `_includes/icon.html` | Changed / new | AC-12 |
| C10 | Walkthrough: `walkthrough.md` (index), `walkthrough/<feature>.md` stubs, `_layouts/walkthrough-index.html`, `_layouts/walkthrough-run.html` (replaces `walkthrough.html`), `_includes/timeline.html` | Changed / new | AC-13–AC-15 (ADR 0010) |
| C11 | `site/_data/walkthrough/pages-showcase.yml` (moved), `site/_data/walkthrough/site-visual-design.yml` (new) | Migrated / new | Run data (ADR 0010) |
| C12 | Generator `sdlc_sources.rb` | Changed | Adds `slim_svg` after `render_mermaid` (ADR 0008). Nothing else changes |
| C13 | `site/mermaid.json` | Changed | Classic look, base theme, system font, no `handDrawnSeed` (ADR 0008) |
| C14 | Phase and agent layouts (`phase.html`, `agent.html`) | Changed (markup classes only) | Meta `dl` styled as a key/value panel; model shown as a badge. Text and order unchanged (AC-5/6 tests) |
| C15 | Test harness: `test/browser.mjs`, `test/helpers.mjs` (MIME `.js`/`.png`, `startServer(root)`), new test files (see Test strategy) | New / changed | ADR 0009 |
| C16 | `site/scripts/screenshots.mjs`, `site/scripts/contact-sheet.mjs`, `site/test/key-pages.json` | New | AC-16, AC-17 (ADR 0011) |
| C17 | `site/package.json` / lockfile | Changed | devDependencies `playwright@1.65.2`, `axe-core@4.14.1`; scripts `screenshots`, `test:fast` (`SITE_ENGINES=chromium node --test …`). No `dependencies` (AC-20) |
| C18 | `.github/workflows/site.yml` | Changed | Playwright cache and install, `fetch-depth: 0`, screenshot, base-build and contact-sheet steps, artifact upload (see Deployment) |
| C19 | `site/README.md` | Changed | How to change tokens and copy, run 3E tests locally, open the contact sheet |
| C20 | `_includes/nav.html` | Unchanged | Six links (pages-showcase AC-3) |
| C21 | Generator `sdlc_sources.rb`: doc pages and shared link map | Changed (addendum, T-15) | AC-26, AC-27, AC-29 (cue in doc bodies). ADR 0013 |
| C22 | `_layouts/doc.html` + `_includes/ext.html` | New (addendum) | Doc page chrome and the "↗ GitHub" cue (AC-29) |
| C23 | `walkthrough-run.html` / `timeline.html`, both walkthrough data files | Changed (addendum) | Site routes for docs, cue on GitHub links (AC-28, AC-29) |
| C24 | `scripts/lhci.mjs` + the AC-23 count step in `site.yml` | Changed (addendum) | LHCI doc-page sample (AC-23 amended, AC-30 c) |

### C6 Hero (landing page)
Markup order in `<main class="wide">`:
1. `<section class="hero" aria-labelledby="hero-title">`: eyebrow `<p class="eyebrow">{{copy.hero.eyebrow}}</p>` ("Claude Code plugin"), `<h1 id="hero-title">Claude SDLC Agents</h1>` (existing text), the plugin.json description `<p class="hero__lede">`, the existing meta line `Plugin: sdlc · Version: 0.3.0 · Source on GitHub` styled as mono chips, then `<p class="hero__ctas">` with two links: `.btn--primary` to `/quick-start/` (label "Quick start", from copy) and `.btn--ghost` to `/walkthrough/site-visual-design/` ("This run's walkthrough", from copy). The pipeline glyph (C7) sits on the right at ≥ 64rem and is hidden below 40rem.
2. `<aside class="built-by" aria-label="{{copy.built_by.aria}}">` directly under the CTAs, inside the hero band: `copy.built_by.text`, with two links whose text is the run titles, to `/walkthrough/pages-showcase/` and `/walkthrough/site-visual-design/`.
3. The existing "Explore", "The phases" and "The agents" sections, unchanged text. "Explore" becomes a 2–3 column grid of bordered tiles at ≥ 48rem, still `<ul><li>` with the same sentence in each.

Sizing for AC-8: hero `h1` is `--step-4`. At 390×844 the stack (header about 100px, eyebrow, h1 two lines, lede about 5 lines, meta, CTAs) is about 620px, and the built-by statement ends around 800px (inside 1.5 × 844). At 1440×900 everything up to the end of the built-by statement sits in a two-column hero below 700px. CTAs wrap with `flex-wrap`, so they never overlap.

### C8 Interactive pipeline
- **Source:** `site.data.readme.phases` (the README phase table, through the existing generator). No new parsing.
- **Server markup (JS-off view, AC-11):**
  `<ol class="pipeline" data-pipeline>` with one `<li class="pipeline__step" data-gate="{{gate}}">` per phase. Each holds `<h3 class="pipeline__title" id="ps-{{slug}}"><span class="pipeline__num">{{number}}</span> {{name}}</h3>`, a gate chip (`<span class="chip">` with the gate cell, e.g. `G1` or `none`), and `<div class="pipeline__panel" id="pp-{{slug}}">`. The panel holds `<dl>` with Skill (`<code>`), Agents, in order, Gate (cell for cell, escaped) and `<a href="/phases/{{slug}}/">{{copy.pipeline.open_phase}}</a>`. All panels are visible with JS off.
- **Enhancement (`pipeline.js`, accordion pattern, single-open):** for each title, wrap its existing child nodes in `<button type="button" aria-expanded aria-controls="pp-…">`, moving the nodes rather than copying text (AC-19). Give each panel `role="region"` and `aria-labelledby`, set `hidden` on every panel except the selected one, and select phase 0 at start. Click, or Enter/Space on the focused button, selects that step, so exactly one is `aria-expanded="true"`. Tab moves through the 8 buttons in order. Optional: ArrowUp/ArrowDown/Home/End move focus between buttons (focus only, no select). Hover only changes the border colour, so it never reveals content.
- **Layout:** a vertical rail (`::before` line in `--color-border`), with mono number circles on the rail. The selected step gets an `--color-accent` border on `--color-accent-subtle`. At ≥ 64rem the `ol` becomes a 2-column grid (steps on the left, the open panel on the right, `position: sticky`), done with CSS only on `.pipeline[data-enhanced]`. JS-off always uses the single column.
- **Focus:** `:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px }` (≥ 3:1 in both themes, table above).

### C9 Agent cards
- **Source:** `site.data.agents` (one per `agents/*.md`, model from `config/sdlc.json` through the generator), `site.data.sdlc_config.escalationModel` (via `agent.escalation`).
- **Markup:** `/agents/` keeps its intro sentence. The `<ul>` becomes `<ul class="cards">`, with one `<li class="card agent-card">` per agent:
  - `{% include icon.html name=agent.slug %}`;
  - `<p class="agent-card__title"><a href="/agents/{{slug}}/">{{name}}</a> <span class="agent-card__sig">(model <code class="badge">{{model}}</code>):</span></p>`. This keeps the v0.3.0 sentence "name (model opus): summary" contiguous for AC-21;
  - `<p class="agent-card__summary">{{summary}}</p>`;
  - for the implementer only, `<p class="agent-card__esc"><span class="badge badge--muted">{{copy.agent_card.escalates_to}} <code>{{escalation.model}}</code></span></p>`.
- The whole card is clickable through a stretched-link `::after` on the title link (the only link in the card, so there are no nested links). The card border uses `--color-control`.
- **Icons:** `_includes/icon.html` with a Liquid `case include.name`: `sdlc-architect` (compass), `sdlc-implementer` (angle brackets), `sdlc-reviewer` (magnifier), `sdlc-verifier` (shield with tick), `sdlc-scribe` (pen), `else` (hexagon node, the default for new agents, AC-12). Each `<svg>` carries `data-icon="<name>|default"` for tests. Each is an inline `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.75">` with 1–3 hand-drawn paths. No icon font, no external images, no copied icon set.
- **Grid:** `grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr))`, which gives 3 columns at 1440 (container 72rem) and 1 at 390.
- The landing page "The agents" list keeps its v0.3.0 markup (plain list), so the cards live on `/agents/` only.

### C10 Walkthrough index, run pages and timeline
- **Index `/walkthrough/`:** keeps its h1 "Example run walkthrough" (title unchanged). Then `<ol class="runs">`, sorted by `epic` descending, with `<li class="run-entry">` holding `<a href="/walkthrough/{{feature}}/">{{copy.runs[feature].title}}</a>`, `<code>{{run}}</code>`, `Epic #{{epic}}` and a status of either `<time datetime>{{G5.passed}}</time>` or `copy.walkthrough.in_progress` ("in progress"). Each entry is styled as a card.
- **Run page `/walkthrough/<feature>/`:** h1 = `copy.runs[feature].title`. Intro = the page body (pages-showcase keeps "This page follows one real run of the pipeline: the run that built this site.") or `copy.runs[feature].intro` (this run). Then the v0.3.0 line `Run <code>{{run}}</code> · <a href="{{epic_url}}">Epic #{{epic}}</a>`. The existing visible `h2` headings stay: "Gates" heads the timeline, and "Artefacts" heads the list of ungrouped artefacts. "Artefacts" is always rendered, even when the list under it is empty, so v0.3.0 text is kept.
- **Timeline markup** (`_includes/timeline.html`):
  ```
  <ol class="timeline">
    <li class="timeline__gate gate" data-gate="G1" data-passed="2026-12-16|">
      <p class="gate__head"><span class="gate__id">G1</span> <span class="gate__name">Spec approved</span>
         <time class="gate__date" datetime="2026-12-16">2026-12-16</time> | <span class="gate__date gate__date--pending">pending</span></p>
      <ul class="artefacts"><li class="artefact" data-kind="spec"><a href="…">Specification</a></li> …</ul>
    </li> …
  </ol>
  ```
  Artefacts with an empty `gate` are rendered after the `ol` in `<ul class="artefacts">` under "Artefacts". Pending artefacts keep the v0.3.0 form: `{{label}} (pending)` as plain text. Visually, the rail runs down the left with a dot per gate (`--color-success` when passed, `--color-pending` when not) and artefacts as small mono-kind rows.

## Data
No database. Build-time data only. Everything is public.

**`site/_data/copy.yml`** (C5, new; the only home of new visible text, AC-21 b). Proposed values. The owner reviews them at G4:

| Key | Value | Words |
|---|---|---|
| `hero.eyebrow` | Claude Code plugin | 3 |
| `hero.cta_quick_start` | Quick start | 2 |
| `hero.cta_run` | This run's walkthrough | 3 |
| `built_by.text` | "This site, and its redesign, were specified, built, reviewed and released by these agents, with a human approving every gate. See the runs: {pages-showcase} and {site-visual-design}." (`{…}` = linked run title) | 38 with titles (≤ 50, AC-9) |
| `built_by.aria` | Built by these agents | 4 |
| `theme_toggle.label` | Light theme | 2 |
| `pipeline.open_phase` | Open phase page | 3 |
| `agent_card.escalates_to` | escalates to | 2 |
| `walkthrough.in_progress` | in progress | 2 |
| `walkthrough.epic` | Epic | 1 |
| `runs.pages-showcase.title` | Building the showcase site | run title |
| `runs.site-visual-design.title` | Redesigning the showcase site | run title |
| `runs.site-visual-design.intro` | This run gave the site its dev-tool look, from spec to sign-off. | 1 sentence |

`built_by.text` is stored as `before`, `link_a`, `between`, `link_b` and `after` parts, so the template can insert the two links without HTML in YAML.

**Walkthrough data** (C11, ADR 0010): `site/_data/walkthrough/<feature>.yml`.

| Field | Type | Notes |
|---|---|---|
| `feature` | string | equals the file name; used in the URL |
| `run` | string | e.g. `claude-sdlc-agents--pages-showcase` |
| `epic` | integer | sort key for the index (newest first) |
| `epic_url` | URL | this repo only (pages-showcase AC-8 test) |
| `gates[]` | `{id, name, passed}` | `passed` = `YYYY-MM-DD` or `""`; G1–G5 in order |
| `artefacts[]` | `{kind, label, url, gate}` | `kind` ∈ spec, design, adr, plan, ticket, pr, signoff; `url` may be `""` (pending); `gate` ∈ G1–G5 or `""` |

Migration of the existing file (no loss):
1. `git mv site/_data/walkthrough.yml site/_data/walkthrough/pages-showcase.yml`.
2. Add `feature: "pages-showcase"` and `epic: 3` at the top.
3. Add `gate:` to each artefact: spec, docs PR #5 → G1; design and the 5 ADRs → G2; plan, scrub report, plan PR #6, T-1…T-11 issues → G3; every ticket PR → G4; sign-off report → G5.
4. No other line changes.

Check: `walkthrough.test` compares it with `git show v0.3.0:site/_data/walkthrough.yml`, item for item. To reverse: drop the three new keys and `git mv` the file back.

`site-visual-design.yml` at creation: G1 `2026-12-17`, G2 = the merge date of the design docs PR, G3–G5 empty. Artefacts: spec, design, ADRs 0006–0012, the docs PR. Later tickets append the plan, issues and PRs, and the release PR adds the sign-off report. The post-G5 PR adds the G5 date.

**`site/test/key-pages.json`** (C16): `[{ "slug": "home", "path": "/" }, { "slug": "pipeline", … }, …]` for the 8 key pages in the spec. Slugs: `home`, `pipeline`, `phases`, `phase-1-requirements`, `agents`, `agent-sdlc-architect`, `walkthrough`, `walkthrough-site-visual-design`.

## Mermaid (C12, C13, ADR 0008)
- `mermaid.json`: `look: "classic"`, `theme: "base"`, `fontFamily` and `themeVariables.fontFamily` = the `--font-sans` stack, `fontSize` 16px, `securityLevel: "strict"`, `htmlLabels: false`. `handDrawnSeed` is **removed**. It only applies to `look: "handDrawn"`, so with `classic` it was a no-op. Removing it also changes the render cache key, so no stale SVG can be served.
- `slim_svg` drops Mermaid's `<style>` (which held the font, the hard-coded colours, the `trebuchet ms` variable and an infinite `dash` animation), removes noise attributes, and rounds coordinates. It fails the build above 60 KB or on any `@font-face`. Measured: 341 KB → about 71 KB with the style removed and rounding only. The attribute removals in ADR 0008 should bring it to about 50–55 KB. Page budget: SVG ≤ 60 KB + HTML about 10 KB + CSS ≤ 20 KB + JS about 6 KB, which is under 100 KB (NFR-3).
- **Theme-aware colours** come from `site.css` under `.diagram svg`: `text, tspan {fill: var(--color-fg); font: 16px var(--font-sans)}`; `.node rect, .node polygon, .node path, .node circle {fill: var(--color-surface); stroke: var(--color-control)}`; `.cluster rect {fill: var(--color-raised); stroke: var(--color-border)}`; `.flowchart-link {stroke: var(--color-fg-muted); fill: none}`; `.edge-pattern-dotted {stroke-dasharray: 3 3}`; `marker path, .arrowMarkerPath {fill: var(--color-fg-muted); stroke: none}`; `.edgeLabel rect, .labelBkg, .background {fill: var(--color-bg)}`; and gate hexagons (`[id*="-G"] polygon`) `stroke: var(--color-accent)`. Because Mermaid's `<style>` and colour attributes are gone, these rules win without `!important`.
- The diagram keeps `figure.diagram[role=img][aria-label]` and its `min-width: 40rem` scroll wrapper (pages-showcase AC-10).

## Interfaces
**Routes** (under `/claude-sdlc-agents`; new rows in bold; 22 pages before T-15, 42 after it, AC-23):

| Route | Source | Title |
|---|---|---|
| `/` | `index.md` (hero) | `Claude SDLC Agents` (unchanged) |
| `/pipeline/` | `pipeline.html` (+ C8) | `Pipeline` |
| `/phases/`, `/phases/<slug>/` ×8 | unchanged | unchanged |
| `/agents/` (cards), `/agents/<name>/` ×5 | unchanged sources | unchanged |
| `/walkthrough/` | `walkthrough.md`, layout `walkthrough-index` | `Example run walkthrough` |
| **`/walkthrough/pages-showcase/`** | `walkthrough/pages-showcase.md` | `Building the showcase site` |
| **`/walkthrough/site-visual-design/`** | `walkthrough/site-visual-design.md` | `Redesigning the showcase site` |
| `/quick-start/`, `/404.html` | unchanged | unchanged |
| **`/docs/sdlc/<feature>/<name>/`** ×7 (T-15) | generator (C21) from `docs/sdlc/<feature>/{spec,design,plan,signoff}.md`, for features with a walkthrough data file | the source's `# ` line |
| **`/docs/adr/<NNNN-slug>/`** ×13 (T-15) | generator (C21) from `docs/adr/NNNN-*.md` | the source's `# ` line |

**Front-matter keys:** `width: wide|prose` (default `prose`), `scripts: [pipeline]` (adds `assets/js/<name>.js` with `defer`), `run: <feature>` (run pages).

**JS files:** see ADR 0007. Contract with the DOM: `[data-pipeline]` root, `.pipeline__title`, `.pipeline__panel`, `.theme-toggle`, and `[data-js-only]` for JS-only UI (used by AC-19 and AC-21 to exclude it). Scripts never write `innerHTML` and never fetch anything.

**Commands** (from `site/`): `npm ci && bundle install && npx playwright install --with-deps chromium webkit firefox`, `npm run build`, `npm test` (all engines), `npm run test:fast` (Chromium only, local), `npm run screenshots` (head build into `site/.screenshots/`; add `.screenshots/` to `site/.gitignore`), `npm run lhci`.

## AC → design map
"3E" = Playwright on Chromium, WebKit (iPhone 13 profile, 390×844) and Firefox (ADR 0009). Test files live in `site/test/`.

| AC | Satisfied by | How it will be tested |
|---|---|---|
| AC-1 | C1 token blocks (ADR 0006) | `tokens.test`: parse `site.css` (comment-stripped, brace-matched). Colour literals (`#hex`, `rgb[a]()`, `hsl[a]()`, `oklch()`, CSS named colours except `transparent`/`currentColor`) outside the 3 token blocks = 0. Every `color`, `background*`, `border*`, `outline*`, `fill`, `stroke`, `box-shadow` value outside them uses `var(`. Blocks 2 and 3 are identical and hold only `--color-*` / `color-scheme`. Font, size, space and radius tokens exist in block 1 |
| AC-2 | C1 colour tokens, contrast table | `a11y.test` (Chromium): every page × both themes, axe `color-contrast` = 0 violations. UI pairs: computed `outline-color` of a focused toggle, pipeline button and card link vs the computed background behind them, and `border-color` of the toggle, `.pipeline__step` and `.card` vs their parent background, each ≥ 3:1 (contrast helper in `browser.mjs`) |
| AC-3 | C13, C12 `slim_svg`, C1 font tokens | `fonts.test`: `@font-face` count over `_site/**/*.{html,css}` = 0; SVG has no `font-family` other than via CSS; Playwright Chromium: computed `font-family` of `.diagram svg text` = `--font-sans`; request log on every page has 0 `font` resources; `/pipeline/index.html` + its CSS + JS ≤ 100 KB; body ≥ 16px (existing `mobile.test`) |
| AC-4 | C4 head and CSP, ADR 0007 | `scripts.test` (HTML parse, every page): only `<head>` script is `theme.js` with no `defer`/`async`/`type`; all others `defer`; every `src` starts with `/claude-sdlc-agents/assets/js/` and exists in `_site`; 0 inline scripts, 0 `on*=` attributes, 0 `javascript:`; CSP has `script-src 'self'` and no `unsafe-inline`/`unsafe-eval` in `script-src`. `network.test` (Chromium): `page.on("request")` during load plus the AC-5, AC-10 and AC-13 interactions; every URL origin = server origin |
| AC-5 | C2, C3, C1 block 2 | `theme.test` 3E: (a) `colorScheme: "dark"` and `"no-preference"` → `data-theme="dark"` and dark `body` background; (b) `"light"` → light; (c) click, and Tab+Enter/Space, flip theme and `aria-pressed`; (d) reload and navigate keep it; (e) init script makes `localStorage` getters throw, toggle still flips, `page.on("console")` errors = 0; (f) `javaScriptEnabled: false`: computed background follows `colorScheme`, toggle `display: none` |
| AC-6 | C1, `mobile.test` moved (C15) | `mobile.test` 3E × both themes: v0.3.0 assertions (viewport 400×800, `scrollWidth <= 400`, `body, p, li, td` ≥ 16px, no cookies via `context.cookies()`); `a11y.test` covers AC-2 per theme |
| AC-7 | C1 motion rules; ADR 0008 removes the SVG keyframes | `motion.test` 3E: with `reducedMotion: "reduce"`, after load and after the AC-5/10/13 interactions, every `document.getAnimations()` entry either animates only `opacity` (`getKeyframes()`) or has `getTiming().duration ≤ 1`; computed `scroll-behavior` of `html` = `auto`. Without the preference: no `iterations === Infinity`, every `duration ≤ 5000` |
| AC-8 | C6 | `hero.test` 3E at 390×844 and 1440×900 × both themes: `h1`, description, version chip, both CTAs have `bottom <= innerHeight` at scroll 0 and no pairwise rect overlap |
| AC-9 | C6 `built_by`, C5 | `hero.test` 3E: `.built-by` bottom ≤ `innerHeight` at 1440×900 and ≤ 1.5 × `innerHeight` at 390×844. HTML parse: ≤ 50 words, hrefs to both run pages; `copy.test` confirms the text comes from `copy.yml` |
| AC-10 | C8 | `pipeline.test` 3E: for each of the 8 README rows (the test's own README parser, `sources.mjs`): Tab to the step button, press Enter (and Space on alternate rows), then click. Assert exactly 1 `aria-expanded="true"`, and that the visible panel's Skill/Agents/Gate text equals the README cells and its link goes to `/phases/<slug>/`. Focus outline visible (`outline-style` not `none`) in both themes. Chromium: axe full run = 0 violations on `/pipeline/` |
| AC-11 | C8 server markup | `pipeline.test` 3E with `javaScriptEnabled: false`: for every README row, its skill, agents, gate and link are in elements with a non-zero box; `figure.diagram svg` and the gates table exist (pages-showcase AC-4 tests unchanged in `content.test`) |
| AC-12 | C9 | `cards.test`: card count = `agents/*.md` count = agent page count; per card the name, `badge` = `config/sdlc.json` model, escalation badge for agents that have one, summary text, `svg[aria-hidden=true]`, no `<img>`, href. 3E: card `x` positions give ≥ 2 distinct columns at 1440×900 and 1 at 390×844, `scrollWidth ≤ 390`. `sync.test` extended: probe agent `sdlc-zz-probe` has a card with the default icon (`data-icon="default"`) |
| AC-13 | C10 timeline, C11 | `walkthrough.test` per run data file: the same v0.3.0 assertions with new selectors (`li.gate` ×5 in data order, `.gate__id`, `.gate__date` = date or "pending", `li.artefact` count = data count, link iff `url`); `ol.timeline` exists and the page has no `<table>`; dates non-decreasing; v0.3.0 migration check (ADR 0010) |
| AC-14 | C10 index | `walkthrough.test`: `/walkthrough/` has 2 `li.run-entry`, epic order descending (34 then 3), each shows run id, `Epic #n`, title, G5 date or "in progress", href to `/walkthrough/<feature>/` |
| AC-15 | C10 run pages, C11 | `walkthrough.test` runs per run (AC-7/AC-8 assertions, this-repo URLs). Manual at sign-off: artefact count vs `gh issue list --milestone` / `gh pr list` for #34, and the G5 date on the live page after the follow-up PR |
| AC-16 | C16, C18 (ADR 0011) | CI step "Check screenshots": `after/` has every `<slug>--{chromium--390,chromium--1440,webkit--390}--{dark,light}.png` for each key page, all > 0 bytes; `index.html` exists; artifact `site-screenshots` uploaded |
| AC-17 | C16 base build + contact sheet, C18 | On PRs, the same check for `before/`. `contact-sheet.mjs` writes a changed-pages table to `$GITHUB_STEP_SUMMARY`. `permissions: contents: read` unchanged (`content.test` adds a YAML check of the workflow). Manual once: a one-line CSS PR shows `before/`, `after/` and the changed list |
| AC-18 | C16 contact sheet (opened locally) | Manual: the owner answers the 5-question checklist from `index.html`, recorded in the PR review (G4) and in `signoff.md` (G5) |
| AC-19 | C8 move-not-copy, `[data-js-only]` | `nojs.test` 3E, every page: the set of `main a[href]` with JS on = with JS off; every non-empty text node in `<main>` with JS on (outside `[data-js-only]`) is in the JS-off text |
| AC-20 | C17, ADR 0007 | `scripts.test`: `package.json` has no `dependencies`; no file in `_site` has the same SHA-256 as any file under `node_modules`; `assets/js/*.js` has no `import`/`require`, is unminified (max line length ≤ 120, has comments) |
| AC-21 | C5, ADR 0012 | `copy.test`: (a) v0.3.0 templates rebuilt on current sources; every baseline sentence appears on its mapped page (below); (b) leftover new text is 0 after removing allowed sources; every `copy.yml` UI label is ≤ 4 words; `built_by` ≤ 50. Manual at G4: review `copy.yml` |
| AC-22 | All of C15 | Manual at G4: the reviewer diffs `site/test/` against `main`. The PR description names each replaced assertion (only: `content.test` "NFR-4: no <script>", "NFR-4: CSP meta forbids scripts", the `<script` half of "AC-4: /pipeline/ has no script…", and the `walkthrough.test` table selectors) |
| AC-23 | `scripts/lhci.mjs` (walks `_site`; from T-15 samples `/docs/`, C24) | CI log "Lighthouse CI over 22 pages" until T-15, then "Lighthouse CI over 27 pages (22 site + 5 of 20 doc pages sampled)"; the count step checks `N = built − T + D` |
| AC-24 | ADR 0005 commands S1–S4 | Manual at G5: re-run, results in `signoff.md` |
| AC-26 | C21, C22 | `docs.test`: its own route rule over the repo = doc pages in `_site`; h1/title = source `# ` line; source `##`–`####` headings in order inside `[data-source]`; no `interview.md` page. `sync.test`: probe `docs/adr/9999-probe.md` and probe `signoff.md` (temp copy) get pages. `docs-injection.test` (new, temp copy): `<script>`, `onerror=`, `javascript:`, `{{ site.title }}`, `{: onclick}` all neutralised. Mermaid fence probe → `pre code.language-mermaid`, no `<svg>` in `[data-source]`. `sources-failure.test`: doc without `# `, duplicate title, id clash with `main` each fail the build, naming the file |
| AC-27 | C21 link map | `docs.test`: design.md's ADR 0006 link = `/claude-sdlc-agents/docs/adr/0006-…/`; site-visual-design spec → `../pages-showcase/spec/` route; a probe link to `interview.md` → GitHub blob. Every `_site` page: 0 hrefs to `blob/main/<rendered doc path>`. Lychee green |
| AC-28 | C23 data, `test/doc-routes.mjs` | `walkthrough.test`: every artefact whose blob path is a rendered doc has `url` = route and the route exists; others are GitHub URLs; migration check and `copy.test` baseline fill accept `url` changed only by `blobToRoute` |
| AC-29 | C22 `ext.html`, C21 cue in doc bodies | `walkthrough.test` + `docs.test`: each `a[href^="https://github.com/"]` on run and doc pages has one `.ext` whose text is `↗ GitHub` with `↗` in `[aria-hidden=true]`; no `.ext` on site links; no `target`. Doc pages have the source link and the back link. `a11y.test` contrast both themes |
| AC-30 | All of the addendum | Every-page tests now list 42 pages; `fonts.test` doc weight ≤ 204,800 B; `copy.test` doc-page rule; `docs.test` axe all rules (Chromium); LHCI sample count; `key-pages.json` unchanged (48 images) |
| AC-25 | C2, C4 head order | `scripts.test`: placement before the stylesheet `<link>`, no `defer`/`async`/`type`, file ≤ 1024 bytes. `theme.test` 3E: storage seeded (light with OS dark, dark with OS light) via `addInitScript`; a second init script records `dataset.theme` and the computed `body` background at the first `requestAnimationFrame` and at `readystatechange` → `interactive`. Both equal the stored theme on each key page |

| NFR | Satisfied by | Measure / test |
|---|---|---|
| NFR-1 | C1 contrast, C3/C8 buttons, icons `aria-hidden` | LHCI a11y ≥ 0.9; AC-2, AC-5, AC-10 tests; `content.test` svg-label rule (icons pass through `aria-hidden`) |
| NFR-2 | ADR 0007 budgets | `scripts.test`: per page, the sum of referenced JS ≤ 10,240 B raw and ≤ 4,096 B gzip (`zlib.gzipSync`); `theme.js` ≤ 1,024 B |
| NFR-3 | C1, ADR 0008, ADR 0013 | `fonts.test`/`weight.test`: total CSS ≤ 30 KB; each page's HTML + linked CSS + JS + images ≤ 102,400 B (doc pages: ≤ 204,800 B); 0 `@font-face`; LHCI Performance ≥ 0.9 |
| NFR-4 | ADR 0007 | `theme.test`: after the toggle, `localStorage` keys = `["claude-sdlc-agents:theme"]`; `mobile.test` cookies = 0; `network.test` third-party = 0 |
| NFR-5 | Baseline-only CSS/JS, ADR 0009 | 3E tests in CI. Features used: custom properties, grid, `clamp()`, `:focus-visible`, `:not()` with attribute selectors, `matchMedia` change events, `translate` property. No `:has()`, `light-dark()`, container queries or nesting |
| NFR-6 | C18 base build under `$RUNNER_TEMP`, worktree removed | Existing guard step stays last before Pages |
| NFR-7 | ADR 0006 tokens, C5 copy file, no build step | AC-1, AC-21 tests; no bundler in `package.json` |
| NFR-8 | C18 caching and concurrency | Each new step has a `name` with its purpose. Release notes record job-log timings: Playwright install + 3E tests + screenshots + base build + sheet ≤ 8 min more than the last v0.3.0 PR run |

**AC-21 page map** (v0.3.0 page → new page or pages): identity for every route, except v0.3.0 `/walkthrough/` → new `/walkthrough/` ∪ `/walkthrough/pages-showcase/`. Baseline text from the v0.3.0 walkthrough `<thead>` (`Gate`, `Name`, `Passed`) is excluded, because AC-7 (changed) replaces the table with the timeline. That is the only exclusion.

## Security
- **Scripts:** CSP moves from `script-src 'none'` to `'self'` (ADR 0007). There is no inline script, no `unsafe-inline` or `unsafe-eval` for scripts, and `object-src 'none'`, `base-uri 'none'`, `form-action 'none'` are added. The CSP meta stays first in `<head>`. Injection defences for source content are unchanged: the generator escapes HTML, strips `on*`/`style` attributes and neutralises `javascript:` links (`agents-injection`, `phases-injection` tests stay). JS never uses `innerHTML`, `eval` or `fetch`.
- **Storage:** one namespaced `localStorage` key holding `light` or `dark`. Any other value is ignored, so a value planted by another `*.github.io` page under the same origin cannot inject anything; at worst it picks a theme.
- **SVG:** `securityLevel: "strict"` stays. `slim_svg` only deletes things and never adds markup.
- **CI:** `permissions: contents: read` stays. The base build runs `main`'s own code (more trusted than the PR head) in `$RUNNER_TEMP`, with no secrets. New actions: none (the Playwright cache reuses the pinned `actions/cache`). New npm devDependencies are exact-pinned in the lockfile and never shipped (AC-20).
- **Privacy:** no cookies, no analytics, no third-party requests (`network.test`).
- Threats considered: XSS through source text (escaping + CSP), a hostile `localStorage` value (allow-list), supply chain (pins, lockfile, no runtime deps), a malicious PR changing the workflow (no deploy on PRs, read-only token, unchanged).

## Deployment and operations
**Workflow changes (`site.yml`, `build` job, in order):**
1. `actions/checkout` with `fetch-depth: 0` (base commit for AC-17, `v0.3.0` tag for AC-21).
2. setup-ruby / setup-node / Puppeteer cache: unchanged.
3. **New:** `actions/cache` for `~/.cache/ms-playwright`, key `playwright-${{ runner.os }}-${{ hashFiles('site/package-lock.json') }}`.
4. `npm ci`; Puppeteer browser install (unchanged); **new** `npx playwright install --with-deps chromium webkit firefox`.
5. `npm run build`, then `npm test` (now including the 3E, copy and weight tests).
6. **New** "Screenshots (after)": `node scripts/screenshots.mjs --site _site --out "$RUNNER_TEMP/shots/after"`.
7. **New, PR only** "Build PR base and screenshot (before)": worktree at `github.event.pull_request.base.sha`, symlink `node_modules`, Jekyll build with the head `BUNDLE_GEMFILE`, then `screenshots.mjs --site "$RUNNER_TEMP/base/site/_site" --out "$RUNNER_TEMP/shots/before"`, then `git worktree remove --force`.
8. **New** "Contact sheet and changed pages": `node scripts/contact-sheet.mjs "$RUNNER_TEMP/shots"` (writes `index.html` and appends to `$GITHUB_STEP_SUMMARY`), then a check of file count and size (AC-16/17).
9. **New** upload `site-screenshots` from `$RUNNER_TEMP/shots` (`if: always()` after step 6 ran, `if-no-files-found: error`, `retention-days: 14`).
10. lychee, LHCI (and **new** page-count check, AC-23), LHCI upload, NFR-6 guard, Pages upload: unchanged.

`deploy` job: unchanged. `on.pull_request.paths`: unchanged (it already covers `site/**` and the workflow).

**Time budget (NFR-8, estimates to confirm on the first PR):** Playwright install (cached download plus apt deps) about 1.5 min; 3E tests about 3 min (engines in parallel per file, `node --test` file concurrency); screenshots after about 1 min; base build plus before screenshots about 1.5 min; copy-baseline build about 0.5 min (the mmdc result is cached by hash within the run). That adds up to about 7.5 min. If it goes over, in this order: cut Firefox to the 3E list only, and raise `node --test --test-concurrency` to the runner's 4 vCPUs. Never drop a 3E check. Note any change in the PR.

**Environments:** unchanged (local static server; production `https://gritchjnr.github.io/claude-sdlc-agents/`). No feature flags.

**Live-site impact:** new URLs `/walkthrough/pages-showcase/` and `/walkthrough/site-visual-design/`. `/walkthrough/` still resolves (it becomes the index). Visitors who toggle get one `localStorage` key on the `gritchjnr.github.io` origin.

**Rollback:** revert the merge commit(s) on `main`, which redeploys through the same workflow, or re-run the last good `main` run. Each ticket PR is independently revertible. Reverting the walkthrough migration means reverting its PR, which moves the data file back (ADR 0010). A stored theme key left behind after a rollback is harmless (nothing reads it). Kill switch as before: disable Pages in Settings.

**Monitoring:** workflow status. The screenshot artifact is the visual record per run.

## Test strategy
| AC type | Where | Tool | ACs / NFRs |
|---|---|---|---|
| Static content and structure (HTML/CSS/JSON parse of `_site`) | `npm test`, every PR | `node:test` | AC-1, AC-3 (static), AC-4 (static), AC-9 (words, hrefs), AC-12 (counts), AC-13, AC-14, AC-15, AC-20, AC-23 (count), AC-25 (placement, size), NFR-2, NFR-3, NFR-7 |
| Content sync and copy | `npm test` | `node:test` + temp builds | AC-12 (`sync.test` probe card), AC-21 (`copy.test`), the migration check |
| Browser, 3 engines | `npm test` | Playwright (ADR 0009) | AC-5, AC-6, AC-7, AC-8, AC-9 (position), AC-10, AC-11, AC-12 (layout), AC-19, AC-25 |
| Browser, Chromium only | `npm test` | Playwright + axe-core | AC-2, AC-3 (requests, SVG font), AC-4 (network), AC-10 (axe), NFR-4 |
| CI artifact | `site` workflow | screenshots + contact sheet | AC-16, AC-17, AC-23 (LHCI log), NFR-8 (timings) |
| Existing gates | `site` workflow | lychee, LHCI, NFR-6 guard | pages-showcase AC-14, AC-15, NFR-6 |
| Manual | G4 / G5 | contact sheet, `gh`, S1–S4 | AC-15 (counts), AC-18, AC-21 (copy review), AC-22, AC-24 |

New test files: `tokens`, `scripts`, `fonts` (with weight), `network`, `a11y`, `theme`, `motion`, `hero`, `pipeline`, `cards`, `nojs`, `copy`. Changed: `mobile` (Playwright, both themes), `walkthrough` (per run, new selectors), `content` (named replacements only, AC-22), `sync` (card check). Unchanged: `smoke`, `duplicates`, `agents-injection`, `phases-injection`, `pipeline-failure`, `sources-failure`. Test data stays the real repo sources, and probes live only in temp copies. No test hard-codes a README value; each reads it with its own parser (`sources.mjs`).

## Addendum 2026-12-18: run documents and ADRs on the site (T-15, ADR 0013)
Owner-approved scope addendum (spec AC-26 to AC-30, AC-23 and NFR-3 amended). It comes after T-14 and needs T-9's `timeline.html`.

**Which docs** (ADR 0013, 1):

| Source | Route | Rendered? |
|---|---|---|
| `docs/sdlc/<feature>/{spec,design,plan,signoff}.md`, for each `site/_data/walkthrough/<feature>.yml` | `/docs/sdlc/<feature>/<name>/` | yes, if the file exists |
| `docs/adr/NNNN-<slug>.md` | `/docs/adr/NNNN-<slug>/` | yes |
| `interview.md`, `release-notes.md`, `scrub-report.md`, anything else | none (GitHub blob link, with cue) | no |

The routes mirror the repo path (`docs/X.md` → `/docs/X/`), so the generator, the tests and the data file all use one pure mapping. Nothing lives under `/docs/` today, and the generator fails if a route is already taken.

**C21 generator changes** (`sdlc_sources.rb`):
1. `doc_index(site, root)` runs first in `generate`. It returns `{ "docs/adr/0006-….md" => {route, kind, feature, title, source_url} }`. Kind is `spec|design|plan|signoff|adr`.
2. `rewrite_links(html, base_dir, repo_url, doc_map, baseurl)`: if a resolved relative path is in `doc_map`, the link points at `baseurl + route` (`#frag` kept). Otherwise it points at the GitHub blob URL, as today. Phase and agent pages get the same map.
3. `render_markdown(md, base_dir, repo_url, header_offset:, mark_external:)` keeps today's defaults (`1`, `false`) for phase and agent pages. Doc pages use `0`, with the first `# ` line removed and used as the title (plain text: tags stripped from its kramdown render). With `mark_external: true`, every `<a href="https://github.com/…">` gets the cue span (below) inserted before `</a>`. The label is read from `site.data.copy.external.github`. Other absolute hosts get no cue (none exist in the docs today).
4. `generate_doc_pages`: a `PageWithoutAFile` at `<route>index.html` with `layout: doc`, `render_with_liquid: false`, `title`, `width: wide` for run docs and `prose` for ADRs, and `doc: {kind, feature, path, source_url}`. It fails on: no `# ` line, duplicate title, a heading id equal to `main`, or a route already in `site.pages`.
5. Fenced `mermaid` blocks stay kramdown code blocks (`language-mermaid`), escaped. No `render_mermaid` call.

**C22 layout `doc.html`** (inside `default`):
```
<p class="doc-meta"><a href="{{ back_href }}">{{ back_label }}</a> · <a href="{{ page.doc.source_url }}"><code>{{ page.doc.path }}</code>{% include ext.html %}</a></p>
<h1>{{ page.title }}</h1>
<div class="doc-body" data-source="{{ page.doc.path }}">{{ content }}</div>
```
For run docs, the back link goes to `/walkthrough/<feature>/` and its label is `copy.runs[feature].title`. For ADRs, it goes to `/walkthrough/` and its label is the index's existing h1 text, "Example run walkthrough". So the only new copy key is `external.github: "GitHub"`. There is no second `<nav>` (content.test AC-3 reads every `<nav>`).

**Cue `_includes/ext.html`:** `<span class="ext"><span aria-hidden="true">↗</span> {{ site.data.copy.external.github }}</span>`. CSS: `display: inline-block` (so the link underline stays on the label), `margin-inline-start: var(--space-1)`, `font: var(--step--1) var(--font-mono)`, `color: inherit`, `white-space: nowrap`. Contrast is inherited from the link colour (accent ≥ 6.19:1). `walkthrough-run.html` / `timeline.html`: `{% if a.url contains "://" %}<a href="{{ a.url }}">{{ a.label }}{% include ext.html %}</a>{% else %}<a href="{{ a.url | relative_url }}">{{ a.label }}</a>{% endif %}`. The epic link gets the cue too.

**C23 data:** in both files, artefact `url` values for rendered docs change from `https://github.com/GritchJnr/claude-sdlc-agents/blob/main/docs/<p>.md` to `/docs/<p>/`. That is 9 in `pages-showcase.yml` (the scrub report stays on GitHub) and 10 in `site-visual-design.yml`. T-15 also appends, under `gate: "G4"`, "ADR 0013: Run docs and ADRs on the site" (site route) and the addendum docs PR (GitHub URL). `site/test/doc-routes.mjs` exports `blobToRoute(url)` (returns the route, or `null` when the path is not a rendered doc by the ADR 0013 rule). It is used by `walkthrough.test` (the migration check: a `url` may differ from v0.3.0 only when `new === blobToRoute(old)`, and the line diff allows that `url:` line) and by `copy.test`'s `fillBaselineData` (the same allowance for `artefacts.url`).

**Guard coverage (AC-30):**

| Guard | Doc pages |
|---|---|
| `content`, `smoke`, `scripts`, `nojs` 3E, `network`, `motion` 3E, `mobile` 3E × themes, `a11y` contrast × themes, `fonts` (0 `@font-face`, 0 font requests), lychee | included automatically (they walk `_site`); route list in `content.test` becomes 42 |
| Weight (NFR-3) | ≤ 204,800 B per doc page (this run's design.md body, measured with `render_markdown`: 72.7 KB before the addendum and 86.7 KB with it; + chrome, CSS and JS ≈ 115 KB, so it is over 100 KB and under 200 KB); other pages keep 102,400 B |
| Copy (AC-21) | (a) n/a (new routes). (b) On `/claude-sdlc-agents/docs/` routes, text inside `[data-source]` plus the `<h1>`/`<title>` doc title are source text; the meta line's labels must be `copy.yml` or baseline strings; the file path in `<code>` is repo data (allowed like walkthrough data, on `/docs/` only). `docs.test` proves `[data-source]` is the generator's output (source headings in order, first and last block match) |
| Lighthouse (AC-23) | Sample: largest page of each kind (5). `docs.test`: axe-core all rules on every doc page (Chromium, dark), 0 violations |
| Screenshots (AC-16) | none join `key-pages.json`; 48 images. T-15's visual check uses a temporary review commit (plan T-15) |
| Mermaid (ADR 0008) | not used; a fence renders as code (probe test) |

**CI time (NFR-8, ADR 0013):** the T-9 PR run took 6m59s (`npm test` 127 s, LHCI 165 s for 22 pages ≈ 7.5 s a page). With LHCI on all 42 pages the projection is ≈ 12m20s, which is over the 11m11s working budget (the job time the epic has recorded against since T-1). That is stricter than NFR-8's own wording, which counts only the Playwright steps. With the sample (27 pages, +38 s), per-page tests on 20 more pages (≈ +90 s), the axe runs (≈ +25 s) and lychee (≈ +10 s), plus ≈ 60 s for T-10 to T-14, the projection is ≈ 10m40s. T-15 measures it on its PR and updates the T-14 timing table in `site/README.md`. If the job is over 11m11s, the plan's NFR-8 rule applies: the PR doesn't merge, and the owner decides. The pre-costed fallback is to sample doc pages in the 3E every-page tests as well, which needs a spec change.

**Live-site impact:** 20 new URLs under `/docs/`. The walkthrough doc links move on site. Rollback = revert the T-15 PR (the data files go back to blob URLs).

## Decisions
New ADRs:

| ADR | Decision |
|---|---|
| [0006](../../adr/0006-design-tokens-and-theme-attribute.md) | One stylesheet with three token blocks: dark `:root` default, light via `prefers-color-scheme` when no attribute, and light via `[data-theme="light"]` |
| [0007](../../adr/0007-first-party-js-and-csp-self.md) | Three hand-written classic scripts (blocking `theme.js` in `<head>`, deferred `site.js` and `pipeline.js`); CSP meta `script-src 'self'`; one namespaced storage key |
| [0008](../../adr/0008-mermaid-clean-look-and-svg-slimming.md) | Mermaid `look: classic` with the system font; the generator strips Mermaid's `<style>` and noise attributes and rounds numbers; site tokens colour the SVG |
| [0009](../../adr/0009-playwright-library-under-node-test.md) | Playwright library (1.65.2) under `node:test` on Chromium, WebKit and Firefox; axe-core 4.14.1; Puppeteer kept for mmdc and LHCI |
| [0010](../../adr/0010-walkthrough-runs-data-directory.md) | One data file per run in `_data/walkthrough/`, an index at `/walkthrough/`, stub run pages, and artefacts tagged with a `gate` for the timeline |
| [0011](../../adr/0011-screenshots-and-before-after.md) | Screenshots via Playwright; PR base built in the same job from a worktree in `$RUNNER_TEMP`; pixel diff in a headless canvas; static contact sheet |
| [0012](../../adr/0012-copy-file-and-v030-baseline.md) | All new copy in `_data/copy.yml`; AC-21 baseline = v0.3.0 templates rebuilt on current sources at test time |
| [0013](../../adr/0013-run-docs-and-adrs-as-site-pages.md) | (Addendum 2026-12-18) Run docs and ADRs become generator pages under `/docs/`; one link map keeps doc-to-doc links on site; "↗ GitHub" text cue; LHCI samples the largest doc page per kind; doc pages ≤ 200 KB |

Existing ADRs (none is superseded, because no decision fully reverses):

| ADR | Keeps | Changes |
|---|---|---|
| 0001 Generator reads repo sources | All of it. New components read `site.data.*` only | Generator gains `slim_svg` (ADR 0008) |
| 0002 Mermaid build-time SVG | Build-time `mmdc`, inline SVG in `figure[role=img]`, fail on render error, hash cache | "Ships no JavaScript" amended by 0007; look, font and post-processing changed by 0008 |
| 0003 CI and workflow layout | One workflow, `build` + `deploy`, node:test, lychee, LHCI, SHA pins, `contents: read`, base URL handling | Browser tests move from Puppeteer to Playwright (0009); screenshot and base-build steps (0011) |
| 0004 Walkthrough from a data file | Hand-edited data, pending items render without links, updated by PRs, G5 date by follow-up PR | File layout (one per run), `feature`/`epic`/`gate` keys, index plus run pages (0010) |
| 0005 Scrub as documented commands | All of it (AC-24 re-runs S1–S4) | None |

ADRs 0002, 0003 and 0004 each have an added "Amended by" line under their status, made with this design. The addendum adds "Amended by 0013" lines to 0001 (doc pages, link map), 0003 (LHCI sample) and 0010 (site-route `url`).

Design-level choices with no ADR: accordion (not tabs) for the pipeline, so plain Tab reaches every step as AC-10 asks; cards only on `/agents/` (the landing list keeps its v0.3.0 markup); pipeline not shown on the landing page (spec assumption: optional); no sticky header (keeps the AC-8 boxes simple); hand-drawn icons via a Liquid `case`.

**New dependencies**
| Dependency | Kind | Why | Covered by |
|---|---|---|---|
| `playwright` 1.65.2 (+ Chromium, WebKit, Firefox builds) | npm dev | 3E tests, screenshots, canvas diff | ADR 0009, 0011 |
| `axe-core` 4.14.1 | npm dev (already a transitive dependency via LHCI; now direct and pinned) | AC-2, AC-10 axe runs | ADR 0009 |
| System packages from `playwright install --with-deps` | CI apt | WebKit and Firefox libs on ubuntu-latest | ADR 0009 |

No new Ruby gems, no new GitHub Actions, no runtime dependencies.

## Alternatives considered
- **Tailwind or a CSS framework:** rejected. It needs a build step (NFR-7) and is far over the 30 KB CSS budget unless purged.
- **Client-side Mermaid with theme switching:** rejected again (ADR 0002). About 1 MB of JS breaks NFR-2.
- **Tabs pattern for the pipeline:** rejected. A roving tabindex means Tab does not reach each phase, which AC-10 tests literally.
- **Inline theme script with a CSP hash:** rejected. The spec forbids inline script (ADR 0007).
- **`@playwright/test` runner:** rejected. It would mean two runners (ADR 0009).
- **Screenshot diff via `pixelmatch`:** rejected. It is unneeded for a yes/no answer (ADR 0011).
- **Committed v0.3.0 text snapshot:** rejected. It trips `duplicates.test` (ADR 0012).

## Build order hints for planning
1. **Playwright harness first:** `browser.mjs`, the MIME types in `helpers.mjs`, `mobile.test` moved (one theme for now), CI install and cache. No visual change. Everything browser-based depends on it.
2. **Screenshots and before/after early** (C16, CI steps), so every later visual PR has evidence for AC-18. `key-pages.json` starts with 7 pages.
3. **Tokens + theme + CSP** (C1 token blocks with today's layout, C2, C3, C4 head, content.test replacements, `tokens`, `scripts`, `theme`, `a11y` tests). Later component CSS then relies on the tokens and both themes.
4. **Guard rails before components:** `copy.yml` skeleton plus `copy.test` (AC-21), `nojs.test` (AC-19), `network`, `motion`, and weight/budget tests, so each component ticket is held to them.
5. **Mermaid clean look + `slim_svg`** (AC-3, NFR-3). Independent of 3–4 except for the diagram CSS tokens.
6. **Components, each a thin slice with its own tests, in parallel after 3–4:** hero + built-by (AC-8/9); interactive pipeline (AC-10/11); agent cards + icons + `sync.test` probe (AC-12); walkthrough migration + index + run pages + timeline (AC-13–15; adds the 8th key page).
7. **Visual polish ticket** (dev-tool look across phase and agent pages, glow, grid, motion) once components exist, then the release ticket (README, CHANGELOG, walkthrough artefacts, NFR-8 timings).

## Risks and assumptions for planning
- ASSUMPTION: GitHub Pages serves `.js` as `application/javascript` (it does for static files), so `defer` classic scripts load under `script-src 'self'`.
- ASSUMPTION: `devices["iPhone 13"]` with its viewport overridden to 390×844 is "Playwright's iPhone device profile at 390×844" as the spec means it.
- ASSUMPTION: The `site-visual-design.yml` artefacts for not-yet-created items are added by later PRs, never listed with empty URLs ahead of time (ADR 0004 practice).
- Risk: `slim_svg` misses the 60 KB guard on a Mermaid upgrade. The build fails loudly. Fix by adding attribute rules, never by raising the budget past NFR-3.
- Risk: system-font text measured on the Linux runner overflows SVG nodes on other systems. Checked by AC-18 review on the WebKit images.
- Risk: the 3E suite goes over the NFR-8 budget. Mitigations are in Deployment. Measure on the harness ticket's PR.
- Risk: LHCI Performance drops because of the blocking `theme.js`. It is about 0.5 KB, same origin, and does no work beyond reading storage and setting one attribute. LHCI still gates.

## Open questions
1. AC-21(b) lists the allowed new text but not the **artefact labels** in this run's walkthrough data (e.g. "T-3 issue #41: Hero"). This design treats them as walkthrough data, like the pages-showcase labels, exempt from the copy-file rule because AC-15 requires them. ASSUMPTION: acceptable. Please confirm at G2.
2. `content.test` "AC-4: /pipeline/ has no script or inline event handlers" must lose its `<script` half, because AC-10 needs `pipeline.js` there. AC-22 names only the NFR-4 tests as replaceable. ASSUMPTION: this is the same NFR-4 replacement (covered by the new AC-4 checks), and the PR names it. Please confirm at G2.
