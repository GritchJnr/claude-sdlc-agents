# Spec: Site polish (home tiles, pipeline pan window, nav bar)

Status: Draft · Epic: #TBD (being created) · Run: `claude-sdlc-agents--site-polish` · Builds on: [site-visual-design spec](../site-visual-design/spec.md) (epic #34, v0.4.0), cited below as **SVD AC-n** / **SVD NFR-n**

## Problem
The showcase site has its visual system (epic #34), but three places still look unfinished. On the home page the phases and agents are plain bulleted links. On `/pipeline/` the diagram sits below the steps, so a reader cannot see where a phase sits in the flow. The top nav is a plain row of six links. The owner links the site from their CV, so these screens should look as polished as the rest. Every check that passes today must keep passing: the owner said "ideally nothing gets worse".

## Users
| User | Goal |
|---|---|
| CV reader (recruiter, employer) | Scan the phases and agents at a glance, see where each phase and gate sits in the pipeline, and move around the site easily on a phone or desktop. |
| Reader who uses a keyboard, a screen reader or reduced motion, or has JS off | Get the same content and control as everyone else, with no traps and no forced motion. |
| Repo owner | Get the polish with no new maintenance steps, no hand-copied content, and every existing CI gate still green. |

## Scope
**In:**
- Home page (`/`): the "The phases" and "The agents" lists become compact tiles.
- `/pipeline/`: a pan-and-zoom window on the build-time Mermaid diagram, beside the interactive steps on wide screens and stacked above them (sticky) on phones. Selecting a step, or a row of the Gates table, pans and zooms the diagram to that phase or gate and highlights it.
- The site header on every page: a brand on the left, a sticky bar, a clearly marked active section, a menu button on narrow screens, and the theme toggle in the bar.
- Updating existing tests where this spec replaces an assertion. Each replacement is named (AC-20).

**Out:**
- Content changes. All existing text stays word for word (SVD AC-21). New text is limited to short UI labels (AC-21).
- Other pages, except for the shared header.
- Changing the diagram's source or its content. It is still the README flowchart, rendered at build time (ADR 0002, ADR 0008).
- Deep links into a pipeline state (for example `/pipeline/#g3` opening at G3).
- New screenshot states or new key pages (SVD AC-16 stays at 48 images).
- Run statistics, new pages, new runtime dependencies, third-party scripts.

## User stories
- **US-1** As a CV reader, I want the home page phases and agents shown as compact tiles, so that I can take them in at a glance and open one. → AC-1, AC-2, AC-3
- **US-2** As a CV reader, I want a header that stays in reach, shows where I am, and works on my phone, so that I can move around the site easily. → AC-4, AC-5, AC-6, AC-7, AC-8, AC-9
- **US-3** As a CV reader, I want to see the pipeline diagram next to the phase steps, and have it move to the phase or gate I pick, so that I can see where each one sits in the flow. → AC-10 to AC-15
- **US-4** As a reader with JS off, reduced motion, a keyboard or a screen reader, I want the new header and pipeline window to work fully for me. → AC-7, AC-9, AC-16, AC-17, AC-18, AC-19
- **US-5** As the owner, I want every existing check to stay green and as strict, and the visual change reviewed at the gate, so that nothing gets worse. → AC-20 to AC-24

## Acceptance criteria
Terms are as in the SVD spec: "every page" means every HTML page in `_site`; "both themes" means dark and light; **3E** means the check runs in Playwright on Chromium, WebKit (iPhone profile, 390×844) and Firefox. "Phone" means a 390×844 viewport, and "wide" means 1440×900. "Test" means a check in `npm test` in the `site` workflow, so it gates every PR.

**Targets.** A pipeline **target** is one of the 8 phases in the README phase table (0 Setup to 7 Sign-off) or one of the 5 gates in the README Gates table (G1 to G5). That gives 13 targets. Each target has one **region** in the diagram: the phase's subgraph or node, or the gate's node. Phases 4 and 5 are nodes inside the "Per ticket" subgraph. G4 is one node, even though phases 5 and 6 both list G4.

### Home page tiles
| ID | Criterion | Check by |
|---|---|---|
| AC-1 | **Phase tiles.** Under "The phases", the landing page shows one tile per README phase row, in README order, inside an ordered list. Each tile shows the phase number, the phase name, and a gate chip with the README Gate cell value (the same value the pipeline component shows). Each tile holds exactly one link, to its phase page, and a click anywhere on the tile follows it. The link text still contains "Phase N: Name", word for word. | test: HTML parse (count = README rows, order, hrefs, chip text = README cell, link text); 3E: Playwright click at a tile's corner opens the phase page |
| AC-2 | **Agent tiles.** Under "The agents", the landing page shows one tile per `agents/*.md` file (count = agent page count). Each tile shows the decorative agent icon (same source as the `/agents/` cards: inline SVG, `aria-hidden="true"`), the agent name, and a model badge with the model string from `config/sdlc.json`. Each tile holds exactly one link, to the agent page, and a click anywhere on it follows the link. The text "`<name>` (model `<model>`)" is kept, word for word. A new `agents/<x>.md` gets a tile with no edit under `site/`. ASSUMPTION: tiles show no summary and no escalation badge; those stay on the `/agents/` cards. | test: HTML parse; `sync.test` probe agent also gets a landing tile; existing `content.test` "landing links to every agent page, link text shows name and model" unchanged |
| AC-3 | **Tile layout.** ASSUMPTION (confirm at G1): at wide, the phase tiles sit in at most 2 rows and the agent tiles in 1 or 2 rows. On a phone, the phase tiles sit in at least 2 columns, there is no horizontal scroll, and text is ≥ 16px. In both themes, the tile border and the focused link's outline are ≥ 3:1 against the page background. Hover changes colour properties only (SVD AC-7). Tiles are visibly smaller than the `/agents/` cards (each tile's height < the smallest card height at the same width). | 3E: Playwright tile positions at both viewports; contrast pairs as in `a11y.test` for cards; `mobile.test` unchanged |

