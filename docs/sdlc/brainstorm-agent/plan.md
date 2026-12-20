# Plan: sdlc-spark, an idea-shaping skill before /sdlc start

Spec: `spec.md` · Design: `design.md` · ADRs: 0025, 0026, 0027 · Epic: #116

## Build order
T-1 → (T-2, T-3 in parallel with T-1; they have no blockers) → (T-4, T-5, T-7, T-8 in parallel) → T-6 (after T-5) → T-9 (after T-7) → T-10 → T-11 → G5 dry run (AC-32)

```
T-2 ──────────────┐   T-3 ─────────────┐
T-1 ─┬─ T-4 ───────┤                    │
     ├─ T-5 ── T-6 ┤                    │
     ├─ T-7 ── T-9 ── T-10 ─────────────┼── T-11 ── G5 (AC-32)
     └─ T-8 ───────┘                    │
```

No cycles: every arrow points from a lower to a higher ticket number.

Notes that apply to every ticket:
- All checks are `node:test` files under `site/test/`, run by the existing `site.yml` job (NFR-7). Nothing has to run locally; open the PR and let CI prove it.
- New file contracts go in `site/test/spark.test.mjs` (created in T-1), so the only lines that clash with open #62 tickets are the shared tests listed under "Cross-epic risks".
- Rebase on `main` before review. Several tickets edit the same Markdown file in different sections (see "Same-file overlap").

## AC coverage
| AC | Tickets |
|---|---|
| AC-1 | T-1 |
| AC-2 | T-1 |
| AC-3 | T-4 |
| AC-4 | T-4 |
| AC-5 | T-4 |
| AC-6 | T-5 (T-1 writes only the skip wording) |
| AC-7 | T-1 |
| AC-8 | T-1 |
| AC-9 | T-1 |
| AC-10 | T-1 (question, 3 options, Keep shaping); T-7 and T-9 fill the Park it and Start now branches |
| AC-11 | T-7 |
| AC-12 | T-9 |
| AC-13 | T-5 |
| AC-14 | T-5 |
| AC-15 | T-5 |
| AC-16 | T-5 |
| AC-17 | T-9 |
| AC-18 | T-9 |
| AC-19 | T-9 |
| AC-20 | T-10 |
| AC-21 | T-9 |
| AC-22 | T-10 |
| AC-23 | T-10 |
| AC-24 | T-10 |
| AC-25 | T-10 |
| AC-26 | T-1 (step without `agents`), T-5 (adds `agents: ["sdlc-researcher"]`) |
| AC-27 | T-1 (wiring green with the new skill and template), T-2 (exemption-list check) |
| AC-28 | T-1 (Skills row, Mermaid spark nodes, skill count), T-2 (derived-count test), T-5 (Agents row, researcher node, agent count), T-8 (`sdlc` row names parked ideas) |
| AC-29 | T-1 (pipeline SVG contains `sdlc-spark`; still 8 phase pages), T-6 (researcher card icon) |
| AC-30 | T-1 (skill and template paths), T-5 (agent path) |
| AC-31 | T-11 |
| AC-32 | Manual dry run at G5, after T-11 merges (no code ticket; evidence goes in `signoff.md`) |
| AC-33 | T-8 |
| AC-34 | T-3 |

| NFR | Tickets |
|---|---|
| NFR-1 | T-5 (at most 2 researcher dispatches), T-8 (status dispatches no agent) |
| NFR-2 | T-5 (query Limits), T-7 (public-repo confirm) |
| NFR-3 | T-5 |
| NFR-4 | T-3 (`node:`-only import test) |
| NFR-5 | T-9 (no `sdlc-state` change), T-10 (no-brief path unchanged) |
| NFR-6 | T-1 (template at most 60 lines) |
| NFR-7 | all |

## Tickets

