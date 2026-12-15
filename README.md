# sdlc — agent-driven SDLC pipeline

Takes an idea through requirements → design → plan → build → review → release → sign-off. An orchestrator dispatches specialist agents and stops at your gates. All state lives in a GitHub epic issue, so a run can be resumed from any session or device.

## Gates (you decide)

| Gate | When | How you approve |
|---|---|---|
| G1 Spec approved | after requirements | answer in chat |
| G2 Design approved | after design + ADRs | merge the docs PR |
| G3 Ticket plan approved | before issues are created | merge the plan PR |
| G4 PR merge | every ticket PR, after independent review | merge the PR |
| G5 Final sign-off | after the verifier's evidence report | say "sign off" in chat |

Agents never merge, approve, close the epic or pass a gate.

## Agents and models

| Agent | Model | Does |
|---|---|---|
| sdlc-architect | opus | spec, design, ADRs, ticket plan, runbook |
| sdlc-implementer | sonnet → opus on escalation | one ticket per run, test-first, opens PR |
| sdlc-reviewer | sonnet | independent PR review against spec, design, security |
| sdlc-verifier | sonnet | AC-by-AC evidence for sign-off |
| sdlc-scribe | haiku | GitHub issues, labels, milestone, epic updates, changelog |

Escalation: after 2 failed attempts on a ticket, the same implementer definition re-runs on opus with a brief of what failed. Change models and limits in `config/sdlc.json`, or per repo in `.sdlc/config.json`.

## Skills

- `/sdlc start "idea"`, `/sdlc resume`, `/sdlc status` — the orchestrator
- `/sdlc-requirements`, `/sdlc-design`, `/sdlc-plan`, `/sdlc-build`, `/sdlc-review`, `/sdlc-release`, `/sdlc-signoff` — each phase, usable on its own too

## Changelog

- **0.2.0** — Removed the dashboard, hooks and logging scripts; run state lives only in the GitHub epic issue.
- **0.1.0** — First version.

## Requirements

- GitHub CLI (`gh`) signed in with repo scope
- Online use: the repo attached to the session

## Files

```
agents/            five agent definitions
skills/            orchestrator + 7 phase skills, with templates in references/
config/sdlc.json   models, escalation, limits
```
