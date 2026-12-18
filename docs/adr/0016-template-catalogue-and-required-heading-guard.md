# 0016. Move every template into one `templates/` catalogue, each declaring its required headings in a first-line comment

Date: 2026-12-18 · Status: Proposed · Feature: work-types-and-tracks

## Context
AC-18 wants one catalogue that repos can override by name (`.sdlc/templates/<name>.md`, AC-19). AC-20 wants overrides stopped when they drop headings or table header rows that agents or the site parse, using a machine-readable declaration. There are 7 templates under `skills/*/references/` today, and `briefs.md` and `state.md` stay there. The site generator reads `skills/*/SKILL.md` but never `references/`, so moving templates cannot break a page. Only skill text that names a `references/…` path changes. The script (ADR 0014) has no YAML parser.

## Decision
- **Move.** `git mv` the 7 files to `templates/<name>.md`: `spec`, `design`, `adr`, `plan`, `release-checklist`, `signoff`, and `review-checklist` split into `spec-review-checklist` and `quality-review-checklist`. Then add `security-checklist`, `performance-checklist`, `accessibility-checklist`, `data-checklist`, `pr-body`, `docs-impact` and `ticket-acs`, for 15 in total.
- **Skill text.** Skills name templates by catalogue name only, for example "template `design`". The orchestrator resolves names to paths with `sdlc.mjs templates` and passes them in `TEMPLATES`.
- **Declaration.** Line 1 of every template is `<!-- sdlc:requires {"headings":[…],"tables":[[…]],"prefixes":[…]} -->` (JSON, `{}` when nothing is parsed).
- **Guard.** It ignores fenced code, matches headings exactly, header rows by trimmed cells and prefixes by line start. It checks an override against the **plugin** template's declaration. At setup, a failure stops the run and names the file and the missing item.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **In-file JSON comment** (chosen) | Declaration sits beside the headings it protects. No parser needed. Invisible when rendered | Agents see one comment line in each template |
| YAML front matter | Conventional | Needs a YAML parser in the script. Agents may copy front matter into outputs |
| Central `templates/required.json` | One file to read | Drifts when a template changes. A new template can be forgotten (the wiring test would need to catch it) |
| Keep `references/` and add an index | Smallest move | Fails AC-18. Overrides would mirror skill folders |

## Consequences
- `git mv` keeps history, and a revert restores the old paths.
- Phase pages change only where SKILL.md text changes. `copy.test` rebuilds v0.3.0 templates on current sources (ADR 0012), so source-text changes are not flagged.
- The wiring test (AC-39) fails a template with no declaration. `templates.test` runs the guard over the plugin's own templates.
- The `duplicates.test` sources stay README, agents and skills. Templates are not sources, so fixtures may be short synthetic files.
