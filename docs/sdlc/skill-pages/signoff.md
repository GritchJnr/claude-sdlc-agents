<!-- sdlc:requires {"headings":["## Acceptance criteria"],"tables":[["AC","Status","Evidence"]]} -->
# Sign-off: Skills section on the site

Epic: #147 · Version: 0.5.1 · Verified: 2026-12-22 on `main` @ `2d7bd16`

## Result
ready-for-signoff — all 24 ACs verified by named tests that passed on `main`; NFR-1 to NFR-6 verified (NFR-1 to NFR-3 from test and PR-CI evidence); NFR-7 waived by the owner; the owner's manual look at the deployed site remains.

## Tests
`cd site && rm -rf _site && npm run build && npm test` → build exit 0; 668/668 passed, 0 failed, 0 skipped (567 top-level tests, 45 suites), run locally on `main` @ `2d7bd16`.
Main CI run 51177041522 on `2d7bd16`: conclusion success (build: success, deploy: success). Link check (lychee) runs as a step inside the `build` job: 0 errors.

## Acceptance criteria
Test files are under `site/test/`. All named tests passed in the run above.

| AC | Status | Evidence |
|---|---|---|
| AC-1 | verified | `skills.test.mjs › AC-1: /skills/ has one card per skill folder, linking its page`. Built check: 10 `class="card"` on `skills/index.html`, 10 skill folders. |
| AC-2 | verified | `skills.test.mjs › AC-2: cards are in name order` |
| AC-3 | verified | `skills.test.mjs › AC-3: each card has one link, a hidden icon and a summary`; stretched link and card focus ring in `a11y`/`mobile` card tests (passed). |
| AC-4 | verified | `skills.test.mjs › AC-4: card summary is the README Does cell, short, and not copied from the SKILL.md` |
| AC-5 | verified | `skills.test.mjs › AC-5: every skill has a page whose h1 and title start with its name`; `content.test.mjs › AC-5: one skill page per skill folder…`. Built check: 10 of 10 `skills/<name>/index.html` exist. |
| AC-6 | verified | `skills.test.mjs › AC-6, AC-22: a skill page is h1, TL;DR, back link, then the SKILL.md body, with no field list` |
| AC-7 | verified | `skills.test.mjs › AC-7, AC-24: each SKILL.md paragraph and each TL;DR is on its own page and no other`. Own check: first long paragraph of each of the 10 SKILL.md files found on exactly 1 built page (its own). |
| AC-8 | verified | `skills-injection.test.mjs`: 10 tests (build succeeds with hostile SKILL.md; no live script/img/element; no event handlers; Liquid never evaluated; attribute lists inert; entity/nomarkdown neutralised). `phases-injection.test` is gone. |
| AC-9 | verified | `skills-failure.test.mjs › AC-9: a new skill adds one card and a page, and only the TL;DR file changes under site/` |
| AC-10 | verified | `skills-failure.test.mjs › AC-10:` no front matter, invalid YAML, empty description (3 tests; each names `skills/<name>/SKILL.md`) |
| AC-11 | verified | `skills-failure.test.mjs › AC-11:` bad folder name; route clash (2 tests; each names the directory) |
| AC-12 | verified | `skills.test.mjs › AC-12: no page links to /phases/ and no phases folder is built`. Own check: no `_site/claude-sdlc-agents/phases/`; no real `<a href>` to `/phases/` on 65 built pages. One raw grep hit is `docs/sdlc/site-visual-design/design/index.html`, where `/phases/` is escaped code text in a historical run doc (not a link; out of scope per spec). |
| AC-13 | verified | `header.test.mjs` (six links, Skills third, `aria-current` on `/skills/` routes; routes list includes `/skills/`) and `content.test.mjs` nav routes; passed. |
| AC-14 | verified | `content.test.mjs › AC-14: the Explore item is Skills linking /skills/, and there is no Phases item`; `› AC-2: landing has one link per README phase row` (links `/skills/<skill>/`). |
| AC-15 | verified | `pipeline.test.mjs › AC-15, AC-21: pipeline.open_skill is a key in copy.yml, mentions a skill, and is the link text on every phase`; browser checks assert each panel href is `/skills/<skill>/` (static and browser variants, passed). |
| AC-16 | verified | Main CI run 51177041522, link-check step in `build` job: lychee 0 errors (also 0 on PR #156 run 51163295519). |
| AC-17 | verified | `skills.test.mjs › AC-17: <name> description is complete` and `› says what the skill does`, one per skill (10 skills). |
| AC-18 | verified | `skills.test.mjs › AC-18: key pages hold /skills/ and exactly one skill page, sdlc-requirements, and no phase path`; `key-pages.json` lines 4-5; a11y, mobile, theme tests passed on them; LHCI on PR #156 run 51163295519 (8 key pages incl. both, step success). |
| AC-19 | verified | `copy.test.mjs` passed; named exceptions in `copy-page-map.mjs` (ADR 0033 references). |
| AC-20 | verified | `duplicates.test.mjs › AC-11: no source paragraph (>= 80 chars) is copied into a tracked file under site/` (the spec's "duplicates.test" check) passed. |
| AC-21 | verified | Full `npm test` 668/668 locally; main CI run 51177041522 success; `content.test.mjs` page-count test (one page per skill folder, `skillNames` from disk) passed. |
| AC-22 | verified | `skills.test.mjs › AC-6, AC-22:` (TL;DR first after h1, text equals data entry); live page shows the `TL;DR` label. |
| AC-23 | verified | `skills-failure.test.mjs › AC-23:` six tests (missing entry, blank, non-string, orphan key, missing file, not a mapping), each names the skill or `_data/skill-tldr.yml`. |
| AC-24 | verified | `skills.test.mjs › AC-24: TL;DR keys equal the skill folders`, `› AC-24: <name> TL;DR follows the prose rules` (per skill), and the page-only check in `AC-7, AC-24`. |

## Non-functional requirements
| NFR | Status | Evidence |
|---|---|---|
| NFR-1 | verified | axe contrast 0 violations, both themes, all pages including the key pages (`a11y.test.mjs`, 12 axe/focus tests passed locally and in CI); card focus ring >= 3:1 both themes; sdlc-accessibility-reviewer reviewed T-3 (#156). Accepted Minors: TL;DR label not programmatically associated; focus-ring test only on `/agents/`. |
| NFR-2 | verified | LHCI on PR #156 run 51163295519 (8 key pages incl. `/skills/` and `/skills/sdlc-requirements/`), step success; artifact `lighthouse-reports`. Main run 51177041522 LHCI over 30 pages: success. Not re-run locally (LHCI runs in CI only). |
| NFR-3 | verified | `mobile.test.mjs` over key pages (no horizontal scroll, 3 engines) passed; card 390px test passed. |
| NFR-4 | verified | `sync.test.mjs` git-status check and `skills-failure.test.mjs` passed; bad sources exit non-zero naming the file. |
| NFR-5 | verified | `skills-injection.test.mjs` (10 tests) passed; slug from folder name (AC-11 tests). |
| NFR-6 | verified | `git diff f30c093^ 2d7bd16 -- site/Gemfile.lock site/package-lock.json` is empty; changed files outside `site/` and `docs/`: `.claude-plugin/plugin.json`, `CHANGELOG.md`, `README.md`, two SKILL.md. |
| NFR-7 | waived | Waived by the owner on 2026-12-22, recorded on #96 (plan P-5). Waiver recorded here, not tested. |

## Release
| Item | Status | Evidence |
|---|---|---|
| Tickets closed, PRs merged | verified | #150 to #153 closed; PRs #154, #155, #156, #157 and release PR #158 merged. |
| Main CI | verified | Run 51177041522 on `2d7bd16`: build success, deploy success. |
| Version and changelog | verified | `.claude-plugin/plugin.json` version 0.5.1; `CHANGELOG.md` has `## [0.5.1] - 2026-12-22`. |
| Tag and GitHub release | verified | Release `v0.5.1 — Skills section on the site` (Latest, not draft), target `main`. |
| Deployed site | verified | curl: `/skills/` 200 with 10 cards; `/skills/sdlc-requirements/` 200 with TL;DR label; `/phases/` 404; `/phases/1-requirements/` 404; home page has 0 `/phases/` references. |
| Tag v0.5.0 | not created (owner decision) | The 0.5.0 release notes hold its tag until epic #62 finishes. On 2026-12-22 the owner chose to tag v0.5.1 only; its GitHub release says it includes the 0.5.0 changes. Not a skill-pages item. |

## Accepted gaps
- Default skill-card icon; TL;DR label not programmatically associated; focus-ring test only on `/agents/`. Minor findings, accepted by the owner at G4 (#156), 2026-12-22.
- NFR-7 waived (above).

## Follow-ups
- #160 CI: Playwright browser install step times out on slow apt mirrors (open).
- Owner's manual checks (not done by the verifier): open `/skills/` and one skill page (for example `/skills/sdlc-requirements/`) on https://gritchjnr.github.io/claude-sdlc-agents/ in both light and dark themes; confirm every skill has a page, no `/phases/` link is left, and each SKILL.md shows once.

## Sign-off
- [ ] Signed off by <name> on <date>
