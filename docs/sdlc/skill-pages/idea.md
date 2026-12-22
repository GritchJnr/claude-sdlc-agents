# Idea: Skill pages on the site
Status: started (#147) · Slug: skill-pages · Updated: 2026-12-22

## Problem
The site mixes two different things under "Phases": the steps of an agentic SDLC (a concept) and the skills that carry them out (the implementation). Readers cannot see how phases, skills, agents and gates fit together, and two skills (`sdlc-spark`, `sdlc-triage`) have no page because they are not one-to-one with a phase. Phases are not a fixed set either: new ones (such as testing) may be added, and a phase can be done by more than one skill.

Reframed direction (round 2): Agents section (cards, as now); a Skills section of cards that replaces Phases, one page per skill with its SKILL.md shown once only; and a Pipeline page that explains the phases and shows how phases, skills, agents and gates come together.

Round 2 answers: the Pipeline page is built from `config/tracks.json`, with a selector to choose a track and see how it runs (links to the use-case work in epic #62). One large diagram shows all phases and how they come in, plus a separate diagram per track; a different build tool or process for the diagram is acceptable. Spark becomes a new phase named Idea or Inception. Old `/phases/` links are allowed to 404. Skill pages show the SKILL.md only, with no extra fields.

## Users
| User | Goal |
|---|---|
| New user evaluating the plugin | See every skill the plugin offers and what each one does before installing |
| User running the plugin | Look up a skill by name: what it does, how to trigger it, and its full instructions |

## Options considered
| Option | Trade-offs | Size | Chosen |
|---|---|---|---|
| A (round 1): Skills section, no new menu link | Superseded by the round 2 reframe | M | |
| B (round 1): Skills section + seventh menu link | Superseded by the round 2 reframe; a menu rename keeps six links | M | set aside |
| C (round 1): Skill pages are the only copy | Folded into round 2 options | L | |
| D (round 1): Cheapest list + 2 pages | Folded into round 2 option R2-D | S | |
| R2-A: Skills section only | Rename Phases to Skills (cards, one page per SKILL.md); phase, agents and gate detail moves to the Pipeline page as a table; add the Inception phase. Track selector and per-track diagrams stay with #80 and #81. Smallest change that fixes the model; no big diagram | M | |
| R2-B: Skills section + overview diagram | R2-A plus one large all-phases diagram on the Pipeline page built from tracks.json. Selector and per-track diagrams stay with #80 and #81, linked from Pipeline. Two runs touch the Pipeline page | L | later epic |
| R2-C: Fold into existing epics | Add the Skills tickets and the overview diagram to epic #62 and move its `/use-cases/` selector onto the Pipeline page. One plan for one page and no clashing runs, but it reopens an approved plan (G3) | L | |
| R2-D: Cheapest | Rename Phases to Skills and add pages for spark and triage. Pipeline page unchanged | S | yes (merged: R2-D now + R2-B later) |

## Chosen direction
merged: R2-D now + R2-B later. This run renames the Phases section to Skills: a card index (like Agents) and one generated page per `skills/*/SKILL.md`, showing that file only, so all 10 skills (spark and triage included) appear once and new skills such as `sdlc-docs` appear without code changes. Every site link to `/phases/` is rewritten to `/skills/` (menu label, home page, Pipeline "open" links, tests); old `/phases/` URLs may 404. The Pipeline page keeps its per-phase skill, agents and gate list, and the cut-off descriptions in `sdlc-build` and `sdlc-review` are fixed. The bigger Pipeline rework (R2-B: tracks.json-driven overview diagram, Inception phase with renumbering, track selector with #80 and #81) becomes a separate, later epic.

## Challenges
| Challenge | Response | Resolved |
|---|---|---|
| What if we do nothing? | Not acceptable: spark and triage must be on the site and skills must be a section of their own | yes |
| What is the cheapest version? | Ship R2-D now as long as every `/phases/` link becomes `/skills/`; the Pipeline rework becomes a bigger, later epic | yes |
| Epic #96 rebuilds the same pages around `/phases/` | Comments on epic #96 (and its open tickets such as #108 and #109) must be posted and settled before this run changes pages that epic touches; the orchestrator posts them | yes |
| An overview diagram would repeat #81's core-loop diagram | Fine to show the flow in more than one diagram as long as the information is correct; belongs to the later epic | yes |
| Adding Inception means renumbering phases | Renumbering is acceptable. It touches phase numbers in `tracks.json`, run state of in-flight runs, the README flowchart ids and tests, so it goes in the later epic with a migration | yes |

## Prior art
| Finding | Source | Relevance |
|---|---|---|
| 10 skills exist; 8 have a page today as `/phases/<slug>/`; `sdlc-spark` and `sdlc-triage` have none | skills/*/SKILL.md; README.md phase table | The full set a skills section must cover |
| Front matter is consistent (`name`, `description`, `metadata.version`) but `sdlc-build` and `sdlc-review` descriptions are cut short mid-phrase | skills/sdlc-build/SKILL.md line 3; skills/sdlc-review/SKILL.md line 3 | Pages would show broken trigger lists unless the files are fixed |
| Trigger phrases are free text and vary in form (quoted, unquoted, slash commands) | skills/*/SKILL.md | Parse as text, or add an explicit `triggers` front matter key |
| `split_front_matter`, `parse_agent`, `render_skill`, `rewrite_links` and the agent-page generator already exist | site/_plugins/sdlc_sources.rb | A `parse_skills` + `generate_skill_pages` copies the agent pattern |
| README Skills table lists all 10 skills with "Used by" and "Does" | README.md lines 111-124 | Source for standalone-or-in-run and what-it-does |
| Phase, agents and gate can be derived from the README phase table; spark and triage need a small mapping; agent cells use short names | README.md lines 72-81 | Needed for the links to phase, agents and gate |
| Main nav is pinned to exactly six links by `header.test` and the site-polish design (C25) | site/test/header.test.mjs line 42; site/_data/nav.yml; docs/sdlc/site-polish/design.md | A seventh "Skills" link is a deliberate spec and test change |
| Duplicate-paragraph test scans tracked files only; generated pages cannot trip it, hand-written copies of README or SKILL.md text would | site/test/duplicates.test.mjs | Skill-page text must come from data at build time |
| Injection tests copy a fixed list of site dirs into a temp build; `key-pages.json` drives a11y, Lighthouse and cross-engine checks | site/test/phases-injection.test.mjs; site/test/key-pages.json; ADR 0029 | New `skills/` dir and a skill page must be added to both |
| ADRs 0001 and 0013: pages are generated from repo files, fail loud, no route clashes | docs/adr/0001-jekyll-generator-reads-repo-sources.md; docs/adr/0013-run-docs-and-adrs-as-site-pages.md | Skills section fits; likely needs a new ADR |

FEASIBILITY: Feasible and low risk by reusing the agent-page pattern. Main constraints are the six-link nav, the two truncated descriptions and the no-copied-paragraph test.

OPEN QUESTIONS (research, all answered in Clarify round 2: menu is renamed, not extended; descriptions are fixed; skill pages replace phase pages; no usage field):
1. Keep six nav links and reach `/skills/` from existing pages, or change C25 and `header.test` to add a seventh?
2. Repair the truncated descriptions in `sdlc-build` and `sdlc-review`?
3. Should phase pages link to skill pages, and should both render the same body?
4. Where does the usage example come from? There is no consistent field today.

## Suggested type
enhancement: changes an existing site section (Phases becomes Skills) with no new dependency or service; size S to M.

## Open questions
1. Epic #96 overlap: the orchestrator posts comments on #96, #108 and #109 recording the `/phases/` to `/skills/` decision, the work in this run and what their agents must change; those comments are settled before this run changes pages that epic touches.
2. Agreed: the design step records the change in a new ADR that supersedes the earlier phase-pages decision.
3. Agreed: the later Pipeline epic (R2-B, Inception, renumbering, selector with #80 and #81) gets its own idea brief.
