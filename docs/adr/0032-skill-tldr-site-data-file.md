<!-- sdlc:requires {} -->
# 0032. Keep each skill's website TL;DR in one site-only YAML file that the generator checks

Date: 2026-12-22 · Status: Proposed · Feature: skill-pages · Builds on: [0031](0031-one-site-page-per-skill-folder.md), [0028](0028-allow-named-rewordings-of-v030-baseline-sentences.md)

## Context
At G1 the owner added a short TL;DR at the top of each skill page (spec AC-22 to AC-24). It must stay off the plugin: SKILL.md, the README and the plugin files are not changed for it. It appears only on its own skill page, not on the cards. A missing, empty or orphan entry must fail the build and name the skill. The text must be fresh, so it does not copy README or SKILL.md wording. Work type UC3 allows no new dependency, service or data store.

## Decision
1. **File.** `site/_data/skill-tldr.yml` is a YAML mapping from skill folder name to a plain-text string (no Markdown, no HTML). It holds one entry per `skills/<name>/SKILL.md`. Jekyll loads it as `site.data["skill-tldr"]`. It is site content, like `copy.yml`. It is not a data store: it is read-only at build time, versioned in git, edited only by PR, and not written at runtime.
2. **Generator check** (in `sdlc_skills.rb`, before any skill page is made). The build stops, naming the file and the skill, if:
   - the file is missing or is not a mapping;
   - a skill folder has no entry;
   - an entry is not a string, or is empty or whitespace only after whitespace is collapsed;
   - a key names a folder with no `skills/<key>/SKILL.md`.
3. **Render.** The `skill` layout shows the collapsed string straight after the `<h1>` as `<div class="skill-tldr"><p class="skill-tldr__label">{{ copy.skills.tldr }}</p><p class="skill-tldr__text">{{ page.tldr | escape }}</p></div>`. The label text "TL;DR" comes from `copy.yml`. The block is a `div`, not an `aside`, because a complementary landmark nested inside `main` is an axe best-practice failure.
4. **Prose rules, checked by test, not by the build.** Each entry must:
   - be one or two sentences;
   - be at most 200 characters after collapsing;
   - end with `.`;
   - not be a substring of the collapsed README.md or any SKILL.md;
   - appear on no page other than its own skill page.
5. **Copy check.** `copy.test` part (b) allows a skill page's own TL;DR value on that route only, the same way walkthrough data is allowed on walkthrough routes.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| A `tldr` key in SKILL.md front matter | Next to the source | The owner ruled out plugin changes. It adds a front matter key the plugin does not use |
| A README column | One table | It would change the README for a website-only need, and the README is plugin documentation |
| A `tldr` key per skill in `copy.yml` | Reuses an existing file | `copy.yml` strings have word limits (≤ 4, or 20 for `intro`). It mixes UI labels with per-skill content |
| **Separate `site/_data/skill-tldr.yml`** (chosen) | One site-only place. Easy to check for missing or orphan entries. No plugin change | One more file to keep in step with `skills/`, and the build enforces that |
| Check the prose rules in the generator | Fails even earlier | It puts style rules in Ruby. The spec makes them test checks (AC-24) |

## Consequences
- Adding a skill now needs one line in `site/_data/skill-tldr.yml`. The build tells the author if it is missing.
- Renaming a skill folder needs its key renamed, or the build fails on the orphan key.
- TL;DR wording is reviewed at G4 like other copy. `duplicates.test` and the AC-24 substring check stop copy-paste from sources.
