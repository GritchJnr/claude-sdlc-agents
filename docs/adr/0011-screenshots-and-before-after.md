# 0011. Build the PR base in the same job and compare screenshots in a headless canvas

Date: 2026-12-17 · Status: Proposed · Feature: site-visual-design

## Context
Every `site` run must upload `site-screenshots`: 8 key pages × (Chromium 390, Chromium 1440, WebKit 390) × 2 themes = 48 PNGs plus a contact sheet (AC-16). On PRs it must also hold the same 48 from the PR base, side by side, and the job summary must list pages with any pixel difference (AC-17). The workflow keeps `permissions: contents: read`, so no PR comment is posted. NFR-6: the build must not change files outside `site/`. NFR-8: ≤ 8 extra CI minutes. AC-20: no runtime dependencies.

## Decision
- `site/scripts/screenshots.mjs --site <dir> --out <dir>` serves `<dir>` with the test static server (`helpers.mjs`, made root-configurable). It loads each key page from `site/test/key-pages.json` and saves full-page PNGs named `<slug>--<engine>--<width>--<theme>.png`. It forces the theme through the stored key, sets `reducedMotion: "reduce"`, and uses `animations: "disabled"` and `caret: "hide"`.
- On `pull_request` only, after the head screenshots:
  1. `git worktree add --detach "$RUNNER_TEMP/base" "$BASE_SHA"` (checkout uses `fetch-depth: 0`);
  2. symlink the head `site/node_modules` into `$RUNNER_TEMP/base/site/`;
  3. run Jekyll there with the head bundle (`BUNDLE_GEMFILE=$GITHUB_WORKSPACE/site/Gemfile bundle exec jekyll build --destination _site/claude-sdlc-agents`);
  4. screenshot it into `before/`;
  5. `git worktree remove --force` before the NFR-6 guard.
- `site/scripts/contact-sheet.mjs <shots>` opens one Playwright Chromium page, loads each before/after pair as `<img>` and compares `getImageData` byte for byte (different size means changed). It writes `index.html` (static HTML, relative image paths, no JS) and appends a Markdown table of changed pages to `$GITHUB_STEP_SUMMARY`.
- Artifact layout: `index.html`, `after/*.png` (every run), and `before/*.png` (PRs only). A check step fails if any expected `after/` file is missing or 0 bytes. On PRs it fails the same way for `before/` pages that exist in the base build. A page missing from the base build is drawn as "new page" in the sheet.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Same job, worktree under `$RUNNER_TEMP`, canvas diff** (chosen) | No new permissions; no new dependency (Playwright is already there); NFR-6 guard still passes; one artifact | Base build runs head-bundled gems; the base's own lockfile is ignored (fine, as Gemfile changes are rare) |
| Download `site-screenshots` from the base branch's last `main` run | No rebuild | Needs `actions: read` and the run lookup; `main` may be newer than the PR base; images can be stale |
| Separate `before` job | Runs in parallel | A second full setup (Ruby, Node, browsers) costs more minutes than it saves |
| `pixelmatch` + `pngjs` | Ready-made diff | Two more devDependencies for a yes/no answer |
| PR comment with images | Easy to see | Needs `pull-requests: write`; the spec keeps `contents: read` |

## Consequences
- The base build runs base-commit Ruby (`_plugins/`). The base is `main`, which is already trusted, and the job has only `contents: read`.
- Owner review (AC-18) runs locally: `gh run download <run-id> -n site-screenshots -D /tmp/site-shots && open /tmp/site-shots/index.html`. `npm run screenshots` does the same on a local build (head only).
- Until the run walkthrough page exists (AC-15 ticket), `key-pages.json` lists 7 pages (42 images). The ticket that adds the page also adds it to the list, which brings it to 48.
