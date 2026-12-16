# Spec: GitHub Pages showcase site for the sdlc plugin

Status: Approved at G2, amended at G3 planning (rev 3: marketplace install, G5 date timing) · Epic: #3 · Run: `claude-sdlc-agents--pages-showcase`

## Problem
The `sdlc` plugin (README.md) is in a private repo with no public face. The user wants a link on their CV that lets potential employers grasp what the plugin does in a few minutes and see proof it works: a real, linked run. Free GitHub plans only publish Pages from public repos, so the user makes the repo public (before the build phase), after a lightweight scrub confirms it holds no work/internal references.

## Users
| User | Goal |
|---|---|
| Potential employer / recruiter (CV reader) | Understand what the plugin does and see evidence of a real run, on desktop or phone. |
| Repo owner (the user) | Publish and maintain the site without hand-copying content, and go public without leaking work data. |

## Scope
**In:**
- A Jekyll site in `site/`, deployed by a GitHub Actions Pages workflow to `https://gritchjnr.github.io/claude-sdlc-agents/`.
- Pages: landing, install / quick start, pipeline + gates diagram, one page per phase (0–7), one page per agent (5), example run walkthrough (this run, epic #3).
- Content generated or included from repo sources (README.md, `agents/*.md`, `skills/*/SKILL.md`, `config/sdlc.json`, `.claude-plugin/plugin.json`), not copied by hand.
- CI checks: build, broken links, Lighthouse, mobile width, content sync.
- A lightweight pre-public scrub of the repo, recorded in a confirmation report.

**Out:**
- About me / CV section.
- Analytics or tracking of any kind.
- Custom domain.
- Changing repo visibility as a run action. The user makes the repo public themselves, after reading the scrub report and before the build phase's CI link check has to pass.
- Changes to plugin behaviour (`agents/`, `skills/`, `config/` content), other than fixes the scrub requires. One new plugin file is in scope: `.claude-plugin/marketplace.json`, so readers can install through the plugin marketplace (G2 decision); it lists the existing plugin and changes no behaviour.
- Moving or publishing the SDLC docs; they stay in `docs/sdlc/pages-showcase/`.

## User stories
- **US-1** As a CV reader, I want a landing page that says what the plugin is and links to everything else, so that I get it in one screen. → AC-1, AC-2, AC-3
- **US-2** As a CV reader, I want to see the pipeline and its human gates as a diagram, so that I understand the flow without reading the agent files. → AC-4
- **US-3** As a CV reader, I want a page per phase and per agent, so that I can drill into how it works. → AC-5, AC-6
- **US-4** As a CV reader, I want a walkthrough of a real run with links to its spec, design, tickets, PRs and reviews, so that I can see it works. → AC-7, AC-8
- **US-5** As a CV reader, I want install / quick-start steps, so that I can try it. → AC-9
- **US-6** As a CV reader on a phone, I want the site to read well at ~400px, so that I can look at it from my CV on mobile. → AC-10
- **US-7** As the owner, I want site content to come from repo sources, so that it never drifts from the README and agent files. → AC-11, AC-12
- **US-8** As the owner, I want CI to build, check and deploy the site, so that broken links or regressions never go live. → AC-13, AC-14, AC-15, AC-16
- **US-9** As the owner, I want a short scrub report confirming the repo and its history are clean, so that I can make it public knowing nothing internal leaks. → AC-17, AC-18, AC-19, AC-20

## Acceptance criteria
"Every page" means every HTML page in the built site (`_site/**/*.html`, excluding 404.html where stated).

| ID | Criterion | Check by |
|---|---|---|
| AC-1 | Given the site source in `site/`, when the build command documented in `site/README.md` (or the workflow) runs on a clean checkout, then it exits 0 and produces `index.html` plus all pages listed in AC-4 to AC-9. | pipeline: build job exit code + file list |
| AC-2 | The landing page shows the plugin name, the one-line description from `.claude-plugin/plugin.json`, the version from `plugin.json`, and links to: pipeline page, each of the 8 phase pages, each of the 5 agent pages, walkthrough, quick start, and the GitHub repo. | test: HTML assertion on `_site/index.html` (string match per item) |
| AC-3 | Every page has a navigation element containing links to landing, pipeline, phases, agents, walkthrough and quick start, and every page has a unique, non-empty `<title>`. | test: parse all pages, assert nav links present and titles unique |
| AC-4 | A pipeline page shows the README's phase/gate flow as a rendered diagram (SVG in the DOM, not raw Mermaid text) and lists gates G1–G5 with "when" and "how you approve" matching the README Gates table. | test: page has `<svg>` in the diagram container and no visible text starting `flowchart`; gate rows match README table cell-for-cell |
| AC-5 | There is exactly one page per phase 0–7 (8 pages). Each names its skill and agents and gate as in the README phase table, and includes the body of the matching `skills/<skill>/SKILL.md`. | test: 8 pages exist; for each, README row values and a SKILL.md excerpt (first non-front-matter paragraph) appear in the page |
| AC-6 | There is exactly one page per file in `agents/*.md` (5 today). Each shows the agent's model from `config/sdlc.json`, its `description` front matter, and the agent file body. | test: page count == `ls agents/*.md \| wc -l`; model string and a body excerpt present per page |
| AC-7 | A walkthrough page for run `claude-sdlc-agents--pages-showcase` links to: epic #3, `spec.md`, `design.md`, every ADR created by this run, `plan.md`, every ticket issue, every ticket PR, and the sign-off report, and shows each gate G1–G5 with the date it passed. | manual at sign-off: compare link list against `gh issue list --milestone`/`gh pr list` for the run; every artefact present (count match) and G1–G4 dates shown. The G5 date can only exist after G5, so a one-line follow-up PR adds it to `site/_data/walkthrough.yml` after the user's final sign-off; the orchestrator checks the live page shows it once that PR is merged. |
| AC-8 | Every link on the walkthrough page to `github.com/GritchJnr/claude-sdlc-agents/...` returns HTTP 200 to an unauthenticated request. (The user makes the repo public before the build phase, so this holds from then on.) | pipeline: AC-14 link check covers it; manual at sign-off: `curl -o /dev/null -w '%{http_code}'` per link, all 200 |
| AC-9 | A quick-start page lists the requirements from the README (`gh` signed in with repo scope), the marketplace install commands (`/plugin marketplace add GritchJnr/claude-sdlc-agents`, then `/plugin install <plugin>@<marketplace>` with both names taken from `.claude-plugin/marketplace.json`), optionally the clone + `claude --plugin-dir` fallback, and the first commands (`/sdlc start "idea"`, `/sdlc status`, `/sdlc resume`). Every shell or slash command on the page is in a code block. `.claude-plugin/marketplace.json` exists and passes `claude plugin validate .`. | test: string match per item; manual: `claude plugin validate .` passes, then in a fresh Claude Code session run the two marketplace commands and confirm `/sdlc status` is recognised |
| AC-10 | At a 400px-wide viewport, on every page, `document.documentElement.scrollWidth <= 400` (no horizontal scroll), and body text is ≥ 16px computed font size. Code blocks and the diagram may scroll inside their own container. | pipeline: headless browser script over every page, 0 failures |
| AC-11 | Content from repo sources is pulled at build time, not duplicated: no file under `site/` contains a copy of any paragraph (≥ 80 chars) from README.md, `agents/*.md` or `skills/*/SKILL.md`. | pipeline: duplicate-paragraph check script, 0 matches |
| AC-12 | Given a one-word change to the `description` in `agents/sdlc-scribe.md` (or a value in `config/sdlc.json`), when the site is rebuilt with no edit under `site/`, then the changed text appears on the matching page. Adding a new `agents/<x>.md` produces a new agent page with no edit under `site/`. | test: CI or scripted check on a temp branch; diff of built page shows the change |
| AC-13 | A workflow in `.github/workflows/` runs on every PR touching `site/`, README.md, `agents/`, `skills/`, `config/`, `.claude-plugin/` or the workflow itself, and runs build + AC-10, AC-11 and AC-14 checks; any failure fails the PR check. | pipeline: open a PR with a deliberate broken link, check is red |
| AC-14 | A link check over the built site reports 0 broken internal links/anchors and 0 broken external links (HTTP 4xx/5xx, after retries). Links to this repo on github.com are checked unauthenticated, like any other external link; this check must pass from the build phase on, by which time the user has made the repo public. | pipeline: link checker exit 0, report attached to job log |
| AC-15 | Lighthouse (mobile preset) on every page scores ≥ 90 for Accessibility and ≥ 90 for Performance; CI fails if any page scores below. | pipeline: Lighthouse CI assertions, results uploaded as an artifact |
| AC-16 | On push to `main`, the workflow deploys the built site via the GitHub Actions Pages method (not branch publishing); with the repo public (done by the user before the build phase) and Pages enabled with source "GitHub Actions", `https://gritchjnr.github.io/claude-sdlc-agents/` returns 200 and every page's CSS/JS loads (no 404s, correct base URL `/claude-sdlc-agents`). | manual at sign-off: workflow run green; `curl` landing = 200; link check (AC-14) run against the live URL, 0 broken |
| AC-17 | A short scrub report exists at `docs/sdlc/pages-showcase/scrub-report.md`, produced before the user makes the repo public, listing for each check in AC-18 to AC-20 the exact command run, the date, and the result (match count + any matches). It ends with a verdict "ready to make public: yes/no". If any check has a match, the report says so and the orchestrator brings it to the user; nothing is rewritten automatically. The checks are re-run at sign-off to cover commits, issues and PRs made since. | manual: report present, every check row filled, sign-off re-run recorded |
| AC-18 | Scrub check: searching all files in every commit reachable from any branch or tag (`git grep` over `git rev-list --all`) for the employer/work patterns listed one per line in `.sdlc/scrub-patterns.txt` (a local, git-ignored file that is never committed, so the list itself never becomes public), case-insensitive, returns 0 matches. | command in report, 0 matches |
| AC-19 | Scrub check: every author and committer email in `git log --all --format='%ae%n%ce'` matches one of: `*@users.noreply.github.com`, `noreply@github.com`, `noreply@anthropic.com`, `gritchjnr@gmail.com`; and `.code-review-graph/` has no tracked file in any commit (`git log --all -- .code-review-graph` empty). | command in report, 0 violations |
| AC-20 | Scrub check: titles, bodies and comments of all issues and PRs in the repo (`gh issue list --state all`, `gh pr list --state all`, with comments) contain 0 matches for the AC-18 patterns. | command in report, 0 matches |

## Non-functional requirements
| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Accessibility | Lighthouse Accessibility ≥ 90 on every page (AC-15); all images/SVG diagrams have a text alternative. |
| NFR-2 | Performance | Lighthouse Performance ≥ 90, mobile preset, every page (AC-15). |
| NFR-3 | Mobile | No horizontal scroll at 400px (AC-10). |
| NFR-4 | Privacy | No analytics, tracking scripts or third-party cookies: built HTML contains 0 `<script>` tags from analytics domains; 0 cookies set on page load. |
| NFR-5 | Maintainability | Site content in sync with source by construction (AC-11, AC-12); no manual step to publish beyond merging to `main`. |
| NFR-6 | Isolation | Site build and checks touch only `site/` and `.github/workflows/`; plugin files are read, not modified, by the build. The one exception to "no new plugin files" is the hand-written `.claude-plugin/marketplace.json` (added once by a ticket, never written by the build). |

## Assumptions
- The scrub is a lightweight confirmation (AC-17–AC-20); a pre-check on 2026-12-16 found 0 pattern matches in history (excluding `docs/sdlc/`). If a check ever finds a match, the report says so and the orchestrator takes it to the user; nothing is rewritten or force-pushed automatically (OQ-4, resolved). No secret scanner is required.
- Making the repo public and enabling Pages (source "GitHub Actions") is done by the user, not the run: after reading the scrub report and before the build phase's CI link check has to pass (user: "I can make it public before if need be"). AC-8, AC-14 and AC-16 assume a public repo from the build phase on.
- ASSUMPTION: `.code-review-graph/` is local tooling. It is already self-ignored (`.code-review-graph/.gitignore` contains `*`) and has never been committed; the scrub only verifies that. (confirm at G1)
- ASSUMPTION: The walkthrough is a living page: it is created early with links to artefacts that exist and is completed during release/sign-off, when all PRs and the sign-off report exist. AC-7 is checked at sign-off. (confirm at G1)
- ASSUMPTION: "Phase pages" means the 8 rows of the README phase table (0 Setup to 7 Sign-off); Setup maps to the `sdlc` orchestrator skill.
- Install (G2 decision): the repo gains `.claude-plugin/marketplace.json`, so the quick start documents `/plugin marketplace add GritchJnr/claude-sdlc-agents` then `/plugin install`; the clone + `--plugin-dir` route may be shown as a fallback.
- ASSUMPTION: The default Pages URL `gritchjnr.github.io/claude-sdlc-agents` (lower-case user) is correct for account `GritchJnr`.

## Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Machine-global `user.email` is a work address; commits made in this repo would carry it into history. | High: leaks employer. | **Mitigated** (OQ-1): repo-local `user.email` set to `gritchjnr@gmail.com` before any commit in this run. AC-19 verifies it. |
| Link checks to github.com URLs for this repo fail (404) while it is private. | CI red for reasons unrelated to the site. | The user makes the repo public before the build phase (OQ-2), so checks run unauthenticated; live check repeated at sign-off. If the repo is still private when build starts, the orchestrator asks the user before proceeding. |
| Mermaid needs client JS; heavy JS can drop Lighthouse Performance below 90. | AC-15 fails. | Design to choose build-time SVG rendering or lazy loading; AC-4 only requires an SVG in the DOM. |
| GitHub Pages' built-in Jekyll plugin allowlist doesn't support reading files outside `site/`. | AC-11/AC-12 hard to meet. | Actions-based build (custom Jekyll + plugins/copy step) — a design decision. |
| Issues/PRs/commits created after the repo goes public expose internal notes. | Public leak. | Repo-local email (AC-19); AC-17 re-runs all scrub checks at sign-off, after the last PR. |
| Deploy cannot be verified until the repo is public and Pages is enabled. | AC-16 blocked if the user hasn't done this by the build phase. | User makes the repo public before the build phase; live checks at sign-off. |

## Resolved questions
| ID | Question | Resolution (2026-12-16) |
|---|---|---|
| OQ-1 | Commit email for this repo | `gritchjnr@gmail.com`, set repo-local by the orchestrator. AC-19 allow-list updated. |
| OQ-2 | Link-checking this repo's github.com links while private | User makes the repo public before the build phase; CI checks them unauthenticated (AC-8, AC-14, AC-16). |
| OQ-3 | Extra scrub patterns | None. The only work reference was the global git email, now overridden. Scrub kept as a lightweight confirmation. |
| OQ-4 | What to do if the scrub finds matches | Report says so; orchestrator brings it to the user. Nothing rewritten automatically. |
| OQ-5 | Old remote branches | Done: `add-architecture-diagram` and `remove-dashboard` deleted (both merged). |

## Open questions
None.
