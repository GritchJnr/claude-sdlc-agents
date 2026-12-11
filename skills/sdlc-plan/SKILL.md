---
name: sdlc-plan
description: This skill should be used for the planning phase of an SDLC run, or on its own when the user asks to "break this into tickets", "plan the work", "create issues from the design" or "write a ticket plan". The architect drafts plan.md, the user approves it at the G3 gate, and only then the scribe creates GitHub issues.
metadata:
  version: "0.1.0"
---

# Plan phase

Goal: thin, independently reviewable tickets that together cover every acceptance criterion, created as GitHub issues only after the user approves the plan.

Precondition: G2 passed (docs PR merged).

## 1. Dispatch the architect

Brief `sdlc-architect` with:
- `PHASE: plan`, `TASK: Write DOCS/plan.md — vertical-slice tickets covering every AC.`
- `INPUTS`: `DOCS/spec.md`, `DOCS/design.md`, the ADRs
- `TEMPLATES`: this skill's `references/plan-template.md`

## 2. Check the result

Re-dispatch with reasons if: an AC isn't covered; a ticket is larger than L or touches unrelated areas; dependencies form a cycle; the first ticket can't be built without another; a ticket has no test approach. Prefer a walking skeleton (thinnest end-to-end slice) as T-1.

## 3. Open the plan PR

Have the scribe run `docs-pr` on branch `sdlc/<feature>/plan` with `plan.md`, titled `SDLC plan: <feature title>`.

## 4. Gate G3 — Ticket plan approved

Gate summary: a table of tickets (id, title, size, depends on, ACs), the build order, and total count by size. Approval = the user merges the plan PR (confirm with `gh pr view`). This happens **before** any issues exist, so changes are cheap.

## 5. Create the tickets

On approval, dispatch `sdlc-scribe` with `create-tickets`. Record the T-n → issue map in the state block's `tickets` (status `todo`) and the epic body's Tickets table (`update-epic`). The epic, not plan.md, holds the ticket → issue map.
