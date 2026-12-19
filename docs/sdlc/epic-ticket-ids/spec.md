# Spec: Epic-scoped ticket IDs

Status: Draft · Epic: #94 · Run: `claude-sdlc-agents--epic-ticket-ids` · Interview: [interview.md](interview.md)

## Problem
Every run numbers its tickets from `T-1`, so the repo has four `T-1` issues (#7, #38, #68 and, soon, this epic's). An ID such as `T-5` names no single ticket, so it cannot be searched, filtered or quoted across epics. Some titles even carry the prefix twice (`T-1: T-1: …`, #68 to #82). This run gives each epic a sequential ID (`E-n`) and each ticket an epic-scoped ID (`E<n>-T<m>`). The ID is used in issue titles, labels, docs, run state, branches and PR titles. A dry-run backfill renumbers everything that exists today.

## Users
| User | Goal |
|---|---|
| Repo owner reading GitHub | Sees from a title or label which epic a ticket or PR belongs to, and can filter by epic. |
| Orchestrator and agents | Use one unique ticket key in state, briefs, branches and PRs, so nothing clashes across epics. |
| Owner with runs in flight (#62) | Resumes after the backfill without losing ticket status, fix rounds or PR links. |
| Site reader | Sees the same IDs on the site as on GitHub. |

## Terms
- **Epic ID**: `E-<n>`. `n` is a positive integer, unique per repo, and never reused.
- **Ticket ID**: `E<n>-T<m>`. `m` is the ticket's number within its epic, starting at 1. Example: `E5-T1`.
- **Epic label**: `epic:E-<n>`, on the epic issue, on each of its ticket issues and on each of its ticket PRs.
- **Numbered epic**: an `sdlc:epic` issue whose title starts with `E-<n>: `. An **unnumbered epic** is any other `sdlc:epic` issue.
- **Legacy key**: a `T-<m>` key in an `sdlc-state` block.

## Scope
**In:**
- New ID formats in the plugin's agents, skills and templates: epic and ticket titles, the epic's Tickets table, `sdlc-state` keys, plan headings, branch names, PR titles and labels.
- A `next-epic` procedure in `scripts/sdlc.mjs` that works out the next `E-n`.
- A `backfill` subcommand in `scripts/sdlc.mjs`. It prints a plan by default and applies it with `--apply`, which runs `gh` itself. It covers epics #3, #34, #58, #62 and #96 (amended after G1, see interview Round 4) and their tickets, the epic bodies and state, PR titles and labels, past run docs, ADRs, `site/README.md` and comments in `site/test/`.
- The `epic:E-<n>` label on ticket PRs, both new and backfilled.
- Reading legacy keys when an older run resumes.
- This epic (#94) is E-5 and its tickets are `E5-T<m>`.

**Out:**
- Other trackers (Jira and others). Epic #58 adds them later. GitHub only for now.
- Renaming branches. Merged branches keep `t-<n>`.
- Rewriting commit messages, issue or PR comments, gate comments, and PR bodies (apart from the leading title ID).
- Rewriting `T-n` anywhere other than the files listed in AC-16 and AC-26, for example `README.md`, code outside `site/test/`, or test code (as opposed to comments) in `site/test/`.
- Issues that are neither `sdlc:epic` nor `sdlc:ticket`, such as #31.
- Renumbering tickets within an epic. `T-5` of epic E-4 becomes `E4-T5`, never another `m`.

## User stories
- **US-1 Epic IDs.** As the repo owner, I want each new epic to get the next `E-n` in its title, label and state, so that I can name and filter epics. → AC-1, AC-2, AC-3, AC-4
- **US-2 Ticket IDs everywhere.** As the repo owner, I want tickets, branches and PRs to carry `E<n>-T<m>`, so that every ID is unique in the repo. → AC-5, AC-6, AC-7, AC-8, AC-9
- **US-3 Backfill.** As the repo owner, I want a reviewable dry run, then an apply step that renumbers existing epics, tickets, PRs and docs, so that old and new work use one scheme. → AC-10 to AC-20, AC-26
- **US-4 Resume.** As the owner of a run in flight, I want an older state block to keep working, before and after the backfill. → AC-21, AC-22
- **US-5 This epic.** As the owner, I want this epic to use the new scheme from its own plan onward. → AC-23
- **US-6 Nothing else breaks.** → AC-24, AC-25

## Acceptance criteria
"Test" means a `node --test` test of `scripts/sdlc.mjs` under `site/test/` that runs in `site.yml`, with fixtures and no network. "Grep" means a check over the plugin source that a test runs. "gh" means a concrete `gh` command run by hand at G5, with its output pasted into `signoff.md`.

### A. Epic IDs

| ID | Criterion | Check by |
|---|---|---|
| AC-1 | **Next epic ID.** `node scripts/sdlc.mjs next-epic --input <file>` reads a JSON snapshot: every `sdlc:epic` issue (open and closed) with `number`, `title` and `createdAt`, plus every repo label name. It prints `{"next": "E-<n>"}`, where `n` = 1 + the highest `n` found in numbered epic titles and `epic:E-<n>` labels. It is 1 when there are none. Gaps are never filled. A deleted epic's number is not reused while its label exists. | test: fixtures: no epics → `E-1`; E-1 to E-4 → `E-5`; E-1 and E-3 (gap) → `E-4`; title E-2 deleted but label `epic:E-7` kept → `E-8` |
| AC-2 | **Unnumbered epics stop new numbering.** If the snapshot has any unnumbered epic, `next-epic` exits 1 and names those issues. Setup in `skills/sdlc/SKILL.md` then tells the user to run `backfill` (AC-10) before creating the epic. Setup never assigns a number while unnumbered epics exist. | test: fixture with `Epic: X` → exit 1, names the issue; grep: the setup step names `next-epic` and `backfill` |
| AC-3 | **Claiming the number.** The scribe's `create-epic` creates the label `epic:E-<n>` first. If the label already exists, the number is taken by a concurrent run: it runs `next-epic` again and retries, up to 3 times, then stops with an error. Then it creates the epic titled `E-<n>: <title>` (no `Epic:` word), with labels `sdlc`, `sdlc:epic` and `epic:E-<n>`. | grep: `agents/sdlc-scribe.md` `create-epic` names the label-first order, the retry and the title format; gh at G5: `gh issue view 94 --json title,labels` shows `E-5: Epic-scoped ticket IDs` and `epic:E-5` |
| AC-4 | **Stored in state.** The `sdlc-state` block gains `"epicId": "E-<n>"`. `skills/sdlc/references/state.md` documents it as additive: no existing field is renamed or removed. | grep: `state.md` documents `epicId`; test: a state fixture with `epicId` parses |

### B. Ticket IDs

| ID | Criterion | Check by |
|---|---|---|
| AC-5 | **Plan.** `templates/plan.md` uses `### E<n>-T<m>: <title>` headings. Its `sdlc:requires` prefix is a pattern that matches `### E<digits>-T<digits>`. The architect and `sdlc-plan` instructions name tickets `E<n>-T<m>`, with the epic's `n` from the brief. | test: the guard passes the plugin template and fails a fixture plan whose heading is `### T-1:` |
| AC-6 | **Ticket issues.** `create-tickets` titles each issue `E<n>-T<m>: <title>`. The ID is never repeated in the title. Labels: `sdlc`, `sdlc:ticket`, `size:<S\|M\|L>` and `epic:E-<n>`. The body has a `Part of #<epic>` line. The TICKET MAP and the epic's Tickets table use `E<n>-T<m>`. | grep: `sdlc-scribe.md` names the title format, the `epic:E-<n>` label and `Part of #`; gh at G5: `gh issue list --label epic:E-5 --json title` lists only `E5-T<m>: …` titles plus the epic |
| AC-7 | **State keys.** The `tickets`, `fixRounds` and `failures` keys in `sdlc-state` are ticket IDs (`"E5-T1"`). `state.md` shows this format in its example. | grep: `state.md` example; test: a state fixture validates with `E<n>-T<m>` keys |
| AC-8 | **Branches and PRs.** The implementer's branch is `sdlc/<feature>/e<n>-t<m>-<slug>` (lower case). Its PR title starts `E<n>-T<m>: ` and the PR has the label `epic:E-<n>`. The reviewer, `sdlc-build` and `sdlc-review` refer to tickets by ticket ID. | grep: `sdlc-implementer.md` names the branch format, the title format and the label; gh at G5: `gh pr list --label epic:E-5 --state all --json title,headRefName` lists every ticket PR of this epic, each title matching `^E5-T[0-9]+: ` and each branch matching `/e5-t[0-9]+-` |
| AC-9 | **No old format left.** Outside the legacy section of `state.md` (AC-21), no file under `agents/`, `skills/` or `templates/` defines a ticket as `T-<n>`, `T-1`, `t-<n>` or `### T-`. | grep: `\b[Tt]-(<n>\|n\|[0-9]+)\b` over those folders = 0 matches outside the allowlisted section |

### C. Backfill

| ID | Criterion | Check by |
|---|---|---|
| AC-10 | **Command.** `node scripts/sdlc.mjs backfill --input <snapshot.json> [--repo <root>] [--apply]`. The snapshot holds the epic and ticket issues (number, title, labels, milestone, body, createdAt) and the PRs (number, title, headRefName, state). How the snapshot is made is set at design. Without `--apply` it changes nothing and prints a plan: JSON on stdout, with one entry per change (`kind`, `target`, `before`, `after`) and a list of `unassigned` and `conflicts`. Exit codes follow ADR 0014. | test: the plan for a fixture snapshot of the 4 real epics equals an expected-plan fixture; the repo fixture's files are unchanged after a dry run |
| AC-11 | **Epic order** (amended after G1, see interview Round 4). Epics are walked in `createdAt` order. Each unnumbered epic gets the smallest `n` that is higher than every `n` held by an epic created earlier and is not held by any title or `epic:E-<n>` label. In this repo: #3 → E-1, #34 → E-2, #58 → E-3, #62 → E-4, #94 keeps E-5, #96 → E-6. A numbered epic (for example #94 as E-5) keeps its number. If an existing number would break creation order, the plan lists it under `conflicts` and still keeps the number. | test: fixture of the real epics with #94 already `E-5` → the 6 mappings (#94 unchanged); fixture with no numbered epics → #3 to #96 get E-1 to E-6 |
| AC-12 | **Ticket membership.** A `sdlc:ticket` issue belongs to an epic by the first rule that matches: (1) its number is an `issue` in that epic's `sdlc-state` `tickets`; (2) its body has a `Part of #<epic>` line; (3) its milestone equals the epic's milestone. If two rules point to different epics, the plan lists it under `conflicts` and does not change it. If no rule matches, it is listed under `unassigned` and not changed. | test: #64 (T-15, created after #58 and #62) → epic #34 by rule 1; a fixture with rule 1 and rule 2 disagreeing → conflict; a ticket with no link → unassigned |
| AC-13 | **Issue titles and labels.** Epic titles `Epic: <t>` become `E-<n>: <t>`. Ticket titles lose every leading `T-<m>: ` prefix and get `E<n>-T<m>: `, so `T-1: T-1: Walking skeleton …` (#68) becomes `E4-T1: Walking skeleton …`. `m` comes from the title, or from the state key when the title has none. The label `epic:E-<n>` is created and added to the epic and to each of its tickets, open or closed. | test: title rewrites for #3, #7, #64 and #68; gh after apply: `gh issue view 68 --json title,labels` |
| AC-14 | **Epic body and state.** In each epic body, the Tickets table's ID cells become ticket IDs, the keys of `tickets`, `fixRounds` and `failures` in the `sdlc-state` block become ticket IDs, and `epicId` is added. Every other field and byte of the body is unchanged. | test: #62's real body as a fixture → `"E4-T5": {"issue": 72, …}` and `"fixRounds": {"E4-T2": 1, …}`, `epicId: "E-4"`, the rest byte-equal |
| AC-15 | **PR titles and labels.** A PR is in scope when its number is a `pr` in an epic's state, or its head branch is `sdlc/<feature>/t-<m>-…`, where `<feature>` is that epic's state `feature`. In scope, a leading `T-<m>` becomes `E<n>-T<m>` (#18 `T-1: …` → `E1-T1: …`; #22 `T-3 follow-up: …` → `E1-T3 follow-up: …`). Titles without a leading `T-<m>` (such as #63) and all branch names stay as they are. Every PR in scope, including one whose title is not changed, gets the label `epic:E-<n>`. | test: fixture PRs #18, #22, #63, #84 → expected titles and a label entry for each; gh after apply: `gh pr view 18 --json title,labels` shows `E1-T1: …` and `epic:E-1` |
| AC-16 | **Run docs.** For each epic with a state `feature`, every `*.md` under `docs/sdlc/<feature>/`, plus `site/_data/walkthrough/<feature>.yml`, has each `T-<m>` token rewritten to `E<n>-T<m>`. A token is `T-<digits>` with no letter, digit or `-` just before it and no digit just after it. The **mapping rule**, used here and in AC-26: when the nearest `#<k>` before the token on the same line is an epic's issue number, the token uses that epic's `n`; otherwise it uses the file's owning epic. In `work-types-and-tracks/spec.md`, `Epic #34 T-12` becomes `Epic #34 E2-T12`. Here the owning epic is the one whose `feature` names the folder. Folders with no matching epic are not touched. | test: a fixture docs tree (own-epic token, cross-epic token, `ATT-1`, an `E4-T5` already rewritten, `T-10` next to `T-1`) → expected output |
| AC-26 | **ADRs, site README and test comments.** The same token and mapping rule (AC-16) applies to `docs/adr/*.md`, `site/README.md`, and comments (`//` lines and `/* … */` blocks) in `site/test/**/*.mjs`. String literals and other code in `site/test/` are not changed. An ADR's owning epic is the one whose `feature` equals the ADR's `Feature:` header value (for example `0013` → site-visual-design → E-2). `site/README.md` and `site/test/` files have no owning epic. Their owner comes from an optional `--owners <file>` JSON that maps a path, or a `path:line`, to an epic issue number. A token whose epic cannot be resolved is listed under `unresolved` in the plan and is not changed, so the user can add an owner and re-run the dry run. | test: fixtures: an ADR with `Feature: site-visual-design` and `T-15` → `E2-T15`; an ADR line `#62 T-3` → `E4-T3`; a test file with `// T-10 review` and a string `"T-1"` → only the comment changes, with an owners entry; the same file without an owners entry → `unresolved`, unchanged |
| AC-17 | **Idempotent.** Running the plan again on the state that `--apply` produced gives zero changes. This holds for issues, labels, bodies, PR titles and labels, and every local file in AC-16 and AC-26. | test: apply the fixture plan to the fixture snapshot and tree in memory, plan again → `changes: []`; gh at G5: a second real dry run prints `changes: []` |
| AC-18 | **Apply.** `--apply` makes exactly the changes in the plan it prints, by running `gh` itself (Decision D-1), in this order: labels, then epic titles and bodies, then ticket titles and labels, then PR titles and labels, then local files (AC-16, AC-26). It stops at the first failed change and reports which changes were done. Running it again resumes, by AC-17. Doc changes are only written to the working tree; they reach `main` through a normal docs PR. | test: an apply with a fake executor that fails on change k reports changes 1 to k-1 done; a re-plan lists only the rest |
| AC-19 | **Real run.** After the backfill PR merges, a dry run is made, reviewed by the user and applied. Then: `gh issue list --label sdlc:ticket --state all --json title` shows no title matching `^T-[0-9]+`; each of #3, #34, #58, #62 and #96 has its `E-<n>` title and label (#96 amended after G1, see interview Round 4); every ticket of those epics and every PR in scope (AC-15) carries its epic's label; `git grep -nE "(^\|[^A-Za-z0-9-])T-[0-9]+\b" -- docs/sdlc docs/adr site/README.md site/_data/walkthrough` returns only lines listed as `unresolved` in the applied plan. | gh and git at G5, outputs in `signoff.md` |
| AC-20 | **Safety.** The backfill never changes an issue that is neither `sdlc:epic` nor `sdlc:ticket`, never changes or labels a PR outside AC-15's scope (for example #1, #2 or #85), never renames a branch, never deletes a label, issue or PR, and never edits a comment on GitHub. | test: a fixture with #31 and non-sdlc PRs #1 and #85 → no change entries for them; grep: the apply code calls no delete or comment-edit command |

### D. Resume

| ID | Criterion | Check by |
|---|---|---|
| AC-21 | **Legacy keys.** A procedure `node scripts/sdlc.mjs state --input <file>` normalises a state block. If `epicId` is missing, it is taken from the epic title when that is numbered. If keys are legacy `T-<m>` and `epicId` is known, they are read as `E<n>-T<m>`. If the epic is unnumbered, the run continues with `T-<m>` keys and IDs (legacy mode) until it is backfilled. The block on GitHub is only rewritten at the next phase boundary, or by the backfill. `state.md` has a "Legacy keys" section that says this. | test: fixtures: legacy keys + numbered title → normalised keys; legacy keys + unnumbered title → unchanged, `legacy: true`; new-format block → unchanged |
| AC-22 | **#62 resumes** (amended after G1, see interview Round 4). After the real backfill, resuming #62 reads its state as found at backfill time, with every key renamed to `E4-T<m>` and every value (status, PR links, `fixRounds`, `failures`) unchanged. Its next ticket branch is `sdlc/work-types-and-tracks/e4-t<m>-…`. | manual at G5: resume #62 once; state and branch shown in `signoff.md` |

### E. This epic and compatibility

| ID | Criterion | Check by |
|---|---|---|
| AC-23 | **This epic is E-5.** Before plan issues are created, #94 is renamed `E-5: Epic-scoped ticket IDs` and labelled `epic:E-5`, and its state gets `epicId: "E-5"`. Its plan headings, ticket issues, state keys, branches and PR titles use `E5-T<m>`. The orchestrator briefs the scribe and implementer with these formats even before this run's own plugin changes merge. | gh at G5: `gh issue view 94`; `gh issue list --label epic:E-5`; `gh pr list --search "E5-T in:title" --state all`; `docs/sdlc/epic-ticket-ids/plan.md` headings |
| AC-24 | **Site still passes.** After the docs backfill PR merges, `site.yml` is green and the deployed site shows `E<n>-T<m>` IDs on run doc pages and walkthrough pages. No site test assertion is deleted or loosened. Expectation changes that follow from the new IDs are allowed. | pipeline: `site.yml` green on the backfill docs PR; manual: one walkthrough page on the deployed site |
| AC-25 | **Changelog and version** (amended after G1, see interview Round 4). The release adds a changelog entry naming epic IDs, ticket IDs and the backfill, and bumps the minor version (0.5.0) in `.claude-plugin/plugin.json`. The release notes have an `## Upgrade notes` section that says (a) a repo override `.sdlc/templates/plan.md` with `### T-` headings fails the plan guard until its headings become `### E<n>-T<m>:`, and (b) a repo with unnumbered epics must run `backfill` before it can start a new epic. | test: version strings match, as today; grep: the release notes have `## Upgrade notes` naming `### T-` and `backfill` |

## Non-functional requirements
| ID | Requirement | Measure |
|---|---|---|
| NFR-1 | Deterministic | `next-epic`, `backfill` (plan) and `state` give byte-equal output for the same input (fixtures run twice). The plan is sorted by kind, then target. |
| NFR-2 | Reviewable | The dry-run plan for this repo has one line per change in a human summary (on stderr or a `--summary` flag; set at design) and fits the user's review at a gate. |
| NFR-3 | Safe by default | Nothing changes without `--apply`. The plan is shown to the user before apply, and the user must answer yes. |
| NFR-4 | Testable offline | All plan logic is tested with fixtures in CI, with no network and no `gh`. The apply step takes its executor as a parameter, so tests pass a fake one (AC-18). |
| NFR-5 | Zero dependencies | `scripts/sdlc.mjs` still uses only `node:` built-ins and Node 18+ (ADR 0014). Only `backfill --apply` spawns a process, and only `gh`; every other command still spawns nothing and makes no network call. |

## Decisions
| ID | Decision | Source |
|---|---|---|
| D-1 | `backfill --apply` runs `gh` itself. A new ADR, written at design, amends ADR 0014 for this subcommand only. The dry run and every other subcommand stay pure, as ADR 0014 requires. | User, Round 3 |
| D-2 | Every `T-n` reference in run docs, walkthrough data, ADRs, `site/README.md` and `site/test/` comments moves to `E<n>-T<m>` (AC-16, AC-26). | User, Round 3 |
| D-3 | PRs get the `epic:E-<n>` label, both new ticket PRs (AC-8) and backfilled ones (AC-15). | User, Round 3 |

## Assumptions
- ASSUMPTION: `site/_data/walkthrough/<feature>.yml` counts as run docs and is backfilled (AC-16), so the site matches GitHub.
- ASSUMPTION: In `site/test/` only comments are rewritten (AC-26). Strings and code that mention `T-n` are fixture or expectation data, which AC-24 covers if they need to change.
- ASSUMPTION: `site/README.md` and `site/test/` tokens need an `--owners` file, which the implementer of the backfill ticket writes after reading the dry run. It is reviewed with the backfill docs PR.
- ASSUMPTION: Epic #58 may have no ticket issues yet. It is still numbered E-3, and its docs folder is backfilled only if it exists on `main` when apply runs.
- ASSUMPTION: Other repos that use the plugin can keep running legacy epics (AC-21) but cannot start a new epic until they run the backfill (AC-2).

## Risks
| Risk | Impact | Mitigation |
|---|---|---|
| A doc, ADR or comment token is rewritten to the wrong epic | Wrong cross-references in past docs | Mapping rule (AC-16); tokens with no owner are left `unresolved`, not guessed (AC-26); the dry run lists every file change for review; the change goes through a PR. |
| Rewriting `site/test/` touches test files | A comment edit could break a test | Only comments change (AC-26); CI runs on the backfill PR (AC-24). |
| Epics #62 and #96 are in flight when the backfill runs | Its state and branches disagree for a while | Legacy reading (AC-21); the backfill rewrites state keys (AC-14); resume is checked by hand (AC-22). |
| Epic #58 runs on another branch and edits the same agent files and `state.md` | Merge conflicts | The changes are additive (`epicId`, new formats). Whichever run lands second rebases. |
| Apply fails part-way (rate limit, auth) | Half-renamed repo | Ordered apply, stop on first failure, idempotent re-run (AC-17, AC-18). |
| Site tests assert on old `T-n` text | `site.yml` fails after the docs backfill | AC-24 allows expectation updates driven by the new IDs. The docs change lands as a PR, so CI runs first. |
| Concurrent runs claim the same `E-n` | Two epics with one ID | Label-first claim and retry (AC-3). |

## Open questions
none
