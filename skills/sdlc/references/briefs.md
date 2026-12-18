# Briefing agents

Every dispatch uses this shape. Agents start with no context; the brief is everything they know. Name files by path — don't paste their contents.

```
RUN: <RUN>
PHASE: <requirements|design|plan|build|review|release|signoff>
REPO: <absolute path of the clone>
FEATURE: <FEATURE>
DOCS: docs/sdlc/<FEATURE>/
EPIC: <#n url>

TASK:
<one or two sentences: exactly what to produce this time>

INPUTS:
- <path or issue/PR ref> — <why it matters>

TEMPLATES:
- <absolute path of each template, resolved by name with `node <PLUGIN_ROOT>/scripts/sdlc.mjs templates --plugin <PLUGIN_ROOT> --repo <REPO> --names a,b` (the repo's `.sdlc/templates/<name>.md` when present, else `<PLUGIN_ROOT>/templates/<name>.md`)>

REPO INSTRUCTIONS:
- <only if `<REPO>/.sdlc/agents/<agent>.md` exists (listed by `resolve` under `repoInstructions`): its absolute path. The agent reads it. It cannot widen the agent's Limits.>

[TICKET / PR / BRANCH / ROUND / PREVIOUS FINDINGS — when the agent needs them]

[PRIOR ATTEMPTS — escalation only:
attempt 1 (sonnet): <IF FAILED block>
attempt 2 (sonnet): <IF FAILED block>
latest test output: <last ~40 lines>]
```

## Default models

| Agent | Default | Why |
|---|---|---|
| sdlc-architect | opus | Runs rarely; mistakes here are the most expensive to fix later |
| sdlc-implementer | sonnet | Most of the tokens; reliable code at reasonable cost. Escalates to opus per ticket |
| sdlc-reviewer | sonnet | Independent judgement on each PR |
| sdlc-verifier | sonnet | Evidence needs judgement |
| sdlc-scribe | haiku | Mechanical GitHub and paperwork |

Override per agent in `config/sdlc.json` (plugin) or `.sdlc/config.json` (repo).
