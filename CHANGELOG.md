# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.5.1] - 2026-12-22

### Changed
- The site's Phases section is now Skills (epic #147): a `/skills/` card index and one page per `skills/*/SKILL.md`, generated from the skill folders, with a short site-only TL;DR per skill (ADRs 0031–0033; PR #155, #156). Old `/phases/` URLs return 404, with no redirects (PR #156)
- The site build fails with a message naming the file when a skill folder, its README row or its TL;DR entry is missing or invalid (PR #156, #157)

### Fixed
- The `sdlc-build` and `sdlc-review` skill descriptions were cut off; they now close their trigger list and say what the skill does (PR #154)

## [0.5.0] - 2026-12-22

### Added
- `sdlc-spark` skill (epic #116): a brainstorming conversation that turns a rough idea into an idea brief (PR #131, #134)
- Idea brief file: `docs/ideas/<slug>.md` with a `Status:` line (`draft`, `parked` or `started (#n)`), checked by the guard (ADR 0025; PR #131, #132)
- Parked ideas: an idea can be parked through a scribe docs PR, so it is reviewed and merged like any other doc (ADR 0026; PR #135)
- `sdlc-researcher` agent: read-only, with a tool allowlist, for repo and web research briefs (ADR 0027; PR #139)
- `/sdlc start --brief <slug>`: starts a run from an idea brief, with slug and path validation before anything is read; the requirements interview only asks about gaps in the brief (PR #137, #138)
- `/sdlc status` lists parked ideas after the open epics, with hints for starting or reopening them (PR #144)
- Researcher icon on the showcase site; the home Agents tile no longer states a count (ADR 0028; PR #140)
- ADRs 0025 to 0028 for the brainstorming decisions
- `sdlc-triage` skill and gate G0 (work type confirmed) with run-state fields, from epic #62, which is still in progress (PR #100)

### Changed
- The site navigation is driven by a nav data file and marks the active section (PR #115)
- Site CI runs cross-engine sweeps and Lighthouse on key pages for PRs (ADR 0029, PR #141)

### Fixed
- The site link check resolves this repo's blob/main links to the checked-out files (PR #101)

## [0.4.0] - 2026-12-19

### Added
- Showcase site visual design (epic #34): planning docs for the design, spec, ADRs and ticket plan (#35, #36, #37, #63)
- Showcase site: Playwright test harness running on three browser engines in CI (#52)
- Showcase site: screenshot artifact and before/after contact sheet (#53)
- Showcase site: design tokens with light and dark themes, checked for contrast (#54)
- Showcase site: theme toggle, with CSP `script-src 'self'` (#55)
- Showcase site: copy check against the copy file (#56)
- Showcase site: Mermaid diagrams with a cleaner look and `slim_svg` output (#57)
- Showcase site: guard rails for no-JS parity, same-origin network requests and motion (#59)
- Showcase site: walkthrough run pages and data directory (#60), walkthrough timeline (#61)
- Showcase site: landing hero and "built by these agents" statement (#65)
- Showcase site: interactive pipeline (#83)
- Showcase site: agent cards and icons (#87)
- Showcase site: dev-tool polish on phase, agent and remaining pages, with versioned CSS and JS URLs (#89)
- Showcase site: site README and CI timing measurement (#91)
- Showcase site: run documents and ADRs as site pages, with a "↗ GitHub" cue on external links (#92)
- Sign-off report and G5 walkthrough record for the GitHub Pages showcase site (#32, #33)

### Changed
- Plugin, in progress: work types and tracks (epic #62)
  - Planning docs for work types and tracks (#66, #67)
  - Walking skeleton: `tracks.json`, schemas, validate and the wiring test (#84)
  - Template catalogue and the required-heading guard (#86)
  - Layered config, tracks and agent instructions, with resolve (#88)
  - Specialist triggers in config and their resolution (#90)
  - Triage data and the deterministic triage procedure (#93)

### Fixed
- Flaky hero motion test on Firefox (#85)

## [0.3.0] - 2026-12-17

### Added
- GitHub Pages showcase site: landing, pipeline, phases, agents, walkthrough, quick start and 404 pages (#20, #21, #22, #23, #24, #25, #26, #29)
- `.claude-plugin/marketplace.json` for `/plugin marketplace add` (#26)
- CI: site build and tests (#18, #19)
- CI: content-sync checks for duplicates, rebuild-on-change and isolation (#27)
- CI: lychee link check and Lighthouse checks over 20 pages (#28)
- CI: GitHub Pages deploy (#18)
- Planning docs for the showcase site: spec, design, ADRs and ticket plan (#5, #6)

## [0.2.0]

### Changed
- Removed the dashboard, hooks and logging scripts; run state now lives only in the GitHub epic issue

## [0.1.1]

First version.
