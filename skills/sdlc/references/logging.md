# Dashboard logging

The dashboard shows runs, the phase track with gate signals, one card per agent dispatch, and each card's activity feed. Online it reads the artifact database; locally it reads `<repo>/.sdlc/events.jsonl`. Both hold the same records.

## Pick the mode at setup

| Where | Artifact `db_write` tool + `dashboardSlug`? | Mode | LOG field for agents |
|---|---|---|---|
| Claude Code (web or desktop) | yes | **hooks + sync** | `python3 <PLUGIN_ROOT>/scripts/sdlc_log.py event --repo <REPO> --run <RUN> --agent-run <AGENT_RUN> --agent <name> --phase <PHASE> --sync --slug <slug>` |
| Claude Code | no | **local only** (desktop: `/sdlc-dashboard` on localhost) | same command without `--sync --slug` |
| Claude app (no hooks) | yes | **online direct** | `online <slug>` |
| anywhere | no | **off** (epic issue only) | `off` |

Use the online dashboard whenever the artifact tools are available. In Claude Code on the web, a localhost dashboard can't be opened, so online is the only live view.

## Records

All online writes create new documents, so no write ever needs a version.

- `state/<RUN>-<n>` — a run or agent update: `{"kind":"run"|"agent","id":<RUN or AGENT_RUN>,"seq":<unix ms>,"data":{...changed fields}}`. The page merges all updates for an id in `seq` order, later fields winning.
  - run fields: `repo, feature, title, phase, status (running|waiting|blocked|done|stopped), gate ("G2 Design approved" or ""), epicUrl, updatedAt`
  - agent fields: `runId, agent, model, phase, ticket, task, status (running|done|failed|escalated), summary, startedAt, updatedAt`
- `events/<id>` — one event: `{runId, agentRunId, agent, phase, type (phase|step|tool|gate|escalate|done|fail|note), message, link, ok, ts, seq}`

## Hooks + sync (Claude Code with artifact tools)

The hooks record every subagent start/stop and every tool call to `.sdlc/events.jsonl` while `.sdlc/active` exists, attributed to the agent that made it. `sdlc_log.py ... --sync` (or `sdlc_log.py sync`) sends everything not yet sent, as `DBWRITE {json}` lines. Pass each line's JSON unchanged to `db_write`, one call per line, in order.

To keep cost down, a sync sends at most the 20 most recent tool calls per agent (`--tool-cap`) plus a note saying how many were left out; steps, gates and agent records are always sent.

```bash
L="python3 <PLUGIN_ROOT>/scripts/sdlc_log.py"
$L activate --repo . --run <RUN>
$L run   --repo . --title "Price alerts" --feature price-alerts --phase design --status running --epic <url> --sync --slug <slug>
$L event --repo . --type step --msg "Architect dispatched for design" --sync --slug <slug>
$L run   --repo . --status waiting --gate "G2 Design approved" --sync --slug <slug>
$L sync  --repo . --slug <slug>
$L deactivate --repo .
```

The orchestrator:
- adds `--sync --slug <slug>` to every `run` and `event` call it makes and sends the `DBWRITE` output;
- runs `$L sync` after every agent returns (this sends the agent's last tool calls and its finish);
- doesn't write `agent` records itself — the hooks create them, with the model taken from the dispatch;
- gives agents the LOG command above. Agents sync at each milestone, so their progress shows up while they work, not only when they finish.

## Online direct (Claude app)

No hooks, so you write the records with `db_write` yourself (slug = `dashboardSlug`). One call can hold a state update and its event:

```json
{"slug":"<slug>","ops":[
 {"op":"set","path":"state/<RUN>-<unix ms>","data":{"kind":"run","id":"<RUN>","seq":<unix ms>,"data":{"phase":"design","status":"running","gate":"","updatedAt":"<ISO>"}}},
 {"op":"set","path":"events/<RUN>-<unix ms>","data":{"runId":"<RUN>","agentRunId":null,"agent":"orchestrator","phase":"design","type":"phase","message":"Design phase started","ts":"<ISO>","seq":<unix ms>}}
]}
```

- Run start: a `run` state with `repo, feature, title, epicUrl, phase, status`.
- Agent dispatch: a `kind:"agent"` state with `id: <AGENT_RUN>, runId, agent, model, phase, ticket, task, status:"running", startedAt`, plus a `step` event "dispatched".
- Agent result: a `kind:"agent"` state with `status` and `summary`, plus a `done`/`fail` event.
- Agents write their own `step` events (LOG `online <slug>`).

Send one `db_write` call at a time. If a write fails, carry on — the epic issue is still the record.

## What to log (orchestrator)

- Phase start and end
- Every agent dispatch and result (direct mode) or a sync after it (hooks mode)
- Every gate reached, approved or sent back
- Escalations and blockers

Keep messages short and specific: "T-3 PR #24 opened", not "made progress".
