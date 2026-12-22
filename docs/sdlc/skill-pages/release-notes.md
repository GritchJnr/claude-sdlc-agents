# Release notes: v0.5.1

Date: 2026-12-22
Epic: #147 https://github.com/GritchJnr/claude-sdlc-agents/issues/147
Live site: https://gritchjnr.github.io/claude-sdlc-agents/
Publish: no (no tag and no GitHub release in this run)

## Summary

Patch release. The showcase site's Phases section is now a Skills section: a `/skills/` card index with one generated page per `skills/*/SKILL.md`, each with a short site-only TL;DR. Two skill descriptions that were cut off are fixed.

## What's new

### On the site

- The Phases section is replaced by Skills. `/skills/` lists every skill as a card, and each skill has its own page, generated from the skill folder.
- Each skill page carries a short TL;DR, written for the site only. The new pages include `sdlc-spark` and `sdlc-triage`.
- The old `/phases/` URLs now return 404. There are no redirects. If you bookmarked a phase page, update the bookmark to `/skills/`.
- The site build fails with a message that names the file when a skill folder, its README row or its TL;DR entry is missing or invalid. This is for maintainers and does not affect readers.

### In the plugin

- The `sdlc-build` and `sdlc-review` skill descriptions were cut off. They now close their trigger list and say what the skill does. The skill `metadata.version` is `0.1.1` for both. No behaviour changes.

## Pull requests

- Epic #147 (skill pages): #154 #155 #156 #157

## Upgrade

Run `/plugin update`. There is no migration. Update any bookmarks to `/phases/` pages to `/skills/`.

## Rollback

Revert the merge commits of #154, #155, #156 and #157. The site is static and has no runtime parts, so reverting the merges and rebuilding restores the Phases section and the old `/phases/` URLs.

## How to see it

Open https://gritchjnr.github.io/claude-sdlc-agents/skills/ for the card index. Hard reload (Ctrl+F5) if old styles still show. Open `/phases/` to confirm the 404.

## Known issues and follow-ups

- Every skill card shows the default icon, because there is no skill icon drawing yet. The icon is hidden from assistive technology.
- The "TL;DR" label on skill pages is not programmatically tied to its summary block, so a screen reader reads it as a separate paragraph.
- The card focus-ring test covers `/agents/` only, not `/skills/`.

None of these block use.
