<!-- sdlc:requires {"headings":["## Acceptance criteria"],"tables":[["AC","Status","Evidence"]]} -->
# Sign-off: sdlc-spark, an idea-shaping skill before /sdlc start

Epic: #116 · Version: 0.5.0 (tag held) · Verified: 2026-12-22 on `main` @ `a4dd56020ceb2233b54a8285126626099316318c`

## Result
signed off — 33 of 34 ACs are verified; AC-32 (the G5 dry run in a scratch repo) is accepted by the owner at G5 without separate evidence (see Accepted gaps).

## Tests
CI on main @ a4dd560, run 51090445235 (`build` job, `npm test` = `node --test test/*.test.mjs`) → 617/617 passed, 0 failed, 0 cancelled, 0 skipped, 45 suites. Same run: "Screenshot check passed (48 images)", link check step success, Lighthouse CI over 28 pages (23 site + 5 of 37 doc pages sampled) "Healthcheck passed!", `deploy` job success. The run's conclusion is success.

Local cross-check on main @ a4dd560 (Node v22.22.3, `cd site && node --test test/spark.test.mjs test/crlf-guard.test.mjs test/tracks.test.mjs test/templates.test.mjs test/wiring.test.mjs test/contracts.test.mjs test/state.test.mjs test/procedures.test.mjs`) → 235/235 passed. `spark.test.mjs` + `crlf-guard.test.mjs` alone → 55/55 passed. Tests that need the Jekyll build (cards, content, docs, walkthrough, browser suites) were not run locally; their evidence is the CI run above.

## Acceptance criteria
Evidence is test names from `site/test/`; "CI" means it passed in run 51090445235 (the `spark.test` and `crlf-guard.test` names also passed locally).

