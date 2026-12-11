# Run state — the epic issue

The epic issue is the single source of truth for a run. Anything needed to resume must be in it. Never store state only in the conversation or in the workspace.

## Epic issue body

```markdown
# <Feature title>

<One-paragraph description of the idea, from the user's words.>

## Progress
- [ ] G1 Spec approved
- [ ] G2 Design approved (docs PR merged)
- [ ] G3 Ticket plan approved (plan PR merged)
- [ ] Build & review — all ticket PRs merged (G4 each)
- [ ] Release prepared
- [ ] G5 Final sign-off

## Links
- Docs: `docs/sdlc/<feature>/` · Docs PR: <#n or —>
- Milestone: <name>
- Dashboard: <url or —>

## Tickets
| Ticket | Issue | PR | Status |
|---|---|---|---|

<!-- sdlc-state
{"run":"<RUN>","feature":"<FEATURE>","phase":"requirements","status":"running","gate":null,
 "docsPr":null,"tickets":{},"failures":{},"fixRounds":{},"updated":"<ISO time>"}
-->
```

- `phase`: `requirements | design | plan | build | release | signoff | done`
- `status`: `running | waiting | blocked | done | stopped`
- `tickets`: `{"T-1": {"issue": 14, "pr": 21, "status": "merged"}}` — status `todo | building | review | changes | awaiting-merge | merged`
- `failures`: implementer failure count per ticket (for escalation)
- `fixRounds`: review/fix rounds per ticket (cap at `maxFixRounds`, then bring to the user)

## Resuming

1. Find the epic: by number, or `gh issue list --label sdlc:epic --state open`.
2. Parse the `sdlc-state` JSON. If the epic shows `waiting` at a gate, re-present the gate summary rather than re-doing work.
3. Pick the logging mode again (`logging.md`) — a new session may be a new workspace — and in Claude Code run `sdlc_log.py activate`. Send one `run` update with the current phase, status and gate so the dashboard is current.
4. Re-check reality before continuing: PR merge state (`gh pr view`), issue states, and the branch list can be newer than the state block. Reality wins; correct the state block at the next phase boundary.
