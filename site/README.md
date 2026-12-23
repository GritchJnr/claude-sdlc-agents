# Showcase site

A static Jekyll site that presents the plugin. Pages are generated from the
plugin's own files at build time, so nothing is copied by hand. This file is
excluded from the build.

## Build and test locally

Requirements: Ruby with Bundler, Node 22.13 or later, and the `lychee` binary
for the link check (install it separately, for example `brew install lychee`;
it is not an npm package).

Run these from `site/`. The checkout needs git tags (`git fetch --tags`),
because `copy.test` builds the `v0.3.0` templates as a baseline and fails if
the tag is missing.

```
npm ci && bundle install
npx playwright install --with-deps chromium webkit firefox
npx puppeteer browsers install chrome
npx puppeteer browsers install chrome-headless-shell
npm run build
npm test
npm run lhci
lychee --config lychee.toml --root-dir "$PWD/_site" '_site/**/*.html'
```

- `npx playwright install --with-deps chromium webkit firefox` installs the
  three browsers the tests drive. On Linux, `--with-deps` also installs system
  packages and needs `sudo`. Run it once, and again when the Playwright
  version in `package.json` changes.
- `npx puppeteer browsers install chrome` and `... chrome-headless-shell` install
  the browsers that `npm run build` needs to render the pipeline diagram with
  mmdc. CI runs the same two commands in an explicit step.
- `npm run build` writes the site to `_site/claude-sdlc-agents/`.
- `npm test` runs the Node test files in `test/` on all three engines
  (Chromium, WebKit with an iPhone profile, and Firefox). It needs a prior
  build.
- `npm run test:fast` runs the same files on Chromium only
  (`SITE_ENGINES=chromium`). Use it while editing. It is a local shortcut:
  CI always runs all three engines.
- `npm run screenshots` takes the key-page screenshots of the existing
  `_site` build into `.screenshots/after` and writes a contact sheet,
  `.screenshots/index.html`. Open that file in a browser.
- `npm run lhci` runs Lighthouse CI over every built page. It needs Chrome;
  set `CHROME_PATH` if it is not found.
- The `lychee` command needs the lychee binary on your `PATH`.

## Changing colours

All colours live in the three token blocks at the top of
`assets/css/site.css`: the `:root` block (dark values, the default), the
`prefers-color-scheme: light` block and the `:root[data-theme="light"]`
block (light values). Edit colours there and nowhere else. A colour literal
outside those blocks fails `tokens.test`. The two light blocks must stay
identical to each other, and a test checks that. See ADR 0006.

## Changing text

New visible text goes in `_data/copy.yml`. Layouts and includes read it as
`site.data.copy.*`, so do not hard-code new wording in a layout. Text that
comes from the repo's own README, agents and skills is generated at build
time and is not edited here. `copy.test` checks every new string against the
`v0.3.0` baseline. See ADR 0028 (ADR 0012, superseded).

## Adding a run to the walkthrough

A run needs one data file and one stub:

1. `_data/walkthrough/<feature>.yml` with `feature` (equal to the file
   name), `run`, `epic`, `epic_url`, `gates` and `artefacts`. Each artefact
   has `kind`, `label`, `url` and `gate` (`G1` to `G5`, or empty for after
   the gates). Copy an existing file for the shape.
2. `walkthrough/<feature>.md`, a stub with front matter only:
   `layout: walkthrough-run`, `run`, `title` and `permalink`.

Add the run's `title` and `intro` under `runs.<feature>` in
`_data/copy.yml`. The index at `/walkthrough/` sorts runs by `epic`, newest
first. See ADR 0010.

## Screenshots and the contact sheet

Every CI run uploads a `site-screenshots` artifact: the key pages on Chromium
at 390 and 1440 px and on WebKit at 390 px, in both themes. On pull requests
it also holds the same pages built from the PR base, and `index.html` shows
each pair side by side. The job summary lists the pages with a pixel
difference. To open it:

```
gh run download <run-id> -n site-screenshots -D /tmp/site-shots
open /tmp/site-shots/index.html
```

Use `xdg-open` on Linux or `start` on Windows in place of `open`. The key
pages are listed in `test/key-pages.json`. Artifacts expire after 14 days.
See ADR 0011 for the screenshots and ADR 0009 for the browser harness.

## Skill pages

