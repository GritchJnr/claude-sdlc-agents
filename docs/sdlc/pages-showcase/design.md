# Design: GitHub Pages showcase site for the sdlc plugin

Spec: `spec.md` · ADRs: [0001](../../adr/0001-jekyll-generator-reads-repo-sources.md), [0002](../../adr/0002-mermaid-build-time-svg.md), [0003](../../adr/0003-ci-checks-and-workflow-layout.md), [0004](../../adr/0004-walkthrough-from-data-file.md), [0005](../../adr/0005-scrub-as-documented-commands.md) · Epic: #3 · Docs PR: #4

## Overview
A Jekyll 4 site in `site/` is built in GitHub Actions. One local generator plugin reads the plugin's own files from the repo root and creates the phase and agent pages in memory, so no content is copied (ADR 0001). The README's Mermaid flowchart is turned into inline SVG at build time, and the site ships with no JavaScript, which keeps Lighthouse Performance high (ADR 0002). One workflow builds and checks on PRs and deploys to Pages on `main` (ADR 0003). The walkthrough is a data file of links and dates that grows as the run goes on (ADR 0004). The pre-public scrub is four fixed commands whose output becomes the report (ADR 0005).

## Context
- Repo today: a Claude Code plugin made only of Markdown and JSON (`agents/`, `skills/`, `config/sdlc.json`, `.claude-plugin/plugin.json`). It has no build, no tests, no `.github/` and no `docs/adr/`. No `marketplace.json` yet; one is added by this run (G2 decision, C17).
- New stack, all under `site/`: Ruby 3.3 + Jekyll 4.3 (build), Node 22 (`engines` >=22.13; `@lhci/cli` 0.17 needs >=22.19, so CI uses a current 22.x) for the Mermaid render and checks.
- Constraints from the spec: the base URL is `/claude-sdlc-agents` (AC-16); content comes from sources (AC-11, AC-12, NFR-5); no analytics (NFR-4); the build only writes to `site/` (NFR-6); Lighthouse at least 90 (AC-15); no horizontal scroll at 400px (AC-10).
- Source shapes the generator depends on: README `## Architecture` (first ```` ```mermaid ```` block plus the phase table with columns `Phase | Skill | Agents, in order | Gate`), `## Gates (you decide)` (table `Gate | When | How you approve`), and `## Requirements` (bullet list). Agent files have YAML front matter (`name`, `description`, `model`) and a Markdown body. Skill files have front matter and a body.

## Components
| # | Component | New/changed | Responsibility |
|---|---|---|---|
| C1 | `site/_config.yml` | New | `baseurl: /claude-sdlc-agents`, `url: https://gritchjnr.github.io`, `sdlc_sources.root: ".."`, `repo_url: https://github.com/GritchJnr/claude-sdlc-agents`, kramdown GFM, excludes (`node_modules`, `test`, `Gemfile*`, `package*.json`, `lighthouserc.json`, `lychee.toml`, `README.md`). |
| C2 | `site/_plugins/sdlc_sources.rb` (generator) | New | Reads the five sources plus `.claude-plugin/marketplace.json` (read-only). Fills `site.data.plugin` (plugin.json), `site.data.marketplace` (marketplace.json), `site.data.sdlc_config` (sdlc.json) and `site.data.readme` (`mermaid`, `phases[]`, `gates[]`, `requirements[]`). Creates the 8 phase pages and one page per `agents/*.md`. Rewrites relative links in bodies to GitHub blob URLs. Sets `render_with_liquid: false` on generated pages. Fails the build with a clear message if a table or file is missing. |
| C3 | Mermaid render step (inside C2) | New | Runs `npx --no-install mmdc -i <tmp>.mmd -o <tmp>.svg -b transparent -p puppeteer.json -c mermaid.json`, caches by SHA-256 of the source in `site/.jekyll-cache/sdlc-mermaid/`, and exposes `site.data.readme.pipeline_svg` (ADR 0002). |
| C4 | Layouts and includes: `_layouts/default.html`, `_layouts/phase.html`, `_layouts/agent.html`, `_layouts/walkthrough.html`, `_includes/nav.html` | New | Shared shell: `<title>{{ page.title }} · sdlc</title>`, skip link, `<nav>` with the six links (AC-3), `<main>`, footer link to the repo. Meta CSP `default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`. No `<script>` tags. |
| C5 | `site/assets/css/site.css` | New | System font stack, `body{font-size:1rem}` (16px) with a minimum of 16px everywhere, fluid one-column layout, `max-width:100%` on media, `pre, .diagram, table` wrapped in `overflow-x:auto` containers, WCAG AA colours, `prefers-color-scheme` dark palette. |
| C6 | Hand-written pages: `index.md`, `pipeline.html`, `phases/index.md`, `agents/index.md`, `quick-start.md`, `walkthrough.md`, `404.md` | New | Layout and Liquid only. Every piece of plugin text comes from `site.data.*` or the generated pages. Quick start: README requirements (from data), install commands, first commands, all in code blocks. |
| C7 | `site/_data/walkthrough.yml` | New | Gates G1–G5 (`passed` date or empty) and artefacts (`kind`, `label`, `url` or empty) for this run (ADR 0004). |
| C8 | `site/Gemfile`, `Gemfile.lock` | New | `jekyll ~> 4.3`, `webrick` (for `jekyll serve` on Ruby 3). Nothing else. |
| C9 | `site/package.json`, `package-lock.json`, `puppeteer.json` | New | devDependencies: `@mermaid-js/mermaid-cli`, `puppeteer`, `@lhci/cli`. Scripts: `build` (`bundle exec jekyll build -d _site/claude-sdlc-agents`), `test` (`node --test test/`), `lhci` (`lhci autorun`). `puppeteer.json` holds `--no-sandbox` for CI. |
| C10 | `site/test/*.test.mjs` + `site/test/helpers.mjs` | New | node:test suites: `content` (AC-2–AC-6, AC-9, NFR-1, NFR-4), `mobile` (AC-10), `duplicates` (AC-11), `sync` (AC-12), `walkthrough` (AC-7 structure). Helpers: a small `node:http` static server rooted at `_site` and an HTML page list (`_site/**/*.html`). Their source parsing is written separately from the Ruby one, so the tests don't just repeat the generator's logic. |
| C11 | `site/lighthouserc.json` | New | `collect.staticDistDir: "./_site"`, `maxAutodiscoverUrls: 0` (every page), `numberOfRuns: 1`, default mobile emulation. Asserts `categories:performance` and `categories:accessibility` `minScore 0.9` as `error`. `upload.target: filesystem` to `.lighthouseci/` (AC-15). |
| C12 | `site/lychee.toml` | New | `include_fragments = "full"` (lychee 0.24), `exclude = ["^data:"]` (inlined font URIs), `max_retries = 3`, `retry_wait_time = 5`, `max_concurrency = 4`, `accept = [200, 206]`; the CLI passes `--root-dir $PWD/_site` (AC-14). |
| C13 | `.github/workflows/site.yml` | New | Jobs `build` and `deploy` (ADR 0003, see Deployment). |
| C14 | `site/README.md` | New | Local build and test commands (AC-1), what each check covers, how to update `walkthrough.yml`. |
| C15 | `site/.gitignore` | New | `_site/`, `.jekyll-cache/`, `node_modules/`, `.lighthouseci/`, `.lycheecache`. |
| C16 | Scrub commands S1–S4 + `docs/sdlc/pages-showcase/scrub-report.md` | New (doc) | Pre-public and sign-off scrub (ADR 0005, see Security). |
| C17 | `.claude-plugin/marketplace.json` | New (hand-written, G2 decision) | Marketplace manifest at the repo root: `name` `claude-sdlc-agents`, `owner.name`, `description`, one plugin entry `{name: "sdlc", source: "./", description}` with no `version` (plugin.json wins). Read by C2 for the quick-start install id; never written by the build. |

## Data
No database and no migrations. Build-time data only:

| Key | Source | Shape |
|---|---|---|
| `site.data.plugin` | `.claude-plugin/plugin.json` | `name`, `version`, `description`, … as in the file |
| `site.data.sdlc_config` | `config/sdlc.json` | `models{agent→model}`, `escalationModel`, `escalateAfterFailures`, `maxFixRounds`, `parallelBuilds` |
| `site.data.readme.phases[]` | README phase table | `number`, `name`, `slug` (`<n>-<kebab name>`, e.g. `7-sign-off`), `skill`, `agents`, `gate` |
| `site.data.readme.gates[]` | README gates table | `id` (`G1`…), `name`, `when`, `approve` (cell text, Markdown rendered inline) |
| `site.data.readme.requirements[]` | README `## Requirements` bullets | strings |
| `site.data.readme.pipeline_svg` | Mermaid block → mmdc | SVG string |
| Agent page vars | `agents/<x>.md` | `title` = `name`, `description` (escaped, shown preformatted), `model` = `sdlc_config.models[name]` (front matter `model` if missing), plus `escalation` note when `name == sdlc-implementer`; content = body |
| Phase page vars | phase row + `skills/<skill>/SKILL.md` | `title` = `Phase <n>: <name>`, `skill`, `agents`, `gate`, `skill_description`; content = SKILL.md body |
| `site/_data/walkthrough.yml` | hand-edited | `run`, `epic_url`, `gates[{id, name, passed}]`, `artefacts[{kind: spec|design|adr|plan|ticket|pr|signoff, label, url}]` |

Sensitivity: everything is public plugin content. The walkthrough holds only public GitHub URLs and dates.

## Interfaces
**Routes** (all under `/claude-sdlc-agents`):

| Route | Source | Title |
|---|---|---|
| `/` | `index.md` | `sdlc` |
| `/pipeline/` | `pipeline.html` | `Pipeline and gates` |
| `/phases/` | `phases/index.md` | `Phases` |
| `/phases/<slug>/` ×8 | generated | `Phase <n>: <name>` |
| `/agents/` | `agents/index.md` | `Agents` |
| `/agents/<name>/` ×N | generated | `<name>` |
| `/walkthrough/` | `walkthrough.md` | `Example run walkthrough` |
| `/quick-start/` | `quick-start.md` | `Quick start` |
| `/404.html` | `404.md` | `Page not found` |

All internal links go through `{{ '/path/' | relative_url }}`, so the base URL lives only in `_config.yml`.

**Commands** (from `site/`): `npm ci && bundle install`, `npm run build`, `npm test`, `npm run lhci`, then `lychee --config lychee.toml --root-dir "$PWD/_site" '_site/**/*.html'`.

**Quick start content.** Marketplace install (C17), with the install id built from `site.data.marketplace` (`<plugins[0].name>@<name>`):
```
/plugin marketplace add GritchJnr/claude-sdlc-agents
/plugin install sdlc@claude-sdlc-agents
```
Fallback: `git clone https://github.com/GritchJnr/claude-sdlc-agents.git` then `claude --plugin-dir ./claude-sdlc-agents`. Then `/sdlc start "idea"`, `/sdlc status`, `/sdlc resume`.

## AC → design map
| AC | Satisfied by | How it will be tested |
|---|---|---|
| AC-1 | C1, C8, C9 (`npm run build`), C14, C13 build job | CI: build step exits 0; `content.test` asserts the route list in Interfaces exists in `_site/claude-sdlc-agents/` |
| AC-2 | C6 `index.md` + `site.data.plugin` (C2) | `content.test`: landing contains the plugin name, description and version (read from plugin.json by the test), plus links to the pipeline, 8 phase, N agent, walkthrough and quick-start pages and the repo URL |
| AC-3 | C4 `nav.html` + `default.html` title pattern | `content.test`: every page has a `<nav>` with the 6 hrefs; titles are non-empty and unique |
| AC-4 | C3 → `pipeline.html`; gate table from `site.data.readme.gates` | `content.test`: `figure.diagram svg` exists; no text node in the page starts with `flowchart`; gate rows equal the README gates table cell for cell (the test has its own parser) |
| AC-5 | C2 phase pages + `_layouts/phase.html` | `content.test`: exactly 8 `/phases/*/` pages; each has its README row's skill, agents and gate, and the first body paragraph of its SKILL.md (whitespace normalised) |
| AC-6 | C2 agent pages + `_layouts/agent.html` | `content.test`: page count equals `agents/*.md` count; model from sdlc.json, description and first body paragraph on each |
| AC-7 | C7 + `_layouts/walkthrough.html` (ADR 0004) | `walkthrough.test`: 5 gate rows; every artefact with a `url` is a link, every one without is plain text. Manual at sign-off: count match against `gh issue list` / `gh pr list` for the milestone |
| AC-8 | C7 URLs + C12 | CI link check (AC-14); manual `curl` per link at sign-off |
| AC-9 | C6 `quick-start.md` + `site.data.readme.requirements` + `site.data.marketplace`; C17 | `content.test`: each requirement, the two marketplace commands (install id read from marketplace.json by the test), and the 3 commands appear inside `pre code`; no `$ ` or command text outside code blocks; marketplace.json parses with `name`, `owner.name` and a `plugins[]` entry whose `name` equals plugin.json `name` and `source` is `./`. Manual: `claude plugin validate .`, then a fresh Claude Code session |
| AC-10 | C5 CSS | `mobile.test` (Puppeteer): viewport 400×800, every page, `scrollWidth <= 400`, and computed `font-size >= 16px` for `body` and every `p, li, td` |
| AC-11 | C2 (no copies) | `duplicates.test`: split README, agent and SKILL bodies into blank-line paragraphs with at least 80 characters after normalising; scan tracked files under `site/` (`git ls-files site`); 0 hits |
| AC-12 | C2 (pages made from a glob, data read live) | `sync.test`: copy the tracked tree to a temp dir; change one word in the `sdlc-scribe` description, change `config/sdlc.json` `models.sdlc-scribe`, add `agents/sdlc-zz-probe.md`; rebuild there; assert all three show up in the built pages. The real checkout is never touched (NFR-6) |
| AC-13 | C13 `on.pull_request.paths` | Path list: `site/**`, `README.md`, `agents/**`, `skills/**`, `config/**`, `.claude-plugin/**`, `.github/workflows/site.yml`. Manual once: PR with a broken link, check goes red |
| AC-14 | C12 + C13 lychee step (`lycheeverse/lychee-action`) | CI: lychee exits 0; job summary shows the report. Fragment check covers anchors |
| AC-15 | C11 + C13 LHCI step; supported by ADR 0002 (no JS) and C5 | CI: `lhci autorun` assertions; `.lighthouseci/` uploaded as an artifact (hidden files included) |
| AC-16 | C13 deploy job, C1 `baseurl` | Manual at sign-off: workflow green; `curl -s -o /dev/null -w '%{http_code}'` on the landing page gives 200; lychee run against the live URL of every page (list built from the `_site` paths) shows 0 broken, CSS included |
| AC-17 | C16 report | Manual: report has a row per check (command, date, count, matches) and a verdict; sign-off re-run section present |
| AC-18 | C16 S1 | Count = 0 in the report |
| AC-19 | C16 S2, S3 | 0 violations in the report |
| AC-20 | C16 S4 | Count = 0 in the report |
| NFR-1 | C4 skip link and landmarks, C3 `aria-label`, C5 contrast | LHCI accessibility ≥ 0.9; `content.test`: every `svg` has an `aria-label` or a `<title>` on a `role="img"` wrapper |
| NFR-2 | ADR 0002, C5 (one CSS file, no web fonts) | LHCI performance ≥ 0.9 |
| NFR-3 | C5 | `mobile.test` |
| NFR-4 | C4 (no `<script>`, CSP `script-src 'none'`) | `content.test`: 0 `<script>` elements in any page; Puppeteer `page.cookies()` is empty after load |
| NFR-5 | C2, C13 deploy on push to `main` | AC-11 and AC-12 tests; no manual publish step |
| NFR-6 | C2 read-only, C9 build output under `site/_site` | `sync.test` runs in a temp copy; CI step `git status --porcelain -- . ':!site'` after the build is empty |

## Security
- **No secrets.** The workflow uses only `GITHUB_TOKEN`. Top-level `permissions: contents: read`. The deploy job alone gets `pages: write` and `id-token: write` and runs in the `github-pages` environment. PRs from forks get a read-only token and never deploy.
- **Supply chain.** Every action is pinned to a full commit SHA with a version comment (`actions/checkout`, `ruby/setup-ruby`, `actions/setup-node`, `lycheeverse/lychee-action`, `actions/upload-artifact`, `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`). `Gemfile.lock` and `package-lock.json` are committed; CI uses `bundle install` with the frozen lockfile and `npm ci`. All Node tools are devDependencies and never ship.
- **Untrusted content in sources.** Source files are repo-controlled, but the generator treats them as text. Liquid is off for generated pages; agent `description` is HTML-escaped; Markdown is rendered with kramdown and the page has `script-src 'none'` CSP, so even a stray `<script>` in a source would not run. The Mermaid SVG comes from the repo's own README and is rendered with mermaid's default `securityLevel: strict`.
- **Privacy (NFR-4).** No JS, no third-party requests, no web fonts, no cookies. LHCI reports stay as workflow artifacts and are not uploaded to public storage.
- **Pre-public scrub (AC-17–AC-20).** The commands below are run as written by the orchestrator after G2 (before the user makes the repo public) and again by the verifier at sign-off. The patterns live only in the local, git-ignored file `.sdlc/scrub-patterns.txt` (one extended regex per line); they are never written into the repo, briefs, issues or PRs. `scrub-report.md` gets one row per check: the command, the ISO date, the count and the matches (empty if none), then `ready to make public: yes|no`. A non-zero count goes to the user and nothing is rewritten.

```sh
P=.sdlc/scrub-patterns.txt   # local only, git-ignored
# S1 (AC-18): all files in every commit reachable from any ref
git rev-list --all | xargs git grep -I -n -i -E -f "$P" -- . | tee /tmp/s1.txt | wc -l
# S2 (AC-19a): author/committer emails not on the allow-list
git log --all --format='%ae%n%ce' | sort -u | grep -v -i -E '(@users\.noreply\.github\.com|^noreply@github\.com|^noreply@anthropic\.com|^gritchjnr@gmail\.com)$' | wc -l
# S3 (AC-19b): .code-review-graph never tracked
git log --all --oneline -- .code-review-graph | wc -l
# S4 (AC-20): issues, PRs, their comments, reviews and inline review comments
{ gh issue list --state all --limit 1000 --json number,title,body,comments;
  gh pr list --state all --limit 1000 --json number,title,body,comments,reviews;
  gh api --paginate repos/GritchJnr/claude-sdlc-agents/pulls/comments; } | grep -o -i -E -f "$P" | wc -l
```
A pre-check run on 2026-12-16 while writing this design gave S2 = 0, S3 = 0 and S4 = 0. S1 was 0 in the spec's pre-check. These are not the report; the report is produced after G2.

Threats considered: leaking work identifiers (S1–S4 and the repo-local email); a malicious PR changing the workflow to deploy (deploy only on `push` to `main`, which needs the user's merge); a compromised action tag (SHA pinning); script injection through content (CSP and escaping).

## Deployment and operations
- **One-time user steps** (outside the run): make the repo public after reading the scrub report, then Settings → Pages → Source: **GitHub Actions**.
- **Workflow `.github/workflows/site.yml`:**
  - `on`: `pull_request` (paths as AC-13), `push` to `main` (no path filter, so the live site always matches `main`), `workflow_dispatch`.
  - `concurrency: pages-${{ github.ref }}`; cancel in progress for PRs only.
  - `build` (ubuntu-latest, `working-directory: site`): checkout → setup-ruby 3.3 (`bundler-cache: true`) → setup-node 22 (`cache: npm`) → `npm ci` → `npm run build` → `npm test` → lychee (restore `.lycheecache`) → `npm run lhci` (page list generated by `site/scripts/lhci.mjs`, since autodiscovery found only 5 pages) → upload `.lighthouseci` including hidden files → NFR-6 `git status` guard → on push only: `configure-pages`, `upload-pages-artifact` with `path: site/_site/claude-sdlc-agents`.
  - `deploy` (`needs: build`, `if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'`): `actions/deploy-pages`. The job output `page_url` is shown in the run summary.
- **Environments:** PR checks run on localhost (static server, file root for lychee). Production is `https://gritchjnr.github.io/claude-sdlc-agents/`. No staging, no feature flags.
- **Monitoring:** workflow status only. A failed deploy leaves the previous version live.
- **Rollback:** revert the commit on `main` (this redeploys), or re-run the last good `site.yml` run on `main`. Pages can be turned off in Settings as a kill switch.
- **Build time:** about 3–5 minutes, mostly the Chromium download (cached by `actions/setup-node` npm cache plus `~/.cache/puppeteer`) and LHCI over about 20 pages.

## Test strategy
| AC type | Where | Tool | Notes |
|---|---|---|---|
| Build output and page structure (AC-1–AC-6, AC-9, NFR-1, NFR-4) | CI, every PR | `node --test` + Puppeteer (DOM queries on the built pages) | Expected values are read from the source files by the test's own parser, never hard-coded, so source changes don't break tests |
| Layout (AC-10, NFR-3) | CI | Puppeteer at 400px | Every page found under `_site`, so new pages are covered by default |
| Content sync (AC-11, AC-12, NFR-5, NFR-6) | CI | `node --test` (file scan; temp-copy rebuild) | `sync.test` is the slowest test (one more build) and runs last |
| Links (AC-8, AC-14) | CI, and the live URL at sign-off | lychee | Retries for external links; fragments checked |
| Quality scores (AC-15, NFR-1, NFR-2) | CI | LHCI | 1 run per page; if scores are flaky near 0.9, raise `numberOfRuns` to 3 (median), with no threshold change |
| Trigger and deploy (AC-13, AC-16) | Once, manually, then at sign-off | GitHub UI, `curl`, lychee on the live URL | Deliberate-broken-link PR proves the PR gate is red |
| Walkthrough completeness (AC-7) | Sign-off | Manual count against `gh` | `walkthrough.test` guards structure in CI |
| Scrub (AC-17–AC-20) | After G2 and at sign-off | S1–S4 commands | Report rows are the evidence |

Test data: the real repo sources. The `sync.test` probe agent `sdlc-zz-probe.md` exists only in the temp copy.

## Decisions
| ADR | Decision |
|---|---|
| [0001](../../adr/0001-jekyll-generator-reads-repo-sources.md) | Build Jekyll in Actions; one local generator plugin reads the repo sources and creates the phase and agent pages in memory |
| [0002](../../adr/0002-mermaid-build-time-svg.md) | Render the README Mermaid diagram to inline SVG at build time with mermaid-cli; ship no JS |
| [0003](../../adr/0003-ci-checks-and-workflow-layout.md) | One workflow: build + node:test/Puppeteer + lychee + LHCI on PRs and `main`, deploy job on `main` only; build into `_site/claude-sdlc-agents/` so local URLs match production |
| [0004](../../adr/0004-walkthrough-from-data-file.md) | The walkthrough comes from `site/_data/walkthrough.yml`; items with no URL render as pending, and PRs update it during the run |
| [0005](../../adr/0005-scrub-as-documented-commands.md) | The scrub report comes from four fixed commands in this design, run after G2 and again at sign-off; no script |

Design-level choices with no ADR of their own: base URL `/claude-sdlc-agents` set once in `_config.yml` and used through `relative_url`; no theme gem (own layout and about 150 lines of CSS, for full control of 400px layout and 16px text); `webrick` gem for local `jekyll serve`.

**New dependencies**
| Dependency | Kind | Why | Covered by |
|---|---|---|---|
| `jekyll ~> 4.3`, `webrick` | Ruby gems | Site generator; local serve | ADR 0001, C8 |
| `@mermaid-js/mermaid-cli` | npm (dev) | Build-time SVG | ADR 0002 |
| `puppeteer` (+ its Chromium) | npm (dev) | mmdc renderer, AC-10 and content tests | ADR 0002, 0003 |
| `@lhci/cli` | npm (dev) | AC-15 | ADR 0003 |
| lychee (`lycheeverse/lychee-action`) | Action / binary | AC-14 | ADR 0003 |
| `actions/checkout`, `ruby/setup-ruby`, `actions/setup-node`, `actions/upload-artifact`, `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages` | GitHub Actions | Build and deploy | ADR 0003, Security |
| `git`, `gh` | CLI (already required by the plugin) | Scrub | ADR 0005 |

## Alternatives considered
- **GitHub Pages' own Jekyll build (branch publishing):** rejected. Its plugin allowlist blocks the generator, and AC-16 asks for the Actions method.
- **Pre-build copy step:** rejected (ADR 0001). Local and CI builds would differ, and copies under `site/` muddy AC-11.
- **Client-side Mermaid:** rejected (ADR 0002). Heavy JS puts Performance ≥ 90 at risk, and it adds a third-party script.
- **html-proofer:** rejected (ADR 0003). No retries, and it can't check the live URL.
- **Walkthrough from the GitHub API:** rejected (ADR 0004). Gate dates can't be parsed reliably, and the build would need a token.
- **Theme gem (minima):** rejected. Its defaults (font sizes, header layout) would need overriding for AC-10, and it brings an extra gem plus a web-font request.

## Risks and assumptions for planning
- ASSUMPTION: Node 22 and Ruby 3.3 on `ubuntu-latest`; Chrome there is used by LHCI, and Puppeteer's own Chromium is used by mmdc and the tests.
- ASSUMPTION: `lhci` with `staticDistDir` + `maxAutodiscoverUrls: 0` collects every HTML page. If it doesn't, the build lists URLs into `lighthouserc` `collect.url` from `_site` before `lhci` runs.
- Risk: unauthenticated lychee requests to github.com get rate-limited (429). Mitigated with retries, low concurrency and a cache (ADR 0003).
- Risk: changing the README table layout breaks the generator. The build fails with a clear message, and the content tests catch drift.
- Plan note: the walkthrough ticket and the release-phase update of `walkthrough.yml` are needed for AC-7. A post-G5 one-line PR adds the G5 date (resolved at G2: AC-7 is checked at sign-off for G1–G4 and every artefact; the G5 date follows in that PR).
