# 0008. Render Mermaid in the classic look with the system font, then slim the SVG and style it from site CSS

Date: 2026-12-17 · Status: Proposed · Feature: site-visual-design · Builds on: [0002](0002-mermaid-build-time-svg.md)

Amended by [0022](0022-pipeline-targets-from-readme-ids.md) (the generator checks the target ids and marks them `data-target` after slimming), site-polish.

## Context
At v0.3.0, `/pipeline/index.html` is 343 KB. Mermaid 12 (mermaid-cli 12.2.0, mermaid 12.4.1 in the lockfile) defaults to a look whose stylesheet inlines four `@font-face` rules for "Recursive Variable" (190 KB of `<style>`). Its SVG also carries an infinite `dash` animation rule and a `trebuchet ms` fallback rule. The spec wants 0 `@font-face`, the system font stack, theme colours that work in both themes, ≤ 100 KB per page, and no endless animation (AC-3, AC-7 b, NFR-3).

Measured while writing this ADR (README flowchart, local mmdc 12.2.0):

| Variant | SVG bytes | `@font-face` |
|---|---|---|
| v0.3.0 config (inlined in page) | 341,110 | 4 |
| `look: classic`, `theme: base`, system `fontFamily` | 152,555 | 0 |
| + `<style>` removed, numbers rounded to integers, `style=""` removed | 71,088 | 0 |

About 17 KB of what remains is rough.js path data for the two stadium shapes (`([You])`, `([Scribe closes …])`). The rest is mostly `font-style="normal"` / `font-weight="normal"` / `class="text-inner-tspan"` on 183 tspans, plus `data-*` attributes.

## Decision
1. Change `site/mermaid.json` to `{"securityLevel":"strict","look":"classic","theme":"base","htmlLabels":false,"flowchart":{"htmlLabels":false},"fontFamily":"<system sans stack>","themeVariables":{"fontSize":"16px","fontFamily":"<system sans stack>"}}`. Remove `handDrawnSeed`. It only applies to `look: handDrawn`, so with `classic` it does nothing. Removing it also changes the cache key, so the cache refreshes.
2. Add `SdlcSources.slim_svg(svg)` to the generator, run after `render_mermaid` and before caching. It is pure string work with no new gem:
   - drop every `<style>…</style>` element;
   - drop the attributes `font-style="normal"`, `font-weight="normal"`, `style=""`, `style=";"`, `data-points`, `data-look`, `data-id`, `data-edge`, `data-et`, `data-node`;
   - drop `class="text-inner-tspan"`;
   - drop `fill`/`stroke` attributes whose value is a colour literal (keep `none`, `transparent`, `url(#…)`);
   - round every decimal number in `d`, `points`, `transform`, `x`, `y`, `dy`, `width` and `height` to an integer (keep 1 dp in `viewBox` and the root `style` max-width);
   - fail the build if the result has no `<svg`, contains `@font-face`, or is over 60 KB.
3. Style the diagram from `site.css` with tokens only, under `.diagram svg`: text fill and font, node, cluster, edge, marker and edge-label colours (design.md, Visual system).

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Classic look + slimming + site CSS** (chosen) | 0 fonts; one SVG works in both themes; target about 50–60 KB, leaving room for page, CSS and JS under 100 KB | About 40 lines of Ruby that depend on Mermaid's output shape. A Mermaid upgrade can change it. The 60 KB guard and the content tests catch that |
| Classic look only, keep Mermaid's `<style>` | No post-processing | 152 KB, over budget; hard-coded colours; infinite animation rule stays |
| Two SVGs (dark and light themeVariables) | Exact Mermaid colours | Twice the weight; still over budget |
| Separate `pipeline.svg` file in `<img>` | HTML smaller | Still counts toward the page weight; `<img>` cannot use page CSS variables; pages-showcase AC-4 wants the SVG inline |
| SVGO as a dev dependency | Strong optimiser | A new dependency tree. It could rewrite ids that markers use. Simple string rules are enough here |
| Change README shapes (stadiums to rectangles) | Removes 17 KB | Changes plugin content; out of scope |

## Consequences
- Text is measured at build time with whatever `system-ui` resolves to on the CI runner (usually DejaVu Sans, which is wide), so on macOS or iOS labels sit loosely inside their boxes. The AC-18 visual review checks for clipping.
- Arrow markers keep their `id`s, because `marker-end="url(#…)"` points at them. The slimmer never touches `id`.
- `content.test` checks for the SVG (more than 2000 bytes, at least 5 shapes, text present) still pass. A new test checks 0 `@font-face`, the size, and that the computed `font-family` of the SVG `text` equals the `--font-sans` token.
- ADR 0002 stands: the SVG is still made at build time and inlined in `<figure class="diagram" role="img">`.