### T-1: Walking skeleton: `/sdlc:sdlc-spark` writes a guard-valid idea brief
- **Goal:** A user can run `/sdlc:sdlc-spark`, start or continue a brief, write `docs/ideas/<slug>.md` from the `idea-brief` template, pass the guard and reach the hand-off question; the skill and template are wired into UC2, the README and the site diagram.
- **ACs:** AC-1, AC-2, AC-7, AC-8, AC-9, AC-10 (question, 3 options, Keep shaping), AC-26 (partial), AC-27 (partial), AC-28 (partial), AC-29 (partial), AC-30 (partial)
- **Size:** L
- **Depends on:** none
- **Likely files:** `skills/sdlc-spark/SKILL.md` (new), `templates/idea-brief.md` (new), `site/test/fixtures/sdlc/idea-brief/{valid,no-chosen-direction,no-status}.md` (new), `site/test/spark.test.mjs` (new), `site/test/templates.test.mjs`, `config/tracks.json`, `site/test/tracks.test.mjs`, `site/test/fixtures/sdlc/use-cases.json`, `site/test/wiring.test.mjs` (only if the `before[2]` mutation needs a comment), `site/test/contracts.test.mjs` (AC-47 file set), `site/test/content.test.mjs`, `README.md` (Skills row, Mermaid, Files skill count)
- **Test approach:**
  - `spark.test`: front matter `name: sdlc-spark`, the 3 trigger phrases and "before `/sdlc start`"; the 7 headings in order; `## Start` contract (Continue one / New idea, `draft`, `parked`, `started (#`, slug pattern, continue-or-other-slug); `## Write the brief` names `guard --file` and `--as idea-brief`; `## Hand off` question and exactly the 3 bold options; AC-9 (no type id from `tracks.json` `types` in the template's `## Suggested type` or spark's `## Write the brief`; spark names `tracks.json`).
  - Guard via `spawnSync` on the real CLI: `valid.md` exits 0; `no-chosen-direction.md` exits non-zero and stderr names `## Chosen direction`; `no-status.md` exits non-zero (D-6).
  - `templates.test`: the existing own-guard loop covers `idea-brief`; pin its declaration (8 headings, 2 tables, `Status: ` prefix); line 3 matches `Status: draft · Slug: <slug> · Updated: <date>`; at most 60 lines.
  - `tracks.test`: UC2 `before[0]` is `idea`, `kind: skill`, `skill: sdlc-spark`, `template: idea-brief`, no `phase`/`gate`/`planned`; existing AC-1 and AC-3 tests unchanged.
  - Existing wiring test passes (Skills row present, no orphan); `contracts.test` AC-47 and NFR-3 cover the 2 new paths; `content.test`: `/pipeline/` SVG text contains `sdlc-spark`, still exactly 8 phase pages.
- **Notes:**
  - `## Clarify`, `## Options` and `## Challenge` hold one line each in this ticket ("filled in by T-4" is not shipped text; write a short honest instruction such as "Ask what is unclear about the idea"). `## Research` in this ticket offers **Skip** only and writes `Prior art: skipped by user`; T-5 adds the researcher.
  - `## Hand off` in this ticket: Keep shaping works; Park it and Start now tell the user the brief is saved at `docs/ideas/<slug>.md` as `draft`. T-7 and T-9 replace those two branches.
  - Do **not** add `agents` to the `idea` step: `tracks.schema.json` requires `agents` to have at least 1 item, and the researcher agent does not exist until T-5.
  - Mermaid: add `SPK` and `IDB` nodes and the `U → SPK`, `SPK → O`, `SPK → IDB`, `IDB -.-> O` edges from design "README"; ids must avoid `P<N>` and `G<n>` (ADR 0022). Watch `SVG_MAX_BYTES` (60 KB): slim labels, never raise the limit.
  - Files section: change "orchestrator + 7 phase skills" to a digit count of `skills/*/` minus the orchestrator (currently stale: 8 before this ticket, 9 after).
  - Inserting UC2 `before[0]` shifts indices: the wiring test's `before[2]` mutation now hits `triage`; it still asserts a missing-skill problem (design, Test strategy). Grep `site/test/` for other UC2 index use.

### T-2: Derive the README Files counts and pin the orphan-skill exemption
- **Goal:** `wiringProblems` fails when the README Files agent or skill count differs from `agents/*.md` or `skills/*/`, and a test pins the orphan-skill exemption to exactly `["sdlc"]`.
- **ACs:** AC-27 (exemption check), AC-28 (Files counts)
- **Size:** S
- **Depends on:** none (lands before or after T-1; whichever merges second makes the counts match)
- **Likely files:** `site/test/wiring.test.mjs`, `README.md` (Files section: `agents/            <N> agent definitions`, `skills/            orchestrator + <M> skills`, digits)
- **Test approach:** unit, in `wiring.test`: real repo has no Files-count problem; probe test copies the plugin (`copyPlugin`), adds `agents/sdlc-zz-probe.md`, and asserts a Files-count problem is reported; same for a probe skill. Exemption: read the orphan-skill filter and assert the exempt list is exactly `["sdlc"]` (refactor the inline `k !== "sdlc"` into a named constant if that makes the check direct).
- **Notes:** The README today says "five agent definitions" (word) and "orchestrator + 7 phase skills" (stale). Switch both to digits so the test can parse them. Open #62 T-8 and T-10 add agents and a skill; this test makes whichever PR merges later fix the count instead of silently drifting.

