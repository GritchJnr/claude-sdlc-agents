# 0021. Pan and zoom the pipeline diagram by rewriting the SVG `viewBox`, in a window laid out by CSS from the first frame

Date: 2026-12-19 · Status: Proposed · Feature: site-polish · Amends: [0007](0007-first-party-js-and-csp-self.md) (adds pan/zoom to `pipeline.js`; budget unchanged)

## Context
The site-polish spec (AC-10 to AC-19) puts the build-time Mermaid diagram in a window beside the pipeline steps (wide) or stuck above them (phone). A reader can drag, pinch, use +/−/reset and Ctrl+wheel, and picking a step or a gate pans and zooms to it. Constraints:
- NFR-2: all first-party JS on a page ≤ 10,240 B raw and ≤ 4,096 B gzip, hand-written, no packages. `/pipeline/` already ships 3,381 B raw / 1,650 B gzip (`theme.js` 512/348, `site.js` 1,128/558, `pipeline.js` 1,741/744).
- NFR-7 and AC-4: CLS ≤ 0.1 on `/pipeline/`. NFR-3: the page ≤ 102,400 B (about 83 KB today).
- AC-17: with JS off the diagram shows whole and static, as today. AC-18: reduced motion means no animated pan.
- The diagram is tall and narrow: `viewBox="4 4 772.6 3060.7"`. Text must stay sharp at 4× and more on WebKit.

## Decision
Pan and zoom by rewriting the inline SVG's `viewBox` from `pipeline.js`. The SVG is sized `width: 100%; height: 100%` inside a fixed-size window whose layout comes from CSS on `html.js`, which `theme.js` sets before first paint. So the default `preserveAspectRatio` already shows the fit view before any script runs. Animate a pan with `requestAnimationFrame` over 300 ms, or set it at once when `prefers-reduced-motion: reduce` matches. Use no third-party library and no CSS transform. Keep today's DOM order: steps, then the diagram window, then the Gates heading and table. At wide, the steps are on the left and the window on the right (decided: owner, 2026-12-19). Only on JS-on phones, CSS `order` lifts the sticky window above the steps.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **`viewBox` rewrite (chosen)** | Vector-sharp at any zoom on every engine. Fit view is plain CSS, so no layout shift and nothing to compute on load. Pan and zoom maths in SVG user units, where `getScreenCTM()` maps regions directly. About 1.1 KB gzip | Not a CSS animation, so `getAnimations()` cannot see it. The motion tests read the `viewBox` over time instead. The SVG redraws on every frame (fine for about 300 elements) |
| CSS `transform: translate() scale()` on the `<svg>` | A CSS transition comes free, and the global reduce block already shortens it | WebKit can raster a transformed inline SVG and blur it at 4× and more. JS has to size the SVG to its natural pixel width on load, so the fit view moves after load (CLS risk). Region maths has to undo the transform |
| Library (svg-pan-zoom, panzoom) | Ready-made pinch and inertia | NFR-2: a package, minified, about 9 to 30 KB. Not hand-written |
| Native scroll container (`overflow: auto`) plus CSS `zoom` | Pans with no JS | A scrolling box traps wheel and touch scrolling (AC-19). No pinch. `zoom` re-lays out the page |

DOM order, given steps left and diagram right at wide and the diagram above the steps on phones (AC-11):

