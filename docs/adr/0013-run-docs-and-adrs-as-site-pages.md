# 0013. Render run documents and ADRs as site pages from the existing generator, and sample them in Lighthouse CI

Date: 2026-12-18 · Status: Proposed · Feature: site-visual-design · Amends: [0001](0001-jekyll-generator-reads-repo-sources.md) (generator also makes doc pages; relative links to rendered docs stay on the site), [0003](0003-ci-checks-and-workflow-layout.md) (LHCI samples doc pages), [0010](0010-walkthrough-runs-data-directory.md) (artefact `url` may be a site route)

Amended by [0029](0029-cross-engine-sweeps-and-pr-lighthouse-on-key-pages.md) (on pull requests Lighthouse CI audits the key pages only; pushes to `main` keep this ADR's page set), ci-time.

## Context
The owner approved T-15 on 2026-12-18 (spec addendum, AC-26 to AC-30). The walkthrough's spec, design, plan, sign-off and ADR links go to GitHub blob URLs today, so a CV reader leaves the site to read the run's evidence. The owner wants those documents on the site: each walkthrough run's `spec.md`, `design.md`, `plan.md` and `signoff.md` (if it exists), plus every ADR in `docs/adr/`. PRs and issues stay on GitHub, with a visible "leaves the site" cue.

Constraints that shape this:
- ADR 0001: `site/_plugins/sdlc_sources.rb` already turns repo Markdown into in-memory pages (agents, phases) through `render_markdown`, which escapes HTML, strips `on*`/`style` attributes, sets `render_with_liquid: false`, and rewrites relative links to GitHub blob URLs. It never writes a source file (NFR-6).
- No doc in scope has a fenced Mermaid block today (checked 2026-12-18).
- Measured with `render_markdown`, the rendered bodies range from 2.2 KB (ADR 0005) to 72.7 KB (this run's `design.md`, before this addendum). With the shared chrome, CSS and JS, `design.md` would be over the 102,400 B NFR-3 page budget.
- The `site` build job takes 6m59s (T-9 PR run, 2026-12-18): `npm test` 127 s and LHCI 165 s for 22 pages (about 7.5 s a page). The working budget is 11m11s (v0.3.0 baseline 3m11s + 8 min, as recorded on the epic since T-1). About 20 new pages are added.

## Decision
1. **Generator, not a new mechanism.** `sdlc_sources.rb` gets a doc-page step that runs **before** the phase and agent pages, so every page's link rewriting knows the full set of rendered docs.
   - Run docs: for each feature that has a walkthrough data file (`site.data.walkthrough` keys, which must match `\A[a-z0-9][a-z0-9-]*\z`), each of `spec.md`, `design.md`, `plan.md` and `signoff.md` that exists in `docs/sdlc/<feature>/`. Route `/docs/sdlc/<feature>/<name>/`.
   - ADRs: every `docs/adr/*.md` whose name matches `\A\d{4}-[a-z0-9-]+\.md\z`. Route `/docs/adr/<stem>/`. Other files in `docs/adr/` are not rendered.
   - Not rendered: `interview.md`, `release-notes.md`, `scrub-report.md` and any other file. `interview.md` holds the owner's raw answers, which no gate reviewed. The spec is the reviewed version of it.
   - Each page: `<h1>` and `<title>` come from the source's first `# ` line, which is removed from the body. The body is rendered with `header_offset: 0`, so `##` stays `h2`. Layout `doc`, `render_with_liquid: false`. The build fails, naming the file, if a source has no `# ` line, if two docs give the same title, if a route is already taken, or if a heading id clashes with a layout id (`main`).
2. **One link rule for every generated page.** `rewrite_links` resolves each relative link against the source's directory. If the resolved repo path is a rendered doc, the link points at `<baseurl><route>` and keeps its `#fragment`. Otherwise it points at the GitHub blob URL, as before. Absolute URLs are not changed. Phase and agent pages use the same rule.
3. **The "leaves the site" cue is text inside the link.** On walkthrough run pages and doc pages, every link to `github.com` ends with `<span class="ext"><span aria-hidden="true">↗</span> GitHub</span>`. "GitHub" comes from `copy.yml` (`external.github`). The visible cue is the word "GitHub", not only the icon. The accessible name becomes "<label> GitHub", so screen-reader users get the cue too. No `target="_blank"`. The span is `inline-block`, so the link underline stays on the label only. Doc bodies get the span from the generator. Walkthrough templates add it when the artefact `url` is absolute.
4. **Walkthrough data holds site routes for rendered docs.** For example `url: "/docs/adr/0001-jekyll-generator-reads-repo-sources/"`. Templates use `relative_url` when `url` starts with `/`. PRs, issues, the epic and docs that are not rendered keep their GitHub URLs. The v0.3.0 migration checks (in `walkthrough.test` and `copy.test`) accept a `url` that differs from v0.3.0 only by the blob → route mapping. That mapping lives in one test module and is checked against `_site`.
5. **Mermaid in docs is shown as code.** A fenced `mermaid` block in a doc renders as an escaped `<pre><code class="language-mermaid">` block. There is no `mmdc` call and no SVG, so ADR 0008's size and font guards are not involved. If a doc ever needs a real diagram, it is a new decision that reuses `render_mermaid` + `slim_svg`.
6. **Lighthouse CI samples doc pages.** `scripts/lhci.mjs` runs on every page outside `/docs/`, plus, for each doc kind (`spec`, `design`, `plan`, `signoff`, `adr`), the largest page of that kind by HTML bytes. That is 22 + 5 = 27 pages at T-15. The log line becomes `Lighthouse CI over N pages (S site + D of T doc pages sampled)`. The AC-23 step checks `N = built − T + D`. To keep the accessibility half covered on every doc page, a new `docs.test` runs the full axe rule set (Chromium) on every doc page, because Lighthouse's accessibility audits are axe audits. `a11y.test` contrast runs on every doc page in both themes, as on every page.
7. **Doc page weight.** Doc pages share the default layout, CSS and JS, so the template weight is already held to NFR-3 by the other pages. A doc page's total (HTML + CSS + JS + images, uncompressed) must be ≤ 204,800 B. If one is over, the build's weight test fails and names the doc. The fix is to split the doc or change the spec, never to raise the limit in the test. Every other page keeps ≤ 102,400 B.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Extend `sdlc_sources.rb`** (chosen) | Same escaping, no-Liquid and no-write guarantees as the agent and phase pages; a new ADR file gets a page with no edit under `site/`; link rewriting stays in one place | The generator grows by about 80 lines |
| Jekyll collection with `docs/` copied or symlinked into `site/` | Plain Jekyll | Copies files under `site/` (trips `duplicates.test`); symlinks are ignored in safe mode; a second render path without the escaping (ADR 0001 options) |
| Keep blob URLs and only add the cue | No new pages, no CI cost | The owner chose on-site docs |
| LHCI on every doc page | No spec change to AC-23 | About +150 s: projected job time ≈ 12m20s, over the 11m11s budget |
| LHCI on one doc page only | Cheapest | Doesn't cover the largest page of each kind for Performance |
| Raise the 100 KB budget for every page | One rule | Weakens NFR-3 for pages that have no reason to grow |
| Split large docs into several pages | Keeps 100 KB | Breaks the 1:1 file → page rule, and the docs must stay as written |

## Consequences
- 20 new pages at T-15 (4 pages-showcase docs, 3 site-visual-design docs, 13 ADRs), so 42 in total. This run's `signoff.md` adds a 43rd page when it lands on `main`, with no site edit.
- Time projection for the job with T-15: about 10m40s (T-9 run 6m59s, + about 60 s for T-10 to T-14, + about 160 s for T-15: LHCI +38 s, per-page browser tests on 20 more pages about +90 s, axe full runs about +25 s, lychee about +10 s). The margin is about 30 s. T-15's PR measures it. If the job is over 11m11s, the PR does not merge and the owner decides (plan "NFR-8 CI time budget").
- Doc pages don't join the key pages, so AC-16 stays at 48 images. For the T-15 visual check, one temporary commit adds two doc pages to `key-pages.json`, and is reverted before merge, like T-2's AC-17 proof commit.
- Phase and agent pages that link to a rendered doc now link on the site. Today none do (checked 2026-12-18).
- A doc that grows past 200 KB, or two docs with the same `# ` title, fail the build loudly.
- Rollback: revert the T-15 PR. The data files go back to blob URLs and the doc pages disappear.
