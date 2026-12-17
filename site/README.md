# Showcase site

A static Jekyll site that presents the plugin. Pages are generated from the
plugin's own files at build time, so nothing is copied by hand. This file is
excluded from the build.

## Build and test locally

Requirements: Ruby with Bundler, Node 22.13 or later, and the `lychee` binary
for the link check (install it separately, for example `brew install lychee`;
it is not an npm package).

Run these from `site/`:

```
npm ci && bundle install
npm run build
npm test
npm run lhci
lychee --config lychee.toml --root-dir "$PWD/_site" '_site/**/*.html'
```

- `npm run build` writes the site to `_site/claude-sdlc-agents/`.
- `npm test` runs the Node test files in `test/`. It needs a prior build.
- `npm run lhci` runs Lighthouse CI over every built page. It needs Chrome;
  set `CHROME_PATH` if it is not found.
- The `lychee` command needs the lychee binary on your `PATH`.

## What each CI check covers

The workflow is `.github/workflows/site.yml`. It runs on pull requests that
touch the site or its sources, and on every push to `main`.

- Build: `npm run build` exits 0.
- Tests: routes exist (one page per phase and per agent, plus `404.html`),
  nav and titles, the pipeline diagram, quick start, walkthrough structure,
  no scripts, and a 400px mobile layout.
- Duplicate check: no long paragraph or line from the README, agents or
  skills is copied into `site/`.
- Sync check: a changed agent description, model or new agent file shows up
  after a rebuild in a temporary copy.
- Link check: lychee verifies internal links, anchors and external links.
- Lighthouse CI: mobile Performance and Accessibility of at least 0.9 on
  every built page.
- Guard: the build changes nothing outside `site/`.

On `main`, a passing build deploys to GitHub Pages.

## Updating the walkthrough

`_data/walkthrough.yml` lists the artefacts of the example run. Only
GitHub URLs for things that already exist go in `url`; leave it empty for
anything that does not exist yet, so the link check stays green.

1. The release PR fills in the remaining ticket PR URLs and the G4 date.
2. After final sign-off (G5), a separate PR sets the G5 date and adds the
   sign-off report.
