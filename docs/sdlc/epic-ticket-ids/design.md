# Design: Epic-scoped ticket IDs

Spec: `spec.md` (G1 approved; 26 ACs, 5 NFRs, D-1 to D-3; AC-11, AC-19, AC-22 and AC-25 amended after G1, interview Round 4) · Interview: `interview.md` · ADRs: [0020](../../adr/0020-backfill-apply-runs-gh.md), [0024](../../adr/0024-epic-ids-claimed-by-label.md) · Epic: #94 (E-5)

## Overview
All ID logic goes in one new pure module, `scripts/ids.mjs`: the ID grammar, `next-epic`, the legacy-key normaliser, the backfill planner and the token rewriter. `scripts/sdlc.mjs` exposes it as four new CLI commands (`snapshot`, `next-epic`, `backfill`, `state`), following ADR 0014's conventions (JSON in, JSON out, exit 0/1/2). A third module, `scripts/gh-exec.mjs`, is the only code that starts a process. It runs only `gh api`, and only for `backfill --apply` (ADR 0020, which amends 0014). Epic numbers are claimed by creating the `epic:E-<n>` label first, so the label acts as a lock (ADR 0024). The plugin text then switches to `E<n>-T<m>`. The real backfill is a human-gated step in this run's release phase. It runs once the new plugin text is installed, so #62 and #96 resume on the new scheme.

## Context
- **Stack.** A Claude Code plugin: Markdown agents and skills, JSON config, and `scripts/sdlc.mjs` (751 lines; Node 18+, `node:` built-ins only; commands `validate`, `templates`, `guard`, `resolve`, `specialists`; exit 0/1/2). Tests are `node --test test/*.test.mjs` in `site/` (`npm test`). `.github/workflows/site.yml` runs them on every PR that touches `scripts/**`, `site/**`, `agents/**`, `skills/**`, `templates/**` or `docs/**`, and on push to `main`. Node 22 runs in CI.
- **Today's ticket format** is set in `agents/sdlc-architect.md` (plan tickets), `agents/sdlc-scribe.md` (`create-epic`, `create-tickets`, the TICKET MAP), `agents/sdlc-implementer.md` (branch, PR title, description example), `agents/sdlc-reviewer.md` (description example), `skills/sdlc/SKILL.md` (setup step 5, build loop), `skills/sdlc-plan`, `skills/sdlc-build`, `skills/sdlc-review`, `skills/sdlc/references/state.md` and `templates/plan.md` (line 1 `"prefixes":["### T-"]`). That is 19 lines in all.
- **Epics on GitHub (checked at design).**

  | Issue | Created | Title | `feature` | Phase | Will be |
  |---|---|---|---|---|---|
  | #3 | 2026-12-16 | Epic: GitHub Pages showcase site | pages-showcase | done | E-1 |
  | #34 | 2026-12-17 | Epic: Showcase site visual design | site-visual-design | release | E-2 |
  | #58 | 2026-12-18 | Epic: Pluggable ticket trackers | pluggable-trackers (no docs on `main`) | requirements, stopped | E-3 |
  | #62 | 2026-12-18 | Epic: Work types and tracks | work-types-and-tracks | build: T-1 to T-5 merged, T-6 next | E-4 |
  | #94 | 2026-12-19 | Epic: Epic-scoped ticket IDs | epic-ticket-ids | design | E-5 (AC-23) |
  | #96 | 2026-12-19, after #94 | Epic: Site polish — home tiles, pannable pipeline, nav | site-polish | requirements | E-6 (AC-11, Round 4) |

- **State-block quirks the backfill must keep byte for byte.** #62 writes `"key": value` with spaces, the others are compact. `pr` can be an array (#3 T-3: `[21, 22]`). The Tickets tables vary in spacing.
- **Site constraints.**
  - `copy.test` (ADR 0012) requires every leaf of `site/_data/walkthrough/pages-showcase.yml`, apart from the allow-listed fill fields, to equal v0.3.0's leaf. It also requires every v0.3.0 sentence to appear word for word. The file holds 23 tokens such as `label: "T-1 issue #7: …"`, so the rewrite would fail that test unless the test learns the ID mapping (C8).
  - ADR 0013 renders every `docs/sdlc/**/*.md` and ADR as a page, so rewritten docs show up on the site without other changes.
  - No page links to a `#t-<m>-…` heading anchor (checked), so renaming plan headings breaks no links.
