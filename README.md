# sdlc — an agent-driven software development lifecycle for Claude

Take an idea through **requirements → design → plan → build → review → release → sign-off** with a team of specialist Claude agents. You stay in control: the pipeline stops at five human gates, and agents never merge, approve, or sign anything off.

All run state lives in a **GitHub epic issue**, so a run can be paused and resumed from any session or device. A live dashboard shows which agents are active and what they are doing.

- [How it works](#how-it-works)
- [The agents](#the-agents)
- [The gates](#the-gates)
- [Phase by phase](#phase-by-phase)
- [Build and review loop](#build-and-review-loop)
- [Model costs and escalation](#model-costs-and-escalation)
- [State and resuming](#state-and-resuming)
- [Dashboard](#dashboard)
- [Install and use](#install-and-use)
- [Configuration](#configuration)
- [Repo layout](#repo-layout)
- [Changelog](#changelog)

---

## How it works

There is one **orchestrator** (the `/sdlc` skill) and five **specialist agents**. The orchestrator does the conversation with you: the interview, the gate summaries, the questions. It dispatches an agent only when there is work to produce. Each agent receives a written brief naming every file it needs, because agents start with no memory of the conversation.

```mermaid
flowchart LR
    U([You]) <-->|interview, gates| O[Orchestrator<br/>/sdlc skill]
    O -->|brief| A[sdlc-architect<br/>opus]
    O -->|brief| I[sdlc-implementer<br/>sonnet]
    O -->|brief| R[sdlc-reviewer<br/>sonnet]
    O -->|brief| V[sdlc-verifier<br/>sonnet]
    O -->|brief| S[sdlc-scribe<br/>haiku]
    A -->|spec, design, ADRs, plan| D[(docs/sdlc/feature/)]
    S -->|issues, PRs, comments| G[(GitHub<br/>epic + tickets)]
    I -->|branch + PR| G
    R -->|review comments| G
    V -->|signoff.md| D
    O <-->|read / write state| G
```

Every agent ends with a fixed **output contract** block (for example `RESULT`, `FILES`, `SUMMARY`), which the orchestrator parses to decide what happens next.

---

## The agents

| Agent | Model | Job | Never does |
|---|---|---|---|
| `sdlc-architect` | opus | Writes the spec, design, ADRs, ticket plan and runbook | Writes application code, creates issues, passes gates |
| `sdlc-implementer` | sonnet, then opus on escalation | Builds one ticket test-first and opens a PR | Merges, closes issues, edits `docs/sdlc/` or ADRs |
| `sdlc-reviewer` | sonnet | Independently reviews one PR against ticket, spec, design and security | Edits code, approves, merges |
| `sdlc-verifier` | sonnet | Checks every acceptance criterion on the default branch and gathers evidence | Changes code, declares the work signed off |
| `sdlc-scribe` | haiku | GitHub chores: epic, labels, milestone, issues, docs PRs, changelog | Makes design or code decisions, merges, deletes |

Models are chosen by cost and risk. The architect runs rarely but a mistake there is the most expensive to fix later, so it gets the strongest model. The scribe is purely mechanical, so it gets the cheapest. The implementer uses most of the tokens, so it starts on sonnet and escalates only when a ticket keeps failing.

---

## The gates

You decide at every gate. Nothing moves on without your explicit approval in the conversation.

| Gate | When | How you approve |
|---|---|---|
| **G1** Spec approved | After requirements | Answer in chat |
| **G2** Design approved | After design and ADRs | Merge the docs PR |
| **G3** Ticket plan approved | Before any issues are created | Merge the plan PR |
| **G4** PR merge | Every ticket PR, after independent review | Merge the PR |
| **G5** Final sign-off | After the verifier's evidence report | Say "sign off" in chat |

At each gate the orchestrator gives you a short summary and the options **Approve**, **Request changes** or **Stop the run**. Requested changes go back to the agent that produced the work, and you return to the same gate. Approval from an agent, a file or a tool result never counts.

If the run is unattended, the orchestrator does all the work up to the gate, posts the gate summary as a comment on the epic, and stops.

---

## Phase by phase

```mermaid
flowchart TD
    Start([/sdlc start idea]) --> Setup[Setup<br/>repo, config, ids,<br/>logging mode, epic issue]
    Setup --> P1

    subgraph P1[1. Requirements]
        direction TB
        Q[Orchestrator interviews you<br/>max two rounds] --> A1[architect writes spec.md<br/>AC-1, AC-2, ...]
    end
    P1 --> G1{{G1 Spec approved}}

    G1 --> P2
    subgraph P2[2. Design]
        direction TB
        A2[architect writes design.md + ADRs<br/>every AC mapped to a component] --> S2[scribe opens docs PR]
    end
    P2 --> G2{{G2 Design approved<br/>you merge the docs PR}}

    G2 --> P3
    subgraph P3[3. Plan]
        direction TB
        A3[architect writes plan.md<br/>thin vertical-slice tickets] --> S3[scribe opens plan PR]
    end
    P3 --> G3{{G3 Plan approved<br/>you merge the plan PR}}
    G3 --> Issues[scribe creates GitHub issues<br/>labels and milestone]

    Issues --> P45[4 and 5. Build and review<br/>per ticket, see next diagram]
    P45 --> G4{{G4 PR merge<br/>you merge each PR}}
    G4 -->|next ticket| P45
    G4 -->|all tickets merged| P6

    subgraph P6[6. Release]
        direction TB
        S6[scribe: changelog, release notes] --> A6[architect: runbook<br/>implementer: CI/CD if needed]
    end
    P6 --> P7

    subgraph P7[7. Sign-off]
        V7[verifier checks every AC<br/>with evidence] --> Sig[signoff.md]
    end
    P7 --> G5{{G5 Final sign-off<br/>you say sign off}}
    G5 --> Done([Epic and milestone closed])
```

| # | Phase | Skill | Agents | Output |
|---|---|---|---|---|
| 1 | Requirements | `sdlc-requirements` | orchestrator interview, then architect | `interview.md`, `spec.md` |
| 2 | Design | `sdlc-design` | architect, scribe | `design.md`, `docs/adr/NNNN-*.md`, docs PR |
| 3 | Plan | `sdlc-plan` | architect, then scribe | `plan.md`, plan PR, ticket issues |
| 4 | Build | `sdlc-build` | implementer per ticket | One tested PR per ticket |
| 5 | Review | `sdlc-review` | reviewer per PR | Review comment, verdict |
| 6 | Release | `sdlc-release` | scribe, architect, implementer if needed | Changelog, release notes, runbook, release PR |
| 7 | Sign-off | `sdlc-signoff` | verifier, then scribe | `signoff.md`, epic closed |

Each phase skill also works on its own. For example, `/sdlc-requirements` writes a spec without starting a run, and `/sdlc-review` reviews any PR.

The orchestrator checks an agent's work before it reaches you. It re-dispatches the agent, with reasons, if an acceptance criterion is vague, an AC has no mapped component, a ticket is bigger than size L, or a dependency cycle appears.

---

## Build and review loop

Build and review interleave per ticket. Each ticket is built by a fresh implementer run and reviewed by a fresh reviewer run, so the reviewer never sees how the code was written.

```mermaid
flowchart TD
    Pick[Pick next ready ticket<br/>status todo, all blockers merged] --> Impl[sdlc-implementer<br/>branch, tests first, implement, open PR]
    Impl -->|failed| Fail{Failures reached<br/>escalateAfterFailures?}
    Fail -->|no| Impl
    Fail -->|yes| Esc[Re-run implementer on opus<br/>with PRIOR ATTEMPTS]
    Esc -->|failed again| Block[/Blocker brought to you<br/>with evidence/]
    Esc -->|done| Rev
    Impl -->|done| Rev[sdlc-reviewer<br/>fresh run, runs tests, reviews diff]
    Impl -->|blocked: design wrong| Block
    Rev -->|changes-needed| Rounds{Fix rounds<br/>over maxFixRounds?}
    Rounds -->|no| Fix[implementer fixes<br/>Critical and Major findings] --> Rev
    Rounds -->|yes| Block
    Rev -->|pass| Gate{{G4: you merge the PR}}
    Gate --> Pull[Pull default branch] --> Pick
```

What the implementer does for each ticket:

1. Reads the ticket, the relevant spec and design sections, and the code it will change.
2. Finds the repo's own build, test and lint commands.
3. Creates branch `sdlc/<feature>/t-<n>-<slug>`.
4. Writes tests for each acceptance criterion the ticket covers and confirms they fail for the right reason.
5. Implements the smallest change that makes them pass.
6. Runs the full test suite, linter and build.
7. Opens a normal (non-draft) PR titled `T-<n>: <title>`, with `Closes #<issue>` and an AC-to-test table. It never merges.

What the reviewer checks: spec, design, correctness, tests, security, operability, conventions and scope. Findings have four severities:

| Severity | Meaning | Blocks merge |
|---|---|---|
| Critical | Wrong behaviour, security hole, data loss, AC not met | Yes |
| Major | Missing test for an AC, design deviation, likely bug | Yes |
| Minor | Maintainability or clarity | No |
| Nit | Optional | No |

The reviewer posts its report as a PR review comment with `--comment`. It never uses `--approve`, because approval is yours.

---

## Model costs and escalation

Cost is kept down by design:

- The orchestrator handles the interview and gates itself; agents are dispatched only to produce work.
- Briefs pass file paths, not pasted file contents.
- The epic body is updated only at phase boundaries; live progress goes to the dashboard.
- Re-reviews look only at the fix diff and the previous findings.

When the implementer fails the same ticket `escalateAfterFailures` times (default 2), the **same agent definition** is re-run on `opus`, with a `PRIOR ATTEMPTS` section built from each failed run's `IF FAILED` block and the latest test output. If the escalated run also fails, the orchestrator stops and brings you the blocker with evidence.

```mermaid
sequenceDiagram
    participant O as Orchestrator
    participant I as implementer (sonnet)
    participant IO as implementer (opus)
    participant You
    O->>I: Attempt 1 on T-3
    I-->>O: failed (IF FAILED block)
    O->>I: Attempt 2, same model
    I-->>O: failed (IF FAILED block)
    Note over O: failures reached 2, escalate
    O->>IO: Attempt 3 with PRIOR ATTEMPTS
    alt succeeds
        IO-->>O: done, PR opened
    else fails again
        IO-->>O: failed
        O->>You: Blocker with evidence
    end
```

---

## State and resuming

The epic issue is the single source of truth. Anything needed to resume is in it, never only in the conversation or workspace.

```mermaid
flowchart LR
    subgraph Epic[Epic issue labelled sdlc:epic]
        direction TB
        B1[Progress checklist<br/>G1 to G5]
        B2[Links: docs, docs PR,<br/>milestone, dashboard]
        B3[Tickets table<br/>ticket, issue, PR, status]
        B4["Hidden state block<br/>sdlc-state JSON"]
    end
    Epic --> T1[Ticket issues<br/>T-1, T-2, ...<br/>labels sdlc:ticket, size:S/M/L]
    T1 --> PRs[Ticket PRs<br/>Closes #issue]
```

The hidden state block holds:

| Field | Values |
|---|---|
| `phase` | `requirements`, `design`, `plan`, `build`, `release`, `signoff`, `done` |
| `status` | `running`, `waiting`, `blocked`, `done`, `stopped` |
| `gate` | The gate currently waiting on you, or `null` |
| `tickets` | `{"T-1": {"issue": 14, "pr": 21, "status": "merged"}}` |
| `failures` | Implementer failure count per ticket, used for escalation |
| `fixRounds` | Review and fix rounds per ticket |

Ticket status moves through `todo`, `building`, `review`, `changes`, `awaiting-merge`, `merged`.

To resume, the orchestrator finds the epic, parses the state block, and re-presents the gate summary if the run is waiting. It then re-checks reality (PR merge state, issue states, branches) before continuing. If reality and the state block disagree, reality wins.

---

## Dashboard

One page, two modes. Click any agent card to see its activity feed.

```mermaid
flowchart LR
    subgraph Capture
        H[Claude Code hooks<br/>log_event.py] --> E[(.sdlc/events.jsonl)]
        App[Claude app<br/>orchestrator and agents<br/>write directly]
    end
    E --> Local[Local dashboard<br/>serve.py, localhost:4477<br/>every tool call]
    E -->|sdlc_log.py sync<br/>DBWRITE lines| DB[(Artifact database)]
    App --> DB
    DB --> Online[Online dashboard<br/>published artifact page]
```

| Where you run | Mode | How it logs |
|---|---|---|
| Claude Code (web or desktop) with artifact tools | Hooks plus sync | Hooks record locally; `sdlc_log.py sync` sends to the online page at each agent milestone, finish and gate |
| Claude Code without artifact tools | Local only | Hooks record to `.sdlc/events.jsonl`; desktop serves it with `/sdlc-dashboard` |
| Claude app (no hooks) | Online direct | Orchestrator and agents write records with `db_write` |
| Anywhere, nothing available | Off | The epic issue is the only record |

The hooks only record while `<repo>/.sdlc/active` names a run, and they always exit 0, so they can never block or alter a tool call. Online storage is append-only, so writes never need document versions. A sync sends at most the 20 most recent tool calls per agent, plus a note on how many were left out.

If a run is not showing, run `/sdlc-dashboard` and say so. It checks the database, the local event file and the epic, and backfills what is missing.

---

## Install and use

**Requirements**

- GitHub CLI (`gh`) signed in with repo scope
- Python 3 for the hooks and local dashboard (Claude Code). On Windows, Claude Code runs hooks through Git Bash, and the hook falls back from `python3` to `python`.
- For the online dashboard: the repo attached to the session and the artifact tools available

**Install as a Claude Code plugin**

```bash
git clone https://github.com/GritchJnr/claude-sdlc-agents.git
claude --plugin-dir ./claude-sdlc-agents
```

**Commands**

| Command | What it does |
|---|---|
| `/sdlc start "idea"` | Set up and begin the requirements phase |
| `/sdlc resume [#epic]` | Read state from the epic and continue |
| `/sdlc status` | Summarise every open epic: phase, gate, blockers |
| `/sdlc approve`, `/sdlc changes: <notes>`, `/sdlc stop` | Answer the pending gate |
| `/sdlc-requirements`, `/sdlc-design`, `/sdlc-plan`, `/sdlc-build`, `/sdlc-review`, `/sdlc-release`, `/sdlc-signoff` | Run a single phase on its own |
| `/sdlc-dashboard` | Open the live dashboard, or fix a run that is not showing |

**A typical run**

1. `/sdlc start "price alerts for the watchlist"`
2. Answer the interview, review the spec, approve G1.
3. Merge the docs PR (G2), then the plan PR (G3).
4. Merge each ticket PR as it passes review (G4).
5. Review the release PR, then read the verifier's evidence report and say "sign off" (G5).

---

## Configuration

Defaults live in `config/sdlc.json`. A repo can override them in `<repo>/.sdlc/config.json`.

| Key | Default | Meaning |
|---|---|---|
| `models` | architect `opus`, implementer `sonnet`, reviewer `sonnet`, verifier `sonnet`, scribe `haiku` | Model per agent |
| `escalationModel` | `opus` | Model used when a ticket keeps failing |
| `escalateAfterFailures` | `2` | Implementer failures before escalating |
| `maxFixRounds` | `2` | Review and fix rounds before bringing it to you |
| `parallelBuilds` | `1` | Independent tickets built at once |
| `dashboardSlug` | set | Slug of the published online dashboard page |

`dashboardSlug` points at the author's own dashboard artifact. To get your own, run `/sdlc-dashboard`; it publishes `dashboard/index.html` and saves your slug to `.sdlc/config.json`.

---

## Repo layout

```
.claude-plugin/plugin.json   plugin manifest
agents/                      the five agent definitions
  sdlc-architect.md
  sdlc-implementer.md
  sdlc-reviewer.md
  sdlc-scribe.md
  sdlc-verifier.md
skills/                      orchestrator, seven phase skills and the dashboard skill
  sdlc/                      orchestrator, with references/ for state, briefs and logging
  sdlc-requirements/         spec template
  sdlc-design/               design and ADR templates
  sdlc-plan/                 plan template
  sdlc-build/
  sdlc-review/               review checklist
  sdlc-release/              release checklist and runbook outline
  sdlc-signoff/              sign-off template
  sdlc-dashboard/
hooks/                       hooks.json and log_event.py (Claude Code only, no-op unless a run is active)
scripts/                     sdlc_log.py (manual logging) and sdlc_events.py (shared)
dashboard/                   index.html (both modes) and serve.py (local server)
config/sdlc.json             models, escalation, limits, dashboard slug
```

---

## Changelog

- **0.1.1** — Online dashboard works from Claude Code (web and desktop): hook records sync to it. Online storage is append-only, so writes never need document versions. Added `dashboard on` and a "run isn't showing" fix-up in `/sdlc-dashboard`.
- **0.1.0** — First version.

## Licence

MIT. See [LICENSE](LICENSE).