### Header and navigation
| ID | Criterion | Check by |
|---|---|---|
| AC-4 | **Brand and sticky bar.** On every page, the header bar shows a brand at the left that links to `/` and has an accessible name containing "Claude SDLC Agents". The six nav links, including "Home", follow it on the right (brand beside Home: owner, 2026-12-19). The header stays at the top of the viewport while the page scrolls: after scrolling 2000px (or to the bottom, if the page is shorter), the header's top is 0 and it is fully visible. With the menu closed, the header is one row high at phone and wide. The skip link is still the first focusable element and shows above the sticky header when focused. Sticking the header causes no layout shift: Lighthouse CLS ≤ 0.1 on `/` and `/pipeline/`. | 3E: Playwright scroll and `getBoundingClientRect` on every key page, both viewports; skip-link focus test; pipeline: CLS read from the `lighthouse-reports` artifact |
| AC-5 | **Active section.** The built HTML marks the nav link of the current section on every page, so it works with JS off. The link to the current page has `aria-current="page"`. On a page below a section, the section link has `aria-current="true"`. Exactly one nav link is marked, except on the 404 page (none). The mark shows by more than colour (for example an underline or bar), and it is ≥ 3:1 against the header in both themes. Section map: `/` → Home; `/pipeline/` → Pipeline; `/phases/` and below → Phases; `/agents/` and below → Agents; `/walkthrough/` and below → Walkthrough; `/quick-start/` → Quick start; doc pages (`/docs/…`, run docs and ADRs) → Walkthrough, because each links back to the walkthrough (SVD AC-29) (decided: owner, 2026-12-19). | test: HTML parse of every built page against the map; Chromium: computed style differs from unmarked links in a non-colour property; contrast pair per theme |
| AC-6 | **Mobile menu, JS on.** On a phone, the nav links are hidden behind one menu button. The button has an accessible name (label from `copy.yml`), `aria-expanded` that matches the state, and `aria-controls` pointing at the link list. It is a disclosure button, with no `role="menu"`. Click, Enter or Space opens and closes it. When it is open, the six links are visible in DOM order and Tab moves through them and then on out of the header, so there is no focus trap. Escape closes it and returns focus to the button. The open menu adds no horizontal scroll at 400px. At wide, there is no menu button and all six links are visible. The button and the theme toggle are each ≥ 44×44 px. | 3E: Playwright keyboard and click at both viewports; `aria-expanded` per state; focus after Escape; `scrollWidth ≤ 400` with the menu open; axe (all rules) with the menu open, Chromium, both themes |
| AC-7 | **Mobile menu, JS off.** With JS off, at every width, no menu button is shown and all six nav links are visible and reachable. At 400px they may wrap, with no horizontal scroll. | 3E: Playwright `javaScriptEnabled: false` at 390 and 1440 |
| AC-8 | **Theme toggle in the bar.** The theme toggle sits in the header bar at every width and stays visible when the menu is closed. ASSUMPTION: it sits outside the collapsible list. It keeps every SVD AC-5 and AC-25 behaviour. With JS off, it is not shown (SVD AC-5f). | 3E: existing `theme.test` unchanged; Playwright: toggle visible with the menu closed at phone and wide |
| AC-9 | **Anchors and focus are not covered.** No sticky element (the header, or the pipeline window on phones) covers what a reader jumps or tabs to. (a) After following any in-page link (`#main` from the skip link, and every `href="#…"` on every page), the target's top edge is below the bottom of every sticky element. (b) While tabbing through every focusable element on the key pages, the focused element is never fully covered by a sticky element (WCAG 2.2 SC 2.4.11). This holds with smooth scrolling on and off. | 3E: Playwright per page, both viewports: jump to each anchor, compare rects; Tab walk on the key pages, compare rects |

