# sdlc — agent-driven SDLC pipeline

Takes an idea through requirements → design → plan → build → review → release → sign-off. An orchestrator dispatches specialist agents and stops at your gates. All state lives in a GitHub epic issue, so a run can be resumed from any session or device.

## Architecture

The `/sdlc` skill is the orchestrator. For each phase it reads that phase's skill, dispatches agents with a brief, then stops at a human gate. Run state lives in the GitHub epic issue, written only through the scribe.

```mermaid
flowchart TD
    U([You]) -->|/sdlc start, resume, status, approve| O["/sdlc orchestrator<br/>config/sdlc.json · references/briefs.md, state.md"]
    U -->|/sdlc:sdlc-spark, optional| SPK["sdlc-spark · idea brief<br/>clarify, research, options, challenge"]
    SPK -.->|prior art| RSR[sdlc-researcher]
    SPK -->|Start now| O
    SPK -->|Park it| IDB[(docs/ideas/)]
    IDB -.->|/sdlc start --brief| O
    O -.->|state, via scribe| E[(GitHub epic issue)]

    O --> P0["Setup"] --> S0[scribe: create-epic]
    S0 --> T0["Triage · skill: sdlc-triage<br/>classify the work, propose track and specialists"]
    T0 --> G0{{"G0 Work type confirmed<br/>answer in chat"}}
    G0 --> P1

    subgraph P1["1 Requirements · skill: sdlc-requirements"]
        direction LR
        I1["orchestrator interviews you<br/>(no agent)"] --> A1[architect: spec.md] --> S1[scribe: docs-pr]
    end
    P1 --> G1{{"G1 Spec approved<br/>answer in chat"}}

    G1 --> P2
    subgraph P2["2 Design · skill: sdlc-design"]
        direction LR
        A2[architect: design.md + ADRs] --> S2[scribe: docs-pr]
    end
    P2 --> G2{{"G2 Design approved<br/>you merge the docs PR"}}

    G2 --> P3
    subgraph P3["3 Plan · skill: sdlc-plan"]
        direction LR
        A3[architect: plan.md] --> S3[scribe: plan PR]
    end
    P3 --> G3{{"G3 Ticket plan approved<br/>you merge the plan PR"}}
    G3 --> S3b[scribe: create-tickets]

    S3b --> P4
    subgraph LOOP["Per ticket, in dependency order"]
        P4["4 Build · skill: sdlc-build<br/>implementer: one ticket, tests first, opens PR"]
        P5["5 Review · skill: sdlc-review<br/>reviewer: fresh run per PR"]
        P4 -->|done| P5
        P5 -->|changes needed, up to maxFixRounds| P4
        P4 -.->|failed twice| ESC["same implementer re-run on opus"]
        ESC -.-> P4
    end
    P5 -->|pass| G4{{"G4 PR merge<br/>you merge each PR"}}
    G4 -->|next ready ticket| P4
    G4 -->|all tickets merged| P6

    subgraph P6["6 Release · skill: sdlc-release"]
        direction LR
        S6[scribe: changelog, release notes] --> I6["implementer: CI/CD if needed"] --> A6["architect: runbook if needed"]
    end
    P6 -->|release PR goes through review and G4| P7

    subgraph P7["7 Sign-off · skill: sdlc-signoff"]
        direction LR
        V[verifier: AC evidence] --> S7[scribe: signoff PR]
    end
    P7 --> G5{{"G5 Final sign-off<br/>you say sign off"}}
    G5 --> DONE([Scribe closes milestone and epic])
```

| Phase | Skill | Agents, in order | Gate |
|---|---|---|---|
| 0 Setup | `sdlc` | scribe, triage | G0 |
| 1 Requirements | `sdlc-requirements` | you (interview), architect, scribe | G1 |
| 2 Design | `sdlc-design` | architect, scribe | G2 |
| 3 Plan | `sdlc-plan` | architect, scribe (plan PR, then issues) | G3 |
| 4 Build | `sdlc-build` | implementer | none |
| 5 Review | `sdlc-review` | reviewer, implementer (fixes) | G4 |
| 6 Release | `sdlc-release` | scribe, implementer and architect when needed | G4 |
| 7 Sign-off | `sdlc-signoff` | verifier, scribe | G5 |

## Gates (you decide)

| Gate | When | How you approve |
|---|---|---|
| G0 Work type confirmed | at setup, before requirements | answer in chat |
| G1 Spec approved | after requirements | answer in chat |
| G2 Design approved | after design + ADRs | merge the docs PR |
| G3 Ticket plan approved | before issues are created | merge the plan PR |
| G4 PR merge | every ticket PR, after independent review | merge the PR |
| G5 Final sign-off | after the verifier's evidence report | say "sign off" in chat |

At G0 the `sdlc-triage` skill proposes the work type (feature, enhancement, bug, hotfix and so on), its track, how confident it is and why, and the specialist reviewers for the run. You confirm, change the type, add or remove specialists, or stop. A type whose track is not built yet can run on the Feature track with its own contract still applied. G0 is skipped only for a type listed in `triage.autoAccept` (empty by default) with high confidence on an available track, and the choice is still recorded on the epic.