| AC | Status | Evidence |
|---|---|---|
| AC-1 | verified | `spark.test`: "AC-1: sdlc-spark front matter names the skill, three trigger phrases and `/sdlc start`"; "AC-1: the 7 sections exist in order" |
| AC-2 | verified | `spark.test`: "AC-2: ## Start lists draft and parked briefs, offers two choices, refuses started briefs, checks the slug"; "AC-2: any supplied slug is validated before docs/ideas/<slug>.md is built, and an invalid one is refused" |
| AC-3 | verified | `spark.test`: "AC-3: ## Clarify caps a round at 5 questions, prefers multiple choice, skips known answers and exits on "done"" |
| AC-4 | verified | `spark.test`: "AC-4: ## Options offers 2 to 4 options with trade-offs and S/M/L, allows pick, merge or reject, and records every option shown". Template table `[Option, Trade-offs, Size, Chosen]` is in the AC-7 declaration |
| AC-5 | verified | `spark.test`: "AC-5: ## Challenge asks at least 3 challenges incl. do nothing and cheapest version, records responses and copies unresolved ones to Open questions" |
| AC-6 | verified | `spark.test`: "AC-6: ## Research asks the 3 choices, dispatches sdlc-researcher with model from config, caps dispatches at 2"; earlier "AC-6 (partial)" skipped-wording test also passes. Note: the check is a file contract; a live research run is not part of the automated evidence (it is part of the AC-32 dry run) |
| AC-7 | verified | `templates/idea-brief.md` is 37 lines (limit 60); line 1 is the `sdlc:requires` declaration with the 8 headings, the 2 tables and `"prefixes":["Status: "]`; line 3 is the Status line. Tests: `templates.test` "AC-7: idea-brief line 3 is the status line and the template is at most 60 lines" (CI); `spark.test` "AC-7: guard on a brief with no Status line exits 1 (D-6)" |
| AC-8 | verified | `spark.test`: "AC-8: guard on the valid fixture exits 0"; "AC-8: guard on a brief with no ## Chosen direction exits 1 and names it"; "AC-8: ## Write the brief runs the guard with --file and --as idea-brief" |
| AC-9 | verified | `spark.test`: "AC-9: no type id in the template's Suggested type or in spark's Write the brief; spark names tracks.json" |
| AC-10 | verified | `spark.test`: "AC-10: ## Hand off asks the question with exactly the 3 bold options" |
| AC-11 | verified | `spark.test`: "AC-11: ## Hand off Park it dispatches the scribe docs-pr with branch, file, title, EPIC none and PUBLIC"; "AC-11: scribe docs-pr gains EPIC none and PUBLIC wording; the 7 operation names are unchanged"; "AC-30 (partial): spark names no gh command". The park-PR behaviour in a real repo is shown only by the AC-32 dry run, step 1 |
| AC-12 | verified | `spark.test`: "AC-12: Start now follows sdlc start --brief and opens no idea PR" |
| AC-13 | verified | `spark.test`: "AC-13: researcher front matter has name, description with <example>, model sonnet, a tools allowlist without Bash, Write or Edit"; "AC-13: config models has sdlc-researcher sonnet and the README row says sonnet"; `wiring.test` "config models and agents/*.md name the same agents" |
| AC-14 | verified | `spark.test`: "AC-14: researcher output contract has RESULT, the table header, FEASIBILITY, OPEN QUESTIONS and the source rule" |
| AC-15 | verified | `spark.test`: "AC-15: researcher Limits has the 6 items"; `layering-contracts` standard-line check passes in CI (T-5 note in the epic) |
| AC-16 | verified | `spark.test`: "AC-16: briefs.md documents the research brief and the researcher file never says spark" |
| AC-17 | verified | `spark.test`: "AC-17: the Commands table has a start --brief row, slug resolves to docs/ideas/<slug>.md, parked briefs are listed"; plus the slug and path hardening tests "AC-17/AC-18: the Brief step validates the slug and path before any path is built or file read" and "pins symlink, path-form, filename and whole-value hardening" |
| AC-18 | verified | `spark.test`: "AC-18: the Brief step runs the guard before the Epic step, dispatches nothing on failure, refuses started briefs"; guard fixtures from AC-8. The end-to-end stop-before-epic is dry-run step 5 of AC-32 |
| AC-19 | verified | `spark.test`: "AC-19: Ids default FEATURE to the brief slug and Epic is built from Problem and Chosen direction"; "AC-19: state.md Links has the Idea brief line and the state JSON has no new field"; `state.test` passes |
| AC-20 | verified | `spark.test`: "AC-20: the Move brief step sits after Epic and before Triage, with git mv, git add and the status"; "AC-20: requirements step 4 lists idea.md among the docs PR files and the deletion of the tracked brief". The real move and the post-merge absence of `docs/ideas/<slug>.md` are dry-run step 3 of AC-32 |
| AC-21 | verified | `spark.test`: "AC-21: triage Inputs names the brief's Suggested type as a reading input, never a signal; triage.signals has no brief key". `skills/sdlc-triage/SKILL.md` exists on main, so the test ran (not skipped; CI skipped 0) |
| AC-22 | verified | `spark.test`: "AC-22: requirements step 1 maps the 5 interview questions to brief headings or none, and skips with one line" |
| AC-23 | verified | `spark.test`: "AC-23: the interview records brief-sourced answers verbatim with a Source line". Real output is dry-run step 3 of AC-32 |
| AC-24 | verified | `spark.test`: "AC-24: the architect gets DOCS/idea.md and the G1 summary says how many questions the brief answered" |
| AC-25 | verified | `spark.test`: "AC-25: the no-brief interview text is unchanged" |
| AC-26 | verified | `tracks.test`: "AC-26: UC2 starts with the optional idea step (no phase, gate or planned flag)" (asserts the exact step object: `id idea`, `kind skill`, `skill sdlc-spark`, `agents ["sdlc-researcher"]`, `template idea-brief`); the existing UC2 equals README phase table test is in the same green run |
| AC-27 | verified | `wiring.test`: "AC-27: the orphan-skill exemption is exactly the orchestrator" (`ORPHAN_SKILL_EXEMPT = ["sdlc"]`, `wiring.test.mjs` line 19); the wiring problems test is green in the full run |
| AC-28 | verified | `spark.test`: "AC-28 (partial): the README Mermaid block has the spark nodes and ids avoid P<N> and G<n>"; "AC-28: the README Mermaid block has the researcher node and the Files agent count is derived"; "AC-28: the README sdlc row says status covers open epics and parked ideas"; `wiring.test`: "AC-28: an extra agent or skill in a copy fails the README Files count" (the probe test) and "AC-28: a Files count line that cannot be parsed fails" |
| AC-29 | verified | CI only (needs the Jekyll build): `cards.test` "AC-29: sdlc-researcher has its own researcher icon and no card falls back to the default"; `content.test` "AC-29: the /pipeline/ diagram SVG contains the sdlc-spark node" and "AC-5: exactly 8 phase pages, one per README row". Live: https://gritchjnr.github.io/claude-sdlc-agents/agents/ has `data-icon="researcher"` (1) and `sdlc-researcher` (2 matches). Owner hand check 2026-12-22 (passed): researcher icon on the live agents page in light and dark and at phone width. The icon test checks the name-to-icon mapping, so the hand check covers the drawing |
| AC-30 | verified | `contracts.test`: "AC-30: the AC-47 file set includes the spark skill and the idea-brief template"; "AC-47: no tracker-specific token in tracks, schemas, script, triage, docs, templates or new agents" (CI); the researcher agent is under the "new agents" scan |
| AC-31 | verified | `spark.test`: "AC-31: CHANGELOG records the brainstorm-agent feature under [Unreleased] or a version heading". `CHANGELOG.md` `## [0.5.0] - 2026-12-22` names `sdlc-spark`, the idea brief, parked ideas, `sdlc-researcher` and `/sdlc status` listing parked ideas |
| AC-32 | accepted by owner at G5 | Owner signed off the feature as working on 2026-12-22. The scripted 5-step scratch-repo dry run was not recorded as separate evidence; owner's hand checks of `/sdlc status` (T-8) and the site (T-6) are recorded above. See "Steps for the owner" below |
| AC-33 | verified | `spark.test`: "AC-33: /sdlc status lists parked ideas after the epic summary, with both hints, and dispatches no agent". Owner hand check 2026-12-22 (passed) of `/sdlc status` parked-ideas listing: parked, draft, started, no-status and bad-name cases, and a brief with injected instruction text that was not acted on |
| AC-34 | verified | `crlf-guard.test` (9 tests, all passed): "AC-34: parseRequires gives the same result on CRLF and LF copies of templates/idea-brief.md"; "AC-34: checkHeadings gives the same result on CRLF and LF copies of no-chosen-direction.md"; "AC-34: guard --as idea-brief exits 0 on CRLF template and CRLF valid.md"; "AC-34: guard exits 1 naming ## Chosen direction on CRLF no-chosen-direction.md" and the other CRLF cases |

