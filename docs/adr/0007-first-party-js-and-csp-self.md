# 0007. Ship three small first-party script files under CSP `script-src 'self'`, with a blocking theme script in `<head>`

Date: 2026-12-17 · Status: Proposed · Feature: site-visual-design · Amends: [0002](0002-mermaid-build-time-svg.md) (its "ships with no JavaScript" sentence only)

Amended by [0021](0021-pipeline-diagram-window-viewbox-pan-zoom.md) (pan/zoom in `pipeline.js`) and [0023](0023-sticky-header-scroll-padding-and-disclosure-menu.md) (menu in `site.js`); budget and CSP unchanged, site-polish.

## Context
At v0.3.0 the site ships no JS. Every page has `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:">`. GitHub Pages cannot set response headers, so the meta tag is the only way to deliver a CSP. The redesign needs a theme toggle (AC-5), an interactive pipeline (AC-10) and no theme flash (AC-25). The spec allows first-party script files only: no inline script, no `on*=` attributes, no frameworks, ≤ 10 KB in total and ≤ 4 KB gzip per page (AC-4, AC-20, NFR-2). The site lives on the shared `gritchjnr.github.io` origin, so its storage is shared with any other Pages site the owner publishes.

## Decision
We will ship three hand-written classic scripts from `site/assets/js/`:

| File | Loaded | Job | Budget |
|---|---|---|---|
| `theme.js` | `<script src>` in `<head>`, after the CSP meta and before the stylesheet link, with no `defer`, `async` or `type` | Reads `localStorage["claude-sdlc-agents:theme"]` inside `try`, falls back to `matchMedia("(prefers-color-scheme: light)")`, sets `<html data-theme>`, adds the class `js` to `<html>` | ≤ 1 KB |
| `site.js` | `defer`, every page | Theme toggle; follows OS changes while nothing is stored | ≤ 3 KB |
| `pipeline.js` | `defer`, only pages whose front matter lists it (`/pipeline/`) | Interactive pipeline (accordion, design C9) | ≤ 5 KB |

The CSP meta becomes `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'`. The meta tag stays the first element after `<meta charset>`, so it applies before any script loads.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Three classic files, CSP `'self'`** (chosen) | No inline script, so no hashes or nonces to keep in sync; per-page budget easy to measure; `/pipeline/` JS is not loaded elsewhere | 1–2 extra requests per page (same origin, small) |
| Inline theme snippet plus a CSP hash | Saves one blocking request | Spec forbids inline script (AC-4); the hash must be updated on every edit |
| ES modules (`type="module"`) | Modern | Modules are always deferred, so they cannot stop the flash; they need a strict JS MIME type in the test server; no benefit at this size |
| One bundled `site.js` with everything | One request | Pipeline code loads on every page; needs a build step to stay maintainable (NFR-7 forbids one) |
| Cookie for the theme | Server could read it | Pages has no server; NFR-4 says 0 cookies |

## Consequences
- The storage key is namespaced (`claude-sdlc-agents:theme`), because the origin is shared. Values are only `light` or `dark`; anything else is ignored. It is the only key (NFR-4).
- `style-src 'unsafe-inline'` stays as at v0.3.0, because the Mermaid SVG keeps inline `style` attributes (ADR 0008). This run does not widen it.
- Pages-showcase tests "0 `<script>`", "CSP `script-src 'none'`" and the `/pipeline/` "no script" check are replaced by AC-4 checks. The `on*=` half of the `/pipeline/` check stays as it is.
- The test static server (`site/test/helpers.mjs`) must serve `.js` as `text/javascript` and `.png` as `image/png`.
- ADR 0002's build-time SVG decision stands. Only its "the site ships with no JavaScript" sentence is amended by this ADR.
