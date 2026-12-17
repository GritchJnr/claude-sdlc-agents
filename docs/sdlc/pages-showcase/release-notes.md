# Release notes: v0.3.0

Date: 2026-12-17
Epic: #3 https://github.com/GritchJnr/claude-sdlc-agents/issues/3
Live site: https://gritchjnr.github.io/claude-sdlc-agents/
Publish: no (draft only; not released)

## What's new

For a visitor to the site:

- A GitHub Pages showcase site for the plugin: a landing page, the
  seven-phase pipeline with its human gates, a page per phase, a page
  per agent, a walkthrough of the pages-showcase run, and a quick start.
- The pipeline page renders its Mermaid diagram at build time, so it
  needs no JavaScript.
- A 404 page and a route-list check, so every page is reachable.

For an installer of the plugin:

- `.claude-plugin/marketplace.json` lets the plugin be added from the
  marketplace.
- The plugin version is 0.3.0.
- No breaking changes.

## How to install

```
/plugin marketplace add GritchJnr/claude-sdlc-agents
/plugin install sdlc@claude-sdlc-agents
```

Claude Code 2.1.275 or later also accepts
`/plugin install sdlc --marketplace GritchJnr/claude-sdlc-agents`.

## CI checks

- Build and tests for the site (#18, #19).
- Content-sync checks: duplicate detection, rebuild-on-change and
  isolation (#27).
- Link check with lychee, 0 errors (#28).
- Lighthouse checks over 20 pages (#28).
- Deploy to GitHub Pages (#18).

Last run before merge: 78/78 tests passing, CI green.

## Known follow-ups

- Node 20 deprecation annotations on pinned GitHub Actions. Consider a
  follow-up issue to move the pins to Node 22-compatible versions.

## Links

- Epic: #3 https://github.com/GritchJnr/claude-sdlc-agents/issues/3
- Live site: https://gritchjnr.github.io/claude-sdlc-agents/
- Changelog: CHANGELOG.md (0.3.0)
