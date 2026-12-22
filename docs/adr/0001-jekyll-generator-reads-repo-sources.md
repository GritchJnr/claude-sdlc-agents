# 0001. Build with Jekyll in Actions, using a local generator plugin to read repo sources

Date: 2026-12-16 · Status: Proposed · Feature: pages-showcase

Amended by [0013](0013-run-docs-and-adrs-as-site-pages.md) (doc pages; relative links to rendered docs stay on the site), site-visual-design.
Superseded in part by [0031](0031-one-site-page-per-skill-folder.md) (one page per skill folder replaces one page per README phase row), skill-pages.

## Context
AC-11 and AC-12 need site pages built from `README.md`, `agents/*.md`, `skills/*/SKILL.md`, `config/sdlc.json` and `.claude-plugin/plugin.json`, which all sit outside the Jekyll source `site/`. A new `agents/<x>.md` must produce a page with no edit under `site/`. Jekyll's `include_relative` refuses paths that leave the source folder, and collections must be `_name` folders inside it. The GitHub Pages built-in build only allows whitelisted plugins, but that limit doesn't apply when Jekyll runs in GitHub Actions (interview: `site/` + Actions deploy). NFR-6: the build reads plugin files and never writes them.

## Decision
We will run Jekyll 4 from `site/Gemfile` in GitHub Actions and add one local Ruby generator, `site/_plugins/sdlc_sources.rb`. At build time it reads the five sources from the repo root (path set by `sdlc_sources.root: ".."` in `_config.yml`), fills `site.data.plugin`, `site.data.sdlc_config` and `site.data.readme`, and creates one page per agent file and one per README phase row, in memory.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Local generator plugin** (chosen) | No copies on disk; same result locally and in CI; new agent file means new page; plain Ruby with no extra gem | About 150 lines of Ruby to own; needs a small Markdown-table parser for the README |
| Pre-build copy step (shell in the workflow copies sources into `site/_agents/` etc.) | Plain Jekyll collections | Local builds need the same step; copied files sit under `site/` during the build and blur the AC-11 check; two places to change |
| `include_relative` / symlinks | No code | `include_relative` can't leave the source folder; symlinks are ignored in safe mode and don't give one page per agent |
| A different generator (Eleventy, Astro) | Reads files anywhere | User chose Jekyll |

## Consequences
- Easier: content can't drift (AC-11) and new agents need no site edit (AC-12).
- Harder: changing the README phase or gate table layout can break the parser. The build fails loudly with the file and table name, and the content tests catch it.
- Generated pages set `render_with_liquid: false`, so `{{` in a source file is never run as Liquid.
- Relative links inside source bodies (for example `references/state.md`) are rewritten to `https://github.com/GritchJnr/claude-sdlc-agents/blob/main/<dir>/<path>` so the AC-14 link check passes.
- The agent `description` front matter holds raw `<example>` tags. It is HTML-escaped and shown as preformatted text, never parsed as HTML.