- **#62 overlap.** #62's T-6 (todo) adds `state --input` and `normaliseState` (state defaults) to `scripts/sdlc.mjs`. This run's AC-21 also needs `state`. There is one command, and C2 defines how the two parts compose.

## Components
| # | Component | New/changed | Responsibility |
|---|---|---|---|
| C1 | `scripts/ids.mjs` | New | Pure functions: ID grammar, `nextEpic`, `normaliseTicketKeys`, `planBackfill`, `rewriteTokens`, `rewriteTestComments`, `applyPlan(plan, exec, fsLike)`. Imports only `node:fs`, `node:path` and `node:crypto` |
| C2 | `scripts/sdlc.mjs` | Changed | CLI commands `snapshot`, `next-epic`, `backfill`, `state`. The guard gains `patterns` (AC-5). It imports `gh-exec.mjs` dynamically, only when `--apply` is given |
| C3 | `scripts/gh-exec.mjs` | New | The only module that imports `node:child_process`. `ghExecutor({cwd})` returns `run({method, path, body})` and spawns `gh api` with an argument array (`shell: false`) and the body as JSON on stdin. An allowlist enforces AC-20 (see Security) |
| C4 | `templates/plan.md`, `agents/sdlc-{architect,scribe,implementer,reviewer}.md`, `skills/{sdlc,sdlc-plan,sdlc-build,sdlc-review}/SKILL.md`, `skills/sdlc/references/state.md` | Changed | The new formats (AC-3 to AC-9). Setup runs `next-epic`. Resume runs `state`. `state.md` gets `epicId` and a "Legacy keys" section between `<!-- legacy-ids:start -->` and `<!-- legacy-ids:end -->` |
| C5 | `site/test/ids.test.mjs`, `site/test/fixtures/sdlc/ids/` | New | Fixture tests for C1 to C3, the purity guard, and the AC-9 and AC-20 greps |
| C6 | `site/test/templates.test.mjs` | Changed | Expectations for the plan template's `patterns` (AC-5) |
| C7 | `docs/sdlc/epic-ticket-ids/backfill-owners.json` | New (data, written after the first real dry run) | `--owners` input: owners for `site/README.md` and `site/test/` tokens, and `"keep"` entries for this run's own docs and ADRs |
| C8 | `site/test/copy.test.mjs` (+ `copy-page-map.mjs` if needed) | Changed | The baseline compare accepts exactly the backfill rewrite (`T-<m>` → `E<n>-T<m>`, one `n` per file), nothing else (AC-24) |
| C9 | `CHANGELOG.md`, `README.md` changelog bullet, `.claude-plugin/plugin.json`, `docs/sdlc/epic-ticket-ids/release-notes.md` | Changed / new | 0.5.0 entry, minor bump. Release notes carry `## Upgrade notes`: plan-template overrides with `### T-` headings must move to `### E<n>-T<m>:`, and repos with unnumbered epics must run `backfill` before starting a new epic (AC-25) |

## Data

