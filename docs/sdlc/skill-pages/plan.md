# Plan: Skills section on the site

Spec: `spec.md` (G1, AC-1 to AC-24, NFR-1 to NFR-7) · Design: `design.md` (G2, C1 to C18) · ADRs: 0031, 0032, 0033 · Epic: #147 · Type: enhancement (track UC3) · Specialist: sdlc-accessibility-reviewer

## Planning decisions
| # | Decision | Why |
|---|---|---|
| P-1 | The switchover (C1 to C11, C16, C17) is one ticket and one PR, T-3. It is not split into tickets that would leave `main` red. | Design "Ordering consequence": skill pages next to phase pages break the route counts in `content.test` and `walkthrough.test`, and break AC-7 (SKILL.md on two pages). Deleting phase pages first breaks every link to them. |
| P-2 | Work that can merge alone while `main` stays green is moved out of T-3: the description fix (T-1), the TL;DR data file and its prose checks (T-2), and the extra fail-loud rules with their temp-copy tests plus the `site/README.md` note (T-4). | Keeps T-3 at L. T-2 is safe before T-3: Jekyll loads `skill-tldr.yml` into `site.data` but nothing renders it, and `copy.test` only allows data values on walkthrough pages, so an unrendered file adds no visible text. |
| P-3 | T-3 stays reviewable as one PR with ordered commits, one per component group (see T-3 "Commit order"). Only the PR head has to be green; the intermediate commits do not. | The atomic rule is about `main`. Commits let the reviewer read C1, the pages, the link switch and the tests one at a time. |
| P-4 | T-3 builds the happy path. Missing or invalid front matter already fails through the existing `split_front_matter` (AC-10 in part). T-4 adds the rest of the generator contract table (empty `description`, name regex, route clash, README row join, phase-row Skill cell, TL;DR presence) together with `skills-failure.test`. | Each rule lands with the test that proves it (red first, then green), in a PR small enough to review. Until T-4 merges, T-2's key-set check (TL;DR keys = skill folders) and `wiring.test` (README row per skill folder) hold the same line at test time. |
| P-5 | NFR-7 is waived (owner, 2026-12-22, recorded on #96). No ticket is blocked by #106 to #113 or PR #142. If any of them merges first, T-3 rebases and updates the matching tests (design "Cross-epic overlap" table). | Owner decision. |
| P-6 | This run adds no walkthrough run page (no `site/_data/walkthrough/skill-pages.yml`). | Not in the spec. This plan and the other run docs are not rendered as site pages, so they cannot hit the `blob/main` link issue. |
| P-7 | Release follows UC3 "Batched release": the release phase adds a `## [Unreleased]` changelog entry and does not bump the version or tag (see "Release phase"). | `config/tracks.json` UC3 `after` step `batched-release`. The template has no release ticket. |

## Build order
T-1 → T-2 → T-3 → T-4 → release phase (batched) → sign-off → G5

```
T-1 ── T-2 ── T-3 ── T-4 ── release (batched) ── G5
```

- T-2 depends on T-1 because both edit the new `site/test/skills.test.mjs`, and T-2's "not a substring of any SKILL.md" check must run on the fixed descriptions.
- T-3 depends on T-2 because the skill layout renders the TL;DR entries.
- T-4 depends on T-3 because it adds rules to the generator T-3 creates.
- No arrow comes from #96 work (P-5). No cycles.

## Ticket summary
| Ticket | Title | Size | Depends on | ACs / NFRs | Visual check | A11y reviewer |
|---|---|---|---|---|---|---|
| T-1 | Complete the `sdlc-build` and `sdlc-review` descriptions | S | none | AC-17, NFR-6 | no (no change under `site/assets/`, `site/_layouts/`, `site/_includes/`) | no |
| T-2 | Add the website TL;DR data file with its prose checks | S | T-1 | AC-20, AC-24 (source rules), NFR-6 | no (data file only, not rendered yet) | no |
| T-3 | Switch the site from Phases to Skills | L | T-2 | AC-1 to AC-8, AC-10 (part), AC-12 to AC-16, AC-18, AC-19, AC-20, AC-21, AC-22, AC-24 (page rule), NFR-1 to NFR-6 | **yes** | **yes** |
| T-4 | Make the skill build fail loud on bad sources | M | T-3 | AC-9, AC-10, AC-11, AC-23, NFR-4, NFR-5, NFR-6 | no (generator, tests and `site/README.md` only) | no |

Counts: S = 2, M = 1, L = 1. Four implementer tickets. Visual check and accessibility review on T-3 only.

## AC coverage
| AC | Tickets |
|---|---|
| AC-1 | T-3 |
| AC-2 | T-3 |
| AC-3 | T-3 |
| AC-4 | T-3 |
| AC-5 | T-3 |
| AC-6 | T-3 |
| AC-7 | T-3 |
| AC-8 | T-3 (`skills-injection.test` replaces `phases-injection.test` in the same PR) |
| AC-9 | T-4 |
| AC-10 | T-3 (no front matter and invalid YAML fail through `split_front_matter`); T-4 (empty `description` rule and all three temp-copy cases) |
| AC-11 | T-4 |
| AC-12 | T-3 |
| AC-13 | T-3 |
| AC-14 | T-3 |
| AC-15 | T-3 |
| AC-16 | T-3 (CI link-check on the PR); every later ticket keeps it green |
| AC-17 | T-1 |
| AC-18 | T-3 |
| AC-19 | T-3 |
| AC-20 | T-2 (`duplicates.test` scans `skill-tldr.yml`); T-3 (no SKILL.md paragraph copied into `site/`) |
| AC-21 | T-3 (page-count formula and every renamed test); every ticket keeps `npm test` and CI green |
| AC-22 | T-3 |
| AC-23 | T-4 |
| AC-24 | T-2 (length, sentences, final `.`, not a substring of README or any SKILL.md, keys = skill folders); T-3 (each TL;DR appears only on its own skill page) |
| NFR-1 | T-3 (axe both themes on the two new key pages, one tab stop per card, accessibility reviewer) |
| NFR-2 | T-3 (LHCI on the new key pages, `lighthouserc.json` unchanged) |
| NFR-3 | T-3 (`mobile.test` on the new key pages) |
| NFR-4 | T-3 (`sync.test` git-status unchanged); T-4 (fail-loud cases name the file) |
| NFR-5 | T-3 (`skills-injection.test`, route from folder name); T-4 (name regex and route clash) |
| NFR-6 | Every ticket: `site/Gemfile.lock` and `site/package-lock.json` not in the diff |
| NFR-7 | Waived by the owner (P-5); no ticket carries a `blocked by` on #106 to #113 or PR #142 |

## Tickets

### T-1: Complete the `sdlc-build` and `sdlc-review` descriptions
- **Goal:** Both SKILL.md `description` values close their trigger list and say what the skill does, and a test guards every skill's description.
- **ACs:** AC-17; NFR-6
- **Size:** S
- **Depends on:** none
- **Likely files:**
  - `skills/sdlc-build/SKILL.md`, `skills/sdlc-review/SKILL.md` (front matter line 3 only, C12)
  - `site/test/skills.test.mjs` (new, C13; this ticket adds only the AC-17 block)
- **Test approach:**
  - Red first: `skills.test` YAML-parses each `skills/*/SKILL.md` front matter with Ruby `YAML.safe_load` through `spawnSync`, as `copy.test` does. It fails today on the two cut-off values.
  - Per skill: `description` non-empty, ends with `.`, even count of `"`.
  - For `sdlc-build` and `sdlc-review`: at least two sentences, and the last one does not start with "This skill should be used".
  - The skill list is read from disk, never typed in.
  - `wiring.test` and the rest of `npm test` stay green.
- **Notes:**
  - Spec A-7: write the new sentence fresh from the skill body, in the same shape as the other eight descriptions (trigger sentence, then what it does). Quote the value (double quotes with inner quotes escaped, or a folded block scalar) so `#` is not read as a YAML comment.
  - Do not change the body or any other front matter key.
  - ASSUMPTION: `metadata.version` is not bumped here. The release phase decides (spec A-7).
  - The new text must not repeat a README sentence word for word, or T-2's substring check and `duplicates.test` may trip later.
  - `site.yml` runs on `skills/**`, so the full site CI runs on this PR. The phase pages still render the SKILL.md body, which is unchanged, so no page output changes.

### T-2: Add the website TL;DR data file with its prose checks
- **Goal:** `site/_data/skill-tldr.yml` holds one fresh TL;DR per skill folder, and tests hold it to the AC-24 prose rules, before any page renders it.
- **ACs:** AC-24 (source rules), AC-20; NFR-6
- **Size:** S
- **Depends on:** T-1 (same test file; the substring check runs on the fixed descriptions)
- **Likely files:**
  - `site/_data/skill-tldr.yml` (new, C5, ADR 0032): a YAML map of skill folder name to a plain string, 10 entries
  - `site/test/skills.test.mjs` (adds the TL;DR source block)
- **Test approach:**
  - Red first: the block fails while the file is missing.
  - Keys = the set of `skills/<name>/` folders that hold a `SKILL.md`, read from disk (no missing, no orphan key).
  - Each value is a string with no Markdown or HTML characters (`<`, `>`, `` ` ``, `*`, `[`). After whitespace is collapsed it is at most 200 characters, has one or two sentences and ends with `.`.
  - The collapsed value is not a substring of the collapsed `README.md` or any collapsed SKILL.md.
  - `duplicates.test` stays green unchanged; it already scans every tracked file under `site/`.
  - `copy.test` stays green: the file is not rendered, and data values only count on walkthrough pages.
- **Notes:**
  - Write all 10 TL;DRs fresh, including `sdlc-spark` and `sdlc-triage`. Plain words, active voice, no README or SKILL.md phrasing.
  - The owner reads the 10 strings at G4 before merge. The PR description lists them in a table.
  - The page-side rule of AC-24 (each TL;DR appears only on its own skill page) lands in T-3.

### T-3: Switch the site from Phases to Skills
- **Goal:** `/skills/` and one page per skill folder replace `/phases/`. Every site link, the menu, the home page, the pipeline "open" link, the key pages and the tests point at `/skills/`, and the whole CI is green.
- **ACs:** AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-10 (part, P-4), AC-12, AC-13, AC-14, AC-15, AC-16, AC-18, AC-19, AC-20, AC-21, AC-22, AC-24 (page rule); NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6
- **Size:** L (the upper bound; P-2 moved everything that can merge alone into T-1, T-2 and T-4)
- **Depends on:** T-2. Not blocked by #106 to #113 or PR #142 (P-5).
- **Specialist reviewer:** sdlc-accessibility-reviewer (touches site HTML and CSS)
- **Visual check:** **yes** (`site/_layouts/skill.html`, `site/_includes/skill-card.html`, `site/_includes/pipeline.html`, `site/assets/css/site.css`; `site/_layouts/phase.html` deleted)
- **Likely files:**
  - New: `site/_plugins/sdlc_skills.rb` (C1), `site/_layouts/skill.html` (C3), `site/skills/index.md`, `site/_includes/skill-card.html` (C4), `site/test/skills-injection.test.mjs`, `site/test/fixtures/skill-injection.md` (C14)
  - Changed: `site/_plugins/sdlc_sources.rb` (C2, deletion only), `site/_data/copy.yml` (C6), `site/_data/nav.yml` (C7), `site/index.md` (C8), `site/_includes/pipeline.html` (C9), `site/assets/css/site.css` (C10), `site/test/key-pages.json` (C17), `site/test/skills.test.mjs` (page blocks)
  - Changed tests (C16): `header.test`, `content.test`, `pipeline.test`, `walkthrough.test`, `theme.test`, `copy.test`, `copy-page-map.mjs`, `helpers.mjs`, `agents-injection.test`, `docs-build.mjs`, `sources-failure.test`, plus `tiles.test` if #108 has merged
  - Deleted (C11): `site/_layouts/phase.html`, `site/phases/index.md`, `site/test/phases-injection.test.mjs`
- **Commit order** (one PR; only the head must be green, P-3):
  1. `sdlc_skills.rb` happy path. It lists folders, parses front matter with `split_front_matter`, joins the README Skills "Does" cell as `summary` and the TL;DR, renders the body with `render_markdown`, sets `site.data.skills` sorted by name, and adds one page per skill (`render_with_liquid: false`, slug from the folder name). It rebuilds `doc_map` with `doc_index`.
  2. `skill.html`, `skill-card.html`, `skills/index.md`, the `copy.yml` keys (`skills.title`, `skills.intro`, `skills.all`, `skills.tldr`, and `pipeline.open_phase` renamed to `pipeline.open_skill` = "Open skill page"), and the `site.css` `.skill` and `.skill-tldr` rules (tokens only, no new tokens).
  3. Link switch: `nav.yml` third link `Skills` → `/skills/`; `index.md` Explore line `[Skills](/skills/): what each skill does and how to run it.` and phase list hrefs `/skills/<phase.skill>/`; `pipeline.html` open link.
  4. Deletions: the `sdlc_sources.rb` phase functions and their call, its module comment, `phase.html`, `phases/index.md`.
  5. Tests: the `skills.test` page blocks, `skills-injection.test` with its fixture (replaces `phases-injection.test`), the C16 updates, `key-pages.json`, and the ADR 0033 lists in `copy-page-map.mjs` and `helpers.mjs`.
- **Test approach:**
  - **`skills.test` (static, on `_site`):**
    - AC-1, AC-2: the card count and href set equal the skill folders on disk, and card order equals `[...names].sort()`.
    - AC-3: each card has one `a` to `<base>/skills/<name>/`, an `svg[aria-hidden="true"]` and a `.card__summary`.
    - AC-4: the collapsed summary equals the test's own README parse of the Does cell (backticks stripped), has no `. ` inside, and shares no 40-character run with that SKILL.md body.
    - AC-5: `skills/<name>/index.html` exists, and its `<h1>` and `<title>` start with the name.
    - AC-6, AC-22: `article.skill` has no `dl`. Its children, in order, are `h1`, `.skill-tldr` (label = `copy.skills.tldr`, collapsed text = the YAML entry, no tag inside), `p > a[href=<base>/skills/]`, then `.skill-body[data-source]`.
    - AC-7: the `duplicates.test` `longUnits` of each SKILL.md are found on its own page and on no other built page.
    - AC-12: no `href` under `<base>/phases/` on any page, and no `phases/` directory in `_site`.
    - AC-18: `key-pages.json` holds `<base>/skills/` and exactly one skill page, `sdlc-requirements`, and no `/phases/` path. There are still 8 entries.
    - AC-24 page rule: each TL;DR text appears in exactly one built page, its own.
  - **AC-8:** `skills-injection.test` runs today's `phases-injection` assertions on `skills/sdlc-zz-inject/index.html` in a temp copy that holds a hostile body, a README row and a TL;DR entry: no `<script>`, no `on*` or `style`, Liquid shown as text, build exit 0.
  - **AC-10 (part):** a temp copy with no front matter or bad YAML fails through the existing helper. The temp-copy tests themselves land in T-4.
  - **AC-13:** `header.test` section map `["/skills/", "/skills/"]`. There are six links in order, the third with text `Skills`, and `aria-current` sits on it on `/skills/` and every skill page.
  - **AC-14:** `content.test` (or `tiles.test` if #108 merged first): the Explore item links `<base>/skills/` with text `Skills` and there is no `Phases` item. There is one phase entry per README phase row, linking `<base>/skills/<skill>/`, with phase 0 → `sdlc`.
  - **AC-15:** `pipeline.test` static and browser: 8 panels, open link href `<base>/skills/<skill>/`, text = `copy.pipeline.open_skill`, and the text contains "skill".
  - **AC-16:** the CI `link-check` job (lychee) on the PR, with config unchanged.
  - **AC-19:** `copy.test` is green, plus shape tests from ADR 0033: `BASELINE_REWORDED` has exactly 2 keys, `BASELINE_DROPPED_LABELS` is exactly `Phases`, and `BASELINE_RETIRED` = `/phases/` plus one entry per v0.3.0 phase route, computed, not typed.
  - **AC-20:** `duplicates.test` unchanged and green.
  - **AC-21:** `walkthrough.test` page count = fixed pages + skill folders + agent files, read from disk. `npm test` and the whole `site.yml` are green.
  - **NFR-1:** `a11y.test` axe in both themes on the two new key pages. A browser check counts one focusable element per card in `ul.cards`, and a click at a card corner navigates.
  - **NFR-2, NFR-3:** LHCI (key scope, ADR 0029) and `mobile.test` on the new key pages, thresholds unchanged.
  - **NFR-4:** `sync.test` git-status check unchanged.
  - **Review grep:** under `site/`, `phases` survives only in phase-concept uses (`site.data.readme.phases`, the pipeline, ADR 0033 retired-route names).
- **Notes:**
  - Design C1 to C11, C16, C17; ADRs 0031, 0032, 0033. Every Liquid output uses `| escape`. Front matter never shapes a URL.
  - `skills/index.md` front matter `title: Skills` is literal (front matter cannot read Liquid) and equals `copy.skills.title`.
  - Key-page count stays 8, so the LHCI count step and ADR 0029 are unchanged. The contact sheet shows `skills` and `skill-sdlc-requirements` as new and drops the two phase slugs. The PR description says this is expected.
  - Rebase on `main` right before review. If any #96 ticket or PR #142 has merged, apply the matching rows of the design "Cross-epic overlap" table in this PR (for example `tiles.test` hrefs for #108, the walkthrough count for #113). If they have not merged, they rebase onto this PR later; the scribe posts the overlap table on #96 when T-3 merges.
  - Every new visible string lives in `copy.yml` (labels ≤ 4 words, `skills.intro` ≤ 20 words) or in `skill-tldr.yml`, or is source text (README cell, SKILL.md body).
  - Old `/phases/` URLs 404 with no redirect (owner).

### T-4: Make the skill build fail loud on bad sources
- **Goal:** Every row of the design's generator contract table fails the build with a message that names the file or skill, and a new skill folder needs only one TL;DR line under `site/`.
- **ACs:** AC-9, AC-10, AC-11, AC-23; NFR-4, NFR-5, NFR-6
- **Size:** M
- **Depends on:** T-3
- **Likely files:**
  - `site/_plugins/sdlc_skills.rb`: checks through `SdlcSources.fail!` for the name regex `\A[a-z0-9][a-z0-9._-]*\z`, a route clash with `site.pages`, an empty `description`, a folder with no README Skills row or a row with no folder, a README phase-row Skill cell with no skill page, and `skill-tldr.yml` missing, not a mapping, with a missing, non-string or blank entry, or with an orphan key
  - `site/test/skills-failure.test.mjs` (new, C15)
  - `site/README.md` (C18: a short "Skill pages" note covering the source folder, the TL;DR file, the failure rules and no redirects)
- **Test approach:**
  - Red first: write each `skills-failure.test` case before its rule. Cases run in temp copies, as in `sources-failure.test`, with folders named `sdlc-zz-*`.
  - **AC-9:** add a folder, a README Skills row and one TL;DR line, then build. There is one more card, `skills/sdlc-zz-new/index.html` exists, and `git status` under `site/` in the temp copy shows only `_data/skill-tldr.yml`.
  - **AC-10:** three cases (no front matter, invalid YAML, empty `description`). Each exits non-zero and the log names `skills/<name>/SKILL.md`.
  - **AC-11:** two cases. A folder `Bad Name`, and a clash where `site/skills/sdlc-x.md` has `permalink: /skills/sdlc-x/` and the folder `sdlc-x` exists. Each exits non-zero and the log names the directory.
  - **AC-23:** three cases (missing entry, blank entry, orphan key). Each exits non-zero and the log names the skill and `_data/skill-tldr.yml`.
  - Extra cases for the README join and phase-row rules, one each, asserting the named `README.md`, table and skill or phase.
  - **NFR-4:** `sync.test` unchanged, and the real repo has a clean `git status` after the suite.
  - The whole `npm test` stays green.
- **Notes:**
  - Messages carry the existing `sdlc_sources:` prefix. Folders without `SKILL.md` and plain files in `skills/` are ignored (design "Interfaces").
  - Watch the CI job time. Each case is one temp-copy Jekyll build. If the job grows by more than about a minute, group the cases that can share a build, as `sources-failure.test` does, and give the job time in the PR.
  - `site/README.md` is excluded from the build, so the note changes no page. #113 rebases over it.

## Visual check at G4 (T-3)
Applies to any PR whose diff touches `site/assets/`, `site/_layouts/` or `site/_includes/`. In this plan that is T-3 only. Merging the PR means "yes" to every item below. A "no" is raised on the PR before merging.

1. CI on the PR uploads `site-screenshots` with `before/`, `after/` and `index.html`. The orchestrator gives the owner the run link and the command `gh run download <run-id> -n site-screenshots -D /tmp/site-shots && open /tmp/site-shots/index.html`.
2. The two new key pages have no `before/` image, because their slugs are new. Compare them with the `agents` screenshots instead.
3. Checklist. The orchestrator points the owner at items 1 and 2, which matter most:
   1. On `/skills/`, the cards match the `/agents/` cards (icon, name, one-line summary), line up at both widths and have no clipped text, WebKit included.
   2. On `/skills/sdlc-requirements/`, the TL;DR block reads as a short summary, not a heading. Its `TL;DR` label is visible, and it reads well in dark and light.
   3. The SKILL.md body (headings, code blocks, tables) looks as it did on the old phase page.
   4. The menu's third link reads `Skills`. Dark and light both look finished, with no unstyled element.
4. Hand checks for the owner, on a local build of the PR branch (`bundle exec jekyll serve` in `site/`):
   - Press Tab through `/skills/`: one stop per card, and the focus ring is visible.
   - Click a card's corner: it opens that skill's page.
   - On `/`, the Explore list shows "Skills: what each skill does and how to run it." and the phase list links open skill pages.
   - On `/pipeline/`, each panel's "Open skill page" link opens the right skill.
   - `/phases/` shows the 404 page, with the menu showing Skills.
5. Agents do not answer the checklist. The orchestrator records the owner's answers, or the merge, with the artifact link in the PR review.

## Release phase (batched, not a ticket)
- UC3 `batched-release` (`config/tracks.json`): the release phase (scribe) adds a `## [Unreleased]` entry to `CHANGELOG.md`. It names the Skills section, the removal of `/phases/` (old URLs 404, no redirects) and the `sdlc-build` and `sdlc-review` description fix.
- ASSUMPTION: no version bump, tag or GitHub release in this run, and no `metadata.version` bump on the two SKILL.md files. The next batched release sweeps the entry into a version. UC3 `batched-release` is still marked `planned: true`, so the owner may choose to release now instead (Open question 1).
- No runbook change: the site is static and has no runtime parts. Rollback means reverting the merge commits of T-1 to T-4 (design "Deployment and operations").

## Sign-off (not a ticket)
- The verifier checks AC-1 to AC-24 and NFR-1 to NFR-6 on `main` with evidence. For NFR-7 it records the owner's waiver (P-5).
- The owner's must-pass scenarios: every skill has a page; no `/phases/` links are left; SKILL.md is shown once; the site checks stay green.
- The owner opens `/skills/` and one skill page on the deployed site in both themes.

## Constraints for every ticket
- Changes stay in `site/` and, for T-1 only, the two SKILL.md front matter lines. Do not edit `agents/`, `config/`, `.claude-plugin/`, the root `README.md`, the workflow, historical run docs or ADRs.
- NFR-6: `site/Gemfile.lock` and `site/package-lock.json` stay out of the diff. No new gem, npm package, action, script or font.
- New visible text goes only in `site/_data/copy.yml` (labels ≤ 4 words) or `site/_data/skill-tldr.yml`. Colours only through tokens (`tokens.test`). No new JS, and the CSP stays as it is.
- No test is removed or loosened. The only exception is in T-3: `phases-injection.test` is replaced by `skills-injection.test`, and phase-page assertions are replaced by skill-page ones. The PR names each replacement.
- Counts and names in tests are read from disk or the README, never typed in.
- Rebase on `main` before review. NFR-7 is waived (P-5): no ticket waits on #96 work or PR #142.
- Never write the scrub patterns into any committed file, issue, PR or comment. Refer only to "the patterns in `.sdlc/scrub-patterns.txt`".

<!-- The scribe appends the ticket → issue table below after creation. -->

## Open questions
1. Release: should this run only add the `[Unreleased]` entry (batched, the plan's assumption), or cut a release now (for example 0.5.1 or 0.6.0) and bump `metadata.version` on `sdlc-build` and `sdlc-review`? This does not block T-1 to T-4. It is decided at the release phase.
