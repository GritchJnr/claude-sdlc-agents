# Plan: GitHub Pages showcase site for the sdlc plugin

Spec: `spec.md` (rev 3) · Design: `design.md` · ADRs 0001–0005 · Epic: #3

## Amendments since G2
Decisions the user made at G2, applied minimally to the approved docs:

| # | Decision | Where amended |
|---|---|---|
| A-1 | Add `.claude-plugin/marketplace.json` so readers can run `/plugin marketplace add GritchJnr/claude-sdlc-agents` then `/plugin install sdlc@claude-sdlc-agents`. | spec: Out-of-scope note (one new plugin file allowed), AC-9 (marketplace install, optional clone + `--plugin-dir` fallback, `claude plugin validate .`), NFR-6 (exception for this hand-written file), install assumption. design: Context, C2 (reads marketplace.json into `site.data.marketplace`), new C17, Quick start content, AC-9 row. Ticket T-7. |
| A-2 | G5 date: after the user's final sign-off (G5), a one-line follow-up PR adds the G5 date to `site/_data/walkthrough.yml`. AC-7 is verified at sign-off for the G1–G4 dates plus every artefact. | spec: AC-7 check method. design: planning note. This plan: "After G5" below. |

`marketplace.json` shape (checked against the current Claude Code marketplace reference, code.claude.com/docs/en/plugins/marketplace-reference): file at `.claude-plugin/marketplace.json` in the repo root (the marketplace root); required `name`, `owner` (`name` required; `email`, `url` optional) and `plugins[]`; each entry needs `name` and `source`; a plugin at the marketplace root uses `"source": "./"`; `description` is recommended (validate warns without it); don't set `version` on the entry, because `plugin.json` wins and validate warns. The entry `name` must equal `plugin.json` `name` (`sdlc`). Names may use only letters, digits, `.`, `_`, `-`. `claude-sdlc-agents` is not a reserved name.

## Build order
ORCH-1 (scrub report, orchestrator) → T-1 → T-2 → T-8 → T-3 → (T-4, T-5, T-6, T-7 in parallel) → T-10 → T-9 → T-11 → release phase → sign-off → G5 → post-G5 PR

`parallelBuilds` is 1, so the parallel group runs one at a time in the order shown. T-8 goes early so the live site shows the run walkthrough soon after the skeleton.

## Ticket summary
| Ticket | Title | Size | Depends on | ACs / NFRs |
|---|---|---|---|---|
| ORCH-1 | Write the pre-public scrub report (orchestrator task) | S | none | AC-17, AC-18, AC-19, AC-20 |
| T-1 | Walking skeleton: minimal Jekyll site + `site.yml` build and deploy | M | none | AC-1 (partial), AC-13 (triggers), AC-16, NFR-5, NFR-6 |
| T-2 | Site shell, CSS and test harness (nav, titles, 400px, no JS) | M | T-1 | AC-3, AC-10, NFR-1, NFR-3, NFR-4 |
| T-3 | Generator data layer + landing page | M | T-2 | AC-2 |
| T-4 | Generated phase pages | M | T-3 | AC-5, AC-2 (phase links) |
| T-5 | Generated agent pages | M | T-3 | AC-6, AC-2 (agent links) |
| T-6 | Pipeline page with build-time Mermaid SVG | M | T-3 | AC-4, NFR-1, NFR-2 |
| T-7 | Quick start page + `marketplace.json` | S | T-3 | AC-9 |
| T-8 | Walkthrough page + initial `walkthrough.yml` | S | T-2 | AC-7 (structure), AC-8 |
| T-9 | Link check + Lighthouse CI gates | M | T-4, T-5, T-6, T-7, T-8, T-10 | AC-14, AC-15, AC-8, AC-13 (red-PR proof), NFR-1, NFR-2 |
| T-10 | Content-sync checks (duplicates, rebuild-on-change, isolation) | M | T-4, T-5 | AC-11, AC-12, NFR-5, NFR-6 |
| T-11 | `site/README.md`, 404 page, full route-list check | S | T-9 | AC-1 |

Counts: S = 4 (ORCH-1, T-7, T-8, T-11), M = 8 (T-1 to T-6, T-9, T-10), L = 0. Implementer tickets: 11 (3 S, 8 M).