### ID grammar (C1)
| Name | Regex | Notes |
|---|---|---|
| Numbered epic title | `^E-([1-9][0-9]*): ` | |
| Epic label | `^epic:E-([1-9][0-9]*)$` | |
| Ticket ID | `^E([1-9][0-9]*)-T([1-9][0-9]*)$` | Branch form `e<n>-t<m>` (lower case) |
| Legacy key / title prefix | `^T-([1-9][0-9]*)$` / `^(T-[0-9]+: )+` | The title prefix strips every repeat (#68) |
| Doc token (AC-16) | `(?<![A-Za-z0-9-])T-([0-9]+)(?![0-9])` | Linear; no nested quantifiers |
| Legacy PR branch | `^sdlc/<feature>/t-([0-9]+)-` | `<feature>` is regex-escaped |

### Snapshot (`snapshot` output; input to `next-epic` and `backfill`)
`{"epics": Issue[], "tickets": Issue[], "prs": PR[], "labels": string[]}`. `Issue` = `{number, title, labels: string[], milestone: number|null, body, createdAt}`. `PR` = `{number, title, headRefName, state, labels: string[]}`. `snapshot` builds it from raw `gh … --json` output and turns label objects into names and the milestone object into its number. It sorts every list by number. It fails (exit 1) when any raw list has exactly 1000 entries, which may mean truncation. `next-epic` needs only `epics` and `labels`, so `--tickets` and `--prs` are optional.

### Plan (`backfill` stdout)
```json
{"planHash": "<sha256 of canonical changes>", "epics": [{"issue": 3, "epicId": "E-1"}],
 "changes": [{"id": "c001", "kind": "epic-title", "target": "#3", "before": "…", "after": "…"}],
 "unassigned": [{"issue": 31, "reason": "…"}], "conflicts": [{"target": "#64", "reason": "…"}],
 "unresolved": [{"target": "site/test/a11y.test.mjs:29", "token": "T-10", "reason": "no-owner|kept|inline-comment"}]}
```
- `kind`, in apply order (AC-18): `label-create` → `epic-title` → `epic-body` → `epic-label` → `ticket-title` → `ticket-label` → `pr-title` → `pr-label` → `file-line`.
- Within a kind, entries sort by target: issue and PR numbers numerically, then `path:line` by path and then line. `id` is the position in that order, so NFR-1 holds.
- `file-line` entries hold one changed line each: `target` = `path:line`, and `before`/`after` = the whole line without its EOL.
- Label entries have `before: null` and `after: "<label>"`.
- `planHash` covers `changes` only.

### Owners file (`--owners`, C7)
`{"<path>:<line>" | "<path>" | "<dir>/": <epic issue number> | "keep"}`. To find a token's epic, the planner takes the first rule that matches:
1. A `keep` entry (line, then path, then the longest directory prefix) leaves the token as it is and lists it as `unresolved` with reason `kept`.
2. The nearest `#<k>` before the token on the same line, when `k` is an epic → that epic (AC-16).
3. An owners entry with a number (line > path > directory prefix).
4. The file's owning epic: the folder's `feature` for run docs and walkthrough files, or the ADR's `Feature:` value. That value is the text after `Feature: ` on the `Date:` line, up to ` · ` or the end of the line.
5. Otherwise the token is `unresolved` with reason `no-owner`, and nothing changes.

This repo's file starts with `"docs/sdlc/epic-ticket-ids/": "keep"`, `"docs/adr/0020-backfill-apply-runs-gh.md": "keep"` and `"docs/adr/0024-epic-ids-claimed-by-label.md": "keep"`. These documents describe the old format, so their tokens must stay. They are listed as `kept`, which keeps AC-19's grep satisfied.

### Run state (`sdlc-state`, AC-4, AC-7)
- New additive field `"epicId": "E-<n>"`. The keys of `tickets`, `fixRounds` and `failures` become `E<n>-T<m>`.
- In legacy mode (unnumbered epic), keys stay `T-<m>`.
- No field is renamed or removed. #62's additive fields (`type`, `track`, `specialists`) are untouched.

### Epic body rewrite (AC-14), done on text, never re-serialised
1. In the `## Tickets` section, up to the next `## ` or `<!--`, the first doc token on each line is rewritten.
2. Inside the `<!-- sdlc-state … -->` block, every `"T-<m>"` that is followed by optional whitespace and `:` becomes `"E<n>-T<m>"`. Only keys match; values such as `pausedAt` text do not.
3. `"epicId": "E-<n>", ` is inserted straight after the block's opening `{`. It uses `": "` when the block already does and `":"` otherwise.
4. Self-check: `JSON.parse(after)` must deep-equal `JSON.parse(before)` with the keys renamed and `epicId` added. If it does not, the epic goes under `conflicts` and its body is not changed.

### Epic numbering in the backfill (AC-11)
1. `reserved` = every `n` in numbered epic titles and `epic:E-<n>` labels.
2. Walk the epics in `createdAt` order, then by issue number, keeping `last`, the highest `n` assigned so far:
   - A numbered epic keeps its `n`. If `n ≤ last`, it goes under `conflicts` and is still kept. `last = max(last, n)`.
   - An unnumbered epic gets the smallest `n > last` that is not in `reserved`. Then `last = n`.

This repo gives #3 E-1, #34 E-2, #58 E-3 and #62 E-4. #94 keeps E-5, and #96 gets E-6, as amended AC-11 states ("higher than every `n` held by an epic created earlier").

## Interfaces
All commands: `node scripts/sdlc.mjs <cmd> …`. They print JSON on stdout and exit 0 (ok), 1 (rule failure) or 2 (usage), per ADR 0014.

| Command | Input → output | Errors | ACs |
|---|---|---|---|
| `snapshot --epics f --labels f [--tickets f] [--prs f]` | raw `gh` JSON → snapshot | 1: bad shape or 1000-row list | AC-1, AC-10 |
| `next-epic --input snapshot` | → `{"next": "E-<n>"}` | 1: unnumbered epics, listed on stderr as `#<n> <title>` | AC-1, AC-2 |
| `backfill --input snapshot [--repo root] [--owners f]` | → plan. A summary goes to stderr: one line per GitHub change, one line per file (`path: k lines`), then the `unassigned`, `conflicts` and `unresolved` lists. Nothing is written | 1: bad snapshot or owners file | AC-10 to AC-17, AC-26 |
| `backfill … --apply --expect <planHash>` | Recomputes the plan. If the hash differs it stops (exit 1) before any change. Otherwise it runs the changes in order and prints `{planHash, done[], skipped[], failed: {id, error} \| null, notRun[]}` | 1: stale target or `gh` failure. 2: `--apply` without `--expect` | AC-18, AC-20 |
| `state --input block.json [--title "<epic title>"]` | → `{"state": <block>, "epicId": "E-<n>" \| null, "legacy": bool}` | 1: not JSON or not an object | AC-21 |
| `guard` (changed) | `sdlc:requires` gains `"patterns": ["<regex>"]`. Each regex must match at least one non-fenced line. `prefixes` keeps working | | AC-5 |

- **Cross-run dependency: `state` and #62's T-6 (issue #73).** The output `{state, epicId, legacy}` is confirmed (Round 4). Whichever of this run's ticket and T-6 builds first defines the command with that envelope. The other adapts: it adds its function to the same pipeline (defaults first, then keys), and T-6's AC-46 test reads `.state`. The plan names this dependency in the ticket, and the scribe notes it on #73.
- **Apply executor contract (C3).** `run({method, path, body?}) → {ok, status, json, stderr}`. `applyPlan` treats each change as compare-and-set:
  - Title or body: GET `repos/{owner}/{repo}/issues/<n>` (PRs share the issues endpoint for title and labels). If the value equals `after`, the change goes in `skipped` (idempotent). If it equals `before`, PATCH it. Anything else stops the run as stale.
  - Label add: GET the labels. Skip when present, otherwise POST `…/issues/<n>/labels`.
  - Label create: POST `repos/{owner}/{repo}/labels`. "Already exists" stops the run, because someone else claimed the number.
  - `file-line`: the line must equal `before` (or `after`, which skips it). Lines are written back with the file's own EOL.
- **Plugin text (C4).**

  | Where | New format |
  |---|---|
  | Epic title | `E-<n>: <title>` |
  | Ticket title | `E<n>-T<m>: <title>` |
  | Labels | `sdlc`, `sdlc:ticket`, `size:*` and `epic:E-<n>` on tickets, `epic:E-<n>` on PRs |
  | Branch | `sdlc/<feature>/e<n>-t<m>-<slug>` |
  | PR title | `E<n>-T<m>: …` |
  | Plan heading | `### E<n>-T<m>: …` |
  | TICKET MAP | `E<n>-T<m> → #issue` |

  - Setup step 5 becomes two steps. First the orchestrator snapshots and runs `next-epic`: on exit 1 it stops and tells the user to run the backfill. Then it briefs the scribe with `EPIC_ID`. The scribe creates the label without `--force`. If the label exists, it re-snapshots and reruns `next-epic`, up to 3 tries in all, then stops.
  - Briefs carry `EPIC_ID` and, in legacy mode, `LEGACY_IDS: true`.

## AC → design map
| AC | Satisfied by | How it will be tested |
|---|---|---|
| AC-1 | C1 `nextEpic`, C2 `next-epic`, `snapshot` | `ids.test`: 4 fixtures (none → E-1; E-1..E-4 → E-5; gap → E-4; label `epic:E-7` → E-8) |
| AC-2 | C1, C4 `skills/sdlc/SKILL.md` setup | `ids.test`: `Epic: X` fixture exits 1 and names it; grep: setup names `next-epic` and `backfill` |
| AC-3 | C4 `agents/sdlc-scribe.md` `create-epic` | grep: label-first order, retry, title format; G5 `gh issue view 94` |
| AC-4 | C4 `state.md`, C1 `normaliseTicketKeys` | grep `epicId`; `ids.test` state fixture with `epicId` |
| AC-5 | C4 `templates/plan.md`, C2 guard `patterns` | `templates.test`/`ids.test`: plugin template passes, `### T-1:` fixture fails |
| AC-6 | C4 `sdlc-scribe.md` `create-tickets` | grep title, label, `Part of #`; G5 `gh issue list --label epic:E-5` |
| AC-7 | C4 `state.md` example | grep; `ids.test` state fixture with `E5-T1` keys |
| AC-8 | C4 implementer, reviewer, `sdlc-build`, `sdlc-review` | grep; G5 `gh pr list --label epic:E-5` |
| AC-9 | C4, guard test in C5 | `ids.test`: the regex over `agents/`, `skills/` and `templates/` finds 0 matches outside the `legacy-ids` markers |
| AC-10 | C1 `planBackfill`, C2 `snapshot`/`backfill` | `ids.test`: the 4-epic snapshot fixture gives the expected-plan fixture; the tree hash is unchanged after a dry run |
| AC-11 | C1 numbering walk | `ids.test`: real epics with #94 already E-5 → #3..#62 E-1..E-4, #94 kept, #96 → E-6; none numbered → E-1..E-6; out-of-order number → `conflicts` |
| AC-12 | C1 membership rules 1 to 3 | `ids.test`: #64 → #34 by rule 1; disagreeing rules → conflict; no link → unassigned |
| AC-13 | C1 title rewrite, label entries | `ids.test`: #3, #7, #64, #68 titles; G5 `gh issue view 68` |
| AC-14 | C1 epic body rewrite and self-check | `ids.test`: #62 body fixture → expected body; the rest byte-equal |
| AC-15 | C1 PR scope and title rule | `ids.test`: PRs #18, #22, #63, #84; G5 `gh pr view 18` |
| AC-16 | C1 `rewriteTokens` and the mapping rule | `ids.test`: docs tree fixture (own epic, cross-epic, `ATT-1`, `E4-T5`, `T-10`) |
| AC-17 | C1 (rewrites are fixed points), C3 skip logic | `ids.test`: apply in memory, re-plan → `changes: []`; G5 second dry run |
| AC-18 | C1 `applyPlan`, C2 `--apply --expect`, C3 | `ids.test`: a fake executor fails at change k → `done` = 1..k-1; re-plan lists the rest; hash mismatch → exit 1 with no calls |
| AC-19 | Backfill procedure below | G5: `gh` and `git grep` output in `signoff.md` |
| AC-20 | C1 scope filters, C3 allowlist | `ids.test`: #31, PRs #1 and #85 → no entries; the executor rejects DELETE, `/comments` and other paths; source grep |
| AC-21 | C1 `normaliseTicketKeys`, C2 `state`, C4 `state.md` | `ids.test`: 3 fixtures (numbered, unnumbered → `legacy: true`, new format) |
| AC-22 | C1 body rewrite (AC-14), backfill procedure step 9 | Manual at G5: resume #62; the state equals the backfill-time state with keys renamed, values unchanged; next branch `e4-t<m>` |
| AC-23 | Orchestrator briefs; scribe `update-epic` at G3 | G5 `gh` commands and `plan.md` headings |
| AC-24 | C8, C1 comment-only rewrite | `site.yml` green on the backfill docs PR; manual check of a deployed walkthrough page |
| AC-25 | C9, release notes `## Upgrade notes` | Existing version-match test; grep on the release notes for `## Upgrade notes`, `### T-` and `backfill` |
| AC-26 | C1 `rewriteTestComments`, owners rules, C7 | `ids.test`: ADR fixture, `#62 T-3` line, test file comment versus string, a no-owner case |

## Security
- **Process execution (D-1, ADR 0020).**
  - Only `scripts/gh-exec.mjs` imports `node:child_process`. It spawns the literal `gh` with an argument array and `shell: false`, so titles and bodies are never parsed by a shell. Bodies go as JSON on stdin (`--input -`).
  - Allowlist: methods `GET`, `PATCH` and `POST`. Paths `repos/{owner}/{repo}/issues/<digits>`, `…/issues/<digits>/labels` and `repos/{owner}/{repo}/labels`. Anything else throws before spawning, so there is no DELETE, no `/comments` and no `/pulls/<n>/merge`.
  - `ids.test` checks this from the source: no other module imports `child_process`, `http`, `https`, `net` or `dns`, and no module calls `fetch`.
- **Auth.** The script uses the caller's `gh` login. It never reads, stores or prints a token. A missing login surfaces as the first failed change.
- **Untrusted input.** Issue titles and bodies are data. All regexes are linear. The body rewrite is checked by parsing (Data, step 4). The owners file is validated: keys must be relative paths inside `--repo` (no `..`, not absolute), and values must be an epic issue number in the snapshot or `"keep"`.
- **Human gate.** `--apply` needs `--expect <planHash>` from a dry run the user has reviewed, so an unreviewed plan cannot be applied. Subagents are never briefed to run `--apply` (see Backfill procedure).
- **Writes.** Local writes stay inside `--repo` and touch only files listed in the plan.

## Deployment and operations
- **CI.** No workflow change. `ids.test.mjs` sits at `site/test/` top level, so `npm test` (`node --test test/*.test.mjs`) in `site.yml` runs it. `site.yml` already triggers on `scripts/**`, `site/**`, `agents/**`, `skills/**`, `templates/**` and `docs/**`. The tests use fixtures only, with no network and no `gh` (NFR-4).
- **Version.** 0.5.0, a minor bump (AC-25). The two upgrade breaks (template override guard, backfill before a new epic) are documented in the release notes' `## Upgrade notes`, not by a major bump (Round 4).
- **Rollback.**
  - Code: revert the PRs.
  - Backfill on GitHub: the owner keeps the snapshot and the applied plan JSON outside the repo. They are not committed under `docs/sdlc/`, because their `before` values would match AC-19's `git grep`. Every `before` value is in the plan. The release runbook gives the restore loop (PATCH each title or body back to `before`). Added labels are harmless and are left in place.
  - Docs: revert the backfill docs PR.

### Backfill procedure and sequencing (AC-19, AC-22)
| Step | What | Who |
|---|---|---|
| 1 | Plan-phase G3: rename #94 to `E-5: Epic-scoped ticket IDs`, create `epic:E-5`, set `epicId` (AC-23). This run's tickets use `E5-T<m>` through the briefs before C4 merges | Orchestrator → scribe `update-epic` |
| 2 | Build: C1, C2, C3, C5, C6 and C8 merge (C8 passes both before and after the rewrite), then C4 | Implementer tickets |
| 3 | Release: the changelog and 0.5.0 merge. The owner updates the installed plugin, so every orchestrator reads the new text. #62 and #96 stay paused from here until step 9 | Owner |
| 4 | Quiesce: #62 and #96 at a boundary, with no implementer or scribe dispatch in flight. Open PRs may stay open | Owner, at the gate |
| 5 | From a branch `sdlc/epic-ticket-ids/backfill-docs` off fresh `main`: the four `gh` list commands with `--limit 1000`, then `snapshot`, then `backfill --repo . --owners …` (dry run). Write and adjust `backfill-owners.json` until `unresolved` holds only `kept` and accepted `inline-comment` entries | Orchestrator (main session) |
| 6 | **Backfill gate**: show the user the stderr summary, the `conflicts`, `unassigned` and `unresolved` lists, and `planHash`. Record the answer on #94 | User |
| 7 | On "yes": `backfill … --apply --expect <hash>`. This is one command in the main session, and the user's Bash permission prompt is a second confirmation. The user may run the same printed command in their own terminal instead. On failure: take a new snapshot, dry run, gate, apply (resumes by AC-17 and AC-18) | Orchestrator in the user's session, never a subagent |
| 8 | Commit the working-tree changes and the owners file. Open the docs PR, which must pass `site.yml` (AC-24), then merge. Run a second dry run on `main` → `changes: []` (AC-17) | Scribe (commit/PR) and orchestrator |
| 9 | Resume #62 (AC-22) and #96 on the new plugin. For AC-22, compare #62's state with the snapshot taken at step 5: keys renamed, values unchanged. Collect the G5 evidence for AC-19 and AC-22 | Owner and orchestrator |

- **If #62 or #96 resumes between steps 3 and 7,** it runs in legacy mode (AC-21). Its new tickets and PRs use `T-<m>`. The backfill still picks them up through state membership and the `t-<m>` branch rule.
- **Do not resume either run on the old plugin after step 7.** The old text would write legacy keys into a block that now has `E<n>-T<m>` keys.

## Test strategy
- **Unit and fixture tests (CI, `ids.test.mjs`).**
  - Every function in C1 runs twice per fixture to prove determinism (NFR-1).
  - Fixtures under `site/test/fixtures/sdlc/ids/`:
    - a snapshot of the 6 real epics, with bodies captured at plan time, and their tickets and PRs;
    - an expected plan;
    - a mini repo tree (run docs, walkthrough yml, 2 ADRs, a README, a test file);
    - an owners file;
    - state blocks.
  - `applyPlan` runs against an in-memory fake executor and an in-memory fs.
  - Purity and allowlist greps over `scripts/*.mjs`. The AC-9 grep runs over `agents/`, `skills/` and `templates/`.
- **Changed tests.** The `templates.test` plan guard expectations (AC-5). The `copy.test` ID-aware compare (C8): a fixture leaf changed only by `T-1` → `E1-T1` passes, and a leaf with any other change, or with two different `n` values in one file, still fails.
- **Manual and G5 (CI cannot reach GitHub with write access).** AC-3, AC-6, AC-8, AC-13, AC-15 and AC-19 (`gh`, `git grep` output), AC-22 (resume #62), AC-23, and AC-24's deployed walkthrough page.

## Decisions
| ADR | Decision |
|---|---|
| [0020](../../adr/0020-backfill-apply-runs-gh.md) | `backfill --apply` runs `gh api` through one isolated, allowlisted executor module, with compare-and-set and a plan-hash gate. It amends ADR 0014 for this one subcommand |
| [0024](../../adr/0024-epic-ids-claimed-by-label.md) | Epic numbers are the next integer after the highest one in titles and `epic:E-<n>` labels, claimed by creating the label first. Tickets are `E<n>-T<m>`, and unnumbered epics run in legacy mode until backfilled |

## Alternatives considered
- **Keep ID code inside `scripts/sdlc.mjs`.** Rejected: the purity guard is simpler with a module boundary, and #62's T-6 edits the same file.
- **Re-serialise the state JSON.** Rejected: AC-14 requires every other byte to stay the same.
- **A summary with one line per changed doc line.** Rejected: about 450 lines is too long for a gate. The docs PR diff is the line-level review, and the summary keeps one line per GitHub change and per file (NFR-2).
- **Rewrite `site/test` comments with a full JS tokenizer.** Rejected as out of proportion. Only comments whose `//` or `/*` starts the line (after indentation) are rewritten. Every token found today is in such a comment. Tokens in trailing comments are listed as `unresolved` (`inline-comment`), never guessed.
- **Exclude this run's docs folder by rule.** Rejected in favour of explicit `keep` entries in the owners file, which are visible and reviewable.

## Open questions
none