Each `skills/<name>/SKILL.md` gets a page at `/skills/<name>/`, built by
`_plugins/sdlc_skills.rb`. The route comes from the folder name, never from front
matter. The card summary is the README Skills table's `Does` cell. The page opens
with a website-only TL;DR from `_data/skill-tldr.yml`, then the SKILL.md body.

To add a skill, create `skills/<name>/SKILL.md`, add a row to the README Skills
table, and add one line to `site/_data/skill-tldr.yml`. Nothing else under `site/`
changes. Folders without a `SKILL.md` and plain files in `skills/` are ignored.

The build fails with an `sdlc_sources:` message, naming the file, skill or folder,
when:

- a folder name does not match `[a-z0-9][a-z0-9._-]*` (lower case letters, digits, `.`, `_` and `-` only, starting with a letter or digit);
- another page already uses `/skills/<name>/`;
- a `SKILL.md` has no front matter, invalid YAML, or an empty `description`;
- a skill folder has no README Skills row, or a row has no folder;
- a README phase row names a skill with no page;
- `_data/skill-tldr.yml` is missing, is not a mapping, or has a missing, non-string
  or blank entry, or a key that matches no skill folder.

The old `/phases/` URLs are gone and do not redirect. These rules are covered by
`test/skills-failure.test.mjs`.

## What each CI check covers

The workflow is `.github/workflows/site.yml`. It runs on pull requests that
touch the site or its sources, and on every push to `main`.

- Build: `npm run build` exits 0.
- Tests: routes exist (one page per skill and per agent, plus `404.html`),
  nav and titles, the pipeline diagram, quick start, walkthrough structure,
  no scripts, and a 400px mobile layout, on three browser engines.
- Screenshots and contact sheet: the `site-screenshots` artifact above.
- Duplicate check: no long paragraph or line from the README, agents or
  skills is copied into `site/`.
- Sync check: a changed agent description, model or new agent file shows up
  after a rebuild in a temporary copy.
- Link check: lychee verifies internal links, anchors and external links.
- Lighthouse CI: mobile Performance and Accessibility of at least 0.9 on
  every built page outside `/docs/`, and on the largest doc page of each kind.
- Guard: the build changes nothing outside `site/`.

On `main`, a passing build deploys to GitHub Pages.

## How docs become pages

Each walkthrough run's `spec.md`, `design.md`, `plan.md` and `signoff.md` (when the
file exists), and every `docs/adr/NNNN-<slug>.md`, becomes a page under `/docs/`.
`docs/X.md` is at `/docs/X/`. The generator `_plugins/sdlc_sources.rb` does it at
build time, so a new ADR, or a `signoff.md` added to a run's folder, gets a page
with no edit under `site/`. A run is any file in `_data/walkthrough/`. `interview.md`,
`release-notes.md`, `scrub-report.md` and any other file are not rendered. See ADR 0013.

