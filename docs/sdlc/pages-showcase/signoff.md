# Sign-off: GitHub Pages showcase site for the sdlc plugin

Epic: #3 · Version: 0.3.0 · Verified: 2026-12-17 on `main` @ `86f4c8f`

## Result
ready-for-signoff — every AC and NFR is verified; G5 is the only item left, and the walkthrough G5 date and sign-off report link are added by the post-G5 PR.

## Tests
`cd site && npm ci && npm run build && npm test` → build exit 0, 78/78 passed, 0 failed. Same on CI run 50032669916 (push to `main`, @ `86f4c8f`): build and deploy jobs success, 78/78, lychee 276 total / 272 successful / 0 errors, LHCI asserted 20 URLs with no failures.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| AC-1 | verified | Build exit 0 on main; `content.test.mjs` "AC-1: every route in the design Interfaces table is built", "AC-1: 404 page links..."; `site/README.md` exists (T-11). |
| AC-2 | verified | `content.test.mjs` "AC-2: landing shows plugin name, description and version...", "landing links to the section pages and the repo", "one link per README phase row", "/agents/ and the landing page link to every agent page" (passed). Live landing shows 0.3.0. |
| AC-3 | verified | "AC-3: every page has a <nav> linking the six top-level routes", "AC-3: titles are non-empty ... unique" (passed). |
| AC-4 | verified | "AC-4: /pipeline/ has figure.diagram with an inline svg", "no text node ... starts with the raw Mermaid source", "gates table equals the README Gates table cell for cell" (passed). |
| AC-5 | verified | "AC-5: exactly 8 phase pages", "each phase page shows its row's skill, agents, gate and the SKILL.md opening paragraph" (passed). |
| AC-6 | verified | "AC-6: exactly one agent page per agents/*.md", "each agent page shows the model from sdlc.json, the description and the first body paragraph" (passed). |
| AC-7 | verified (G5 pending as expected) | See "AC-7 count" below. |
| AC-8 | verified | Live `/walkthrough/` has 36 github.com/GritchJnr/claude-sdlc-agents links; `curl` each unauthenticated: 36 of 36 returned 200. Test "AC-8: every GitHub URL points at this repo" passed; CI lychee 0 errors. |
| AC-9 | verified | "AC-9: marketplace.json has the fields Claude Code needs", "quick start lists the README requirements inside code blocks", "marketplace install commands built from marketplace.json", "clone and --plugin-dir fallback and the first commands", "no command text outside code blocks" (passed). `claude plugin validate .` on main: "Validation passed". User confirmed the two marketplace commands work in a fresh session (T-7 post-merge comment on #3, and in this run's conversation). I did not repeat the fresh-session install myself. |
| AC-10 | verified | "AC-10 / NFR-3: every page fits 400px and uses >= 16px text" (passed, runs over every built page). |
| AC-11 | verified | "AC-11: no source paragraph (>= 80 chars) is copied into a tracked file under site/" plus detector self-checks (passed). |
| AC-12 | verified | "AC-12: a one-word change to a description shows up on the matching page", "description, config and new agent changes appear after a rebuild", "a new agents/<x>.md yields a page..." (passed). |
| AC-13 | verified | `.github/workflows/site.yml` triggers on the AC-13 paths. Deliberate broken link PR run 50021200553 concluded failure; revert run 50021558382 success. |
| AC-14 | verified | CI on main run 50032669916: lychee 276 total, 272 successful, 0 errors. |
| AC-15 | verified | Same run: LHCI "Checking assertions against 20 URL(s)", step success (thresholds 0.9 Accessibility and Performance, as errors); 82 report files uploaded as an artifact. I did not run Lighthouse locally. |
| AC-16 | verified | Run 50032669916 (build and deploy success, @ `86f4c8f`, the latest run on main); Pages `build_type` is `workflow`; landing returns 200. Lychee binary not installed locally, so fallback used: CI lychee 0 errors plus my curl crawl of the live site: 19 pages reached from the landing, 0 non-200; 20 CSS/asset URLs, all 200, all under `/claude-sdlc-agents/`; 41 distinct external links, all 200. |
| AC-17 | verified | `scrub-report.md` has every check row filled and the verdict. "Re-run at sign-off" section appended (2026-12-17T10:49Z). |
| AC-18 | verified | S1 re-run exactly as in design.md: 0 matches. |
| AC-19 | verified | S2: 0 violations; S3: 0 commits. All author/committer emails on the allow-list; repo-local `user.email` is `gritchjnr@gmail.com`. |
| AC-20 | verified | S4 re-run exactly as in design.md over issues, PRs, comments, reviews and inline review comments: 0 matches. |

### AC-7 count
Live `/walkthrough/` against the milestone and PRs:
- Gates: G1 2026-12-16, G2 2026-12-16, G3 2026-12-16, G4 2026-12-17, G5 "pending". These match the gate comments on #3.
- Epic #3: linked. spec, design, plan: linked (3). ADRs 0001–0005: 5 linked (the run created 5). Scrub report: linked.
- Docs PR #5 and plan PR #6: linked.
- Ticket issues: 11 on the milestone (#7–#17), 11 on the page, all linked.
- Ticket PRs: 12 merged ticket PRs (#18–#29, including follow-up #22), 12 on the page, all linked.
- Sign-off report: listed as "pending" with no link, as designed.
- Not on the page: release PR #30 and the v0.3.0 release (AC-7 does not list them); #31 follow-up.
- Count match: 11/11 issues, 12/12 ticket PRs, 5/5 ADRs.

## Non-functional requirements
| NFR | Status | Evidence |
|---|---|---|
| NFR-1 Accessibility | verified | LHCI Accessibility assertion >= 0.9 on 20 URLs passed in CI; "NFR-1: every inline svg has an aria-label...", "skip link and main landmark" passed. |
| NFR-2 Performance | verified | LHCI Performance >= 0.9 on 20 URLs passed in CI (see AC-15). |
| NFR-3 Mobile | verified | AC-10 test. |
| NFR-4 Privacy | verified | Tests "no <script> elements on any page", "CSP meta forbids scripts", no cookies after load (mobile test). Live crawl of 19 pages: 0 script tags, 0 Set-Cookie headers. |
| NFR-5 Maintainability | verified | AC-11 and AC-12 tests; deploy runs on push to `main` with no manual step (run 50032669916). |
| NFR-6 Isolation | verified | Workflow has the `git status --porcelain -- . ':!site'` guard, and the run passed. `marketplace.json` is the only new plugin file. I did not diff the whole run against the allowed paths. |

## Release
| Item | Status | Evidence |
|---|---|---|
| Release v0.3.0 | verified | GitHub release `v0.3.0`, not draft, target `86f4c8f`; release PR #30 merged 2026-12-17. |
| Version | verified | `.claude-plugin/plugin.json` version 0.3.0; live landing shows 0.3.0. |
| Changelog | verified | `CHANGELOG.md` has `## [0.3.0] - 2026-12-17`; README changelog lists 0.3.0. |
| CI green on main | verified | Run 50032669916 success. |
| Runbook | not required | design.md does not mention a runbook (grep); deploy is automatic on merge to main. |

## Accepted gaps
- none

## Follow-ups
- #31 CI: move pinned GitHub Actions off the deprecated Node 20 runtime (open)
- Post-G5 PR: set the G5 date in `site/_data/walkthrough.yml` and add the sign-off report link (plan.md "After G5"); then confirm the live page shows it.

## Sign-off
- [ ] Signed off by ______ on ______