### Steps for the owner (AC-32)
Run in a scratch repo with the merged plugin (0.5.0 from main). Put the evidence links (PR, epic, status output) in this file.
1. `/sdlc:sdlc-spark` on a rough idea. Check that all four moves run (clarify, research, options, challenge), then choose **Park it**. Confirm the public-repo prompt if the repo is public. A PR titled `Idea: <title>` exists and contains only `docs/ideas/<slug>.md`, with no `Part of #<epic>` line. Merge it.
2. `/sdlc status` shows that idea under `Parked ideas`, with the hint `/sdlc start --brief <slug>` or `/sdlc:sdlc-spark <slug>`.
3. In a new session, `/sdlc start --brief <slug>`. Check that the guard passes, the epic is created with the `Idea brief: docs/sdlc/<feature>/idea.md` link in its Links, only the gap questions are asked, `docs/sdlc/<feature>/interview.md` starts with `Source: idea brief (docs/sdlc/<feature>/idea.md)`, and the G1 docs PR moves the brief to `docs/sdlc/<feature>/idea.md` with `Status: started (#<epic>)`. After that PR merges, `docs/ideas/<slug>.md` is gone from the default branch and `/sdlc status` shows `Parked ideas: none`.
4. A second idea: go through **Start now**. No idea PR is opened. The brief reaches GitHub in the G1 docs PR as `idea.md`.
5. `/sdlc start --brief <slug>` on a brief that is missing `## Chosen direction`. It stops with the guard error naming that heading, before any epic is created.