- The page title and `<h1>` are the source's first `# ` line, which is taken out of
  the body. The build fails, naming the file, if there is no such line, if two docs
  have the same title, or if a heading id would be `main` (the layout's id).
- The body goes through the same safe pipeline as the agent and skill pages:
  source HTML is escaped, `on*` and `style` attributes are stripped, Liquid does
  not run. A `mermaid` fence is shown as a code block, not drawn.
- A relative link to another rendered doc stays on the site and keeps its
  `#fragment`. Any other relative link goes to the file on GitHub. This rule also
  applies on the skill and agent pages.
- Every link to `github.com` on a run page or a doc page ends with the cue
  "↗ GitHub". It is text inside the link (`_includes/ext.html`, word from
  `external.github` in `copy.yml`), never an icon alone, and the link does not
  open a new window. Links to site routes have no cue.
- In the walkthrough data, an artefact whose document is a doc page has the
  site route as its `url` (for example `/docs/adr/0013-run-docs-and-adrs-as-site-pages/`).
  PRs, issues, the epic and documents that are not rendered keep their GitHub URLs.
- Doc pages may weigh up to 204,800 bytes (other pages: 102,400). If a doc is
  over, split the doc; never raise the limit in the test.
- Lighthouse CI audits every page outside `/docs/` and the largest page of each
  doc kind (spec, design, plan, signoff, adr). `docs.test` runs the full axe rule
  set on every doc page. The log line reads
  `Lighthouse CI over N pages (S site + D of T doc pages sampled)`, and the workflow
  checks `N = built - T + D`.
- `test/doc-routes.mjs` holds the one route rule the tests use (`docRoutes`,
  `blobToRoute`). It is written separately from the generator on purpose.

## Updating the walkthrough

Each file in `_data/walkthrough/` lists the artefacts of one run. Only
URLs for things that already exist go in `url`: a GitHub URL, or the site route
of a rendered doc (see "How docs become pages"). Leave it empty for
anything that does not exist yet, so the link check stays green. The same
two steps apply to every run:

1. The release PR fills in the remaining ticket PR URLs and the G4 date.
2. After final sign-off (G5), a separate PR sets the G5 date and adds the
   sign-off report.

## Header navigation

The six main links come from `_data/nav.yml`: `label`, `path` (site-relative, passed through `relative_url`) and an optional `also` list of extra URL prefixes for the same section (Walkthrough lists `/docs/`, so doc pages mark it). `_includes/nav.html` marks the current section in the built HTML, so it works with JS off: `aria-current="page"` when the page is the link's path, `aria-current="true"` on a page below it, nothing on the 404 page. The mark is a 3px accent bar under the link, bold text and the foreground colour (`nav a[aria-current]` in `assets/css/site.css`). `test/header.test.mjs` keeps its own copy of the section map, so a wrong `nav.yml` fails the test.

## Lighthouse baseline (AC-23)

Taken before the site-polish changes, from the `lighthouse-reports` artifact of the `main` run of `dcbd39a` ([50532440232](https://github.com/GritchJnr/claude-sdlc-agents/actions/runs/50532440232)). Later pages must score at least this on Accessibility.

| Page | Accessibility | CLS |
|---|---|---|
| `/` | 1.00 | 0 |
| `/pipeline/` | 1.00 | 0 |
| `/agents/` | 1.00 | 0 |

## CI time (NFR-8)

NFR-8 limits the added Playwright, screenshot and contact-sheet steps to 8
minutes over the last v0.3.0 `build` job. The epic also tracks the whole job
against a working budget of 11m11s. The timings below come from the job log
of the T-15 pull request, which adds the doc pages. T-14's figures were 7m38s
on run 50494123380.

Run: [50505564478](https://github.com/GritchJnr/claude-sdlc-agents/actions/runs/50505564478) (T-15 PR, `site` workflow, `build` job, PR event, head 123ac44), 7m54s. The same code on head 83c3c38 (README-only change after 123ac44) took 8m50s on run [50506429562](https://github.com/GritchJnr/claude-sdlc-agents/actions/runs/50506429562), with `npm test` at 4m03s against 3m23s. The code is identical, so the 56s difference is runner variance. The whole job ran 7m54s to 8m50s, and both are inside the limits. The table below is the 7m54s run.

| Step | Time |
|---|---|
| Cache Playwright browsers (restore) | 0m04s |
| Install Playwright Chromium, WebKit and Firefox with system deps | 0m30s |
| `npm run build` | 0m03s |
| `npm test` (all tests, three engines, 48 pages) | 3m23s |
| Screenshots (after) | 0m07s |
| Build PR base and screenshot (before) | 0m10s |
| Contact sheet, changed pages and screenshot check | 0m05s |
| Upload screenshots and contact sheet | 0m02s |
| Lighthouse CI (27 pages: 22 site + 5 sampled doc pages) | 2m55s |
| Whole `build` job | 7m54s |

| Measure | Value | Limit |
|---|---|---|
| Added Playwright steps (cache restore, install, screenshots, base build, sheet, upload), without `npm test` | 0m58s | 8m00s |
| Same, counting all of `npm test` as added (upper bound) | 4m21s | 8m00s |
| Whole job against the last v0.3.0 PR run (3m11s) | +4m43s to +5m39s | 8m00s |
| Whole job against the working budget | 7m54s to 8m50s | 11m11s |

T-3 (sticky header, PR #118): the `build` job took 8m09s on run [51334197822](https://github.com/GritchJnr/claude-sdlc-agents/actions/runs/51334197822) (head after the round-1 fixes; an earlier run on the same PR took 8m19s, run 51323941425). The new AC-9 tests sweep every built page on Chromium and the key pages on WebKit and Firefox. Both numbers are inside the 11m11s working budget. The T-3 PR adds about 15s of local test time on three engines.

Reference job times on the epic (PR runs): v0.3.0 3m11s, T-1 3m53s, T-8 6m57s, T-13 7m31s, T-14 7m38s, T-15 7m54s. There are 26 doc pages (not the 20 the design counted, because ADRs 0014 to 0019 landed since), so 48 pages in all.