## AC coverage
| AC / NFR | Tickets |
|---|---|
| AC-1 | T-1 (build exits 0), T-11 (every route exists, README build command) |
| AC-2 | T-3, extended by T-4, T-5 |
| AC-3 | T-2 |
| AC-4 | T-6 |
| AC-5 | T-4 |
| AC-6 | T-5 |
| AC-7 | T-8 (page + structure test), release phase (fills PRs, G4), post-G5 PR (G5 date), checked at sign-off |
| AC-8 | T-8, T-9; manual `curl` at sign-off |
| AC-9 | T-7 |
| AC-10 | T-2 (test runs over every page, so later pages are covered) |
| AC-11 | T-10 |
| AC-12 | T-10 |
| AC-13 | T-1 (path filters), T-9 (deliberate broken-link PR goes red) |
| AC-14 | T-9 |
| AC-15 | T-9 |
| AC-16 | T-1; live check at sign-off |
| AC-17 | ORCH-1; re-run at sign-off |
| AC-18, AC-19, AC-20 | ORCH-1 (S1–S4); re-run at sign-off |
| NFR-1 | T-2, T-6, T-9 |
| NFR-2 | T-6, T-9 |
| NFR-3 | T-2 |
| NFR-4 | T-2 |
| NFR-5 | T-1 (deploy on merge), T-10 |
| NFR-6 | T-1 (git-status guard), T-10 |

## Walkthrough data file ownership
- **T-8 owns the initial `site/_data/walkthrough.yml`.** It lists every artefact that exists when T-8 is built: epic #3, `spec.md`, `design.md`, ADRs 0001–0005, `plan.md`, docs PR #5, the G3 plan PR, every ticket issue (all created at G3), and the PRs of tickets already merged (T-1, T-2). Gates G1–G3 have dates; G4 and G5 are empty (rendered "pending"). Artefacts that don't exist yet (later ticket PRs, sign-off report) are listed with an empty `url`, so the link check never sees a dead link.
- **Later ticket PRs don't edit it.** This keeps ticket PRs on their own scope and avoids merge conflicts on one file.
- **The release-phase PR** fills in the URLs of every remaining ticket PR and sets the G4 date (date the last ticket PR merged).
- **After G5**, see below.
- All URLs must point at `https://github.com/GritchJnr/claude-sdlc-agents/...` (public), and only at things already on `main` or already created, because CI link-checks them (AC-14).

## Tickets

### ORCH-1: Write the pre-public scrub report (orchestrator task, not an implementer ticket)
- **Goal:** `docs/sdlc/pages-showcase/scrub-report.md` exists with one row per check S1–S4 (exact command, ISO date, count, matches) and the verdict line `ready to make public: yes|no`.
- **ACs:** AC-17, AC-18, AC-19, AC-20
- **Size:** S
- **Depends on:** none (do it before or alongside T-1)
- **Owner:** orchestrator runs S1–S4 exactly as written in design.md (Security); the scribe commits the report through the docs PR flow (ADR 0005). Can ride in the G3 plan PR or its own docs PR.
- **Likely files:** `docs/sdlc/pages-showcase/scrub-report.md`
- **Test approach:** manual. Every row filled, counts recorded. A pre-check on 2026-12-16 gave S1–S4 = 0 before the repo went public; the report records that the repo was made public after this pre-check, and the dated run that produced the report.
- **Notes:** The commands read the patterns from the git-ignored `.sdlc/scrub-patterns.txt`. Never paste the patterns into the report, an issue, a PR or a brief: refer only to "the patterns in `.sdlc/scrub-patterns.txt`". The "Matches" column holds matched lines only if the count is non-zero, and a non-zero count goes to the user (nothing is rewritten). The report gets a "Re-run at sign-off" section later (verifier).

