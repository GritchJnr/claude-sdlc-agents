<!-- sdlc:requires {"headings":["## AC → design map"],"tables":[["AC","Satisfied by","How it will be tested"]]} -->
# Design: Skills section on the site

Spec: `spec.md` · ADRs: [0031](../../adr/0031-one-site-page-per-skill-folder.md), [0032](../../adr/0032-skill-tldr-site-data-file.md), [0033](../../adr/0033-copy-baseline-retires-phase-routes.md) · Epic: #147 · Type: enhancement (UC3) · Specialist: sdlc-accessibility-reviewer

## Overview
A new generator file, `site/_plugins/sdlc_skills.rb`, gives each `skills/<name>/SKILL.md` a page at `/skills/<name>/`. Each page shows a website-only TL;DR from `site/_data/skill-tldr.yml` and then the SKILL.md body, through the existing safe renderer. `/skills/` is a card index like `/agents/`. Each card shows the skill name and its README Skills "Does" cell. The phase pages, their layout and the `/phases/` index are deleted. Every link to them (menu, home, pipeline "open" link, tests, key pages) moves to `/skills/<skill>/`. The v0.3.0 copy check retires the phase routes by name (ADR 0033). The step lives in its own file so that only a small deletion touches `sdlc_sources.rb`, which #109 also edits. The owner waived NFR-7 for this run on 2026-12-22: the switchover PR merges first, and open #96 work rebases onto it.

## Context
- **Stack:**
  - Jekyll 4 (Ruby, `site/Gemfile`) built in GitHub Actions (`.github/workflows/site.yml`) and deployed to GitHub Pages under `/claude-sdlc-agents`.
  - Tests are `node --test test/*.test.mjs` in `site/` (static HTML parsing, temp-copy builds, Playwright + axe on three engines, LHCI, lychee).
- **Existing parts this builds on:**
  - `SdlcSources` helpers: `split_front_matter`, `section`, `table`, `cells`, `strip_code`, `render_markdown`, `doc_index`, `fail!`.
  - Layouts: `agent.html` (pattern), `phase.html` (to delete).
  - Includes and data: `agent-card.html`, `icon.html` (unknown name → `default` icon), `nav.yml` (six links, C25), `copy.yml`.