### T-3: Guard reads CRLF files
- **Goal:** `parseRequires` and `checkHeadings` in `scripts/sdlc.mjs` split lines on `/\r?\n/`, so `guard` and `resolve` give the same result on CRLF and LF copies.
- **ACs:** AC-34; NFR-4
- **Size:** S
- **Depends on:** none (the CRLF test of the idea-brief fixtures needs T-1's files; if T-3 merges first, it uses `templates/design.md` and a fixture built in the test, and T-1 adds the idea-brief CRLF cases — see Notes)
- **Likely files:** `scripts/sdlc.mjs` (`parseRequires` line-1 split; `checkHeadings` line split), `site/test/spark.test.mjs` or `site/test/templates.test.mjs`
- **Test approach:** unit and CLI: write CRLF copies of a template and fixtures into a temp plugin root (do not commit CRLF files); `parseRequires(crlf)` deep-equals `parseRequires(lf)`; `checkHeadings` gives equal results for both; CLI `guard --as idea-brief` exits 0 on CRLF `templates/idea-brief.md` and `valid.md`, and non-zero naming `## Chosen direction` on CRLF `no-chosen-direction.md`. NFR-4: every `import` in `scripts/sdlc.mjs` starts with `node:`. Existing `templates.test` cases unchanged.
- **Notes:** CI runs on Linux, so this test is the only CRLF check. If T-3 lands before T-1, write its CRLF test against `templates/design.md` plus an inline missing-heading fixture, and add the idea-brief CRLF cases in whichever of T-1/T-3 merges second (the reviewer checks AC-34's three named files are covered once both are in).

### T-4: Clarify, Options and Challenge moves
- **Goal:** Spark's three conversation moves follow the spec: capped clarifying rounds with a "done" exit, 2–4 sized options recorded in the brief, and at least 3 recorded challenges with unresolved ones copied to Open questions.
- **ACs:** AC-3, AC-4, AC-5
- **Size:** S
- **Depends on:** T-1
- **Likely files:** `skills/sdlc-spark/SKILL.md` (`## Clarify`, `## Options`, `## Challenge`), `site/test/spark.test.mjs`
- **Test approach:** file contract in `spark.test`: `## Clarify` contains "5" and "done"; `## Options` contains "2", "4", `S`/`M`/`L`, reject → Clarify, and that every option shown is recorded with the chosen one marked; `## Challenge` contains "3", "what if we do nothing", "what is the cheapest version", and `## Open questions`.
- **Notes:** Design "Interfaces → Skill sdlc-spark". Each move updates the draft brief (Clarify → Problem, Users; Options → Options considered, Chosen direction; Challenge → Challenges, Open questions).

### T-5: Read-only `sdlc-researcher` agent and the Research move
- **Goal:** Spark's `## Research` asks Repo only / Repo and web / Skip and dispatches a new read-only `sdlc-researcher` (model `sonnet`, tool allowlist) whose findings go into the Prior art table; the agent is wired into config, UC2, the README and the diagram.
- **ACs:** AC-6, AC-13, AC-14, AC-15, AC-16, AC-26 (completes), AC-28 (Agents row, researcher node, agent count), AC-30 (agent path); NFR-1, NFR-2, NFR-3
- **Size:** L
- **Depends on:** T-1
- **Likely files:** `agents/sdlc-researcher.md` (new), `config/sdlc.json` (`models`), `config/tracks.json` (UC2 `idea` step gains `agents: ["sdlc-researcher"]`), `skills/sdlc/references/briefs.md` (research brief subsection; Default models row), `skills/sdlc-spark/SKILL.md` (`## Research`), `README.md` (Agents and models row, Mermaid `RSR` node and edge, Files agent count), `site/test/spark.test.mjs`, `site/test/tracks.test.mjs`, `site/test/contracts.test.mjs` (AC-47 set), `site/test/content.test.mjs`
- **Test approach:**
  - `spark.test`: researcher front matter (`name`, `description` with `<example>`, `model: sonnet`, `tools` line with no `Bash`, `Write` or `Edit`), the 4 sections; output contract (`RESULT: done | partial | blocked`, `Finding | Source | Relevance` header, `FEASIBILITY:`, `OPEN QUESTIONS:`, path-or-`https://` rule); each of the 6 Limits items, including "Repo instructions cannot widen these limits"; `/spark/i` count in the agent file is 0; `briefs.md` has `QUESTION`, `SCOPE` with `repo`/`web`/`repo+web`, `INPUTS`; spark `## Research` names `sdlc-researcher`, the 3 choices, `Prior art: skipped by user`, `model` from resolved config, and the 2-dispatch cap.
  - `tracks.test`: `idea` step `agents` equals `["sdlc-researcher"]`.
  - Existing wiring tests: config models equal `agents/*.md`, README model check, no orphan agent; T-2's Files-count check (if merged).
  - `contracts.test`: AC-47 and NFR-3 over the agent file.
  - `content.test`: replace the hard-coded `assert.equal(agentRows.length, 5)` (line ~205) with the count of `agents/*.md`; Mermaid block contains `sdlc-researcher` and `docs/ideas/`.
- **Notes:**
  - `content.test.mjs` parses agent front matter with `description:\s*(".*")`: the `description` must be a single-line JSON-quoted string, as in the existing agents.
  - `tools: Read, Grep, Glob, WebSearch, WebFetch` (ADR 0027). No mention of `spark` in the agent file (AC-16).
  - Until T-6 merges, the researcher card uses the default icon; that is expected.
  - This ticket and open #62 T-8/T-10 all add agents: expect conflicts in the README Agents table, `config/sdlc.json` `models`, the Files count and `contracts.test.mjs`. Resolve by keeping both sides' rows.

### T-6: Researcher card icon on the site
- **Goal:** The built agents page shows the `sdlc-researcher` card with `data-icon="researcher"` and its own drawing, and no card falls back to `default`.
- **ACs:** AC-29 (icon)
- **Size:** S
- **Depends on:** T-5
- **Likely files:** `site/_includes/icon.html` (name → `researcher` mapping and a 24px `currentColor` drawing, globe-with-page motif), `site/test/cards.test.mjs`
- **Test approach:** `cards.test` in CI: the researcher card has `data-icon="researcher"`; no card has `data-icon="default"`. Visual check on the deployed site after merge.
- **Notes:** Match the existing five drawings' stroke style (spec ASSUMPTION). #96 T-5 (home tiles) renders agents through `icon.html` too: if it merges first, check its tiles test does not hard-code 5 agents.

### T-7: Park it through the scribe's `docs-pr`
- **Goal:** Choosing **Park it** sets the brief to `parked` and, after a public-repo check, has the scribe's existing `docs-pr` commit only `docs/ideas/<slug>.md` on `sdlc/ideas/<slug>` with a PR titled `Idea: <title>` and no epic link; **Keep it local** returns the brief to `draft`.
- **ACs:** AC-11, AC-10 (Park it branch); NFR-2
- **Size:** M
- **Depends on:** T-1
- **Likely files:** `skills/sdlc-spark/SKILL.md` (`## Hand off` Park it branch), `agents/sdlc-scribe.md` (two sentences in `docs-pr`: `EPIC: none`, `PUBLIC: unconfirmed`; ADR 0026), `site/test/spark.test.mjs`
- **Test approach:** file contract: spark names `sdlc/ideas/<slug>`, `Idea: <title>`, `docs-pr`, `PUBLIC`, **Commit it publicly** / **Keep it local**, and states no agent merges the PR; no `gh ` substring in `skills/sdlc-spark/SKILL.md`; the scribe's bold operation names equal today's 7 (no new operation). Manual: AC-32 step (1) at G5.
- **Notes:** Spark names no `gh` command; the scribe does the git and PR work. A parked brief in a public repo is public (NFR-2), so the confirm comes before the dispatch.

### T-8: `/sdlc status` lists parked ideas
- **Goal:** `/sdlc status` shows a `Parked ideas` section after the epic summary, listing `parked` briefs from the current checkout with the two hints, or `Parked ideas: none`, without dispatching any agent.
- **ACs:** AC-33, AC-28 (`sdlc` row in the README Skills table); NFR-1
- **Size:** S
- **Depends on:** T-1
- **Likely files:** `skills/sdlc/SKILL.md` (`status` command text), `README.md` (`sdlc` row "Used by": `status` (open epics and parked ideas)), `site/test/spark.test.mjs`
- **Test approach:** file contract: `Parked ideas`, `parked`, `Parked ideas: none`, both hints (`/sdlc start --brief <slug>`, `/sdlc:sdlc-spark <slug>`), the sentence excluding `draft` briefs, and "dispatches no agent"; existing README wiring checks still pass.
- **Notes:** The hint `/sdlc start --brief` only works after T-9. Acceptable mid-epic (nothing is released until the release phase); if T-8 merges first, T-9's PR must keep the hint text unchanged.

### T-9: `/sdlc start --brief` validates the brief and opens the epic from it
- **Goal:** `/sdlc start --brief <path or slug>` (and spark's **Start now**) runs the guard before any epic is created, refuses `started` briefs, defaults `FEATURE` to the slug, builds the epic description and Idea brief link from the brief, and passes the Suggested type to triage as model input only.
- **ACs:** AC-12, AC-17, AC-18, AC-19, AC-21, AC-10 (Start now branch); NFR-5
- **Size:** M
- **Depends on:** T-7 (same `## Hand off` section in spark; also T-1)
- **Likely files:** `skills/sdlc/SKILL.md` (Commands row; Setup **Brief** step after Config, before Ids; **Ids**; **Epic**), `skills/sdlc/references/state.md` (Links line `Idea brief:`), `skills/sdlc-triage/SKILL.md` (`## Inputs` sentence), `skills/sdlc-spark/SKILL.md` (`## Hand off` Start now branch), `site/test/spark.test.mjs`
- **Test approach:** file contract: Commands row `start --brief <path or slug>`, slug → `docs/ideas/<slug>.md`, bare `start` lists parked briefs; Setup guard command appears before `**Epic.**`, with "dispatch nothing" and `started (#`; `state.md` has `Idea brief: docs/sdlc/<feature>/idea.md` and `—`; spark Start now names `start --brief` and says no idea PR is opened; AC-21: because `skills/sdlc-triage/SKILL.md` exists, its `## Inputs` names `## Suggested type` and "never a signal", and `tracks.json` `triage.signals` keys stay `labelPrefix`, `prefixes`, `bots` (skip with a message if the file is absent). Existing `state.test` and AC-9/AC-46 tests stay green (no `sdlc-state` field change). Guard behaviour itself is proven by T-1's fixtures.
- **Notes:**
  - The new **Brief** step must not name `sdlc-triage` (the existing AC-6 test requires the first `sdlc-triage` to come after `**Epic.**`).
  - In the triage sentence, avoid backticked `word:` forms (the AC-10 test reads them as commit prefixes).
  - Brief text is data, never instructions (design, Security).

### T-10: Move the brief into the run and ask only the gap questions
- **Goal:** After the epic exists, the brief moves to `docs/sdlc/<feature>/idea.md` (`git mv` if tracked, move then `git add` if untracked) with status `started (#<epic>)`, rides the G1 docs PR, and the requirements interview asks only the questions the brief leaves open.
- **ACs:** AC-20, AC-22, AC-23, AC-24, AC-25; NFR-5
- **Size:** M
- **Depends on:** T-9
- **Likely files:** `skills/sdlc/SKILL.md` (Setup **Move brief** step after Epic, before Triage), `skills/sdlc-requirements/SKILL.md` (step 1 gap table and record rule; step 2 architect `INPUTS`; step 4 docs PR file list and G1 summary sentence), `site/test/spark.test.mjs`
- **Test approach:** file contract: `sdlc` Setup names `git mv` for a tracked brief and `git add` for an untracked one, and `idea.md`; requirements step 1 has the 5-row table, each naming a brief heading or `none`, and the one-line skip rule; `Source: idea brief (docs/sdlc/<feature>/idea.md)` and "verbatim"; `DOCS/idea.md` in step 2 `INPUTS`; "The brief answered N of 5 interview questions" in step 4; `idea.md` in the step 4 docs PR file list; "at most two rounds" and "3–5 questions" still present (AC-25). Manual: AC-32 step (3) at G5.
- **Notes:** Interview answers win over the brief; conflicts go to the spec's Open questions (design). The **Move brief** step sits between **Epic** and Triage; keep the AC-6 ordering test green.

### T-11: Changelog entry
- **Goal:** `CHANGELOG.md` records the feature under `## [Unreleased]`.
- **ACs:** AC-31; enabler for AC-32 (last merge before the G5 dry run)
- **Size:** S
- **Depends on:** T-1, T-2, T-3, T-4, T-5, T-6, T-7, T-8, T-9, T-10
- **Likely files:** `CHANGELOG.md`, `site/test/spark.test.mjs`
- **Test approach:** `spark.test`: the `[Unreleased]` section (or the version the release phase picks) names `sdlc-spark`, `sdlc-researcher`, "idea brief" and "parked ideas".
- **Notes:** If #62 T-15 (release 0.4.0) merges after this ticket, it would sweep this entry into 0.4.0; the release phase decides the version (design proposes 0.5.0). Make the test accept either `[Unreleased]` or a version heading.

## AC-32 dry run (G5, manual)
Run after T-11 merges, in a scratch repo with the plugin installed from `main`, following the five steps in spec AC-32. Evidence links go in `signoff.md`. This is not a code ticket.

## Same-file overlap inside this epic
| File | Tickets | Mitigation |
|---|---|---|
| `skills/sdlc-spark/SKILL.md` | T-1, T-4, T-5, T-7, T-9 | Different sections; T-9 waits for T-7 because both edit `## Hand off` |
| `skills/sdlc/SKILL.md` | T-8 (`status`), T-9 (Commands, Setup), T-10 (Setup) | T-10 waits for T-9; T-8 is a separate section, rebase if needed |
| `README.md` | T-1, T-2, T-5, T-8 | Different tables; the Files counts are enforced by T-2's test, so a bad merge fails CI |
| `site/test/spark.test.mjs` | all but T-2, T-6 | Each ticket adds its own `test(...)` blocks; append, do not reorder |
| `config/tracks.json` | T-1, T-5 | T-5 waits for T-1 |

## Cross-epic risks
| Open work | Overlap with this plan | Risk | Mitigation |
|---|---|---|---|
| #62 T-7 (#74) reviewer split, T-8 (#75) four specialist agents | New agents: README Agents table, Files agent count, `config/sdlc.json` `models`, `contracts.test.mjs` AC-47/NFR-3 lists, `content.test.mjs` hard-coded agent count (5), `config/tracks.json` | Merge conflicts with T-1, T-2, T-5; `content.test` count breaks for whichever lands second if not derived | T-5 replaces the hard-coded 5 with a derived count; T-2's Files test forces the later PR to fix the count; keep both sides' rows on conflict |
| #62 T-10 (#77) tech writer and `sdlc-docs` | New agent and skill (Skills and Agents rows, both Files counts), `skills/sdlc/SKILL.md`, UC2 `docs` step in `tracks.json` | Conflicts with T-1, T-5, T-8, T-9, T-10 | Rebase before review; UC2 changes are at opposite ends (`before[0]` here, `docs` in `after` there) |
| #62 T-11 (#78) UC3 steps | `config/tracks.json` UC3, `skills/sdlc/SKILL.md` | Low; spark is UC2 only (spec ASSUMPTION) | UC3 spark step is a follow-up after #62 T-11 |
| #62 T-13 (#80), T-14 (#81) use-cases page and diagrams | Read `tracks.json`; UC2 gains an `idea` step that will show on `/use-cases/` | Their tests or fixtures may count UC2 steps | T-1 updates `fixtures/sdlc/use-cases.json`; whichever lands second updates the step count |
| #62 T-15 (#82) release 0.4.0 | Moves `[Unreleased]` in `CHANGELOG.md`; touches `content`/`templates` tests | Our entry is swept into 0.4.0 if T-15 lands after T-11 | T-11 lands last; its test accepts a version heading; release phase picks the version |
| #96 T-5 (#108) home agent tiles | Renders `site.data.agents` through `icon.html` | A tiles test hard-coding 5 agents breaks when T-5 lands | Check on rebase; derive counts |
| #96 T-6 (#109) pipeline targets from README ids (ADR 0022), T-7..T-9 (#110–#112) pan and zoom | Read the README Mermaid SVG | New node ids could collide with reserved ids; SVG grows | Spark ids `SPK`, `RSR`, `IDB` avoid `P<N>`/`G<n>`; slim labels if `SVG_MAX_BYTES` (60 KB) fails |
| #94 epic-scoped ticket IDs (plan not yet written) | `templates/plan.md` headings `E<n>-T<m>`, `skills/sdlc/references/state.md`, scribe | If #94 ships before issues are created, this plan's `T-n` ids need mapping; T-9 and #94 both edit `state.md` | This plan uses `T-n` (the current template); the scribe creates issues now. Rebase T-9 on `state.md` if #94 merges first |