### T-1: Walking skeleton: minimal Jekyll site + `site.yml` build and deploy
- **Goal:** merging to `main` deploys a one-page Jekyll site, and `https://gritchjnr.github.io/claude-sdlc-agents/` returns 200 with its CSS loading under the base URL.
- **ACs:** AC-1 (build exits 0), AC-13 (workflow triggers and path filters), AC-16, NFR-5, NFR-6
- **Size:** M
- **Depends on:** none
- **Likely files:** `site/_config.yml` (C1: `baseurl`, `url`, `repo_url`, `sdlc_sources.root`, kramdown GFM, excludes), `site/Gemfile` + `Gemfile.lock` (C8; run `bundle lock --add-platform x86_64-linux`), `site/package.json` + `package-lock.json` (C9 scripts `build`, `test`; no dependencies yet), `site/_layouts/default.html` (bare shell), `site/assets/css/site.css` (placeholder), `site/index.md` (placeholder heading), `site/.gitignore` (C15), `site/test/smoke.test.mjs`, `.github/workflows/site.yml` (C13)
- **Test approach:** CI: build exits 0; `smoke.test` asserts `_site/claude-sdlc-agents/index.html` exists and its stylesheet href starts with `/claude-sdlc-agents/`. Workflow: `pull_request` with the AC-13 path list, `push` to `main`, `workflow_dispatch`; NFR-6 guard step `git status --porcelain -- . ':!site'` is empty. Manual after merge: deploy job green, `curl -s -o /dev/null -w '%{http_code}'` on the live URL and on the CSS URL both 200.
- **Notes:** Workflow layout, permissions and concurrency as in design "Deployment and operations" and ADR 0003. Pin every action to a full commit SHA with a version comment. Top-level `permissions: contents: read`; only `deploy` gets `pages: write`, `id-token: write` and the `github-pages` environment. Leave lychee and LHCI steps out (T-9). The repo is already public and Pages is set to "GitHub Actions", so deploy works on first merge. No generator yet.

### T-2: Site shell, CSS and test harness (nav, titles, 400px, no JS)
- **Goal:** every page shares one layout with the six-link nav, a unique `<title>`, a skip link and CSP meta, 16px text and no horizontal scroll at 400px, and CI runs the node:test + Puppeteer suites.
- **ACs:** AC-3, AC-10, NFR-1, NFR-3, NFR-4
- **Size:** M
- **Depends on:** T-1
- **Likely files:** `site/_layouts/default.html`, `site/_includes/nav.html` (C4), `site/assets/css/site.css` (C5), `site/package.json` (add `puppeteer`), `site/puppeteer.json`, `site/test/helpers.mjs` (static server rooted at `_site`, page list `_site/**/*.html`), `site/test/content.test.mjs` (nav + titles + no `<script>`), `site/test/mobile.test.mjs`, workflow (`npm test` step, Puppeteer cache)
- **Test approach:** `content.test`: every page has a `<nav>` with hrefs to landing, pipeline, phases, agents, walkthrough, quick start; titles non-empty and unique; 0 `<script>` elements. `mobile.test`: viewport 400×800, every page, `scrollWidth <= 400`, computed `font-size >= 16px` for `body` and every `p, li, td`; `page.cookies()` empty after load. Both iterate every built page, so pages added later are covered without changes.
- **Notes:** Nav links point at routes that later tickets create; that's fine because the link check arrives in T-9. Title pattern `{{ page.title }} · sdlc`. CSP `default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`. No theme gem, no web fonts. `prefers-color-scheme` dark palette with AA contrast.

