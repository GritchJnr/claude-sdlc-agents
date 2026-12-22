<!-- sdlc:requires {"headings":["## Acceptance criteria"],"tables":[["ID","Criterion","Check by"]]} -->
# Spec: Skills section on the site

Status: Draft · Epic: #147 · Type: enhancement (track UC3) · Specialist: sdlc-accessibility-reviewer

## Problem
The site puts two different things under "Phases": the steps of an agentic SDLC (a concept) and the skills that carry them out (the implementation). Phase pages are one-to-one with README phase rows, so `sdlc-spark` and `sdlc-triage` have no page, and a phase done by several skills, or a new phase, has nowhere to go. This run replaces the Phases section with a Skills section, one page per `skills/*/SKILL.md`, and leaves the per-phase view on `/pipeline/`. The larger Pipeline rework (R2-B) is a separate, later epic.

## Users
| User | Goal |
|---|---|
| New user evaluating the plugin | See every skill the plugin offers and what each one does before installing |
| User running the plugin | Look up a skill by name: what it does, how to trigger it, and its full instructions |

## Scope
**In:**
- `/skills/`: a card index like `/agents/`, one card per `skills/*/SKILL.md`, sorted by skill name.
- `/skills/<skill-name>/`: one generated page per skill whose body is that SKILL.md (front matter dropped), rendered once on the whole site.
- `/skills/<skill-name>/` also shows a website-only TL;DR for that skill at the top, above the SKILL.md body. TLDRs live in one site-only data file, `site/_data/skill-tldr.yml` (A-8), one entry per skill folder; SKILL.md files are not changed for it.
- Write the 10 TLDRs (fresh text, at most 200 characters each).
- New skill folders get a card and a page with no edit to site code; the only site change is one TLDR entry in `site/_data/skill-tldr.yml`.
- Remove `/phases/` and `/phases/<slug>/` (no redirects; old URLs 404).
- Rewrite every site link to `/phases/...`: menu label Phases → Skills (same path slot, still six links), home Explore line, home phase list (or #108 tiles), the Pipeline "open" link, and all tests.
- Fix the cut-off `description` front matter in `skills/sdlc-build/SKILL.md` and `skills/sdlc-review/SKILL.md`.
- Update tests and `key-pages.json` so the existing checks cover `/skills/` and one skill page.
- A new ADR (design step) that supersedes the "one page per README phase row" part of ADR 0001.

**Out:**
- Pipeline rework: overview diagram from `config/tracks.json`, Inception phase and renumbering, track selector, per-track diagrams (#80, #81, later epic).
- Redirects from `/phases/` URLs.
- A seventh menu link.
- Extra fields on skill pages beyond the TL;DR (triggers, usage, version, phase, agents, links to agents) and new SKILL.md front matter keys.
- The TL;DR on `/skills/` cards or anywhere other than its skill page.
- Storing the TL;DR in SKILL.md, the README or any plugin file.
- Custom skill icons (the existing default icon is used).
- Editing historical run docs under `docs/sdlc/*/` or earlier ADRs that mention `/phases/`.
- Changes to the `/pipeline/` phase list beyond its "open" link target and label.

## User stories
- **US-1** As a new user, I want a Skills index listing every skill with a one-line summary so that I can see what the plugin offers before installing. → AC-1, AC-2, AC-3, AC-4
- **US-2** As a user running the plugin, I want a page per skill that opens with a short TL;DR and then shows its full SKILL.md so that I can grasp the skill quickly and still read how to trigger it and what it does. → AC-5, AC-6, AC-7, AC-8, AC-22, AC-24
- **US-3** As a maintainer, I want a new skill folder to appear on the site with no site code change (only one TLDR data entry), and bad skill files or TLDR entries to fail the build, so that the site never drifts from the plugin. → AC-9, AC-10, AC-11, AC-23
- **US-4** As any reader, I want no link on the site to lead to a removed `/phases/` page so that navigation never dead-ends. → AC-12, AC-13, AC-14, AC-15, AC-16
- **US-5** As any reader, I want complete skill descriptions so that cards and the plugin's own trigger lists are not cut off. → AC-17
- **US-6** As the owner, I want every existing site check to keep passing on the new pages so that quality does not drop. → AC-18, AC-19, AC-20, AC-21

## Acceptance criteria
Each criterion must be checkable by a test or a concrete, repeatable check. "Built site" means `site/_site/claude-sdlc-agents/` after `bundle exec jekyll build`; `<base>` is `/claude-sdlc-agents`.

| ID | Criterion | Check by |
|---|---|---|
| AC-1 | Given the built site, when `/skills/` is parsed, then it has exactly one card (`ul.cards > li.card`) per directory in `skills/` that contains a `SKILL.md` (10 today, including `sdlc-spark` and `sdlc-triage`), and no other cards. | test (static, count derived from disk) |
| AC-2 | Given `/skills/`, when its cards are read in document order, then the skill names are in ascending byte order of skill name (`sdlc`, `sdlc-build`, `sdlc-design`, … `sdlc-triage`). | test (static) |
| AC-3 | Given each card on `/skills/`, then it shows the skill name as its one link, pointing to `<base>/skills/<skill-name>/`, the decorative icon from `icon.html` (`aria-hidden="true"`), and a one-line summary of what the skill does (see ASSUMPTION A-1); the link is stretched over the card like agent cards. | test (static) + a11y test |
| AC-4 | Given the summary on any card, then it is a single sentence, contains no text from that SKILL.md's body, and equals the source value for that skill (A-1) after whitespace is collapsed. | test (static) |
| AC-5 | Given each directory `skills/<name>/` with a `SKILL.md`, then the built site has `skills/<name>/index.html`, and its `<h1>` and `<title>` start with the skill name. | test (static) |
| AC-6 | Given a skill page, then its main content is the SKILL.md body (front matter removed) rendered by the existing safe renderer, and it has no extra fields: no `<dl>` of skill, agents, gate, model, version or triggers. The one allowed addition is the TL;DR block (AC-22). The only other content is the page chrome, the `<h1>` and one link back to `<base>/skills/` (A-2). | test (static) |
| AC-7 | Given any SKILL.md, when a long paragraph of its body (the units `duplicates.test` uses) is searched for in every built HTML page, then it is found on `skills/<name>/index.html` and on no other page. | test (static, all pages) |
| AC-8 | Given a SKILL.md body that contains raw HTML, `<script>`, `on*=`/`style=` attributes or Liquid tags (fixture), when the site builds, then the skill page shows them as text, has no injected element or attribute, and the build succeeds. | test (`skills-injection`, replaces `phases-injection`) |
| AC-9 | Given a temp copy of the repo with a new `skills/sdlc-zz-new/SKILL.md` (valid front matter) a README Skills row for it (A-1), and the only edit under `site/` being one `sdlc-zz-new` entry in `site/_data/skill-tldr.yml`, when the site builds, then `/skills/` has one more card and `skills/sdlc-zz-new/index.html` exists. | test (sync-style temp build) |
| AC-10 | Given a temp copy where a `skills/<name>/SKILL.md` has no front matter, invalid YAML, or an empty `description`, when the site builds, then the build exits non-zero and the log names that file. | test (failure build) |
| AC-11 | Given a temp copy with a skill directory whose name does not match the agent file-name rule (lower case, digits, `.`, `_`, `-`; no spaces), or whose route would clash with an existing page, when the site builds, then the build exits non-zero naming the directory. | test (failure build) |
| AC-12 | Given every HTML page in the built site, then no `href` resolves to a path under `<base>/phases/`, and the built site has no `phases/` directory. | test (static, all pages) |
| AC-13 | Given every page with the main menu, then `<nav aria-label="Main">` has exactly six links in the order Home, Pipeline, Skills, Agents, Walkthrough, Quick start; the third has text `Skills` and href `<base>/skills/`; on `/skills/` and every `/skills/<name>/` page that link is the one marked `aria-current`. | test (`header.test`) |
| AC-14 | Given the home page, then the Explore list links to `<base>/skills/` with the label `Skills`, has no `Phases` item, and the phase list (or #108 phase tiles) still has one entry per README phase row, each linking to `<base>/skills/<skill>/` where `<skill>` is that row's Skill cell (phase 0 → `sdlc`). | test (`content.test` / `tiles.test`) |
| AC-15 | Given `/pipeline/`, then each of the 8 phase panels still lists skill, agents and gate from the README, and its one "open" link points to `<base>/skills/<skill>/` for that row's skill, with link text from `site/_data/copy.yml` that names a skill page, not a phase page (A-3). | test (`pipeline.test`, static and browser) |
| AC-16 | Given the built site, when `link-check` (lychee) runs, then it reports zero broken internal links. | pipeline (CI link-check job) |
| AC-17 | Given each `skills/*/SKILL.md`, when its front matter is parsed as YAML, then `description` is non-empty, ends with `.`, and has an even number of `"` characters (no unclosed trigger quote); for `sdlc-build` and `sdlc-review` it also has at least one sentence after the trigger sentence saying what the skill does, in the same shape as the other eight. | test (static, YAML parse) |
| AC-18 | Given `site/test/key-pages.json`, then it lists `<base>/skills/` and exactly one skill page (`<base>/skills/sdlc-requirements/`, A-4) and no `/phases/` path; the a11y (axe), Lighthouse, cross-engine, theme and mobile checks that read it pass on those pages. | pipeline (CI) + test |
| AC-19 | Given the v0.3.0 copy check (`copy.test`, ADR 0028), then it passes; every v0.3.0 sentence that no longer appears (e.g. the home "Phases: what each stage does." line, phase page labels, "All phases") is covered by a named, reasoned exception or page mapping recorded in `copy-page-map.mjs` and the new ADR; all new visible text lives in `copy.yml`, in `site/_data/skill-tldr.yml` (TLDRs), or is generated source text. | test (`copy.test`) |
| AC-20 | Given `duplicates.test`, then it passes: no tracked file under `site/` copies a README or SKILL.md paragraph. | test |
| AC-21 | Given the whole site test suite (`npm test` in `site/`) and the CI workflow, then all pass, with page-count tests (`walkthrough.test`) counting one page per skill directory instead of 8 phase pages. | pipeline (CI) |
| AC-22 | Given each skill page `skills/<name>/index.html`, then the first content after the `<h1>` is one TL;DR block whose visible label is `TL;DR` (text from `copy.yml`) and whose text equals that skill's `site/_data/skill-tldr.yml` entry after whitespace is collapsed, rendered as escaped text; the SKILL.md body follows it. | test (static) + a11y test |
| AC-23 | Given a temp copy where (a) a skill folder with a `SKILL.md` has no `skill-tldr.yml` entry, (b) an entry is empty or whitespace only, or (c) an entry names a folder with no `skills/<name>/SKILL.md`, when the site builds, then the build exits non-zero and the log names that skill. | test (failure build, one case each) |
| AC-24 | Given each entry in `site/_data/skill-tldr.yml`, then it is one or two sentences, at most 200 characters after whitespace is collapsed, ends with `.`, and its collapsed text is not a substring of the collapsed README.md or any SKILL.md; and no TLDR text appears on `/skills/` or any page other than its own skill page. | test (static) |

## Non-functional requirements
| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Accessibility of `/skills/` and skill pages | axe: 0 violations, both themes; cards keyboard-reachable with one tab stop each; visible focus; reviewed by sdlc-accessibility-reviewer |
| NFR-2 | Performance | Lighthouse on the two new key pages meets the thresholds in `site/lighthouserc.json` (no new budget) |
| NFR-3 | Mobile layout | `mobile.test`: no horizontal scroll at the widths it already checks, on both new key pages |
| NFR-4 | Build is read-only on plugin files and fails loud (ADRs 0001, 0013) | `sync.test` git-status check unchanged; bad sources give a non-zero exit naming the file |
| NFR-5 | Output safety | skill bodies go through the existing `render_markdown` path (escaped HTML, no Liquid, unsafe attributes stripped); slug from folder name, never front matter |
| NFR-6 | No new dependency or service (UC3 contract) | `Gemfile.lock` and `package-lock.json` unchanged by this run |
| NFR-7 | Cross-epic order | No file touched by an open #96 ticket (#106–#113) is changed until that ticket merges or the owner says otherwise on #96; whichever lands second rebases |

## Assumptions
- ASSUMPTION A-1: the card's "one-line what" comes from the README Skills table "Does" cell for that skill, not the literal first sentence of `description`. Every description's first sentence is the "should be used when…" trigger sentence, not what the skill does, and splitting sentences inside quoted triggers ("is this feature done?") is unreliable. `wiring.test` already requires a README Skills row per skill folder, so a new skill still needs no site code change (its one TLDR entry aside, AC-9). (confirmed by owner at G1, 2026-12-22)
- ASSUMPTION A-2: the `<h1>` (skill name), `<title>` and one "All skills" back link are page chrome, not "extra fields", matching agent pages.
- ASSUMPTION A-3: the Pipeline link label becomes a new `copy.yml` string such as "Open skill page"; the key may be renamed from `pipeline.open_phase`.
- ASSUMPTION A-4: the key skill page is `/skills/sdlc-requirements/`, replacing the current key page `/phases/1-requirements/` (same SKILL.md).
- ASSUMPTION A-5: skill cards use the existing default icon; `icon.html` gets no new drawings.
- ASSUMPTION A-6: the home "## The phases" heading and per-phase list stay (owner: "tiles stay"); only their link targets change.
- ASSUMPTION A-7: line 3 of both files is cut off in the file itself (it ends mid-quote at `"implement issue` and `"review PR`). The fix completes the trigger list and adds the "what it does" sentence, written fresh from the skill body; no change to the body or front matter keys. If the text contains `#`, the value is quoted so YAML does not read it as a comment. `metadata.version` of the two files is bumped only if the release step asks for it.
- ASSUMPTION A-8: the TLDR file is `site/_data/skill-tldr.yml`, a YAML map of skill folder name to a plain-text string (no Markdown). The design step may rename the file but must keep one entry per skill folder in one site-only file.

## Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Epic #96 tickets (#108 tiles, #109 pipeline, header work) edit the same files around `/phases/` | Merge conflicts or #96 tests re-asserting `/phases/` links | Cross-epic notices posted on #96, #108, #109 (2026-12-22); NFR-7 ordering; plan sequences tickets that touch shared files last |
| `copy.test` (ADR 0028) requires every v0.3.0 sentence to stay on its page; phase pages disappear | Copy check fails | AC-19: named exceptions and page mapping, recorded in the new ADR |
| TLDR data file drifts from `skills/` (missing, empty or orphan entry) | Skill page with no TL;DR, or stale entry | AC-23: build fails naming the skill |
| TLDR text repeats README or SKILL.md wording | Duplicate content, `duplicates.test` red | AC-24 and AC-20: fresh text, substring check |
| Many tests hard-code `phases` (dir lists in injection/docs-build/sources-failure, `theme.test` key paths, `content.test`, `walkthrough.test` page count) | Missed reference leaves a red or stale test | AC-12 and AC-21; a grep for `phases` under `site/` at review shows only phase-concept uses (README phase data, pipeline) |
| Skill pages become the only rendered copy of SKILL.md; `sdlc` page must also cover Phase 0 | Phase 0 reader lands on the orchestrator page | Matches owner decision "Phase 0 links to the `sdlc` skill page" |
| Old `/phases/` URLs in external bookmarks 404 | Minor reader friction | Accepted by owner; the 404 page has the menu with Skills |

## Open questions
None. Resolved at G1 (2026-12-22): card summary is the README Skills "Does" cell (A-1); A-2 to A-5 confirmed; website-only TLDR added (AC-22 to AC-24, A-8).