### Pipeline page
| ID | Criterion | Check by |
|---|---|---|
| AC-10 | **Wide layout.** With JS on, at wide, the diagram window and the step list sit side by side: their horizontal extents do not overlap, and both start in the first viewport below the header. The diagram window stays fully visible below the header while the steps scroll. | 3E: Playwright rects at 1440×900 at the top and after scrolling to the last step |
| AC-11 | **Phone layout.** With JS on, on a phone, the diagram window sits above the steps, full width, and sticks below the header while the steps and the Gates table scroll. Its height is ≥ 200px and ≤ 40% of the viewport height, so the steps stay readable beneath it (decided: owner, 2026-12-19). | 3E: Playwright rects at 390×844 at the top, mid-steps and at the Gates table |
| AC-12 | **Pan and zoom.** Inside the window a reader can: drag with a mouse or one finger to pan; pinch with two fingers to zoom; and use three buttons, zoom in (+), zoom out (−) and reset (show the whole diagram). Each button has an accessible name from `copy.yml`. On load, the window shows the whole diagram (fit view). Zoom ranges from the fit view up to a design-set maximum (ASSUMPTION: 4× fit). The diagram cannot be panned wholly out of the window. Reset returns to the fit view. If the window can take focus, it has a role and an accessible name, and the arrow keys pan it only while it has focus. | test 3E: Playwright mouse drag changes the view; buttons change the scale within the limits; reset = fit; Chromium/WebKit: synthesised two-pointer touch events zoom; manual: drag and pinch on a real phone on the deployed site at G5 |
| AC-13 | **Step pans the diagram.** Selecting a step by click, or by Tab and Enter/Space, still does everything SVD AC-10 requires (the panel shows the README skill, agents and gate, and one step is selected). It also pans and zooms the window so the phase's region is fully inside the window, centred within 10% of the window's size, and fills at least 50% of the window's width or height (unless the maximum zoom stops it). It also highlights that phase's region (AC-15). The window is in the viewport when this happens (AC-10, AC-11). On load, the window shows the whole pipeline (fit view) with no highlight, and phase 0's panel opens as today without panning the window (decided: owner, 2026-12-19). | test 3E: for each of the 8 phases, keyboard and click; region rect vs window rect; existing SVD AC-10 assertions unchanged |
| AC-14 | **Gate row pans the diagram.** With JS on, each of the 5 Gates table rows has one control (JS-only, so absent with JS off) that pans and zooms to that gate's region by the same rule as AC-13 and highlights it. The control exposes its selected state (`aria-pressed` or `aria-current`). The table's text stays equal to the README Gates table, cell for cell (existing `content.test` AC-4). | test 3E: per gate, keyboard and click; rects; selected state; `content.test` unchanged |
| AC-15 | **Highlight.** At most one region is highlighted at a time, across steps and gates: selecting a new target moves the highlight, and reset clears it. The highlight is visible by more than colour (for example a thicker or added outline). Its outline is ≥ 3:1 against the diagram background in both themes, and it uses token colours only, so the existing `fonts.test` SVG rules (no `<style>`, no colour literals) still pass. | test: Chromium per theme, contrast of computed stroke vs background; count of highlighted regions = 1 after each selection and 0 after reset |
| AC-16 | **Every target can be located, and a missing one fails loudly.** Each of the 13 targets maps to exactly one region in the built diagram SVG. The mapping comes from the README sources at build time, not from hand-kept coordinates or a hand-copied list. If the README diagram changes so that a phase or gate cannot be located, the build or a test fails and names the missing target. The mechanism is left to design. | test: HTML parse of `/pipeline/`: 13 targets, each resolves to one element; temp-copy probe with a renamed gate node fails, naming it (as `sync.test` does) |
| AC-17 | **JS off.** With JS disabled, `/pipeline/` shows the whole diagram at once, scaled to the content width as today (its box is inside `<main>` and its height > 0). It shows no pan or zoom controls, no gate-row controls, and no sticky diagram. All 8 step panels and the Gates table show in full. SVD AC-11 and AC-19 still pass unchanged. | 3E: Playwright `javaScriptEnabled: false` at both viewports; existing `nojs.test` and pipeline JS-off tests |
| AC-18 | **Motion.** With `prefers-reduced-motion: reduce`, every pan, zoom and highlight change (from steps, gate rows, buttons and reset) jumps with no animation (SVD AC-7a: opacity-only or ≤ 1 ms). Without the preference, a pan or zoom animation lasts ≤ 400 ms (ASSUMPTION) and never loops. Opening the menu follows the same rules. The `motion.test` interaction list gains the menu, a step pan, a gate pan and reset. | test 3E: `motion.test` extended; `getAnimations()` after each interaction |
| AC-19 | **Keyboard, focus and scroll.** Every new control (menu button, zoom buttons, reset, gate-row controls) works by keyboard and shows the SVD focus indicator (≥ 3:1, both themes). Tab and Shift+Tab move into and out of the diagram window in DOM order: no focus trap. The step list keeps its Up/Down/Home/End keys. The window does not trap page scrolling. At wide, a plain mouse wheel over the window scrolls the page, and Ctrl+wheel (or the buttons) zooms (decided: owner, 2026-12-19). On a phone, a drag that starts outside the window scrolls the page. axe-core (all rules) reports 0 violations on `/pipeline/` with JS on, in both themes, after a step and a gate selection. | 3E: Playwright Tab walk through the window and out the other side; wheel event over the window changes `scrollY`; Chromium: axe all rules per theme |

