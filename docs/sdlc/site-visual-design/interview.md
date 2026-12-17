# Interview notes — site-visual-design

Run: `claude-sdlc-agents--site-visual-design` · Epic: #34 · Date: 2026-12-17

## Idea (user's words)

> I want to create an epic to improve the visual aspect of the website. We now have the content but the visual side is very lacking. This is to show my skills with AI as I am going to be putting this on my CV as an advert for my skills.

## Context found before the interview

- Site: Jekyll in `site/`, deployed to https://gritchjnr.github.io/claude-sdlc-agents/ by `.github/workflows/site.yml` (pages-showcase run, epic #3, v0.3.0).
- Styling today: one 94-line `site/assets/css/site.css`, system font stack, 48rem single column, basic light/dark tokens via `prefers-color-scheme`. Layouts: `default`, `phase`, `agent`, `walkthrough`; one include `nav.html`.
- Pages: landing, `/pipeline/` (build-time Mermaid SVG + gates table), `/phases/` + 8 phase pages, `/agents/` + one page per agent, `/walkthrough/` (from `site/_data/walkthrough.yml`), `/quick-start/`, `/404.html`.
- The site ships no JavaScript today. The pages-showcase spec does not ban JS: NFR-4 bans only analytics/tracking scripts and cookies.
- Existing gates that stay relevant: Lighthouse mobile Performance and Accessibility ≥ 0.9 on every page (LHCI, 20 pages), lychee link check, 400px no-horizontal-scroll test, content generated from repo sources (duplicates and sync tests), CSP test, build touches only `site/` and `.github/workflows/`.

## Round 1

| Question | Answer |
|---|---|
| Overall look? | **Modern dev-tool.** Dark-first, crisp type, subtle gradients/glow, code-forward (Linear / Vercel / Raycast style). |
| Which visual pieces carry the "wow"? | **All four:** Hero landing section · Interactive pipeline (hover/click a phase → its agent, skill, gate) · Agent cards (icon, model badge, role) · Walkthrough timeline (gates and PRs as a visual timeline instead of a table). |
| JavaScript? | **Small, progressive.** A few KB of first-party JS for interactivity; every page fully readable with JS off; no frameworks, no third-party scripts. |
| Present the owner personally? | **No, plugin only.** No About page, no personal links beyond what exists. |

## Round 2

| Question | Answer |
|---|---|
| Light mode? | **Dark-first + light theme.** Dark by default, a polished light theme that follows the OS, plus a toggle; both themes contrast-checked. |
| Quality bars? | **Keep all existing gates** · **Reduced-motion support** (`prefers-reduced-motion`: every animation stops or becomes a fade) · **Screenshot evidence in CI** (key pages at phone and desktop widths, uploaded as an artifact; PRs show before/after). Not chosen: stricter Lighthouse (≥ 95 / A11y 100). |
| Out of scope? | **No content rewrites** (existing wording stays; content still generated from the repo) · **No custom domain.** Not selected: "No new pages", "New copy is fine". |
| How to carry the "skills with AI" message? | **Say it was built by the agents.** The landing page states plainly that the site and its redesign were specified, built, reviewed and released by these agents, and links to this run's walkthrough. Not chosen: run stats. |

## Notes for the spec

- "No content rewrites" vs "say it was built by the agents": the only new copy expected is the built-by-the-agents statement (and any short UI labels the new components need, e.g. timeline or card labels). Treat existing page text as fixed. Flag at G1 if more copy seems needed.
- "No new pages" was not selected, so a new page is allowed if the design needs one, but nothing personal (plugin only).
- The walkthrough is currently for the pages-showcase run (#3). The user wants the landing page to link to "this run's walkthrough". How the walkthrough shows two runs (#3 and #34) is for the spec/design to settle.

## Round 3 (architect's open questions on the spec draft)

| Question | Answer |
|---|---|
| Pipeline diagram font: keep the hand-drawn inlined font (~343 KB on `/pipeline/`) or switch to the site font? | **Drop it, clean style.** `/pipeline/` falls to under 100 KB, and the diagram matches the dev-tool look. |
| Is the new-copy allowance enough (built-by statement ≤50 words, run titles, one intro sentence per run, UI labels ≤4 words, all in one data file)? | **That's enough.** |
| Browser testing? | **Playwright for all three.** CI runs Chromium, WebKit and Firefox. A new dev dependency and extra CI time are accepted. |
| Theme flash when the stored theme differs from the OS? | **Small head script.** A tiny first-party `theme.js` in `<head>` runs before first paint. It is allowed under `script-src 'self'`, with no inline script. |
