# 0018. Build `/use-cases/` in the generator: one Mermaid flowchart per track, rendered with a unique svg id and styled from site CSS

Date: 2026-12-18 · Status: Proposed · Feature: work-types-and-tracks · Builds on: [0001](0001-jekyll-generator-reads-repo-sources.md), [0002](0002-mermaid-build-time-svg.md), [0008](0008-mermaid-clean-look-and-svg-slimming.md)

## Context
- **What the page needs.** AC-41 to AC-45 want one section and one build-time SVG per track, plus a single core-loop diagram. The page is generated from `config/tracks.json` and fails the build if the file is missing or invalid.
- **Planned steps.** They must be dashed and carry "(planned)" text, so colour is not the only cue.
- **Page limits.** The page must stay ≤ 250 KB and pass every existing page check.
- **Today's pipeline.** `render_mermaid` renders one SVG for `/pipeline/`. Every mmdc SVG gets the same root id (`my-svg`), and marker ids derive from it. That is harmless with one diagram per page, but 11 diagrams on one page would duplicate ids (an axe failure) and cross-wire arrowheads.
- **Slimming strips styles.** `slim_svg` (ADR 0008) drops Mermaid's `<style>` and colour attributes, so `classDef` styling would not survive.
- **Links.** `securityLevel: strict` disables `click` links.
- **CI cost.** The Mermaid cache is not kept between CI runs today, so 11 renders cost time on every run (NFR-5).

## Decision
- **Data.** The generator reads `config/tracks.json` and runs `node <root>/scripts/sdlc.mjs validate --tracks <file>` as an argv array. On a failure the build stops with the script's message, which names the file.
- **Mermaid source.** The generator builds one `flowchart LR` per track from `before`, a single `Core loop` node, and `after`, plus one for `loop`. Node ids are `s<n>`. Labels are escaped. Planned steps get `:::planned` and the suffix " (planned)". Gates use the `{{…}}` shape.
- **Render.** `render_mermaid(site, source, svg_id:, label:)` gains an `-I <svg_id>` (`uc1`…`uc10`, `core-loop`) argument. It is part of the cache key. `slim_svg` runs as today, with the existing 60 KB guard per SVG.
- **Accessible name.** The generator sets `role="img"` and `aria-label="UC<n> <name> flow"` on the `<svg>` element.
- **Planned style.** Site CSS draws `.planned` nodes with `stroke-dasharray`, using the existing tokens.
- **Core-loop link.** Each section's caption links to `#core-loop`, because SVG `click` is disabled.
- **Text alternative.** An `<ol class="steps">` under each diagram lists the step labels.
- **Copy.** Visible strings that are not data (intro, badge words, caption) go in `site/_data/copy.yml` (ADR 0012). `copy.test`'s allowed sources gain `tracks.json`, in the same way walkthrough data is allowed.
- **Links in.** Only `/pipeline/` and `/` link to the page. It has no nav entry and no `key-pages.json` entry.
- **CI cache.** `site.yml` caches `site/.jekyll-cache/sdlc-mermaid`.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Generator + mmdc per diagram + `-I` + CSS class** (chosen) | Reuses ADR 0002/0008 code, cache and guards. Unique ids. Dashed style survives slimming | 11 Chromium launches on a cold cache (about 30–40 s) |
| One mmdc call on a Markdown file with 11 blocks | One Chromium launch | The svg id per block is harder to control. Output naming is mmdc-specific |
| Client-side Mermaid | No build cost | About 1 MB of JS, against ADR 0002 and the CSP and LHCI budgets |
| Hand-drawn SVG per track | Full control | Drifts from data, so it fails AC-44 |
| Post-process ids with string replace | No mmdc flag | Brittle across Mermaid upgrades |

## Consequences
- If NFR-5 is exceeded after the CI cache step, switch to the single-call option and record the change in a follow-up ADR.
- `sources-failure.test` gains "`tracks.json` missing" and "`tracks.json` invalid" fixtures. `sync.test` gains a probe track.
- The page depends on #34 T-13 (tokens, badge and Mermaid look) and is blocked until it merges.