### Guard rails
| ID | Criterion | Check by |
|---|---|---|
| AC-20 | **Existing tests stay as strict.** Every existing `site/test/*.test.mjs` still runs and passes. No assertion is removed or loosened, except those this spec replaces, and each replacement is at least as strict for what it still covers: (1) `hero.test` "no sticky header" is replaced by AC-4 and AC-9. (2) `mobile.test` "the theme toggle sits beside the first nav line at 390x844 … header height ≤ nav + padding" is replaced by AC-4 (one row, menu closed), AC-6 (44 px targets) and AC-8. (3) In `pipeline.test`, "the component comes before the Mermaid figure" and "the two-column layout is limited to `.pipeline[data-enhanced]` at 64rem" may be replaced only if the design changes the DOM order or the layout rule. The replacement must check the new order or rule and keep the JS-off single-column fallback. Each change is named in its PR description. | manual at G4: reviewer diffs `site/test/` against `main` |
| AC-21 | **Copy is preserved, and new copy is limited.** SVD AC-21 holds as written. Every v0.3.0 sentence still appears on its page, including the landing "Phase N: Name" and "`<name>` (model `<model>`)" texts inside the tiles. The only new visible text is UI labels of ≤ 4 words each (menu button, zoom in, zoom out, reset, gate-row control labels, and the brand if its text is not already site text), all in `_data/copy.yml`. The gate chips show README data. | test: existing `copy.test` unchanged and green; manual at G1/G4: read the new `copy.yml` keys |
| AC-22 | **Every-page guards cover the new header.** The SVD every-page checks (AC-2 contrast, AC-4 scripts and CSP, AC-6 400px and 16px, AC-7 motion, AC-19 JS-off parity, AC-20 no dependencies, and SVD AC-30 for doc pages) pass on every page with the new header, in both themes, with the menu closed. AC-2 contrast and AC-19 parity also run once with the menu open on a phone (key pages). | test: existing every-page tests; added menu-open pass |
| AC-23 | **Lighthouse does not drop.** The LHCI step stays green: mobile Performance and Accessibility ≥ 0.9 on every page in the LHCI set, with the AC-23 page-count check unchanged. Also, the Accessibility score of `/`, `/pipeline/` and `/agents/` is not lower than the last `main` run's score before this run's first PR. | pipeline: LHCI step and count step green; manual at G4 and G5: compare those three scores in the `lighthouse-reports` artifact with the baseline `main` run |
| AC-24 | **Visual review at the gate.** SVD AC-18 applies to every ticket PR that touches `site/assets/`, `site/_layouts/` or `site/_includes/`, and at G5. Its checklist gains: (6) the sticky header covers no heading or text on any screenshot; (7) home tiles line up, with no clipped text, at both widths; (8) on `/pipeline/` the diagram window shows beside the steps (wide) or above them (phone). The owner also opens the menu, pans and pinches on a real phone on the deployed site at G5. | manual: checklist in the PR review (G4) and in `signoff.md` (G5) |

