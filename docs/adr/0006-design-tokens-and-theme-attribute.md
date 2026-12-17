# 0006. Dark-first design tokens with a `data-theme` override and an OS-preference fallback

Date: 2026-12-17 · Status: Proposed · Feature: site-visual-design

## Context
The redesign needs a dark-first look with a light theme (spec AC-1, AC-2, AC-5, NFR-7). Colours must change in one place, and outside the token blocks the CSS may hold no colour literals (AC-1). With JS off the site must still follow the OS preference (AC-5 a, b, f). With JS on, a stored choice must win over the OS preference (AC-5 d, AC-25). Tests must be able to read the current theme from `<html data-theme>`. NFR-5 allows only CSS that is Baseline "widely available", and there is no CSS build step (NFR-7).

## Decision
We will keep one stylesheet, `site/assets/css/site.css`, and open it with three token blocks:
1. `:root { … }`: every token (colour, font, size, space, radius) with the **dark** colour values. Dark is the default, so "no preference" renders dark.
2. `@media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) { …light colours… } }`: the JS-off and nothing-stored path.
3. `:root[data-theme="light"] { …light colours… }`: the explicit choice.

Blocks 2 and 3 redefine colour tokens only, and their declarations are identical. A test checks that they match. Every other rule uses `var(--…)`.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Three token blocks, attribute + media fallback** (chosen) | Plain CSS that every target browser supports; JS-off follows the OS; `data-theme` is easy to test | The light values appear twice (blocks 2 and 3). A test keeps them equal |
| `light-dark()` with `color-scheme` switching | Each token is written once | Only reached Baseline "widely available" around Nov 2026, which is right at the NFR-5 line; in older browsers every colour token becomes invalid; harder for the AC-1 parser |
| Two stylesheets (`dark.css`, `light.css`) swapped by JS | Clear split | Breaks JS-off OS switching; an extra request; risks a flash |
| Class on `<body>` | Common pattern | `<body>` does not exist yet when `theme.js` runs in `<head>` (AC-25) |

## Consequences
- `theme.js` (ADR 0007) always sets `data-theme` when JS runs, so block 2 only matters with JS off.
- `color-scheme: dark` sits in block 1 and `color-scheme: light` in blocks 2 and 3, so scrollbars and form controls match the theme.
- The AC-1 test has to recognise exactly these three selectors as token blocks. Any other `:root` rule fails the test.
- To change a colour you edit block 1 (dark) or blocks 2 and 3 (light). `site/README.md` says this.