| Option | Pros | Cons |
|---|---|---|
| **Steps, window, Gates in the DOM; CSS `order: -1` on the window only on JS-on phones (chosen)** | DOM order = visual order at wide and with JS off (today's order, so `pipeline.test` "component before figure" stays). The figure's label "the gates are listed in the table below" stays true in reading order | On JS-on phones the window shows above the steps but is reached by Tab after them. Argued acceptable below |
| Window first in the DOM, placed in column 2 at wide | DOM = visual on phones | At wide, Tab and screen readers go right column first, then left. That is the mismatch at the width most readers use, and with JS off the diagram would move above the steps |
| Two copies of the window (one per breakpoint) | No mismatch | Duplicate content and ids, double SVG weight (NFR-3), breaks AC-19 parity |

**Why the phone mismatch meets WCAG 1.3.2, 2.4.3 and AC-19.**
- 1.3.2 Meaningful Sequence: the reading order is steps, then the diagram (a `role="img"` summary of the same pipeline, whose label points to the table "below"), then the gates. That is a correct reading sequence, and the same as JS-off and today. Moving a sticky, supplementary figure up the screen does not change what the content means.
- 2.4.3 Focus Order: the order is select a step → adjust the view (zoom buttons, focusable figure) → pick a gate. It follows the task, so meaning and operability are kept. The window is sticky right below the header, so when Tab reaches its controls they are already on screen. Nothing jumps, and AC-9 (b) checks that nothing is covered.
- AC-19: Tab and Shift+Tab enter and leave the window in DOM order: last step focusable → `+`, `−`, reset → figure → first gate button, and back. There is no trap.
- The `order` rule is scoped to `@media (max-width: 63.99rem)` under `html.js`. It is the only place where visual and DOM order differ.

## Contract
- **Markup (server, `pipeline.html`):** `<div class="pipeline-layout">` holds, in order, the C8 `ol.pipeline`, then `<div class="diagram-window">`, then the `h2` Gates and the table. The window holds the controls `<div class="diagram-controls" data-js-only role="group" aria-label="{{copy.diagram.controls}}">` with three `<button type="button" data-zoom="in|out|reset">`, each an SVG icon plus a `.visually-hidden` label from `copy.yml`, then the existing `figure.diagram[role=img][aria-label]`.
- **CSS:** every window rule is scoped to `html.js`, so JS-off renders today's single column: the diagram scrolls sideways at `min-width: 40rem` and nothing sticks.
  - Phone (< 64rem): `.pipeline-layout` is a flex column. The window has `order: -1; position: sticky; top: var(--header-h); height: 40svh; min-height: 200px`, so it sticks while the steps, the Gates heading and the table scroll.
  - Wide (≥ 64rem): a grid with `grid-template-columns: minmax(22rem, 28rem) minmax(0, 1fr)` and `grid-template-rows: auto auto 1fr`. The `ol`, `h2` and table sit in column 1, rows 1 to 3. The window takes `grid-column: 2; grid-row: 1 / -1; align-self: start; position: sticky; top: calc(var(--header-h) + var(--space-4)); height: min(calc(100svh - var(--header-h) - 2 * var(--space-4)), 52rem)`. The `1fr` last row takes any extra height that the spanning window needs, so no gap opens between the steps and the Gates heading.
  - In the window: `svg { width: 100%; height: 100%; min-width: 0 }`.
- **JS state:** `V0` is the original `viewBox`. `fit` is `V0` grown to the window's aspect ratio and centred, which looks the same as the CSS fit. `vb` is the current box. Zoom `z = fit.w / vb.w`, from 1 (fit) to `zMax = max(4, 1.5 / (W / fit.w))`. That means 4× fit, or a scale of 1.5 screen px per SVG unit if that is larger. Clamp: the centre of `vb` stays inside `V0`, so the diagram can never leave the window wholly.
- **Input:** Pointer Events on the figure (`touch-action: none` only on `[data-enhanced]`). One pointer pans. Two pointers zoom about their midpoint. `wheel` (`passive: false`) zooms about the pointer only when `ctrlKey` is set, and otherwise is left alone so the page scrolls. JS gives the figure `tabindex="0"`, and the arrow keys pan by 10% of the window only while it has focus. The buttons zoom by ×1.5 or ÷1.5 about the centre, and reset goes back to `fit`.
- **Go to a target:** take the region's `getBoundingClientRect()` corners into user space with `svg.getScreenCTM().inverse()`, pad by 15%, grow to the window's aspect ratio, clamp to `zMax`, and centre on the region. This meets AC-13 (fully inside, centred within 10%, ≥ 50% of one dimension unless `zMax` stops it).
- **Motion:** 300 ms ease-out tween of the four `viewBox` numbers. Reduced motion sets the end value in the same task. A new pan cancels the running tween. Dragging and pinching never tween.
- **Resize:** a `ResizeObserver` on the window recomputes `fit`. It then refits, or re-centres the selected target.
- **Budget:** `pipeline.js` ≤ 6,000 B raw and ≤ 2,300 B gzip. With `site.js` at ≤ 2,000 B / 900 B (the menu, ADR 0023) the page stays ≤ 8.6 KB raw and ≤ 3.6 KB gzip, under NFR-2.

## Consequences
- Easier: no layout shift. The JS-off and JS-failed views both show the whole diagram. Text stays sharp. Nothing to install.
- Harder: `motion.test` cannot use `getAnimations()` for pans. It samples `viewBox` instead: with reduce, the value right after the click equals the final value; without it, the value stops changing within 400 ms. A JS error leaves the window as a static fit view, with inert controls that are still shown (`data-js-only` only hides them with JS off).
- `pipeline.test` "the component comes before the Mermaid figure" stays as it is: the DOM order is unchanged. Only the layout-rule half of "NFR-2: pipeline.js has no innerHTML and the CSS limits the two-column layout to [data-enhanced]" is replaced (spec AC-20(3)), because the layout rule changed. The new check: the grid, sticky and `order` rules sit only under `html.js` (grid at ≥ 64rem, `order` below it), plus a browser check of the JS-off single column. The innerHTML half stays.
- Maximum zoom `max(4× fit, 1.5 px per unit)` (decided: owner, 2026-12-19).
- The C8 sticky side panel at ≥ 64rem goes away: panels open inline under their step in the left column.
- Follow-up: none. Deep links to a pipeline state stay out of scope.
