# 0020. `backfill --apply` runs `gh api` through one isolated, allowlisted executor

Date: 2026-12-19 · Status: Proposed · Feature: epic-ticket-ids · Amends: [0014](0014-bundled-node-script-for-deterministic-procedures.md)

## Context
ADR 0014 keeps `scripts/sdlc.mjs` pure: no network, no subprocesses, no clock, so every procedure can be tested on fixtures. The epic-ticket-ids backfill must rename about 6 epics, about 50 tickets and about 50 PRs, add labels, and rewrite 6 epic bodies on GitHub. At G1 the user chose to have the script run `gh` itself (spec D-1) rather than leave those changes to a person or to the model. The changes must be exactly the reviewed plan (NFR-3), must stop on the first failure and resume safely (AC-18), and must never delete anything, edit comments or touch other issues or PRs (AC-20). The plan logic must stay testable offline (NFR-4).

## Decision
Only `backfill --apply` may start a process. It does so through a new module, `scripts/gh-exec.mjs`, which is the only file that imports `node:child_process`. `sdlc.mjs` loads that module dynamically, and only when `--apply` is given.

| Rule | What it means |
|---|---|
| Executor | Spawns the literal `gh api` with an argument array, `shell: false`, and the request body as JSON on stdin |
| Allowlist | Methods `GET`, `PATCH`, `POST`. Paths `repos/{owner}/{repo}/issues/<n>`, `…/issues/<n>/labels` and `repos/{owner}/{repo}/labels`. Anything else throws before spawning |
| Plan gate | `--apply` requires `--expect <planHash>` from the reviewed dry run. It recomputes the plan and makes no call if the hash differs |
| Compare-and-set | Each change reads the current value first. Equal to `after` → skipped. Equal to `before` → written. Anything else → stop as stale |
| Order and resume | Changes run in plan order. The run stops at the first failure and reports `done`, `failed` and `notRun` |
| Who runs it | A human-gated step in the user's session, never a subagent |

`applyPlan` takes the executor as a parameter, so tests pass a fake one. The dry run and every other command stay pure.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Script runs `gh api` through an isolated executor** (chosen) | One deterministic implementation. Compare-and-set and resume come for free. Easy to test with a fake. The allowlist is enforced in code | Adds a runtime dependency on `gh` for this subcommand. A second module to guard |
| Script prints a shell script of `gh` commands for the user | The script stays fully pure | Quoting differs between bash and PowerShell. Bodies are hard to pass. No compare-and-set. Resuming after a failure is manual |
| The orchestrator (model) runs the `gh` commands from the plan | No new code path | About 150 commands done by a model are neither deterministic nor testable. Easy to skip or repeat one |
| `fetch` to the REST API with a token | No `gh` needed | Needs a token read from the environment, which breaks 0014's no-environment-reads rule. Token handling is new risk |
| `gh issue edit` / `gh pr edit` | Friendlier commands | `pr edit` has failed in some `gh` versions on Projects (classic) GraphQL errors. Two code paths. Harder to allowlist than REST paths |

## Consequences
- ADR 0014's purity rule now reads: "every command except `backfill --apply` spawns nothing and makes no network call". A test checks that `scripts/*.mjs` other than `gh-exec.mjs` import none of `child_process`, `http`, `https`, `net` or `dns`, and that no module calls `fetch`. It also checks the executor's allowlist.
- The `gh` CLI, logged in with write access to the repo, is needed only to apply a backfill. Setup does not check for it.
- Future commands that need GitHub writes must get their own ADR. They may reuse the executor only by extending its allowlist in a reviewed change.
