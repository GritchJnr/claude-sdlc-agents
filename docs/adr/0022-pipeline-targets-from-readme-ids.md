# 0022. Locate the 13 pipeline targets at build time from the README Mermaid ids, mark them `data-target`, and fail the build by name

Date: 2026-12-19 · Status: Proposed · Feature: site-polish · Amends: [0008](0008-mermaid-clean-look-and-svg-slimming.md) (the generator now also marks the SVG)

## Context
Spec AC-16: each of the 8 phases (README phase table) and 5 gates (README Gates table) maps to exactly one region in the built diagram SVG. The mapping must come from the README at build time, not from hand-kept coordinates or a list. A README change that loses a target must fail the build or a test, naming the target. Today:
- The README flowchart already uses the ids `P0` to `P7` for phases. `P0`, `P4` and `P5` are nodes. `P1`, `P2`, `P3`, `P6` and `P7` are subgraphs. `G1` to `G5` are hexagon nodes.
- mmdc 12.x outputs `<g class="cluster" id="my-svg-P1">` for subgraphs and `<g class="node default" id="my-svg-flowchart-G1-13" …>` for nodes (seen on the deployed `/pipeline/`).
- The generator (`sdlc_sources.rb`) has the parsed phase rows (`number`) and gate rows (`id`), and `render_mermaid` caches the slimmed SVG by source hash.

## Decision
Use the README convention that phase row `N` is the flowchart id `P<N>` and gate row `G<n>` is the id `G<n>`. Both the number and the gate id come from the parsed tables, not from a list. The generator checks this twice and marks the SVG:
1. **Source check, before `mmdc`:** for every phase row and gate row, the Mermaid source must define that id exactly once, as `subgraph <id>[` or as a node `<id>[`, `<id>(`, `<id>{`. If not, `fail!("README flowchart has no node or subgraph '<id>' for phase N <name>")` (or `for gate G<n> <name>`).
2. **SVG check and mark, after `render_mermaid` (not cached, so a Mermaid upgrade is checked on every build):** `mark_targets(svg, phases, gates)` finds, per target, the `<g` whose `id` matches `/\Aid="[\w-]*?-(?:flowchart-)?<id>(?:-\d+)?"\z/`. Exactly one match is required, else `fail!` naming the target and the count found. It then adds `data-target="phase-<N>"` or `data-target="gate-G<n>"` to that element. It adds attributes only and never removes anything.
3. The step `<li>` carries `data-target="phase-<N>"`, and each Gates table row carries `data-target="gate-<id>"`. Both come from the same parsed rows. `pipeline.js` joins them by attribute.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **README ids + `data-target` marked by the generator (chosen)** | Uses ids the README already has. Fails at build time, naming the target, before `mmdc` runs, so the probe test is fast. The SVG check also catches a Mermaid id-format change. JS needs no matching logic | Ties the site to the `P<N>`/`G<n>` naming in the README flowchart. That is written down in `site/README.md` and enforced by the build |
| Match region labels by text ("1 Requirements", "G1 Spec") | No id convention | Mermaid splits labels into word `<tspan>`s. Fragile against wording and wrapping, and the phase 0 node is just "Setup" |
| Match in JS at runtime | No generator change | A missing target is found only in the browser, silently or in a test. Costs JS budget. Cannot fail the build |
| Hand-kept map or coordinates in `_data/` | Simple | Forbidden by AC-16 and NFR-10 |

## Consequences
- Easier: tests read `[data-target]` (13 in the SVG, one each), and `pipeline.js` stays small. The gate CSS rule moves from `[id*="-G"] polygon` to `[data-target^="gate-"] polygon`, which is more exact.
- A README edit that renames `G3` fails the build with "…no node or subgraph 'G3' for gate G3 …". The `pipeline-failure.test` temp-copy probe proves it.
- A Mermaid upgrade that changes the id format fails at step 2 and names the first missing target. The fix goes in the `mark_targets` pattern, never in a hand list.
- `site/README.md` gains a short "Pipeline diagram ids" note: in the README flowchart, phase N must be `P<N>` and gate Gn must be `Gn`.
- The SVG grows by about 13 × 24 B. The 60 KB `slim_svg` guard runs before marking and is unchanged.