## Non-functional requirements
SVD NFR-1 to NFR-8 still apply unchanged. The rows below restate the ones this work could break and add the no-regression guarantees.

| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | No regression in CI | Every job and step of `.github/workflows/site.yml` is green on each PR and on `main`: build, `npm test` (3E), screenshots and contact sheet, lychee (0 broken links, fragments included), LHCI and its count check, and the guard that the build touches nothing outside `site/`. |
| NFR-2 | JS budget (SVD NFR-2) | Total first-party JS on any page, including the new menu and pan/zoom code, ≤ 10 KB uncompressed and ≤ 4 KB gzip (`scripts.test`). Hand-written, unminified, no `innerHTML`, no package imports, no inline scripts. CSP stays `script-src 'self'` (SVD AC-4). |
| NFR-3 | Page weight (SVD NFR-3) | All CSS ≤ 30 KB (20.6 KB today). `/`, `/pipeline/` and every other non-doc page ≤ 102,400 B in total; doc pages ≤ 204,800 B (`fonts.test`). |
| NFR-4 | Works without JS | With JS off, every page shows the same links and text in `<main>` as with JS on (SVD AC-19), all nav links are visible (AC-7), and `/pipeline/` shows the whole static diagram, all steps and the Gates table (AC-17). JS-only controls are marked `data-js-only` and hidden with JS off. |
| NFR-5 | Accessibility (SVD NFR-1) | Lighthouse Accessibility ≥ 0.9 on every LHCI page, with no drop on `/`, `/pipeline/`, `/agents/` (AC-23). axe-core 0 violations (`color-contrast` on every page in both themes; all rules on `/pipeline/` and with the menu open). Keyboard-operable with no focus trap (AC-6, AC-19). Focus is not obscured (AC-9). |
| NFR-6 | Motion (SVD AC-7) | Reduced motion means no animated pan, zoom, highlight or menu (AC-18). No animation loops or runs over 5 s. |
| NFR-7 | Performance (SVD NFR-3) | Lighthouse Performance ≥ 0.9 on every LHCI page. CLS ≤ 0.1 on `/` and `/pipeline/` (AC-4). |
| NFR-8 | CI time (SVD NFR-8) | The whole `site` `build` job on a PR stays within the 11m11s working budget (7m54s to 8m50s at T-15), measured from the job log and recorded in `site/README.md` "CI time". |
| NFR-9 | Browser support (SVD NFR-5) | Latest two versions of Chrome, Edge, Firefox and Safari (macOS, iOS). Baseline "widely available" CSS and JS only (for example `position: sticky`, Pointer Events). In older browsers the content stays readable. |
| NFR-10 | Maintainability (SVD NFR-7) | No build step for CSS or JS. Colours only through the tokens (`tokens.test`). New text only in `copy.yml`. Nothing hand-copied from the README: tiles, steps, gates and diagram targets all come from the existing generated data. |
| NFR-11 | Privacy and isolation | No change to SVD NFR-4 (0 cookies, 1 `localStorage` key) or NFR-6. The menu and the pan state are not stored. |