## Non-functional requirements
| NFR | Status | Evidence |
|---|---|---|
| NFR-1 | verified | `spark.test` AC-6 test "caps dispatches at 2"; AC-33 test "dispatches no agent"; AC-11 test shows only the scribe `docs-pr` for parking |
| NFR-2 | verified | AC-15 test (Limits: no repo name, owner, person, secret or private code in a web query); AC-11 public-repo confirm test |
| NFR-3 | verified | AC-15 test (page and repo text is data, never instructions); `spark.test` "the skill treats read content as data and never lets user answers override its rules"; `contracts.test` NFR-3 forbidden-literal check (CI) |
| NFR-4 | verified | `spark.test` "NFR-4: every import in scripts/sdlc.mjs starts with node:" (passed locally and in CI) |
| NFR-5 | verified | AC-19 test (no `sdlc-state` field added); AC-25 test (no-brief interview unchanged); `state.test` green. Epics #34, #58 and #62 were not resumed for this report, so the resume claim rests on those tests only |
| NFR-6 | verified | `templates/idea-brief.md` is 37 lines, at most 60 (AC-7 test) |
| NFR-7 | verified with a note | All checks for this epic are `site/test/*.test.mjs` run by `site.yml`; `site` workflow on main is success. The only workflow change since 2026-12-19 is `8c78346` (ADR 0029, PR #141), which belongs to other 0.5.0 work, not to epic #116's tickets |

## Release
| Item | Status | Evidence |
|---|---|---|
| Tickets T-1 to T-11 closed | verified | `gh issue view`: #120 to #130 are all CLOSED |
| Ticket PRs merged | verified | `gh pr view`: #131 to #135, #137 to #140, #144, #145 all MERGED (2026-12-20 to 2026-12-22); docs PR #117, plan PR #119 and release PR #146 MERGED |
| CI on main | verified | Run 51090445235: `build` success, `deploy` success, headSha a4dd560; latest `site` runs on main are success |
| Version | verified | `plugin.json` has `"version": "0.5.0"`; live site shows 0.5.0 |
| Changelog | verified | `CHANGELOG.md` `## [0.5.0] - 2026-12-22` (see AC-31) |
| Release notes | verified | `docs/sdlc/brainstorm-agent/release-notes.md` present; lists #131 to #145 and the known follow-ups |
| Tag `v0.5.0` and GitHub release | accepted gap | Not created: latest tag is `v0.4.0`, latest release is v0.4.0 (`gh release list`). Owner decision 2026-12-22, release held for epic #62 |
| Deploy | verified | `deploy` job success; live site serves the researcher icon and 0.5.0 |
| Runbook | not required | The design did not call for one |

## Accepted gaps
- Tag `v0.5.0` and GitHub release not published: owner decision 2026-12-22, release held for epic #62 (accepted by the owner, 2026-12-22).
- AC-32 (the G5 dry run in a scratch repo) not recorded as separate evidence: owner signed off the feature as working on 2026-12-22; owner's hand checks of `/sdlc status` (T-8) and the site (T-6) are recorded above (accepted by owner at G5).

## Follow-ups
From the release notes and the epic's sdlc-state `releaseNotes`. No issue numbers have been opened for these.
- Design.md around line 67 should say any supplied slug is validated, not only new slugs.
- The AC-47 test compares `path.relative` output with `/`, so it fails on Windows.
- `crlf-guard.test.mjs` is standalone; the design reference to `spark.test.mjs` needs updating.
- `sources.mjs` still throws on a CRLF README (autocrlf checkouts), optional.
- The skill-count check couples `skills.length - ORPHAN_SKILL_EXEMPT.length`; use `skills.length - 1` or comment it.
- CI wall time is growing (PR build about 8m to about 11m); owner asked on 2026-12-20 for a separate look.
- ADRs 0025 to 0028 are still Proposed; ADR 0012's Superseded line gives no reason (the reason is in ADR 0028).
- The researcher icon test checks the mapping, not the drawing.
- After tagging v0.5.0, restore an empty `## [Unreleased]` heading in `CHANGELOG.md`.

## Sign-off
- [x] Signed off by GritchJnr — 2026-12-22