Agents never merge, approve, close the epic or pass a gate.

## Agents and models

| Agent | Model | Does |
|---|---|---|
| sdlc-architect | opus | spec, design, ADRs, ticket plan, runbook |
| sdlc-implementer | sonnet → opus on escalation | one ticket per run, test-first, opens PR |
| sdlc-reviewer | sonnet | independent PR review against spec, design, security |
| sdlc-verifier | sonnet | AC-by-AC evidence for sign-off |
| sdlc-scribe | haiku | GitHub issues, labels, milestone, epic updates, changelog |
| sdlc-researcher | sonnet | read-only prior-art and feasibility research, repo and web |

Escalation: after 2 failed attempts on a ticket, the same implementer definition re-runs on opus with a brief of what failed. Change models and limits in `config/sdlc.json`, or per repo in `.sdlc/config.json`.

## Skills

| Skill | Used by | Does |
|---|---|---|
| `sdlc` | you: `/sdlc start`, `resume`, `status` (open epics and parked ideas) | the orchestrator, runs every phase and stops at the gates |
| `sdlc-spark` | you: `/sdlc:sdlc-spark`, before a run | shapes a half-formed idea into an idea brief, then parks it or starts a run |
| `sdlc-triage` | phase 0 after setup, or you directly ("what type is this?") | classifies the work, proposes track and specialists, and stops at G0 |
| `sdlc-requirements` | phase 1, or you directly | interviews you and has the architect write the spec |
| `sdlc-design` | phase 2, or you directly | has the architect write the design and ADRs |
| `sdlc-plan` | phase 3, or you directly | has the architect draft the ticket plan, then the scribe creates the issues |
| `sdlc-build` | phase 4, or you directly | has the implementer build one ticket and open its PR |
| `sdlc-review` | phase 5, or you directly | has the reviewer check one PR and send findings back for fixes |
| `sdlc-release` | phase 6, or you directly | prepares the version, changelog, release notes and runbook |
| `sdlc-signoff` | phase 7, or you directly | has the verifier gather AC-by-AC evidence for your sign-off |

## Changelog

- **0.5.1** — The site's Phases section became Skills, with one generated page per skill; old /phases/ links now 404. Fixed the cut-off sdlc-build and sdlc-review descriptions.
- **0.5.0** — Added the brainstorming skill (sdlc-spark), idea briefs and the read-only researcher agent; the work-types-and-tracks changes (epic #62) are still in progress.
- **0.4.0** — Redesigned the showcase site visually; the work-types-and-tracks plugin changes (epic #62) are in progress.
- **0.3.0** — Added the GitHub Pages showcase site and marketplace install.
- **0.2.0** — Removed the dashboard, hooks and logging scripts; run state lives only in the GitHub epic issue.
- **0.1.1** — First version.

## Requirements

- GitHub CLI (`gh`) signed in with repo scope
- Node.js 18 or later (the plugin's `scripts/sdlc.mjs` runs its deterministic checks; there is no fallback)
- Online use: the repo attached to the session

## Per-repo overrides

A repo can layer its own settings over the plugin's without forking it. Every file is optional:

```
.sdlc/
  config.json                  # merged over config/sdlc.json
  tracks.json                  # merged by id over config/tracks.json
  templates/spec.md            # replaces templates/spec.md
  agents/sdlc-implementer.md   # added to that agent's brief as REPO INSTRUCTIONS
```

Setup runs `node scripts/sdlc.mjs resolve` and stops on any error. Objects merge key by key, and arrays and scalars replace the default. A tracks override cannot add a type or track id, mark a planned track available, change a track's `usesLoop`, or remove the loop step from a track that ships code. Steps that carry a gate (G0 to G5) cannot be removed, re-gated, reordered relative to each other, made planned or made conditional; their `agents`, `skill`, `kind`, `phase` and `template` are fixed (and the track's `templates` must keep every template a gated step names), their labels may change, and steps without a gate may be changed freely. The core loop itself cannot be overridden: a `loop` key in a tracks override is an error. A template override must keep the headings and table columns the plugin's template declares on line 1, or setup stops naming the file and the missing heading. Specialist triggers (`specialists.<agent>` with `types`, `paths` globs and `mandatoryFor`) merge the same way, but the security entry must keep `hotfix` and `security-fix` in both `types` and `mandatoryFor` and keep a non-empty `paths`, or setup stops naming the path. A glob may have at most 3 `*` runs in one `/` segment, and changed-file paths are limited to 4096 characters. Agent files never widen an agent's limits.

## Install

```
/plugin marketplace add GritchJnr/claude-sdlc-agents
/plugin install sdlc@claude-sdlc-agents
```

## Files

```
agents/            6 agent definitions
skills/            orchestrator + 9 skills
templates/          the template catalogue, each with a required-heading declaration
config/sdlc.json   models, escalation, limits, specialist triggers
```