- **Spec constraints:**
  - Six menu links.
  - No redirects.
  - No extra fields on skill pages.
  - No new dependency (NFR-6).
  - Plugin files are read-only at build (NFR-4).
  - NFR-7 (open #96 tickets go first) is waived by the owner for this run (2026-12-22, recorded on #96). This run merges first; #96 tickets and PR #142 rebase onto it.
- **Not changed:** `/pipeline/` panels (skill, agents and gate stay), `site.data.readme.phases`, the hero diagram, `/use-cases/` (planned by #80 and #81, not built yet), historical run docs, ADRs other than the status line in D-4.

## Components
| ID | Component | New/changed | Responsibility |
|---|---|---|---|
| C1 | `site/_plugins/sdlc_skills.rb` (`SdlcSkills` module + `Jekyll::Generator`, `priority :high`) | New | Lists skill folders, checks names and routes, parses front matter, joins README Skills rows and TL;DR entries, renders bodies, sets `site.data.skills`, and adds one `PageWithoutAFile` per skill (layout `skill`, `render_with_liquid: false`). Also checks that every README phase-row Skill cell has a skill page. |
| C2 | `site/_plugins/sdlc_sources.rb` | Changed (deletion only) | Remove `generate_phase_pages`, `render_skill`, `skill_path` and the call in `generate`. Fix the module comment that still mentions phase pages. No other edit. |
| C3 | `site/_layouts/skill.html` | New | `<article class="skill">`: `<h1>` skill name, then the TL;DR block (C5), then `<p><a href="/skills/">{{ copy.skills.all }}</a></p>`, then `<div class="skill-body" data-source="skills/<name>/SKILL.md">{{ content }}</div>`. No `<dl>`. |
| C4 | `site/skills/index.md` + `site/_includes/skill-card.html` | New | Front matter `title: Skills` (literal, because front matter cannot read Liquid; it equals `copy.skills.title` by value), `width: wide`. `<h1>` from `copy.skills.title`, intro `copy.skills.intro`, `<ul class="cards">` with one `skill-card` per `site.data.skills` entry. Card: `<li class="card">`, then `.card__head` holding `{% include icon.html name="skill" %}` (default icon) and `<p class="card__title"><a href=…>name</a></p>`, then `<p class="card__summary">` with the Does cell. One link per card, stretched by the existing `.card__title a::after`. |
| C5 | TL;DR block (in C3) + `site/_data/skill-tldr.yml` | New | ADR 0032 markup and data. 10 entries written fresh (≤ 200 chars, 1–2 sentences, ends with `.`). |
| C6 | `site/_data/copy.yml` | Changed | Add `skills.title` "Skills", `skills.intro` (≤ 20 words), `skills.all` "All skills", `skills.tldr` "TL;DR". Rename `pipeline.open_phase` to `pipeline.open_skill` with the value "Open skill page". |
| C7 | `site/_data/nav.yml` | Changed | Third link becomes `label: Skills`, `path: /skills/`. Still six links. |
| C8 | `site/index.md` | Changed | Explore line becomes `[Skills](/skills/): what each skill does and how to run it.` (ADR 0033 rewording). "The phases" list (or the #108 tiles) keeps one item per phase row, with each href `/skills/<phase.skill>/`. |
| C9 | `site/_includes/pipeline.html` | Changed | The "open" link's href is `/skills/<p.skill>/` and its text is `copy.pipeline.open_skill`. |
| C10 | `site/assets/css/site.css` | Changed | Rename `.phase-meta`, `.phase h2` and `.skill-body` rules to `.skill` (drop the `.phase-meta` selectors). Add `.skill-tldr` (token colours only, `--color-fg` on `--color-surface`, left border `--color-accent`, `--space-*` padding, label in `--font-mono`). No new tokens. |
| C11 | Deleted | Removed | `site/_layouts/phase.html`, `site/phases/index.md`, `site/test/phases-injection.test.mjs` (replaced by C14). |
| C12 | `skills/sdlc-build/SKILL.md`, `skills/sdlc-review/SKILL.md` | Changed (front matter `description` only) | Complete the cut-off trigger list and add a "what it does" sentence (spec A-7). The value is double-quoted with inner quotes escaped, or a folded block scalar, so `#` is not read as a comment. |
| C13 | `site/test/skills.test.mjs` | New | Static checks on `_site` and sources: AC-1 to 7, 12, 17, 22, 24 (see map). Has its own README Skills parser (not the generator's), in the `sources.mjs` style. |
| C14 | `site/test/skills-injection.test.mjs` + `site/test/fixtures/skill-injection.md` | New | AC-8. Temp copy with `skills/sdlc-zz-inject/SKILL.md` (hostile body), a README row and a TL;DR entry. |
| C15 | `site/test/skills-failure.test.mjs` | New | AC-9, 10, 11, 23. Temp-copy builds, one case per bullet, each asserting the exit code and the named file or skill. |
| C16 | Existing tests updated | Changed | `header.test` (section map `/skills/`), `content.test` (nav routes, landing links, route list, phase-page tests replaced by skill-page index tests), `pipeline.test` (href and label, static and browser), `walkthrough.test` (page count formula), `theme.test` (key paths), `copy.test` + `copy-page-map.mjs` + `helpers.mjs` (ADR 0033), `agents-injection.test`, `docs-build.mjs`, `sources-failure.test` (`"phases"` → `"skills"` in the copied dir lists), `tiles.test` if #108 has merged (href). |
| C17 | `site/test/key-pages.json` | Changed | `{ "slug": "skills", "path": "/claude-sdlc-agents/skills/" }` and `{ "slug": "skill-sdlc-requirements", "path": "/claude-sdlc-agents/skills/sdlc-requirements/" }` replace the two phase entries. Still 8 entries. |
| C18 | `site/README.md` | Changed | One short "Skill pages" note: the source folder, the TL;DR file, failure rules and the no-redirect decision. Optional; it lands with C16 in the switchover PR. #113 rebases over it. |

## Data
- **`site/_data/skill-tldr.yml` (new).** A mapping from `<skill folder name>` to a plain string. Site content, not a data store: it is read-only at build, versioned, has no runtime writes and holds no personal data (ADR 0032). Reversed by deleting the file together with C1 and C3.
- **`site.data.skills` (in memory, built by C1).** An array sorted by `name`, each entry holding:
  - `name`: the folder name;
  - `slug`: the same as `name`;
  - `file`: `skills/<name>/SKILL.md`;
  - `summary`: the README Does cell, with backticks stripped and whitespace collapsed;
  - `tldr`: collapsed;
  - `description`: from front matter, kept for checks but not rendered;
  - `body`: removed before it goes into the page data.
- **README.** The `## Skills` table (`Skill | Used by | Does`) is parsed with the existing `section` + `table`, under the new table name `skills`. No change to the README.
- **Plugin files.** Only the C12 front matter edits. No migrations.

## Interfaces
**Routes** (`<base>` = `/claude-sdlc-agents`)
| Route | Source | Notes |
|---|---|---|
| `<base>/skills/` | `site/skills/index.md` | Menu slot 3, `aria-current="page"` |
| `<base>/skills/<name>/` | C1, one per `skills/<name>/SKILL.md` | Menu "Skills" gets `aria-current="true"` through the existing prefix rule in `nav.html`, which needs no change |
| `<base>/phases/…` | removed | 404, no redirect |

**Generator contract (C1)**: failures and messages. Each one goes through `SdlcSources.fail!`, which gives a non-zero exit and an `sdlc_sources:` prefix.
| Case | Message names |
|---|---|
| A folder with `SKILL.md` whose name fails `\A[a-z0-9][a-z0-9._-]*\z` | `skills/<dir>` |
| Route `/skills/<name>/` already in `site.pages` urls | `skills/<name>` and the route |
| No front matter, invalid YAML, not a mapping | `skills/<name>/SKILL.md` (existing `split_front_matter` messages) |
| Empty `description` | `skills/<name>/SKILL.md` |
| No README Skills row for a folder, or a row with no folder | `README.md`, the table `skills` and the skill |
| README phase-row Skill cell with no skill page | `README.md` and the phase |
| `skill-tldr.yml` missing or not a mapping, missing entry, non-string or blank entry, orphan key | `_data/skill-tldr.yml` and the skill |

Folders without `SKILL.md` and plain files in `skills/` are ignored (wiring.test already flags a folder with no SKILL.md). The `doc_map` for link rewriting is rebuilt with `SdlcSources.doc_index(site, root)`. It is the same pure function the first generator uses, so skill pages get the ADR 0013 link rule.

**Liquid data used by layouts:**
- `page.skill`: `name`, `file`, `summary`;
- `page.tldr`;
- `site.data.skills`;
- `site.data.copy.skills.*`;
- `site.data.copy.pipeline.open_skill`.

Every value is output with `| escape`.

## AC → design map
| AC | Satisfied by | How it will be tested |
|---|---|---|
| AC-1 | C1, C4 | `skills.test`: count of `ul.cards > li.card` on `/skills/` = dirs in `skills/` with `SKILL.md` (read from disk); set of hrefs = set of dirs |
| AC-2 | C1 sort (byte order) | `skills.test`: card names in order = `[...names].sort()` (JS default sort is UTF-16 order, the same as byte order for this ASCII rule) |
| AC-3 | C4, `icon.html`, existing `.card__title a::after` | `skills.test`: per card, one `a`, href `<base>/skills/<name>/`, `svg[aria-hidden="true"]`, a `.card__summary`; `a11y.test` (key page `/skills/`, both themes) and browser click at the card corner navigates |
| AC-4 | C1 summary from README Does cell | `skills.test`: collapsed `.card__summary` = the test's own README parse of the Does cell with backticks stripped; no `. ` inside; no ≥ 40-char run shared with that SKILL.md body |
| AC-5 | C1 page per folder, C3 `<h1>`, default `<title>` | `skills.test`: `skills/<name>/index.html` exists; `<h1>` and `<title>` start with `<name>` |
| AC-6 | C3 | `skills.test`: `article.skill` has no `dl`; children in order are `h1`, `.skill-tldr`, `p > a[href=<base>/skills/]` (only link outside the body), `.skill-body[data-source]`; body HTML = `render_markdown` output, checked through the fixture in AC-8 and the paragraph check in AC-7 |
| AC-7 | C11 deletion, C1 | `skills.test`: for each SKILL.md, the `longUnits` paragraphs (same helper as `duplicates.test`) are found in `skills/<name>/index.html` and in no other built page |
| AC-8 | C1 → `render_markdown` | `skills-injection.test` (C14): the same assertions as today's `phases-injection` (no `<script>`, no `on*`/`style`, Liquid shown as text, build exit 0) on `skills/sdlc-zz-inject/index.html` |
| AC-9 | C1 (data-driven), C5 | `skills-failure.test`: temp copy, add folder + README row + one TL;DR line only, build, card count +1 and page exists; `git status` under `site/` in the temp copy shows only `_data/skill-tldr.yml` |
| AC-10 | C1 front matter checks | `skills-failure.test`: 3 cases (no front matter, bad YAML, empty description), exit ≠ 0, log matches the file path |
| AC-11 | C1 name and route checks | `skills-failure.test`: a folder `Bad Name` and a clash (temp `site/skills/sdlc-x.md` with `permalink: /skills/sdlc-x/` plus folder `sdlc-x`), exit ≠ 0, log names the directory |
| AC-12 | C2, C3, C7–C9, C11 | `skills.test`: no `href` under `<base>/phases/` on any page; `_site/.../phases` does not exist |
| AC-13 | C7, existing `nav.html` | `header.test`: section map `["/skills/", "/skills/"]`; six links in order, third text `Skills`, href `<base>/skills/`; `aria-current` on `/skills/` and every skill page |
| AC-14 | C8 | `content.test` (or `tiles.test` once #108 merges): the Explore item links `<base>/skills/` with text `Skills`, no `Phases` item; one phase entry per README row linking `<base>/skills/<skill>/` |
| AC-15 | C9, C6 | `pipeline.test` static + browser: 8 panels, open link href `<base>/skills/<p.skill>/`, text = `copy.pipeline.open_skill` and contains "skill" |
| AC-16 | All link changes | CI `link-check` job (lychee), unchanged config |
| AC-17 | C12 | `skills.test`: YAML-parse each front matter (Ruby `YAML.safe_load` via `spawnSync`, as `copy.test` does); `description` non-empty, ends `.`, even count of `"`; for build and review at least two sentences, the last not starting "This skill should be used" |
| AC-18 | C17 | `skills.test`: `key-pages.json` holds `<base>/skills/` and exactly one `<base>/skills/<name>/` (`sdlc-requirements`), no `/phases/`; CI a11y, LHCI, engines, theme and mobile jobs read it |
| AC-19 | ADR 0033, C6, `copy-page-map.mjs`, `helpers.mjs` | `copy.test` green, plus shape tests: `BASELINE_REWORDED` has exactly 2 keys, `BASELINE_DROPPED_LABELS` exactly `Phases` (and no nav link `Phases`), `BASELINE_RETIRED` = `/phases/` + one per v0.3.0 phase route |
| AC-20 | C5 written fresh | `duplicates.test` unchanged and green (it already scans every tracked `site/` file, so it covers `skill-tldr.yml`) |
| AC-21 | C16 | `npm test` + CI green; `walkthrough.test` count = 9 fixed pages (home, 404, agents index, skills index, pipeline, quick-start, walkthrough index, 2 run pages, adjusted for #113's added run page if merged) + skill dirs + agent files |
| AC-22 | C3, C5, C6 | `skills.test`: first element after `h1` is `.skill-tldr`; label text = `copy.skills.tldr`; collapsed `.skill-tldr__text` = YAML entry; no tag inside the text; `a11y.test` contrast on the key skill page, both themes |
| AC-23 | C1 TL;DR checks | `skills-failure.test`: 3 cases (missing entry, blank entry, orphan key), exit ≠ 0, log names the skill |
| AC-24 | C5 | `skills.test`: per entry ≤ 200 chars collapsed, 1–2 sentences, ends `.`, not a substring of collapsed README or any SKILL.md; each TL;DR text appears in exactly one built page, its own |
| NFR-1 | C3, C4, C10 | `a11y.test` axe (both themes) on the 2 new key pages; `docs.test`-style full axe is not needed (not doc pages). Keyboard: one tab stop per card (browser test counts focusable elements in `ul.cards`). Accessibility reviewer at G4 |
| NFR-2 | C17 | LHCI on PRs (key scope, ADR 0029) with the existing `lighthouserc.json` |
| NFR-3 | C10 | `mobile.test` on key pages, unchanged |
| NFR-4 | C1 reads only | `sync.test` git-status check unchanged; C15 failure cases |
| NFR-5 | C1, C3 | AC-8 fixture; slug from folder name (C15 name case) |
| NFR-6 | — | Reviewer checks that `Gemfile.lock` and `package-lock.json` are not in the diff |
| NFR-7 | Waived (owner, 2026-12-22, on #96) | No `blocked by` on #96 tickets. Reviewer checks the switchover PR builds on current `main`, whatever #96 work has merged by then; the overlap table below lists what #96 must change after rebasing |

## Security
- **Untrusted input:** SKILL.md bodies, front matter, README cells and TL;DR text are all treated as untrusted.
  - Bodies go only through `render_markdown`, which escapes HTML, strips `on*`/`style`, sends no Liquid (`render_with_liquid: false`) and neutralises link schemes.
  - Cells and TL;DR text are output with `| escape` in layouts.
- **Routes:** the route comes from the folder name after the regex. Front matter never shapes a URL or file path.
- **Fail loud:** route clashes fail the build, so a skill cannot shadow a page.
- **No secrets, auth or runtime input.** The site stays static, with the CSP from ADR 0007 unchanged and no new JS.

## Deployment and operations
- **CI:** no workflow change. `site.yml` already triggers on `skills/**`. Key-page counts stay at 8, so the LHCI count step is unchanged.
- **Contact sheet:** because the key slugs change, it shows `skills` and `skill-sdlc-requirements` as new pages and drops the two phase slugs. The PR description says this is expected.
- **Deploy:** the usual Pages deploy on merge to `main`. Old `/phases/` URLs 404 from that deploy on, as the owner accepted.
- **Rollback:** revert the merge commit(s). There is no data to migrate. TL;DR and front matter edits revert with the same commits.

## Test strategy
| Type | Where | Covers |
|---|---|---|
| Static HTML/data (node, parse `_site` and sources) | `skills.test` (new), `content.test`, `header.test`, `pipeline.test` static | AC-1–7, 12–15, 17, 18, 22, 24 |
| Temp-copy builds | `skills-injection.test`, `skills-failure.test` (new) | AC-8–11, 23, NFR-4/5 |
| Copy and duplicate guards | `copy.test` + `copy-page-map.mjs`, `duplicates.test` | AC-19, 20 |
| Browser (Playwright, 3 engines on key pages) | `a11y`, `theme`, `mobile`, `engines`, `pipeline` browser | AC-3, 13, 15, 22, NFR-1, 3 |
| Pipeline | CI link-check, LHCI | AC-16, 21, NFR-2 |
| Manual (G4, visual-check PR) | Screenshots of `/skills/` and `/skills/sdlc-requirements/` in both themes | Card look matches agent cards; TL;DR block is readable and not mistaken for a heading; focus ring on a card |

Test data:
- Fixture `test/fixtures/skill-injection.md`, the renamed and adapted phase fixture.
- Temp folders named `sdlc-zz-*`, so they sort last and never collide.
- Counts and names are always read from disk or the README, never typed in.

## Cross-epic overlap (NFR-7 waived)
The owner waived NFR-7 for this run on 2026-12-22 (the spec allows "or the owner says otherwise on #96"; the orchestrator records it as a comment on #96). The switchover PR merges as soon as it is ready, before epic #96's open tickets (#106–#113) and PR #142. Those rebase onto it and link to `/skills/`.

If any #96 work has already merged when the switchover PR is ready, that PR rebases on `main` and updates it too (for example `tiles.test` if #108 is in, the walkthrough count if #113 is in).

**What #96 tickets and PR #142 must change after rebasing:**
| File | Ticket / PR | Change after rebase |
|---|---|---|
| `site/_plugins/sdlc_sources.rb` (C2) | #109 | `generate_phase_pages`, `render_skill`, `skill_path` are gone; do not reintroduce them. Skill pages come from `sdlc_skills.rb` |
| `site/_data/copy.yml` (C6) | #106 (PR #118), #107, #111, #113 | Keep the `skills.*` keys; use `pipeline.open_skill`, not `pipeline.open_phase` |
| `site/index.md` (C8) | #108 | Phase tile hrefs are `/skills/<phase.skill>/` (phase 0 → `sdlc`); Explore line is `Skills: what each skill does and how to run it.` |
| `site/test/tiles.test.mjs` | #108 | Assert tile hrefs `<base>/skills/<skill>/`, not `/phases/<slug>/` |
| `site/_includes/pipeline.html` (C9) | #109 | The "open" link goes to `/skills/<phase.skill>/` with `copy.pipeline.open_skill` |
| `site/assets/css/site.css` (C10) | #106 (PR #118), #107, #108, #109, #110, #111, #112 | Keep the skill card and TL;DR rules; no `/phases/`-only selectors |
| `site/test/header.test.mjs` | #106 (PR #118), #107, #110 | Section map uses `/skills/` with label `Skills`; no `Phases` link |
| `site/test/content.test.mjs` | #113, PR #142 (ci/parallel-lighthouse) | Nav routes and route list use `/skills/`; no `/phases/` routes or phase-page tests |
| `site/test/pipeline.test.mjs` | #107, #109, #110 | Expect the `/skills/<skill>/` href and "Open skill page" label |
| `site/test/copy.test.mjs` | #108 | Keep the ADR 0033 retired-route list and rewording entry |
| `site/test/a11y.test.mjs` (only if a one-tab-stop check is added there) | #107, #108, #111, #112 | Keep the check |
| `site/test/walkthrough.test.mjs` | #113 | Page count formula counts skill dirs, not phase rows, plus #113's added run page |
| `site/README.md` (C18) | #113 | Keep the "Skill pages" note |

**Ordering consequence for the plan:**
1. The C12 description fix (with its AC-17 check in a new test file) can merge on its own at any time.
2. Adding skill pages alone breaks the route-count checks in `content.test` and `walkthrough.test`, and AC-7 (SKILL.md on two pages). So the switch lands in one PR: C1–C11, C16, C17 (C18 optional).
3. That PR has no `blocked by` on #106–#113 or PR #142.

## Decisions
| ADR | Decision |
|---|---|
| [0031](../../adr/0031-one-site-page-per-skill-folder.md) | One page per `skills/*/SKILL.md` from a new generator file. Card summary from the README Does cell. Phase pages removed with no redirects. Supersedes the "one page per README phase row" part of 0001 |
| [0032](../../adr/0032-skill-tldr-site-data-file.md) | TL;DRs in `site/_data/skill-tldr.yml`. The generator checks presence; tests check the prose rules |
| [0033](../../adr/0033-copy-baseline-retires-phase-routes.md) | The copy check retires the phase routes through a computed list, drops the `Phases` label, and rewords the home line. Amends 0028 |

**D-4: status lines on older ADRs.** The repo's convention, seen in 0001–0004, 0007, 0008, 0010 and 0013, is that a later ADR changing part of an earlier one adds a single line under the earlier one's header, naming the new ADR, what it changes and the feature. A whole replacement changes the `Status:` field, as in 0009 and 0012. These lines were added in this design's docs PR, with no other edit to those files:
- **0001:** a new line after its existing "Amended by" line: `Superseded in part by [0031](0031-one-site-page-per-skill-folder.md) (one page per skill folder replaces one page per README phase row), skill-pages.`
- **0028:** a line under the header: `Amended by [0033](0033-copy-baseline-retires-phase-routes.md) (named retirement of the phase routes, the Phases label drop and one more rewording), skill-pages.`
- **0013 and 0029:** no line. Their decisions are unchanged. Skill pages follow the 0013 link rule as the phase pages did, and the key-page count stays at 8 for 0029. Only the page names change.

## Alternatives considered
- **Extend `sdlc_sources.rb` in place.** Rejected: it mixes a large rewrite into a file #109 also edits, so #109's rebase would conflict. A separate file keeps that edit a pure deletion. (ADR 0031)
- **Redirect `/phases/` pages with meta-refresh stubs.** Rejected by the owner ("let them 404"). Stubs would also add pages that every-page tests would need to handle.
- **Show the description or "Used by" on cards.** Rejected: the owner chose name + one-line "what". The description opens with the trigger sentence.
- **Put the TL;DR in `copy.yml` or front matter.** Rejected in ADR 0032.
- **Keep phase pages as thin pages that link to skills.** Rejected: it keeps the concept/implementation mix the epic removes, and the per-phase view already exists on `/pipeline/`.
- **Rename only the menu label and keep `/phases/` URLs.** Rejected: spark and triage would still have no page, and the URL would mislabel the content.
