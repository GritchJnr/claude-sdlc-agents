# Release notes: v0.4.0

Date: 2026-12-19
Epic: #34 https://github.com/GritchJnr/claude-sdlc-agents/issues/34
Live site: https://gritchjnr.github.io/claude-sdlc-agents/
Publish: no (draft only; not released)

## What's new

### On the site

- A visual redesign of the GitHub Pages showcase site, with light and dark themes and a theme toggle.
- Screenshots of the pages, including a before and after contact sheet.
- An interactive pipeline page, and agent cards with icons.
- A landing hero and a walkthrough timeline of past runs.
- Run documents (spec, design, plan and sign-off) and ADRs are now site pages. Each external GitHub link is marked with a "↗ GitHub" cue.
- Mermaid diagrams have a cleaner look.
- A site README, and CI timings for the site build.

### In the plugin (in progress)

Work types and tracks (epic #62) is not finished. Parts already on main:

- Walking skeleton: `tracks.json`, its schemas, validate and the wiring test.
- A template catalogue, with a guard that checks required headings.
- Layered config, tracks and agent instructions, with resolve.
- Specialist triggers in config and how they resolve.

## How to see it

Open https://gritchjnr.github.io/claude-sdlc-agents/. The site was redesigned, so a hard refresh may be needed to see the new styles. On Windows, Ctrl+F5 reloads the page and skips the cache. If the old styles still show, clear the browser cache for the site.

## Known issues and follow-ups

- The footer GitHub link on the site reads "GitHub GitHub" to screen readers.
- The duplicates check fails on checkouts that use CRLF line endings.
- The phase and agent pages were checked by automated tests only, after a change to shared code-span styling. They have not been checked by eye.
- The quick start and 404 pages are not in the screenshots yet.
- CI run time for the site rose from 3m11s before the epic to 8m50s on the last measured run.
