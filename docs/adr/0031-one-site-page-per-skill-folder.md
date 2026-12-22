<!-- sdlc:requires {} -->
# 0031. Generate one site page per `skills/*/SKILL.md` and retire the phase pages

Date: 2026-12-22 · Status: Proposed · Feature: skill-pages · Supersedes in part: [0001](0001-jekyll-generator-reads-repo-sources.md) (the "one page per README phase row" part only)

## Context
ADR 0001 has the generator make "one page per agent file and one per README phase row". A phase is a step of the agentic SDLC. A skill is the playbook that carries it out. Tying pages to phase rows means `sdlc-spark` and `sdlc-triage` have no page. It also leaves nowhere to go for a phase run by several skills, or for a new phase (spec, Problem). The owner decided on 2026-12-22 that the site shows skills, one page each, and that `/pipeline/` keeps the per-phase view. Epic #96 still has open tickets that edit `site/_plugins/sdlc_sources.rb` (#109) and most of the files around `/phases/`. The owner waived spec NFR-7 for this run on 2026-12-22: this change merges first and #96 rebases onto it.

## Decision
1. **Source.** Each directory `skills/<name>/` that holds a `SKILL.md` gets a page at `/skills/<name>/`. `/skills/` is a card index, sorted by `<name>` in ascending byte order. The slug, route, `<h1>` and `<title>` all come from the folder name. They never come from front matter, so a hostile `name:` cannot shape a URL.
2. **Body.** The page body is the SKILL.md body with its front matter removed. It goes through the existing `SdlcSources.render_markdown` (header offset 1, escaped HTML, no Liquid, unsafe attributes stripped, the ADR 0013 link rule). No other field is shown. The page has a `<h1>`, an "All skills" back link and the TL;DR from ADR 0032.
3. **Card summary.** The one-line "what" on each card is the README `## Skills` table's `Does` cell for that skill, with backticks removed and shown as escaped text. The description front matter is not used, because its first sentence is the trigger sentence.
4. **Fail loud, naming the file or folder.** The build stops if:
   - a SKILL.md has no front matter, invalid YAML, or an empty `description`;
   - a folder name does not match `\A[a-z0-9][a-z0-9._-]*\z`;
   - a route is already taken by another page;
   - a folder has no README Skills row, or a row names a folder with no SKILL.md.
5. **Code location.** The step lives in a new file, `site/_plugins/sdlc_skills.rb` (a `Jekyll::Generator` with `priority :high`, so it runs after `SdlcSources::Generator`). It reuses `SdlcSources` helpers (`split_front_matter`, `section`, `table`, `render_markdown`, `doc_index`, `fail!`). `sdlc_sources.rb` changes only to delete `generate_phase_pages`, `render_skill` and `skill_path`, so #109 rebases over a pure deletion.
6. **Retire the phase pages.** `/phases/`, `/phases/<slug>/`, `site/_layouts/phase.html` and `site/phases/index.md` are removed, with no redirects, so old URLs 404. Every site link to them now points at `/skills/<skill>/`, with phase 0 going to `sdlc`. `site.data.readme.phases` stays, because `/pipeline/`, the home phase list and the hero still use it.
7. **Status line on 0001.** Following the repo's convention for a partial change (ADR 0001 already carries an "Amended by" line), 0001 gets one extra line under its header and nothing else: `Superseded in part by [0031](0031-one-site-page-per-skill-folder.md) (one page per skill folder replaces one page per README phase row), skill-pages.` The rest of 0001 still holds.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Keep phase pages and add spark/triage pages beside them | No URL change | SKILL.md would be shown twice for 8 skills, which breaks spec AC-7 and the owner's "only there once". It keeps mixing phase and skill |
| One page per phase that lists every skill of that phase | Keeps the concept view | Still nothing for skills outside a phase (spark). The per-phase view already exists on `/pipeline/` |
| **One page per skill folder** (chosen) | Every skill once. A new folder means a new page with no code change. Matches the agents section | Old `/phases/` URLs 404. Many tests hard-code `phases` |
| Extend `generate_phase_pages` in `sdlc_sources.rb` | One file | That file is touched by open #96 ticket #109, so a large rewrite there would give #109 a hard rebase |
| Card summary from the first sentence of `description` | No README dependency | That sentence is the trigger sentence, and splitting inside quoted triggers is unreliable (spec A-1) |

## Consequences
- New skills appear on the site with no site code change. The only extra work is one TL;DR entry (ADR 0032). `wiring.test` and the generator both need a README Skills row.
- `/phases/...` bookmarks 404. The 404 page has the menu, which includes Skills.
- The two generators share helpers across files. If `SdlcSources` helpers are renamed, `sdlc_skills.rb` fails at build time, not silently.
- The phase-to-skill link (phase 0 → `sdlc`) relies on the README phase table's Skill cell naming a real skill folder. The generator checks that every phase Skill cell has a skill page.
- The later Pipeline epic (Inception, renumbering, track selector) can change phases without touching skill pages.
