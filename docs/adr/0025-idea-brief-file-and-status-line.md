# 0025. Keep an idea as one brief file whose `Status:` line drives its lifecycle, checked by the existing guard

Date: 2026-12-19 · Status: Proposed · Feature: brainstorm-agent

## Context
`sdlc-spark` produces an idea brief that must survive between sessions and devices (AC-2, AC-11, AC-33), be refused once used (AC-18), and become a run input (AC-19, AC-20, AC-22). No new `sdlc-state` field is allowed (AC-19, NFR-5), no new dependency (NFR-4), and ideas live only in the repo (spec Out of scope). Three readers need the brief's status: spark `## Start`, `/sdlc start` and `/sdlc status`. ADR 0016 already gives every template a line-1 `sdlc:requires` declaration and a `guard` command.

## Decision
- One Markdown file per idea: `docs/ideas/<slug>.md` while shaping or parked, `docs/sdlc/<feature>/idea.md` once a run starts. The file is the only record. No index file, no tracker issue.
- The first line that starts `Status: ` holds `draft`, `parked` or `started (#<epic>)`, then `· Slug: <slug> · Updated: <YYYY-MM-DD>`. Readers find it by prefix, not by line number, because a written brief drops the template's line-1 declaration.
- `templates/idea-brief.md` declares the 8 headings, 2 tables and the `"prefixes": ["Status: "]` entry of AC-7 (D-6), so `guard --as idea-brief` also rejects a brief with no status line.
- Transitions: spark creates `draft`. **Park it** sets `parked`. **Keep local** after a public-repo refusal (ADR 0026) sets `draft` again. `/sdlc start` sets `started (#n)` after the epic exists and moves the file: `git mv` when tracked, move then `git add` when untracked (AC-20, D-7). Nothing ever sets a brief back from `started`.
- Status and title are read by the skill in the main session (the `# Idea: <title>` line and the `Status: ` line). No new `sdlc.mjs` command.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Status line in the brief, guard prefix** (chosen) | One file, readable on GitHub, works on any device after merge. Reuses `guard` with no code change | Status is read by the model, not a script. A hand-edited status can be wrong |
| YAML front matter (`status:`, `slug:`) | Conventional, machine-friendly | Needs a YAML parser or ad-hoc parsing in the script. ADR 0016 rejected front matter for templates for the same reason |
| New `sdlc.mjs ideas` command that lists and parses briefs | Deterministic listing, unit-testable | New code, CLI usage and tests for a 3-value field. Out of the spec's scope (NFR-4 names only `guard`) |
| Status in the epic or a tracker issue | Queryable with the tracker | Spec rules out a tracker record or epic for parked ideas |

## Consequences
- The guard must read CRLF files for this to work on Windows checkouts; `parseRequires` and `checkHeadings` are fixed in the same run (AC-34, D-5).
- Easier: picking up an idea on another device is `git pull` plus `/sdlc status`. The guard catches a missing status line and missing headings before an epic exists.
- Harder: a brief edited by hand to a wrong status is trusted. `start` refusing `started` (AC-18) is the backstop for the common stale case.
- The `prefixes` entry was added to AC-7 at design (spec D-6). The template test pins the full declaration, so a later change to it is deliberate.
- If a later run needs scripted listing (for example a site page of ideas), add an `ideas` command then; the file format does not change.