### T-3: Generator data layer + landing page
- **Goal:** `site/_plugins/sdlc_sources.rb` fills `site.data.plugin`, `site.data.sdlc_config` and `site.data.readme` (`phases[]`, `gates[]`, `requirements[]`, `mermaid`), and the landing page shows the plugin name, description and version with links to every section and the repo.
- **ACs:** AC-2 (phase and agent link assertions completed in T-4, T-5)
- **Size:** M
- **Depends on:** T-2
- **Likely files:** `site/_plugins/sdlc_sources.rb` (C2, data part only), `site/index.md`, `site/test/content.test.mjs` (landing section), `site/test/sources.mjs` (the test's own README/plugin.json parser, separate from the Ruby one)
- **Test approach:** `content.test`: landing contains name, description and version read from plugin.json by the test; links to `/pipeline/`, `/walkthrough/`, `/quick-start/`, `/phases/`, `/agents/` and the repo URL; one link per README phase row (slug from the test's own parser). A unit-style test feeds a README without the phase table to `jekyll build` in a temp dir and asserts a non-zero exit with the file and table named in the message.
- **Notes:** Read-only access to the repo root via `sdlc_sources.root: ".."`. Phase slug `<n>-<kebab name>`. Data keys exactly as design "Data". Fail loudly on missing tables or files (ADR 0001). The `marketplace` key is added in T-7.

### T-4: Generated phase pages
- **Goal:** the generator creates exactly 8 phase pages (`/phases/<slug>/`), each with its README skill, agents and gate plus the body of `skills/<skill>/SKILL.md`, and `/phases/` lists them.
- **ACs:** AC-5, AC-2 (phase links resolve)
- **Size:** M
- **Depends on:** T-3
- **Likely files:** `site/_plugins/sdlc_sources.rb` (page generation, relative-link rewrite to GitHub blob URLs, `render_with_liquid: false`), `site/_layouts/phase.html`, `site/phases/index.md`, `site/test/content.test.mjs`
- **Test approach:** `content.test`: exactly 8 pages under `/phases/*/`; each has its row's skill, agents and gate and the first non-front-matter paragraph of its SKILL.md (whitespace normalised); every relative link in a SKILL.md body is rendered as `https://github.com/GritchJnr/claude-sdlc-agents/blob/main/...`; landing links to all 8.
- **Notes:** Phase 0 Setup maps to `skills/sdlc/SKILL.md` (spec assumption). Liquid off for generated pages so `{{` in a source is never run.

### T-5: Generated agent pages
- **Goal:** one page per `agents/*.md` (`/agents/<name>/`) shows the model from `config/sdlc.json`, the escaped `description` and the agent body, and `/agents/` lists them.
- **ACs:** AC-6, AC-2 (agent links resolve)
- **Size:** M
- **Depends on:** T-3
- **Likely files:** `site/_plugins/sdlc_sources.rb` (agent glob), `site/_layouts/agent.html`, `site/agents/index.md`, `site/test/content.test.mjs`
- **Test approach:** `content.test`: page count equals the `agents/*.md` count; each page has the model from sdlc.json (front matter fallback), the description text shown preformatted with `<example>` escaped (no `<example>` element in the DOM), and the first body paragraph; implementer page shows the escalation note; landing links to every agent page.
- **Notes:** Can share the generator edit window with T-4; whichever lands second rebases. Relative-link rewrite from T-4 applies here too (if T-5 lands first, it adds it).

### T-6: Pipeline page with build-time Mermaid SVG
- **Goal:** `/pipeline/` shows the README flowchart as inline SVG rendered at build time, plus the gates table G1–G5 from `site.data.readme.gates`, with no JavaScript.
- **ACs:** AC-4, NFR-1, NFR-2
- **Size:** M
- **Depends on:** T-3
- **Likely files:** `site/_plugins/sdlc_sources.rb` (C3 mmdc step + SHA-256 cache in `.jekyll-cache/sdlc-mermaid/`), `site/package.json` (add `@mermaid-js/mermaid-cli`), `site/puppeteer.json`, `site/pipeline.html`, `site/assets/css/site.css` (`.diagram` scroll container), `site/test/content.test.mjs`
- **Test approach:** `content.test`: `figure.diagram svg` exists inside `role="img"` with an `aria-label`; no text node starts with `flowchart`; gate rows equal the README Gates table cell for cell (test's own parser); every `svg` on any page has an `aria-label` or `<title>` (NFR-1). `mobile.test` (already over every page) keeps the page within 400px.
- **Notes:** ADR 0002. `npx --no-install mmdc ... -b transparent -p puppeteer.json -c mermaid.json`; mmdc failure fails the build, no fallback to raw text. Mermaid default `securityLevel: strict`.

### T-7: Quick start page + `marketplace.json`
- **Goal:** `.claude-plugin/marketplace.json` exists and validates, and `/quick-start/` lists the README requirements, the marketplace install commands, the clone + `--plugin-dir` fallback and the first commands, all in code blocks.
- **ACs:** AC-9
- **Size:** S
- **Depends on:** T-3
- **Likely files:** `.claude-plugin/marketplace.json` (C17), `site/_plugins/sdlc_sources.rb` (read marketplace.json into `site.data.marketplace`), `site/quick-start.md`, `site/test/content.test.mjs`
- **marketplace.json content:**
  ```json
  {
    "name": "claude-sdlc-agents",
    "description": "Agent-driven SDLC pipeline plugin for Claude Code",
    "owner": { "name": "George", "url": "https://github.com/GritchJnr" },
    "plugins": [
      {
        "name": "sdlc",
        "source": "./",
        "description": "Agent-driven SDLC pipeline: requirements, design, planning, build, review, release and sign-off with human gates, tracked in GitHub."
      }
    ]
  }
  ```
  No `version` on the entry (plugin.json's `0.2.0` wins; setting both makes validate warn). Entry `name` must stay equal to plugin.json `name`.
- **Test approach:** `content.test`: marketplace.json parses; has `name`, `owner.name`, `description`, and one `plugins[]` entry with `name` equal to plugin.json `name` and `source` `./`; quick-start has inside `pre code`: each README requirement, `/plugin marketplace add GritchJnr/claude-sdlc-agents`, `/plugin install <entry name>@<marketplace name>` (built from the file by the test), the clone + `claude --plugin-dir` lines, and `/sdlc start "idea"`, `/sdlc status`, `/sdlc resume`; no command text outside code blocks. Manual (PR evidence): `claude plugin validate .` ends `✔ Validation passed`. Manual after merge: fresh Claude Code session, run both marketplace commands, `/sdlc status` is recognised.
- **Notes:** The install id on the page comes from `site.data.marketplace`, not hard-coded. This is the only new file outside `site/` and `.github/` (spec NFR-6 exception). A change under `.claude-plugin/` already triggers the workflow (AC-13 paths). `owner.url` is optional; drop it if the user prefers.

### T-8: Walkthrough page + initial `walkthrough.yml`
- **Goal:** `/walkthrough/` shows gates G1–G5 with dates or "pending" and every run artefact, linked when it has a URL, from `site/_data/walkthrough.yml`.
- **ACs:** AC-7 (structure), AC-8
- **Size:** S
- **Depends on:** T-2
- **Likely files:** `site/_data/walkthrough.yml` (C7), `site/_layouts/walkthrough.html`, `site/walkthrough.md`, `site/test/walkthrough.test.mjs`
- **Test approach:** `walkthrough.test`: exactly 5 gate rows; each gate with a `passed` date shows it, others say "pending"; every artefact with a `url` renders as a link to that URL, every one without renders as plain text; every URL starts with `https://github.com/GritchJnr/claude-sdlc-agents/`. Manual in the PR: `curl` each URL, all 200 (CI check comes with T-9).
- **Notes:** See "Walkthrough data file ownership". Fill G1 = G2 = 2026-12-16 and the G3 date (plan PR merge date, from the epic comment). Schema exactly as design "Data". ADR 0004.

### T-9: Link check + Lighthouse CI gates
- **Goal:** every PR and `main` build fails on any broken internal link, anchor or external link (after retries) and on any page scoring below 90 for Lighthouse mobile Accessibility or Performance.
- **ACs:** AC-14, AC-15, AC-8 (walkthrough links checked in CI), AC-13 (proof a bad PR goes red), NFR-1, NFR-2
- **Size:** M
- **Depends on:** T-4, T-5, T-6, T-7, T-8, T-10 (all pages exist, so nav links resolve; sync checks already in the same job)
- **Likely files:** `site/lychee.toml` (C12), `site/lighthouserc.json` (C11), `site/package.json` (add `@lhci/cli`, `lhci` script), `.github/workflows/site.yml` (lychee step with `.lycheecache` restore, `npm run lhci`, upload `.lighthouseci/` artifact with hidden files)
- **Test approach:** CI: lychee exits 0 with the report in the job summary; `lhci autorun` assertions `minScore 0.9` as `error` for both categories on every page. AC-13 proof: on the ticket branch, push one commit adding a broken link, see the check go red (link to the failed run in the PR), then revert it before review. Confirm the LHCI run covered every `_site` page; autodiscovery found only 5 pages, so `site/scripts/lhci.mjs` generates the `collect.url` list from `_site`.
- **Notes:** ADR 0003. `include_fragments = "full"` (lychee 0.24), `exclude = ["^data:"]` (inlined font URIs), `max_retries = 3`, `retry_wait_time = 5`, `max_concurrency = 4`, `accept = [200, 206]`, `--root-dir "$PWD/_site"`. LHCI `upload.target: filesystem`, never public storage. If scores flap near 0.9, raise `numberOfRuns` to 3, not the threshold.

### T-10: Content-sync checks (duplicates, rebuild-on-change, isolation)
- **Goal:** CI proves no source paragraph is copied under `site/` and that a change to an agent description, a `config/sdlc.json` value, or a new agent file shows up after a rebuild with no edit under `site/`.
- **ACs:** AC-11, AC-12, NFR-5, NFR-6
- **Size:** M
- **Depends on:** T-4, T-5
- **Likely files:** `site/test/duplicates.test.mjs`, `site/test/sync.test.mjs`, `site/test/helpers.mjs`
- **Test approach:** `duplicates.test`: split README, `agents/*.md` and `skills/*/SKILL.md` bodies into blank-line paragraphs ≥ 80 chars after normalising; scan `git ls-files site`; 0 hits. `sync.test` (runs last): copy the tracked tree to a temp dir; change one word in the `sdlc-scribe` description, change `models.sdlc-scribe` in sdlc.json, add `agents/sdlc-zz-probe.md`; rebuild there; assert all three appear in the built pages. The real checkout is never written (the T-1 git-status guard stays green).
- **Notes:** Mermaid cache keyed by hash means the temp rebuild reuses the SVG; keep the test under a minute if possible.

### T-11: `site/README.md`, 404 page, full route-list check
- **Goal:** `site/README.md` documents the local build and test commands and how to update `walkthrough.yml`, a 404 page exists, and a test asserts every route in design "Interfaces" is built.
- **ACs:** AC-1
- **Size:** S
- **Depends on:** T-9
- **Likely files:** `site/README.md` (C14), `site/404.md`, `site/test/content.test.mjs` (route list)
- **Test approach:** `content.test`: every route in the Interfaces table exists under `_site/claude-sdlc-agents/` (8 phase pages, one per agent file, `404.html`). Manual: follow `site/README.md` on a clean checkout (`npm ci && bundle install`, `npm run build`, `npm test`), exit 0.
- **Notes:** `site/README.md` is excluded from the build (C1). Describe what each check covers and the walkthrough update rule (release PR, post-G5 PR). Must not quote any README/agent/skill paragraph (AC-11 scans `site/`).

## Release phase (not a ticket)
- The release PR updates `site/_data/walkthrough.yml`: URLs for every ticket PR not yet listed, and the G4 date. It touches `site/`, so it runs the full CI (link check included).
- The scribe's changelog and version bump touch README/plugin.json; that also rebuilds the site (content comes from source), which is expected.

## Sign-off (not a ticket)
- Verifier re-runs S1–S4 exactly as in design.md and appends "Re-run at sign-off" to `scrub-report.md` (AC-17). Covers commits, issues and PRs made since ORCH-1.
- AC-7: count every artefact on the live walkthrough against `gh issue list --milestone` / `gh pr list` for the run; G1–G4 dates shown. AC-8: `curl` each walkthrough link, all 200. AC-16: workflow green, landing 200, lychee against the live URL, 0 broken.

## After G5 (not a ticket)
A one-line follow-up PR, opened after the user says "sign off", sets the G5 `passed` date in `site/_data/walkthrough.yml`. It runs the normal CI and goes through G4 (user merges). Once merged and deployed, the orchestrator confirms the live walkthrough shows the G5 date, then the scribe closes the milestone and epic.

## Constraints for every ticket
- Never write the scrub patterns into any committed file, issue body, PR body, comment or brief. Refer only to "the patterns in `.sdlc/scrub-patterns.txt`".
- Don't edit `agents/`, `skills/`, `config/`, README.md or `plugin.json`. The only new file outside `site/` and `.github/workflows/` is `.claude-plugin/marketplace.json` (T-7).
- Commits carry the repo-local email (AC-19).
