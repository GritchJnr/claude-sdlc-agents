---
name: sdlc-review
description: "This skill should be used to review a pull request within an SDLC run, or on its own when the user asks to \"review PR #21\" or \"check this pull request\". It runs a fresh reviewer on the PR, loops fixes with the implementer up to a round limit, and stops at the G4 gate where the user merges."
metadata:
  version: "0.1.1"
---

# Review phase (per PR)

Goal: no PR reaches the user's merge gate with Critical or Major findings or failing tests.

## 1. Review

Dispatch `sdlc-reviewer` (a fresh run every time — never the agent that wrote the code) with `PR`, `TICKET`, `ROUND: 1`, and `INPUTS` = spec, design, ADRs. Use template `review-checklist` as `TEMPLATES` if the repo has no `CONTRIBUTING.md` or coding standards; otherwise list those standards files in `INPUTS` as well.

## 2. Fix loop

- `changes-needed`: increment `fixRounds[T-n]`; set ticket status `changes`; dispatch `sdlc-implementer` on the same branch with the findings as `INPUTS`. Then re-review with `ROUND: n` and `PREVIOUS FINDINGS`.
- Stop after `maxFixRounds` (default 2) and bring it to the user: the remaining findings, the implementer's response, and your recommendation (fix manually, accept with follow-up issue, or escalate the implementer to opus).
- `blocked`: bring it to the user straight away.

## 3. Gate G4 — PR merge

On `pass`: set status `awaiting-merge` and present: PR link, ticket, AC coverage table, test result, Minor/Nit findings (which the user can accept or turn into follow-up issues). **The user merges.** Never merge, approve, or enable auto-merge on their behalf.

When the user says it's merged, confirm with `gh pr view <n> --json state,mergedAt`, set the ticket `merged`, and return to `sdlc-build` for the next ticket. If they want changes instead, feed their notes into the fix loop.

## Standalone use

Outside a run, dispatch the reviewer with whatever spec/design the user points to (or none), show the report, and stop. Don't post a PR comment unless the user asks.
