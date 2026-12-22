# Interview: Skills section on the site

Run: claude-sdlc-agents--skill-pages · Epic: #147 · Date: 2026-12-22

The brief answered 4 of 5 interview questions.

## Answered by the idea brief

Source: idea brief (docs/sdlc/skill-pages/idea.md)

| Interview question | Answered by |
|---|---|
| Who uses it and what problem does it solve for them? | `## Problem`, `## Users` |
| What does "done" look like? | `## Chosen direction` |
| What is explicitly out of scope for this run? | `## Chosen direction`, `## Challenges` |
| Constraints: hosting, data sensitivity, auth, performance, deadlines, existing systems | `## Challenges`, `## Prior art` |

**Problem (verbatim):** The site mixes two different things under "Phases": the steps of an agentic SDLC (a concept) and the skills that carry them out (the implementation). Readers cannot see how phases, skills, agents and gates fit together, and two skills (`sdlc-spark`, `sdlc-triage`) have no page because they are not one-to-one with a phase. Phases are not a fixed set either: new ones (such as testing) may be added, and a phase can be done by more than one skill.

**Users (verbatim):**
- New user evaluating the plugin: see every skill the plugin offers and what each one does before installing.
- User running the plugin: look up a skill by name: what it does, how to trigger it, and its full instructions.

**Done / chosen direction (verbatim):** merged: R2-D now + R2-B later. This run renames the Phases section to Skills: a card index (like Agents) and one generated page per `skills/*/SKILL.md`, showing that file only, so all 10 skills (spark and triage included) appear once and new skills such as `sdlc-docs` appear without code changes. Every site link to `/phases/` is rewritten to `/skills/` (menu label, home page, Pipeline "open" links, tests); old `/phases/` URLs may 404. The Pipeline page keeps its per-phase skill, agents and gate list, and the cut-off descriptions in `sdlc-build` and `sdlc-review` are fixed. The bigger Pipeline rework (R2-B: tracks.json-driven overview diagram, Inception phase with renumbering, track selector with #80 and #81) becomes a separate, later epic.

**Out of scope (from the brief):** the Pipeline rework (overview diagram from `config/tracks.json`, Inception phase and renumbering, track selector, per-track diagrams, which stay with #80 and #81); redirects from old `/phases/` URLs; a seventh menu link; extra fields on skill pages (triggers, usage, links); new front matter keys.

**Constraints (from the brief):**
- Main menu stays at exactly six links (C25, `header.test`); only the label Phases → Skills changes.
- Skill-page text comes from data at build time; tracked files must not copy README or SKILL.md paragraphs (`duplicates.test`).
- Pages are generated from repo files by the Jekyll plugin, fail loud, with no route clashes (ADRs 0001, 0013).
- A new ADR supersedes the earlier phase-pages decision; earlier ADRs are not edited.
- Epic #96 (site polish) touches the same pages: cross-epic notices were posted on #96, #108 and #109 on 2026-12-22; this run does not change files that epic touches until its open tickets merge or the owner says otherwise.
- `injection` tests and `key-pages.json` must cover the new `skills/` pages.

## Asked in the interview

**Q: Which must-pass scenarios prove this run is done?**
A: Every skill has a page; No /phases/ links left; SKILL.md shown once; Site checks stay green.
- Every skill has a page: `/skills/` has a card for each `skills/*/SKILL.md` (10 today), and a new skill folder gets a card and page with no code change.
- No `/phases/` links left: no page on the built site links to `/phases/`; menu, home, Pipeline and tests all point at `/skills/`.
- SKILL.md shown once: each skill page's body is its SKILL.md, and no other page renders that body.
- Site checks stay green: existing a11y, link-check, mobile, theme and Lighthouse checks pass with `/skills/` and one skill page added to key pages.

**Q: What should each card on the `/skills/` index show?**
A: Name + one-line what (Recommended): the skill name, its icon and the first sentence of its description (what it does), like the agent cards.

**Q: In what order should the skill cards appear?**
A: Alphabetical (sorted by skill name, like the agents index).

**Q: How far should the rename go?**
A: Skills everywhere, tiles stay (Recommended): menu, home page Explore list and copy say Skills; the home tiles from #108 stay as a list of phases, but link to skill pages.

## Earlier decisions (spark session, 2026-12-22)

- Skill pages show the SKILL.md only, no extra fields (owner: "lets just put in the skill.md on the page and go from there").
- Fix the cut-off `description` lines in `skills/sdlc-build/SKILL.md` and `skills/sdlc-review/SKILL.md`.
- Old `/phases/` links are allowed to 404.
- Phase 0 links to the `sdlc` skill page.

## G1 answers (2026-12-22)

1. Open question 1 (card summary): keep A-1. The card's one-liner is the README Skills table "Does" cell. Resolved.
2. A-2 to A-5 (page chrome, Pipeline link label, key skill page, default icon): confirmed as written.
3. New: each skill gets a website-only TLDR.
   - Stored in a site-only data file (for example `site/_data/skill-tldr.yml`), one entry per skill folder name. The plugin's SKILL.md files are not changed for this.
   - Shown only at the top of the skill page, above the full SKILL.md body, marked as a TL;DR. Not shown on the cards.
   - A skill folder with no TLDR entry, an empty TLDR, or a TLDR entry for a skill folder that does not exist fails the build naming the skill.
   - Accepted consequence: a new skill needs one line added to this data file (AC-9 changes from "no edit under site/" to "only that one data-file entry").
   - TLDR text is written fresh and must not copy README or SKILL.md paragraphs (`duplicates.test`).
   - Writing the 10 TLDRs is part of the build work, with a measurable limit (one or two sentences, at most 200 characters).