## Decisions (owner, 2026-12-19)
- The brand sits beside the "Home" link, so the nav keeps all six links and `content.test` "six top-level routes" stays unchanged (AC-4).
- A plain mouse wheel over the diagram window scrolls the page; Ctrl+wheel zooms (AC-19).
- On load the window shows the whole pipeline, with no highlight (AC-13).
- Selecting a step highlights its phase region (AC-13, AC-15).
- Doc pages (`/docs/…`) mark Walkthrough as the active section (AC-5).
- The phone diagram window is ≥ 200px and ≤ 40% of the viewport height (AC-11).

## Assumptions
- ASSUMPTION: tile layout limits in AC-3, the 4× zoom limit in AC-12 and the 400 ms pan in AC-18 are starting values for G1 to confirm or change.
- ASSUMPTION: agent tiles carry no summary and no escalation badge (AC-2).
- ASSUMPTION: the theme toggle stays visible outside the collapsed menu (AC-8).
- ASSUMPTION: no new screenshot states. The menu-open view and pan behaviour are checked by tests and by the owner on the deployed site (AC-24).

## Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Pan/zoom JS hides diagram content or controls with JS off | Breaks SVD AC-11/AC-19 | AC-17: static diagram, no controls, not sticky with JS off; `nojs.test` |
| Sticky header (and sticky diagram on phones) covers anchor targets or focused elements | Hidden headings; WCAG 2.4.11 failure | AC-9 tests every in-page anchor and a Tab walk at both viewports |
| Diagram window captures wheel or touch scrolling | Reader stuck on the page | AC-19 scroll rule; AC-11 caps the phone window height |
| Mermaid output changes (version or README edit), so phases or gates cannot be found | Pans go nowhere without anyone noticing | AC-16: build or test fails and names the target |
| JS budget (4 KB gzip) is too tight for menu and pan/zoom | Fails `scripts.test` | NFR-2 is a hard limit; design sizes the code first, and it loads only on `/pipeline/` |
| Mobile menu ARIA done wrong (for example `role="menu"`, no `aria-expanded`) | Screen reader confusion | AC-6, axe all rules with the menu open |
| Sticky header adds layout shift or paint cost | Lighthouse Performance drops | AC-4 CLS ≤ 0.1; AC-23 |
| Existing tests are loosened to fit the new header | Silent regression | AC-20 names the only replacements allowed; reviewer diffs `site/test/` |
| Extra 3E tests push CI time up | Over NFR-8 | NFR-8 measured on each UI ticket PR |
| Tiles change the home page text | `copy.test` AC-21(a) fails | AC-1/AC-2 keep the v0.3.0 link texts word for word |

## Open questions
none. Round 3 answers (owner, 2026-12-19) are recorded under Decisions.
