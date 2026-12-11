# Briefing agents

Every dispatch uses this shape. Agents start with no context; the brief is everything they know. Name files by path — don't paste their contents.

```
RUN: <RUN>
AGENT_RUN: <RUN>--<agent>--<n>
PHASE: <requirements|design|plan|build|review|release|signoff>
REPO: <absolute path of the clone>
FEATURE: <FEATURE>
DOCS: docs/sdlc/<FEATURE>/
EPIC: <#n url>
LOG: <see below>

TASK:
<one or two sentences: exactly what to produce this time>

INPUTS:
- <path or issue/PR ref> — <why it matters>

TEMPLATES:
- <PLUGIN_ROOT>/skills/<phase skill>/references/<template>.md

[TICKET / PR / BRANCH / ROUND / PREVIOUS FINDINGS — when the agent needs them]

[PRIOR ATTEMPTS — escalation only:
attempt 1 (sonnet): <IF FAILED block>
attempt 2 (sonnet): <IF FAILED block>
latest test output: <last ~40 lines>]
```

## LOG field

Pick it from the mode table in `logging.md`:
- Claude Code with artifact tools: `python3 <PLUGIN_ROOT>/scripts/sdlc_log.py event --repo <REPO> --run <RUN> --agent-run <AGENT_RUN> --agent <agent name> --phase <PHASE> --sync --slug <dashboardSlug>`
- Claude Code without them: the same command without `--sync --slug ...`
- Claude app: `online <dashboardSlug>`
- Neither: `off`

The agent appends `--type step --msg "..."` and passes any `DBWRITE` output to `db_write`.

## Default models

| Agent | Default | Why |
|---|---|---|
| sdlc-architect | opus | Runs rarely; mistakes here are the most expensive to fix later |
| sdlc-implementer | sonnet | Most of the tokens; reliable code at reasonable cost. Escalates to opus per ticket |
| sdlc-reviewer | sonnet | Independent judgement on each PR |
| sdlc-verifier | sonnet | Evidence needs judgement |
| sdlc-scribe | haiku | Mechanical GitHub and paperwork |

Override per agent in `config/sdlc.json` (plugin) or `.sdlc/config.json` (repo).
