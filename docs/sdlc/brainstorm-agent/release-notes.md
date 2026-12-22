# Release notes: v0.5.0

Date: 2026-12-22
Epic: #116 https://github.com/GritchJnr/claude-sdlc-agents/issues/116
Live site: https://gritchjnr.github.io/claude-sdlc-agents/
Publish: no (tag and GitHub release held until epic #62 is finished)

## What's new

### In the plugin

- A brainstorming skill, `sdlc-spark`. Run it before `/sdlc start` to shape a half-formed idea in a short conversation. It writes an idea brief to `docs/ideas/<slug>.md`.
- Idea briefs can be parked through a docs PR, and `/sdlc status` lists parked ideas with hints for starting or reopening them.
- `/sdlc start --brief <slug>` starts a run from an idea brief. The requirements interview then asks only about gaps in the brief.
- A read-only `sdlc-researcher` agent for repo and web research briefs. It has a tool allowlist and cannot write, run shell commands or merge.
- Triage gate G0 (work type confirmed), with its `sdlc-triage` skill and run-state fields, from epic #62. Epic #62 is still in progress.

### On the site

- The site navigation is driven by a nav data file and marks the active section.
- The researcher has an icon on the showcase site, and the home Agents tile no longer states a count.
- Site CI runs cross-engine sweeps and Lighthouse on key pages for pull requests (ADR 0029).
- The site link check resolves this repo's blob/main links to the checked-out files, so they are checked against the files in the checkout.

## Pull requests

- Epic #116 (brainstorm agent): #131 #132 #133 #134 #135 #136 #137 #138 #139 #140 #144 #145
- Other 0.5.0 work: #100 (triage skill and G0), #101 (site link check), #115 (site navigation), #141 (site CI sweeps and Lighthouse)

## Upgrade

Run `/plugin update`. There is no migration. Existing epics (#34, #58, #62) resume unchanged.

## Rollback

Revert the merged PRs. Briefs already in user repos stay as plain Markdown and are ignored by older plugin versions.

## How to see it

Open https://gritchjnr.github.io/claude-sdlc-agents/ and check the researcher icon on the Agents page. Hard reload (Ctrl+F5) if the old styles still show.

## Known issues and follow-ups

These are the non-nit follow-ups recorded on epic #116.

- The T-1 design note in design.md (around line 67) should say any supplied slug is validated, not only new slugs.
- The AC-47 test compares `path.relative` output with `/`, so it fails on Windows.
- `crlf-guard.test.mjs` is a standalone file, but the design puts the AC-34 and NFR-4 cases in `spark.test.mjs`. The design file reference needs updating.
- `sources.mjs` still throws on a CRLF README (autocrlf checkouts). This is an optional separate follow-up.
- The skill-count check uses `skills.length - ORPHAN_SKILL_EXEMPT.length`, which couples two concepts. Use `skills.length - 1` or comment the coupling.
- `site/index.md` line 12 says "five specialists", and there are now six agents. This must be fixed.
- Epic #62 tickets T-8 and T-10 add agents, so expect conflicts in the README, `config/sdlc.json` and `contracts.test.mjs`, and derived counts to change.
- CI wall time is growing (PR build about 8m at T-1, about 11m at T-3). Investigate separately, as requested by the owner on 2026-12-20.
- The researcher icon on the deployed site needs a visual check by the owner.
- ADRs 0025 to 0028 keep Status Proposed, per the repo's convention, until the owner accepts them.
