# Sign-off: Visual redesign of the showcase site

Epic: #34 · Version: v0.4.0 · Verified: 2026-12-19 on `main` @ `cdc1032665ce78a1319d1cb3b7176a04aa2ff464` (tag v0.4.0)

## Result
ready for sign-off. AC-24 is now met: S1 and S4 were run on 2026-12-21 on the owner's machine with 0 matches (S2 and S3 gave 0 on 2026-12-19). Signed off by the owner at G5 on 2026-12-21.

Every other AC and NFR is met or met with an owner-accepted deviation. AC-18 (G5) was answered by the owner on 2026-12-19 after reviewing the contact sheet of CI run 50528961007 (artifact `site-screenshots`, 48 images): (1) yes, (2) yes, (3) yes, (4) yes, (5) yes. Artifact link: https://github.com/GritchJnr/claude-sdlc-agents/actions/runs/50528961007. Under (1) the owner reviewed the verifier's note on `home--webkit--390--light.png` (a lone "·" at the start of a wrapped hero chip line) and answered "everything else is fine", so it is accepted and listed under Follow-ups.

## Tests
CI on main at v0.4.0, run 50528961007 (`build` job, `npm test` = `node --test test/*.test.mjs`) → 512/512 passed, 0 failed, 0 skipped, 39 suites. The same run: 48 screenshots, lychee 680 successful / 0 errors, LHCI 27 pages with the count check green, deploy job success. Run 50527817472 (PR #95) also gave 512/512.

The 512 includes epic #62 tests (tracks, templates, procedures, wiring, layering and others). TAP does not name files, so I cannot give an exact site-only count. All 512 pass, so the site tests are included in a green result. Nothing was run locally: there is no Ruby here, and the owner tests only in CI and on the deployed site.

Browser suites ran on three engines in that run (a11y, cards, fonts, hero, mobile, motion, network, nojs, pipeline, theme, each as `[chromium]`, `[webkit]` and `[firefox]`).

## Acceptance criteria
Evidence is test names from the CI log of run 50528961007, all passed. `3E` means it ran on all three engines.

| AC | Status | Evidence |
|---|---|---|
| AC-1 | met | `tokens.test`: "no colour literal outside the three token blocks"; "every colour-bearing declaration outside the blocks uses var()" |
| AC-2 | met | `a11y.test` 3E: "axe color-contrast has 0 violations on every page" (dark and light, OS and stored choice); focus outline and border >= 3:1 for links, the toggle, `.card` and `.pipeline__step`, in both themes |
| AC-3 | met | `fonts.test` 3E: "no font requests on any page"; "no @font-face in any built HTML or CSS"; "Mermaid SVG has no style, font-family attribute or colour literals"; "diagram text uses the site tokens". Live: 0 `@font-face` on `/` and `/pipeline/`. `/pipeline/` HTML is 58,587 B live, and NFR-3 test passed |
| AC-4 | met | `scripts.test` / `script-guard.test`: "CSP is script-src 'self' with no unsafe-inline or unsafe-eval"; "0 inline handlers, 0 javascript: URLs"; "every other script is deferred"; `network.test` 3E: "every request on every page goes to the server origin". Live landing: `theme.js` (blocking, in head) and `site.js` (defer), CSP `script-src 'self'` |
| AC-5 | met | `theme.test` 3E: a, b, c, d, e, f cases, plus the "AC-5 a (substitute)" test. `data-theme` exposed. Note: the 'AC-5(a) no OS preference' case is tested through a substitute, "when the light query does not match, the page is dark", which T-4 added |
| AC-6 | met | `mobile.test` 3E: "every page fits 400px and uses >= 16px text; no cookies" in dark and light |
| AC-7 | met | `motion.test` 3E: reduced motion gives opacity-only or <= 1 ms and instant scroll; without the preference nothing loops and nothing runs over 5 s; hero and panel animations are real (animations asserted > 0). The T-7 follow-up is closed |
| AC-8 | met | `hero.test` 3E: "hero and built-by sit in the first viewport, no overlap" at 1440x900 and 390x844, dark and light; "AC-8 / AC-21 hero structure". Live and screenshots: h1, description, version 0.4.0, Quick start and "This run's walkthrough" CTAs visible |
| AC-9 | met | `hero.test`: "built-by statement is <= 50 words and links both run walkthrough pages"; "text is exactly the copy.yml pieces"; position tests in the same 3E suite |
| AC-10 | met | `pipeline.test` 3E: "Tab to each step, Enter or Space, then click: single open, panel equals README" (dark and light); regions labelled and axe 0 violations in both themes; built markup test. The panel contains 8 phases |
| AC-11 | met | `pipeline.test` 3E: "with JS off every phase's skill, agents, gate and link are in boxes; diagram and gates table stay"; `pipeline.test` AC-4 checks stay |
| AC-12 | met | `cards.test` (one card per `agents/*.md`, model badge from config, summary, decorative svg, one link; escalation badge only where config escalates) and `sync.test` ("a new agents/<x>.md yields a page, an index entry and a landing link with no edit under site/"); 3E: 1 column at 390px, >= 2 columns at 1440px, stretched link |
| AC-13 | met | `walkthrough.test` for both runs: "the run page has an ol.timeline and no table"; "exactly five gate rows, G1 to G5"; "a gate with a date shows it, one without says pending"; "every artefact with a url is a link, others plain text"; "gate dates never go backwards". Live `/walkthrough/site-visual-design/`: G1 to G4 dated, G5 "pending" |
| AC-14 | met | `walkthrough.test`: "/walkthrough/ is an index of both runs, newest first, with no redirect". Live `/walkthrough/` returns 200 and lists #34 first as in progress, then #3 with 2026-12-17 |
| AC-15 | met with one note | `walkthrough.test` per run. Live run page (200) lists the spec, design, ADRs 0006 to 0013, plan, 14 ticket issues #38 to #51, #64, all 15 ticket PRs, #63 docs PR, #85 flaky-test PR and the sign-off row. Cross-check: the milestone has 14 ticket issues #38 to #51, #64 and the epic, all closed, and every one is on the page. Every ticket PR is merged (#52 to #92). The only epic-linked PR not on the page is release PR #95, which is not a ticket PR. The G5 date is "pending" until the post-sign-off follow-up PR (by design) |
| AC-16 | met | Run 50528961007: "Screenshot check passed (48 images)", artifact `site-screenshots` downloaded and checked: 48 PNGs, 0 zero-byte, 8 pages x (chromium 1440, chromium 390, webkit 390) x 2 themes, named `<slug>--<engine>--<width>--<theme>.png`, plus `index.html`. Live: landing 200, `theme.js`, `site.js` and `site.css` all return 200 |
| AC-17 | met | Run 50527817472 (PR #95) artifact: 48 `before/` and 48 `after/` PNGs plus `index.html`. `contact-sheet.test`: "summary names the artifact and download command in every branch", "identical not listed; one pixel difference listed", "workflow top-level permissions is exactly contents: read". Live proof of a changed page on T-3 (epic comment, 2026-12-18: 7/7 key pages listed) |
| AC-18 | met | G4 part: met through the owner decision (epic comment 2026-12-18) that merging a PR counts as "yes" to all five questions, plus owner hand checks on T-8, T-10, T-11, T-12 and T-15 (comments of 2026-12-18 and 2026-12-19). G5 part: answered by the owner on 2026-12-19 from the contact sheet of run 50528961007 (https://github.com/GritchJnr/claude-sdlc-agents/actions/runs/50528961007): (1) yes, (2) yes, (3) yes, (4) yes, (5) yes. Under (1) the verifier's note on `home--webkit--390--light.png` (a lone "·" at the start of a wrapped hero chip line at 390 px) was reviewed by the owner, who accepted it as a follow-up. The T-10 follow-up was meant to hide it below 40rem |
| AC-19 | met | `nojs.test` 3E: "every page has the same main links and text with JS on and off" |
| AC-20 | met | `scripts.test` / `config.test`: "NFR-2 / AC-4: no dependencies and no vendored library in the site"; "pipeline.js has no innerHTML". `package.json` dependencies check passes in the same run |
| AC-21 | met | `copy.test`: "AC-21(a): every v0.3.0 sentence is still on its mapped page, word for word"; "AC-21(b): all other visible text is in copy.yml, walkthrough data, or already in the baseline". Known limit accepted in ADR 0012: part (a) is substring-based |
| AC-22 | met with accepted deviation | Replaced assertions were named in the PRs (epic G4 comments for T-1, T-4, T-8, T-15). The two documented replacements are the NFR-4 script tests (replaced by AC-4) and the AC-7 table selectors (replaced by AC-13). I did not re-diff `site/test/` against v0.3.0. Reviewer sign-off on each PR is recorded in the epic comments |
| AC-23 (amended) | met with accepted deviation | LHCI log: "Lighthouse CI over 27 pages (22 site + 5 of 26 doc pages sampled)", 27 URLs checked, 0 assertion failures, and the count step is green (N = built - doc pages + sample). Built pages are 48, not 42, so N stays 27 (accepted counts: 48 routes and 26 doc pages) |
| AC-24 | met | S1–S4 commands are those in `docs/sdlc/pages-showcase/scrub-report.md` (ORCH-1 table), `P=.sdlc/scrub-patterns.txt`. S2 0 violations and S3 0 commits (2026-12-19, `git log --all`, 181 commits). S1 0 matches (232 commits from all refs) and S4 0 matches (71 issues, 69 PRs, PR review comments), run 2026-12-21 07:42 UTC on the owner's machine at `main` @ `948a48b`. No pattern from the file is recorded in this report. |
| AC-25 | met | `theme.test` 3E: "stored dark on an OS light is applied before DOMContentLoaded and first frame" and the light mirror; "the only head script is theme.js, before the stylesheet, blocking"; "theme.js is <= 1,024 bytes" (live: 501 B) |
| AC-26 | met | `docs.test`: "the doc pages in _site are exactly the repo's docs by the ADR 0013 rule"; "h1 and title are the source's first '# ' line"; "every source ## to #### heading appears in [data-source], in order"; "hostile doc content comes out inert; a mermaid fence is an escaped code block"; "interview.md, release-notes.md and scrub-report.md have no page"; `docs-injection.test`. Live: `/docs/adr/0013-...` and `/docs/sdlc/site-visual-design/spec/` return 200 |
| AC-27 | met | `docs.test`: "links to rendered docs stay on the site and keep working routes; others go to GitHub"; "no page links to a GitHub blob URL of a rendered doc (a doc's own source link excepted)". Lychee in CI: 680 successful, 0 errors. Not run against the live URL (no lychee here) |
| AC-28 | met | `walkthrough.test`: "every GitHub URL points at this repo; a doc's url is its site route (AC-28)", migration check; `copy.test`: "the baseline fill accepts only the blob -> route mapping for a url". Live page shows doc artefacts on site routes |
| AC-29 | met with accepted deviation | `docs.test`/`walkthrough.test`: "every github.com link in main has one cue ('↗' aria-hidden + the word from copy.yml); site links have none; no target"; "every doc page has a source link (with the cue) and a back link"; `copy.test`: "footers of pages that are not run or doc pages have no cue". Deviation: footer cue on run and doc pages only (owner decision, G4 T-15, 2026-12-19). Known issue: the footer link reads "GitHub GitHub" to screen readers (follow-up) |
| AC-30 | met | Every-page tests ran over the full set of pages in the same run. `fonts.test`: "NFR-3 every page <= 102,400 bytes; a doc page <= 204,800". `docs.test`: "AC-30(c): axe-core, all rules, 0 violations on every doc page (dark)". Largest sampled doc page: 91,760 B. Light-theme axe full-rule run on doc pages is not named in the log (only "(dark)" is listed; light contrast is covered by the AC-2 every-page test) |

### Accepted deviations
- AC-18: merging counts as "yes" to all five questions (owner decision, 2026-12-18).
- AC-23 / AC-26 to AC-30: 48 routes and 26 doc pages instead of 42 and 20, because ADRs 0014 to 0019 landed after the design (owner accepted at G4 T-15, 2026-12-19).
- AC-29: footer cue on run and doc pages only (owner, 2026-12-19).
- T-14: CI replaces the manual clean-checkout walkthrough (owner, 2026-12-19).
- T-11: step titles are h2, not h3 (axe heading-order, accepted at G4 2026-12-18).

### Criteria that rest only on owner hand checks (no automated evidence)
- AC-18 (visual checklist, G4 and G5).
- The look of the phase and agent pages after the shared code-span change: tests and CI only, no eye check (release-notes known issue).
- Real-device Safari: none, by design (NFR-5; Playwright WebKit with the iPhone profile stands in).

## Non-functional requirements
| NFR | Status | Evidence |
|---|---|---|
| NFR-1 Accessibility | met | LHCI 27 pages, 0 assertion failures (accessibility >= 0.9); axe contrast in both themes on every page; axe on pipeline and doc pages; keyboard tests for toggle, pipeline and cards; `inline svg has aria-label or title` and decorative icons `aria-hidden` tests |
| NFR-2 JS budget | met | `NFR-2: JS per page is <= 10 KB raw and <= 4 KB gzip` passed. Live: `theme.js` 501 B, `site.js` 1,098 B (`pipeline.js` only on `/pipeline/`). Third-party scripts 0 |
| NFR-3 Page weight (amended) | met | `total CSS is <= 30 KB` passed (live `site.css` 20,090 B); every page <= 102,400 B and doc pages <= 204,800 B passed; `/pipeline/` 343 KB at v0.3.0, now 58.6 KB HTML live. 0 `@font-face`. Largest doc sample 91,760 B |
| NFR-4 Privacy | met | `no cookies` assertions in `mobile.test` (3E); "one storage key, no cookies" in `theme.test`; same-origin requests only in `network.test` |
| NFR-5 Browser support | met with accepted limit | Every browser-driven suite ran on Chromium, WebKit and Firefox. No real-device check, by design |
| NFR-6 Isolation | met | `contact-sheet.test` permissions check; workflow top-level permissions is `contents: read`; docs pages write only inside `_site` (docs.test) |
| NFR-7 Maintainability | met | No bundler; copy in `site/_data/copy.yml`; `site/README.md` written in T-14 (README test: at most 120 lines over v0.3.0). `README` contents not re-read by me beyond the test |
| NFR-8 CI time | met | Baseline 3m11s; measured 3m53s (T-1) to 8m50s (T-15 runs) per epic state; the last measured delta is +5m39s, inside the +8 min limit (working budget 11m11s). Run 50528961007 (main): build job 19:19:44 to 19:27:41 = 7m57s. Playwright cache restored |

## Release
| Item | Status | Evidence |
|---|---|---|
| Tag and release | met | Tag v0.4.0 targets `cdc1032`; GitHub release published 2026-12-19T19:28:47Z, not a draft, not a pre-release: https://github.com/GritchJnr/claude-sdlc-agents/releases/tag/v0.4.0 |
| Version | met | `.claude-plugin/plugin.json` version 0.4.0 at the tag; the live landing page shows 0.4.0 |
| Changelog | met | `CHANGELOG.md` has a `[0.4.0] 2026-12-19` entry listing the epic tickets and #35, #36, #37, #63 |
| Release notes | met | `docs/sdlc/site-visual-design/release-notes.md` includes known issues. Its header still says "Publish: no (draft only; not released)", which is now out of date because the release is published |
| CI and deploy on main | met | Run 50528961007: build and deploy success; live site `Last-Modified: 2026-12-19 19:27:53`, pages and assets return 200, `/nope/` returns 404 |
| All tickets closed and merged | met | Issues #38 to #51 and #64 closed; PRs #52 to #92 and #95 merged. The epic (#34) is still open, for the human |
| Lychee on the live URL | not verified | Lychee ran in CI on the built site only (680 successful, 0 errors). It was not run against the live URL (no tool here). Spot curl of 10 live URLs was all 200 |

## Accepted gaps
- AC-18 G4, AC-23/26 to 30 counts, AC-29 footer cue, T-14 CI-for-walkthrough and the T-11 h2 deviation: see "Accepted deviations" above (owner, 2026-12-17 to 2026-12-19).

## Follow-ups
The items below are listed in this report only. They are not filed as GitHub issues. Still open from the epic's `releaseNotes` (none has a tracking issue number on the epic):
- Footer GitHub link reads "GitHub GitHub" to screen readers.
- `duplicates.test` fails on CRLF checkouts (add `.gitattributes` eol=lf or normalise `\r\n`).
- Phase and agent pages were checked by tests only after the shared code-span change.
- Add quick-start and 404 to the screenshot set.
- Add the slim_svg rules version to the Mermaid cache key; record the text-anchor rule and the `a:hover` rule in design.md.
- The hero chip separator at 390 px (see AC-18 note).
- Escalation badge agent is hard-coded to sdlc-implementer in `sdlc_sources.rb`.
- State Ruby 3.3 in `site/README.md`; `intro` in `copy.yml` is optional; one over-long comment line at `sdlc_sources.rb:266`.
- Narrow the `copy.test` `/pipeline/` allowance to the panel labels; hover-test coverage of the light theme and ghost border; `.phase-meta dd code` padding-left.
- Update spec and plan counts (48 routes, 26 doc pages) and the AC-18 wording (merge = yes).
- Release notes header "Publish: no" is out of date.
- Not yet done and part of the process: the G5 date and sign-off report URL in `site/_data/walkthrough/site-visual-design.yml` (post-sign-off PR); add release PR #95 to the walkthrough data if wanted.
- Test bug (found at G5): `normalise` in `site/test/helpers.mjs` removes everything from an opening angle bracket to the next closing one after HTML entities are decoded. A doc whose prose has a less-than sign (for example in "<= 102,400 B") and a later closing angle bracket loses the text in between, so the AC-26 first/last-line check in `docs.test` fails even though the page renders it. It failed PR #102 until the sign-off placeholder was filled in. Fix the test, not the docs.

## Open items blocking sign-off
1. AC-24: S1 and S4 run on 2026-12-21 on the owner's machine, 0 matches. Closed.
2. AC-18 (G5): answered by the owner on 2026-12-19 (yes to all five; see Result). Closed.

## Sign-off
- [x] Signed off by George Richardson (GritchJnr) on 2026-12-21
