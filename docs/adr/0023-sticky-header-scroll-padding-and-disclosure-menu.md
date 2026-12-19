# 0023. Sticky header sized by a token, `scroll-padding-top` for anchors and focus, and a disclosure menu that only collapses when JS runs

Date: 2026-12-19 · Status: Proposed · Feature: site-polish · Amends: [0007](0007-first-party-js-and-csp-self.md) (adds the menu to `site.js`)

## Context
Site-polish AC-4 to AC-9: a brand plus six links in a bar that stays at the top, a marked active section, a menu button on phones, and the theme toggle in the bar. Constraints:
- AC-7 / NFR-4: with JS off, all six links show at every width and no menu button shows.
- AC-6: a disclosure button (`aria-expanded`, `aria-controls`, no `role="menu"`), Escape closes it and returns focus, no focus trap, controls ≥ 44×44 px.
- AC-9 / WCAG 2.2 SC 2.4.11: no sticky element covers an anchor target or a focused element, with smooth scrolling on or off.
- AC-4: header one row high with the menu closed, at phone and wide. CLS ≤ 0.1. Skip link still first and shown above the header.
- `hero.test` asserts "no sticky header" today. The spec (AC-20(1)) replaces that assertion.

## Decision
1. The header is full width and `position: sticky; top: 0`. Its bar has a fixed block size, the token `--header-h: 3.75rem` (44 px controls + 2 × `--space-2` padding). With JS off, the header sticks only at ≥ 56rem, where the six links fit on one row. Below that it stays static, so wrapped links never cover anything.
2. `html { scroll-padding-top: calc(var(--header-h) + var(--space-2)) }` wherever the header sticks. On `/pipeline/` below 64rem with JS on, `html.js[data-sticky-diagram]` adds the phone window height (`max(200px, 40svh)`). Browsers use `scroll-padding` both for fragment jumps and for scrolling a focused element into view, so one rule covers AC-9 (a) and (b).
3. Menu: a server-rendered `<button type="button" class="site-nav__toggle" data-js-only aria-expanded="false" aria-controls="site-nav-list">` (icon plus the visible label `copy.header.menu`) inside `<nav aria-label="Main">`, before `<ul id="site-nav-list">`. Below 56rem, CSS hides the list only when `html.js` is set and `[aria-expanded="false"]`. Open, the list drops below the bar as an absolutely placed panel, so the bar keeps its height. `site.js` flips `aria-expanded` on click (Enter/Space come free with `<button>`). Escape inside the nav closes it and focuses the button. The menu state is not stored.
4. The skip link becomes `position: fixed` with `z-index` above the header when focused.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **JS-enhanced disclosure, CSS hides only under `html.js` (chosen)** | JS-off shows every link (AC-7). Correct disclosure ARIA. About 300 B gzip. No layout shift, because `.js` is set before first paint | Needs JS to collapse, which is the intent |
| `<details>/<summary>` menu | Works with no JS | Collapsed with JS off, so the links are hidden (fails AC-7). `summary` is not a button for every screen reader. Escape is not built in |
| Popover API (`popovertarget`) | No JS, top layer, light dismiss | Hidden with JS off unless opened (fails AC-7). Popover semantics, not disclosure |
| Checkbox hack (`:checked ~ ul`) | No JS | Wrong semantics (a checkbox, not a button). No `aria-expanded`. Hard to make axe-clean |
| Fixed header with `body { padding-top }` | Familiar | Takes the header out of flow, so CLS and print problems. `sticky` does the job in flow |
| JS `scrollIntoView` offset on `hashchange`/`focusin` | Exact | Costs JS budget, needs JS (JS-off anchors would be covered), and races smooth scrolling |

## Consequences
- Easier: one CSS rule handles anchors and focus. The header has a known height for the pipeline window's `top`.
- Harder: `--header-h` must stay at or above the real bar height. `header.test` checks it on every key page (header height ≤ `--header-h` plus 1 px border). If a browser ignores `scroll-padding` when scrolling focus into view, the AC-9 Tab walk fails in that engine. The pre-costed fix is `scroll-margin-top` on `:focus-visible`, which is CSS only.
- `hero.test` "no sticky header" and the `mobile.test` "toggle beside the first nav line … header height ≤ nav + padding" assertions are replaced by `header.test` (spec AC-20(1)(2)).
- The breakpoint (56rem) is a design value, chosen where brand + six links + toggle fit on one row at 16 px. `header.test` asserts one row at 1440 and, with the menu closed, at 390.
