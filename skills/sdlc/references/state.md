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
- Idea brief: `docs/sdlc/<feature>/idea.md` or —
- Milestone: <name>

## Tickets
| Ticket | Issue | PR | Status |
|---|---|---|---|

<!-- sdlc-state
{"run":"<RUN>","feature":"<FEATURE>","phase":"requirements","status":"running","gate":null,
 "docsPr":null,"tickets":{},"failures":{},"fixRounds":{},"updated":"<ISO time>",
 "type":"<type id>","track":"<UC id>","specialists":{"add":[],"remove":[]}}
-->
```

- `Idea brief:` link: `Idea brief: docs/sdlc/<feature>/idea.md` when the run started from a brief, else `Idea brief: —`. Older epics with no such line read as `—`. It is not part of the `sdlc-state` JSON.
- `phase`: `requirements | design | plan | build | release | signoff | done`
- `status`: `running | waiting | blocked | done | stopped`
- `tickets`: `{"T-1": {"issue": 14, "pr": 21, "status": "merged"}}` — status `todo | building | review | changes | awaiting-merge | merged`
- `type`, `track`, `specialists`: left out when the epic is created and written from the G0 outcome at the next epic update. `type` is a work type id, `track` is `UC<n>`, and `specialists` is `{"add": [], "remove": []}` for changes made to the run's specialist reviewers at G0. They are additive: no other field is renamed, removed or changes meaning. Keep any field you do not know when you rewrite the block. Per-PR specialist changes at G4 live in that PR's comment, not here.
- `failures`: implementer failure count per ticket (for escalation)
- `fixRounds`: review/fix rounds per ticket (cap at `maxFixRounds`, then bring to the user)

## Triage comment

Every G0 outcome is a comment on the epic, posted with the scribe's `comment-epic`. It starts `Triage:` and lists `type`, `track`, `confidence`, `signal`, `model`, `disqualifiers`, `specialists` and `decision`. The `decision` is `user-confirmed`, `user-changed`, `auto-accepted`, `stopped`, or `reclassified from <old>` after a reclassification. The full format is in the `sdlc-triage` skill (`## Record`):

```
Triage: <type> on <track>
- `type`, `track`, `confidence`, `signal`, `model`, `disqualifiers`, `specialists`, `decision`, one per line
```

## Resuming

1. Find the epic: by number, or `gh issue list --label sdlc:epic --state open`.
2. Parse the `sdlc-state` JSON. If the epic shows `waiting` at a gate, re-present the gate summary rather than re-doing work.
3. A block without `type`, `track` or `specialists` was written before G0 existed. Treat it as type `feature`, track `UC2` and no specialist changes (`node "$PLUGIN_ROOT/scripts/sdlc.mjs" state --input <file>` prints the block with these defaults). G0 is not re-run, and the block is not rewritten until the next phase boundary.
4. Re-check reality before continuing: PR merge state (`gh pr view`), issue states, and the branch list can be newer than the state block. Reality wins; correct the state block at the next phase boundary.
