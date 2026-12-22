---
name: sdlc-build
description: "This skill should be used for the build phase of an SDLC run, or on its own when the user asks to \"build ticket T-3\", \"implement issue #14\" or \"start building\". It dispatches the implementer on each ready ticket in dependency order, hands each finished PR to review, and retries or escalates failed builds until every ticket is merged."
metadata:
  version: "0.1.1"
---

# Build phase

Goal: each ticket delivered as one tested PR, reviewed, and merged by the user — in dependency order.

Precondition: G3 passed and ticket issues exist (state block `tickets`).

## Loop

Repeat until every ticket is `merged`:

1. **Pick the next ready ticket(s):** status `todo` and every `Blocked by` issue merged. Up to `parallelBuilds` at once, only if they touch different areas.
2. **Dispatch** `sdlc-implementer` (model from config) with:
   - `TICKET`: issue number and its body (`gh issue view <n>`)
   - `BRANCH`: `sdlc/<feature>/t-<n>-<short-slug>`
   - `INPUTS`: `DOCS/spec.md`, `DOCS/design.md`, relevant ADRs
   - Set ticket status `building`.
3. **On `done`:** set status `review`, then follow the `sdlc-review` skill for that PR.
4. **On `failed`:** increment `failures[T-n]`. Below `escalateAfterFailures`, re-dispatch on the same model with `PRIOR ATTEMPTS`. At the threshold, re-dispatch the same agent with `model: <escalationModel>` and full `PRIOR ATTEMPTS` (see Escalation in the sdlc skill). If that fails too, mark the ticket `blocked` and bring it to the user with the evidence. Continue with other ready tickets meanwhile.
5. **On `blocked`** (the implementer says the design or ticket is wrong): don't retry. Bring it to the user; if they agree the design must change, run a short design revision with the architect and a docs PR, then continue.

## Between tickets

- After each merge, pull the default branch before dispatching the next ticket so it builds on merged work.
- Update the epic Tickets table only when a ticket changes status to `merged` or `blocked` — not for every step.
- If the user asks to pause, finish the current dispatch, record state, and stop.

When all tickets are merged, move to the `sdlc-release` skill.
