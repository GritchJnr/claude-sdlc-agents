---
name: sdlc-design
description: This skill should be used for the design phase of an SDLC run, or on its own when the user asks to "design this feature", "write the architecture", "create an ADR", or "how should we build this spec". It has the architect agent produce design.md and ADRs from an approved spec, ending at the G2 gate where the user merges the docs PR.
metadata:
  version: "0.1.0"
---

# Design phase

Goal: a design that maps every acceptance criterion to the part of the system that satisfies it, with each significant decision recorded as an ADR.

Precondition: G1 passed (spec approved). If invoked on its own, require an approved spec path from the user.

## 1. Dispatch the architect

Brief `sdlc-architect` with:
- `PHASE: design`, `TASK: Write DOCS/design.md and ADRs for each real decision.`
- `INPUTS`: `DOCS/spec.md`, existing `docs/adr/`, CI/deploy config, the project files that define the stack
- `TEMPLATES`: this skill's `references/design-template.md` and `references/adr-template.md`

## 2. Check the result

Re-dispatch with reasons if: an AC has no component mapped; a new dependency, service or data store appears without an ADR; security or deploy impact is missing; the test strategy doesn't say how each AC type will be tested. Ask the user any OPEN QUESTIONS and re-dispatch once.

## 3. Update the docs PR

Have the scribe run `docs-pr` to add `design.md` and the ADRs to the existing docs PR, with a summary listing the decisions.

## 4. Gate G2 — Design approved

Gate summary: the component list, the AC → component map, each ADR title with its decision in one line, new dependencies, and the deploy impact. Approval = the user **merges the docs PR**. Confirm it's merged with `gh pr view <n> --json state` before moving to planning.
