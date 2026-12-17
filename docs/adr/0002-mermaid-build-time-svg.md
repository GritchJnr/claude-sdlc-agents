# 0002. Render the pipeline Mermaid diagram to inline SVG at build time

Date: 2026-12-16 · Status: Proposed · Feature: pages-showcase

Amended by [0007](0007-first-party-js-and-csp-self.md) (no-JS sentence) and [0008](0008-mermaid-clean-look-and-svg-slimming.md) (look, font, SVG post-processing), site-visual-design.

## Context
AC-4 wants the README's Mermaid flowchart shown as an SVG in the DOM, not raw text. AC-15 and NFR-2 want Lighthouse mobile Performance of at least 90 on every page. The client-side `mermaid` bundle is close to 1 MB of JS, and Lighthouse's throttled mobile run marks it down for blocking time. NFR-4 favours no third-party scripts.

## Decision
We will render the diagram at build time with `@mermaid-js/mermaid-cli` (`mmdc`). The generator plugin takes the first ```` ```mermaid ```` block from `README.md`, writes it to a temp file, runs `npx mmdc` from `site/`, and inlines the SVG into the pipeline page inside `<figure role="img" aria-label="…">`. It caches the result by a hash of the Mermaid source in `site/.jekyll-cache/`. The site ships with no JavaScript.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **mermaid-cli at build time** (chosen) | Zero runtime JS; SVG in the HTML (AC-4); best Performance score | Needs Node and headless Chromium in the build; slower first build |
| Client-side `mermaid.js` | No build tooling | Heavy JS puts Performance ≥ 90 at risk; a CDN script goes against NFR-4; SVG only appears after JS runs |
| Client-side, lazy-loaded on scroll | Smaller hit | AC-4's DOM check needs extra waiting; still a third-party script |
| Hand-drawn SVG checked in | No tooling | A hand copy that drifts from the README, against AC-11 and NFR-5 |

## Consequences
- Node and Puppeteer's Chromium are also needed for the AC-10 and AC-15 checks (ADR 0003), so one Node toolchain serves all three.
- A local `jekyll build` needs `npm ci` in `site/` first. `site/README.md` documents it.
- If `mmdc` fails, the build fails. There is no silent fallback to raw text.
- Text alternative (NFR-1): the figure's `aria-label`, plus the phase and gate tables printed under it.
