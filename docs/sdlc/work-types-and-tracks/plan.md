# Plan: Work types and tracks

Spec: `spec.md` (G1, 56 ACs, 8 NFRs) · Design: `design.md` (G2; "Build order and constraints" is binding) · ADRs: 0014–0019 · Epic: #62 · Run 1 of 3

## External blockers (epic #34, checked 2026-12-18 from its `sdlc-state` block)
| #34 ticket | Issue | State | Blocks here |
|---|---|---|---|
| T-12 Agent cards and icons | #49 | `todo`, not merged | T-7, T-8 (spec Dependencies: reviewer split and specialists) |
| T-13 Dev-tool polish | #50 | `todo`, not merged | T-13 (spec Dependencies: use cases page) |
| T-15 Run docs and ADRs as pages | #64 | `todo`, not merged | Nothing. T-1 adds `docs/**` to CI paths anyway, so the ADR pages are checked once #64 lands |

## Build order
Design order 1 → 7, as tickets. `→` = blocked by the left side. `∥` = no dependency between them (they may run in parallel, subject to `parallelBuilds`).

1. T-1 walking skeleton (NFR-7: lands before any ticket that adds an agent, skill or template)
2. T-2 template catalogue + guard
3. T-3 layering → T-4 specialist triggers → T-5 triage procedure → T-6 triage skill, G0, state
4. [#49 merged] T-7 reviewer split → T-8 specialists
5. After T-7: T-8 ∥ T-9 guardrails ∥ T-10 tech writer ∥ T-11 Enhancement ACs and design check; then T-12 Enhancement release and light sign-off (after T-9, T-10, T-11)
6. [#50 merged] T-13 use cases page → T-14 diagrams. Both only need T-1, so they run ∥ with steps 2–5
7. T-15 release 0.4.0 (after everything)

```
T-1 → T-2 → T-3 → T-4 → T-5 → T-6 ─┬─(#49)→ T-7 ─┬→ T-8 ──────────────┐
                                    │              ├→ T-9  ─┐           │
                                    │              ├→ T-10 ─┼→ T-12 ────┼→ T-15
                                    │              └→ T-11 ─┘           │
T-1 ──────────────────(#50)→ T-13 → T-14 ───────────────────────────────┘
```

**Shared-file hotspots** (parallel tickets rebase on each other): `config/tracks.json`, `README.md`, `skills/sdlc/SKILL.md`, `skills/sdlc-review/SKILL.md`, `skills/sdlc/references/briefs.md`, `site/test/content.test.mjs`, `site/test/contracts.test.mjs`.

**Wiring rule (NFR-7, every ticket from T-2 on):** a PR that adds an agent, skill or template also, in the same PR, clears `planned: true` on the `tracks.json` steps it builds, adds the README Agents / Skills rows, and adds the `models` entry for a new agent. `wiring.test` fails otherwise.

**Every ticket (AC-48):** all pre-existing `site/test/` tests stay green; only count or fixture expectation updates driven by README/config content are allowed, and each is called out in the PR body. **Every ticket that adds files under the AC-47 scope** extends the forbidden-token grep list in `contracts.test`.

## AC coverage
| AC | Tickets |
|---|---|
| AC-1 | T-1 |
| AC-2 | T-1 |
| AC-3 | T-1 (G0 joins the comparison in T-6) |
| AC-4 | T-1 (loop order, planned steps), T-7 (full assertion on) |
| AC-5 | T-6 |
| AC-6 | T-6 |
| AC-7 | T-6 |
| AC-8 | T-5 (`fallbackTrack`), T-6 (G0 text) |
| AC-9 | T-6 |
| AC-10 | T-5 |
| AC-11 | T-5 |
| AC-12 | T-5 |
| AC-13 | T-5 |
| AC-14 | T-7 |
| AC-15 | T-6 (`## Reclassify` in `sdlc-triage`), T-7 (`sdlc-review` side) |
| AC-16 | T-3 |
| AC-17 | T-3 |
| AC-18 | T-2 (move, grep = 0, catalogue names), T-15 (full 15-name list asserted) |
| AC-19 | T-2 |
| AC-20 | T-2 (declarations, guard), T-3 (setup stops on a bad override) |
| AC-21 | T-3 |
| AC-22 | T-7 |
| AC-23 | T-7 (spec → quality), T-8 (specialists after quality, in parallel) |
| AC-24 | T-7 |
| AC-25 | T-7 (table, `--approve` = 0), T-8 (specialist rows), T-9 (CI row), T-10 (Documentation impact row) |
| AC-26 | T-8 |
| AC-27 | T-4 |
| AC-28 | T-4 (procedure), T-8 (shown at G4) |
| AC-29 | T-6 (G0), T-8 (G4) |
| AC-30 | T-8 |
| AC-31 | T-10 |
| AC-32 | T-2 (`pr-body` section), T-10 (implementer, tech writer, quality-reviewer rule) |
| AC-33 | T-10 |
| AC-34 | T-10 |
| AC-35 | T-9 |
| AC-36 | T-9 |
| AC-37 | T-9 |
| AC-38 | T-1 |
| AC-39 | T-1 |
| AC-40 | T-1 |
| AC-41 | T-13 |
| AC-42 | T-14 |
| AC-43 | T-13 |
| AC-44 | T-13 (sections), T-14 (diagram labels) |
| AC-45 | T-13 (links, nav, size), T-14 (size re-checked with SVGs, no `@font-face` in SVGs) |
| AC-46 | T-6 |
| AC-47 | T-1 (grep test created), extended by T-2 to T-12 |
| AC-48 | every ticket; final check T-15 |
| AC-49 | T-15 |
| AC-50 | **No ticket.** G5 sign-off activity: the manual dry run (3 runs in a scratch repo), evidence linked in `signoff.md`. Enabled by T-6, T-7, T-8, T-9, T-11, T-12 |
| AC-51 | T-1 (UC3 data), T-11 (design-check live), T-12 (all UC3 steps built, `planned` cleared) |
| AC-52 | T-11 |
| AC-53 | T-11 |
| AC-54 | T-12 |
| AC-55 | T-12 |
| AC-56 | T-11 |

| NFR | Tickets |
|---|---|
| NFR-1 (agent ≤ 150 lines, one checklist per specialist brief) | T-7, T-8, T-10 |
| NFR-2 (2 review agents when no specialist) | T-8 |
| NFR-3 (no `--approve`, `gh pr merge`, `--admin`) | T-7 (grep turns on once `sdlc-reviewer.md` is deleted) |
| NFR-4 (determinism, fixtures run twice) | T-3, T-4, T-5, T-6 |
| NFR-5 (CI ≤ +2 min) | T-1 records the baseline, T-14 adds the cache, T-15 measures |
| NFR-6 (WCAG 2.2 AA on `/use-cases/`) | T-13, T-14 |
| NFR-7 (wiring test first) | T-1 |
| NFR-8 (README ≤ 120 added lines) | T-3 (test added), T-15 (final) |

## Tickets

### T-1: Walking skeleton — tracks.json, schemas, `validate` and the wiring test
- **Goal:** `config/tracks.json` (8 types, the loop, triage data, `conditions`, 10 tracks) validates through `scripts/sdlc.mjs validate`, and `wiring.test` fails CI for any orphan or unresolved agent, skill or template.
- **ACs:** AC-1, AC-2, AC-3 (README phase rows vs UC2, `planned` steps skipped), AC-4 (loop order and `usesLoop` refs; full assertion waits for T-7), AC-38, AC-39, AC-40, AC-47 (grep test created); NFR-7; NFR-5 baseline recorded in the PR body
- **Size:** L
- **Depends on:** none
- **Likely files:** `config/tracks.json`, `config/tracks.schema.json`, `config/sdlc.schema.json` (existing keys only; `triage`/`specialists` come in T-4/T-5), `scripts/sdlc.mjs` (`validate`, `validateTracks`, `validateConfig`, the hand-written schema subset, semantic checks), `site/test/{tracks,config,wiring,contracts}.test.mjs`, `site/test/fixtures/sdlc/` (7 invalid tracks fixtures, `use-cases.json` from the interview, orphan-agent and missing-agent probes), `site/package.json` (+ `ajv`, pinned exactly), `README.md` (`## Skills` becomes a `Skill | Used by | Does` table, 8 rows today), `.github/workflows/site.yml` (`pull_request.paths` + `templates/**`, `scripts/**`, `docs/**`)
- **Test approach:** unit — `validateTracks` on the plugin file (passes) and the 7 invalid fixtures (each fails with its JSON path), ajv cross-check on the same fixtures; data — AC-2 ids/names/status/plannedRun and step labels vs `use-cases.json`, AC-3 README parse, AC-4 loop order; wiring — the real repo passes, orphan probe fails naming it, missing agent on an available track fails, on a `planned: true` step passes; README Agents rows = `agents/*.md` with config models, Skills rows = `skills/*/`; `site.yml` paths contain `templates/**`; CLI smoke test for `validate` (exit codes 0/1/2).
- **Notes:**
  - At T-1 the loop names today's `sdlc-reviewer`. Everything not built yet is a step with `planned: true`: `sdlc-triage`, spec/quality reviewers, the `specialists` step, `sdlc-tech-writer`/`sdlc-docs`, UC3's `ticket-acs`/`batched-release`/`light-signoff`, run-2/3 agents and skills, operate, retro (design "Build order" 1).
  - The UC2 `triage` step (G0) is planned, so AC-3 compares phases 0–7 and G1–G5 against today's README; T-6 brings G0 in.
  - Check `sdlc_sources.rb` and `content.test` for anything that parses the current `## Skills` bullets before changing it to a table; an expectation update there is allowed (AC-48), a loosened assertion is not.
  - `docs/**` in the CI paths is the follow-up chore asked for at G2: ADR 0013 renders `docs/adr/*.md` as site pages (#64), and today a docs-only PR does not run `site.yml`. It also means this run's own docs PRs are built and link-checked.
  - Fixtures use short synthetic text (`duplicates.test`).

### T-2: Template catalogue and the required-heading guard
- **Goal:** every template lives in `templates/` with an `sdlc:requires` declaration, skills name templates by catalogue name, and the orchestrator resolves each name to the repo override or the plugin file.
- **ACs:** AC-18 (move, grep = 0, catalogue names), AC-19, AC-20 (declarations, `checkHeadings`, fixture overrides), AC-32 (`pr-body` has `## Documentation impact`)
- **Size:** M
- **Depends on:** T-1
- **Likely files:** `git mv` of `skills/*/references/{spec,design,adr,plan,signoff}-template.md`, `release-checklist.md`, `review-checklist.md` → `templates/{spec,design,adr,plan,signoff,release-checklist,review-checklist}.md`; new `templates/pr-body.md`; line-1 declarations per the design table; `scripts/sdlc.mjs` (`templates`, `guard`, `resolveTemplates`, `checkHeadings`); `skills/sdlc-{requirements,design,plan,release,review,signoff}/SKILL.md`, `skills/sdlc/SKILL.md` and `references/briefs.md` (TEMPLATES = resolved absolute paths); `agents/sdlc-architect.md` line 24 (stop pointing at `references/`); `config/tracks.json` `templates` lists; `site/test/templates.test.mjs`, fixtures.
- **Test approach:** `templates.test` — every `templates/*.md` has a declaration and passes its own guard; 3 override fixtures (spec without the AC table, renamed AC column, pr-body without Documentation impact) each fail naming the heading; grep for `references/*-template.md` / `references/*-checklist.md` over `skills/` and `agents/` = 0; procedures — `resolveTemplates` with override present, absent, unknown name (exit 1, names it), each run twice; wiring — every template named by an available track resolves.
- **Notes:** `review-checklist` is a stopgap name; T-7 replaces it with `spec-review-checklist` and `quality-review-checklist`. `briefs.md` and `state.md` stay put. The guard always checks an override against the **plugin** declaration (ADR 0016). The setup-time "stop before dispatch" lands in T-3 with `resolve`.

### T-3: Layered config, tracks and agent instructions (`resolve`)
- **Goal:** `sdlc.mjs resolve` merges plugin and `.sdlc/` config and tracks, enforces the override rules and the heading guard on every template override, and lists repo instructions; setup runs it first and stops on any error.
- **ACs:** AC-16, AC-17, AC-20 (setup stops naming file and heading), AC-21; NFR-4; NFR-8 (line-budget test added)
- **Size:** L
- **Depends on:** T-2
- **Likely files:** `scripts/sdlc.mjs` (`resolve`, config deep-merge, tracks merge by id, override rules: no new type id, no new track id, no planned → available, no loop removal on a `shipsCode` track; unknown-agent warning), `skills/sdlc/SKILL.md` (Setup: Node 18+ check first, then `resolve` on `start` and every `resume`; dispatch adds `REPO INSTRUCTIONS` after `TEMPLATES`), `skills/sdlc/references/briefs.md` (`REPO INSTRUCTIONS`), all 5 `agents/*.md` `## Limits` (the exact AC-21 sentence), `README.md` (`## Requirements` Node 18+ bullet; short layering section with the example `.sdlc/` tree), `site/test/{procedures,contracts}.test.mjs`, fixtures.
- **Test approach:** procedures — config merge on 3 fixtures (no override; scalar override; an array replaced — use `models` or a test-only array key, since `specialists` arrives in T-4), tracks override on 5 fixtures (valid contract text; added type; added track id; planned → available; loop removed), a template override failing the guard stops `resolve` with exit 1, unknown `.sdlc/agents/foo.md` gives a warning naming it; each fixture run twice; contracts — the Limits sentence in every `agents/*.md`, `REPO INSTRUCTIONS` in `briefs.md`, Setup names the Node check and `resolve`; README added lines ≤ 120 vs `v0.3.0` (tag exists).
- **Notes:** `resolve` output is never committed (design Interfaces). No prose fallback if Node is missing (decided 2026-12-18). AC-16's third fixture is "`specialists.<agent>.paths` replaced"; T-4 adds that exact fixture once the key exists.

### T-4: Specialist triggers in config and their resolution
- **Goal:** `config/sdlc.json` carries `specialists.<agent>` triggers with the G1 defaults, the schema and override rule keep `hotfix` and `security-fix` mandatory for security, and `sdlc.mjs specialists` resolves the set for a PR with reasons.
- **ACs:** AC-27, AC-28 (procedure); AC-16 (`specialists.<agent>.paths` replaced fixture); NFR-4
- **Size:** M
- **Depends on:** T-3
- **Likely files:** `config/sdlc.json`, `config/sdlc.schema.json`, `scripts/sdlc.mjs` (glob compiler: `**`, `*`, `?`, `{a,b}`, anchored, escaped; `resolveSpecialists`; mandatory override rule in `resolve`), `site/test/{config,procedures}.test.mjs`, fixtures.
- **Test approach:** config — schema passes, every default glob compiles, a match table per specialist (for example `src/auth/x.js` → security, `a.css` → accessibility, `db/migrations/1.sql` → data and performance), security has both ids in `types` and `mandatoryFor`; procedures — 6 resolution fixtures (none → empty; path; type; run add; run remove; mandatory removal refused) and the drop-`hotfix` override fixture fails naming the path; each run twice.
- **Notes:** the specialist agents do not exist yet. Config entries keyed by their names are allowed: `models` must cover every `agents/*.md`, not the reverse. Models for the 4 specialists are added in T-8 with the agent files. Keep triggers out of skill text — data only.

### T-5: Triage data and the deterministic triage procedure
- **Goal:** `sdlc.mjs triage` turns a triage input into type, track, confidence, disqualifier hits, decision and proposed specialists, using only `tracks.json` and resolved config.
- **ACs:** AC-10, AC-11, AC-12, AC-13, AC-8 (`fallbackTrack: "UC2"` for a planned track); NFR-4
- **Size:** M
- **Depends on:** T-4 (the `specialist-path` disqualifier and proposed specialists use the resolved triggers)
- **Likely files:** `config/tracks.json` (`triage.signals`, `triage.disqualifiers` with the 8 default ids), `config/tracks.schema.json`, `config/sdlc.json` + schema (`triage.autoAccept: []`, enum `chore`/`enhancement`), `scripts/sdlc.mjs` (`triage`), `site/test/{tracks,config,procedures}.test.mjs`, `fixtures/sdlc/triage/*.json`.
- **Test approach:** procedures — the 14 AC-13 fixtures (a)–(n), each run twice, asserting `confidence` and `decision`; config — `["chore"]`, `["enhancement"]` valid, `["hotfix"]` invalid with the id named; tracks — signal table and disqualifier ids/words present; CLI smoke for `triage --input`.
- **Notes:** no skill text yet. Confidence is never a self-rating: `high` only when signal = model and no disqualifier hits; conflicting signals → `null` signal (design Interfaces).

### T-6: `sdlc-triage` skill, G0 gate and run-state fields
- **Goal:** every new run stops at G0 (unless auto-accepted) with the proposed type, track, confidence and reasons, records the outcome on the epic and in state, and old epics resume as Feature with no G0.
- **ACs:** AC-5, AC-6, AC-7, AC-8 (G0 text: "Run on the Feature track" / Stop), AC-9, AC-15 (`## Reclassify` in `sdlc-triage`), AC-29 (G0 add/remove specialists), AC-46, AC-3 (G0 now in the comparison); NFR-4
- **Size:** L
- **Depends on:** T-5
- **Likely files:** `skills/sdlc-triage/SKILL.md` (new: Inputs, Classify, Confidence, Gate G0, Record, Reclassify; standalone mode writes nothing), `skills/sdlc/SKILL.md` (Setup: follow `sdlc-triage` after the epic, before requirements), `skills/sdlc/references/state.md` (3 additive fields, `Triage:` comment format, v0.3.0 defaults), `scripts/sdlc.mjs` (`state`, `normaliseState`), `config/tracks.json` (clear `planned` on the UC2 and UC3 `triage` steps), `README.md` (G0 row in gates table, `0 Setup` row gate G0, pipeline diagram G0 node, Skills row, a short types/G0 paragraph), `site/test/{content,contracts,procedures,state}.test.mjs`.
- **Test approach:** contracts — the 6 headings and front matter, every AC-7 item and the 4 options in `## Gate G0`, "Run on the Feature track", the `Triage:` format and 3 fields in `state.md`, the skill names no prefix literal missing from `triage.signals` (AC-10 check); `content.test` — gates G0–G5 (count 5 → 6, expectation update), still 8 phase pages; `state.test` — v0.3.0 fixture → `feature`/`UC2`/empty lists, v0.4.0 fixture minus 3 keys = valid v0.3.0 block, fixture JSON parses; AC-3 now includes G0.
- **Notes:** the reclassify trigger (spec reviewer verdict) arrives in T-7; this ticket owns the G0 re-presentation, the `decision: reclassified from <old>` record and "auto-accept never applies". Tracker writes go only through the scribe's `comment-epic` (AC-47). The `phases-injection` fixture names `references/state.md`; the file stays put.

### T-7: Split the reviewer into spec and quality reviewers
- **Goal:** `sdlc-reviewer` is replaced by `sdlc-spec-reviewer` then `sdlc-quality-reviewer`, run in that order as fresh agents with one shared fix-round count, a `reclassify` verdict, and a combined G4 table.
- **ACs:** AC-22, AC-23 (spec → quality), AC-24, AC-25 (stage table, `gh pr review --comment`, `--approve` = 0), AC-14, AC-15 (`sdlc-review` side), AC-4 (full assertion on); NFR-1, NFR-3
- **Size:** L
- **Depends on:** T-6, external #49 (#34 T-12) merged
- **Likely files:** delete `agents/sdlc-reviewer.md`; new `agents/sdlc-spec-reviewer.md`, `agents/sdlc-quality-reviewer.md`; `templates/spec-review-checklist.md`, `templates/quality-review-checklist.md` (replace `review-checklist.md`; quality keeps secrets/injection hygiene); `skills/sdlc-review/SKILL.md` (stages, fix loop restarts at the failed stage, G4 table, reclassify → `sdlc-triage` `## Reclassify`); `skills/sdlc/references/briefs.md` (`TYPE`, `STAGE`); `config/sdlc.json` `models` (− reviewer, + 2); `config/tracks.json` (clear `planned` on the two loop steps); `README.md` (Agents rows, `5 Review` row, pipeline diagram); `site/_includes/icon.html` (re-point the `sdlc-reviewer` case to both new slugs); `site/test/{content,contracts,wiring}.test.mjs`.
- **Test approach:** contracts — both files' front matter keys, `## Limits` (no edit/approve/merge + AC-21 sentence), `## Output contract` with `VERDICT` values incl. `reclassify` (spec only), `AC CHECK` (spec only), `TYPE` in `briefs.md`, stage order in `sdlc-review`, shared `maxFixRounds`, G4 table fields; grep `--approve`, `gh pr merge`, `--admin` under `agents/`, `skills/`, `templates/` = 0; `wc -l` ≤ 150; `content.test` agent count 5 → 6 (expectation update); wiring — `sdlc-reviewer` gone from loop, full AC-4 assertion.
- **Notes:** the spec's interim count "10 after the reviewer-split and specialists ticket" is reached at T-8; this plan splits that ticket in two to stay ≤ L, so the count reads 6 after T-7. Reviewers post with `--body-file` and say "never approve" in words. Agent pages and cards come from T-12's generator — check them in the PR screenshots.

### T-8: Four specialist reviewer agents
- **Goal:** security, performance, accessibility and data reviewers exist as separate agents, run after quality passes, in parallel, only when triggered, and the user can add or remove them at G4.
- **ACs:** AC-26, AC-23 (specialist stage), AC-25 (specialist rows), AC-28 (set and reasons shown at G4), AC-29 (G4 add/remove, removal comment, mandatory refused), AC-30; NFR-1, NFR-2
- **Size:** L
- **Depends on:** T-7, T-4, external #49 merged
- **Likely files:** `agents/sdlc-{security,performance,accessibility,data}-reviewer.md`; `templates/{security,performance,accessibility,data}-checklist.md`; `config/sdlc.json` `models` (+4); `config/tracks.json` (clear `planned` on the `specialists` loop step); `skills/sdlc-review/SKILL.md` (call `sdlc.mjs specialists` with the PR's changed files; empty set dispatches nothing; per-PR removal comment; Critical/Major blocks); `README.md` (4 Agents rows; specialist triggers paragraph); `site/test/{content,contracts,wiring}.test.mjs`.
- **Test approach:** contracts — each file's front matter `tools`/`model`, `## Limits` (no edit/approve/merge, no out-of-area findings, AC-21 sentence), output contract + `AREA: <area>`, each brief names only its own checklist (NFR-1), `wc -l` ≤ 150; `sdlc-review` says an empty set dispatches no specialist (NFR-2), specialists run in parallel after quality `pass`, mandatory removal refused, blocking rule; `content.test` agent count 6 → 10 with a card and page each; templates guard passes for the 4 checklists.
- **Notes:** security has `WebFetch` for advisory lookups; others Read/Grep/Glob/Bash (design Agents table). Specialists use the default icon (no new drawing). Keep agent prose distinct from README text (`duplicates.test`).

### T-9: Guardrails — CI green at G4 and sign-off, branch protection at setup
- **Goal:** G4 is offered only after `gh pr checks` is green (or the user accepts a "no CI checks ran" warning), the verifier reports a `## CI` section, and setup warns about missing branch protection or CODEOWNERS without changing anything.
- **ACs:** AC-35, AC-36, AC-37, AC-25 (CI row in the G4 table)
- **Size:** M
- **Depends on:** T-7 (the G4 section it extends)
- **Likely files:** `skills/sdlc-review/SKILL.md` (G4: run `gh pr checks <n>`; fail → fix loop with names and log links, counts a round; pending → wait and re-check; none → warning), `agents/sdlc-verifier.md`, `skills/sdlc-signoff/SKILL.md`, `templates/signoff.md` (`## CI`: per-PR check state at merge + default-branch run for the merge commit; any failure → `not-ready`), `skills/sdlc/SKILL.md` (Setup: read-only `gh api .../branches/{branch}/protection`, CODEOWNERS in 3 locations, 403/404 → "could not check branch protection", never stops, never writes), `site/test/contracts.test.mjs`.
- **Test approach:** contracts — `gh pr checks` in the G4 section with the 3 outcomes and "never says CI passed without that output"; `## CI` in verifier and `signoff` template with `not-ready` rule; Setup names the 3 checks, the 403/404 line and "never changes repo settings"; `signoff` passes the guard with the new `## CI` declaration. Manual (G5): setup on a repo without protection.
- **Notes:** may run ∥ T-8 and T-10, but all three touch `sdlc-review` G4 — rebase, don't merge blind. Add `## CI` to the `signoff` declaration (design table).

### T-10: Tech writer, `sdlc-docs` skill and Documentation impact
- **Goal:** every PR body states its documentation impact, the quality reviewer enforces it, and the Feature track's docs step dispatches `sdlc-tech-writer` when a merged PR says `needed:` or design lists user-doc changes.
- **ACs:** AC-31, AC-32 (implementer, tech writer and quality-reviewer rules), AC-33, AC-34, AC-25 (Documentation impact on the G4 summary); NFR-1
- **Size:** M
- **Depends on:** T-7 (quality reviewer), T-2 (`pr-body`)
- **Likely files:** `agents/sdlc-tech-writer.md`, `skills/sdlc-docs/SKILL.md`, `templates/docs-impact.md`, `agents/sdlc-implementer.md` (fill `pr-body`), `agents/sdlc-quality-reviewer.md` + `templates/quality-review-checklist.md` (Major on missing/empty/false `none`), `agents/sdlc-verifier.md` + `templates/signoff.md` (every `needed:` resolved), `skills/sdlc/SKILL.md` (docs step after the last ticket, before release; else record "no user-doc changes" on the epic), `config/sdlc.json` `models`, `config/tracks.json` (clear `planned` on UC2 `docs`), `README.md` (Agents row, Skills row, `## Documentation` table: `Kind | Where | Written by`, 4 rows), `site/test/{content,contracts,wiring,tracks}.test.mjs`.
- **Test approach:** contracts — tech writer front matter, `## Limits` (user/product docs only; never code, tests, CI, `docs/sdlc/`, `docs/adr/`; AC-21 sentence), output contract `RESULT`/`FILES`/`SUMMARY`, `wc -l` ≤ 150; `pr-body` has exactly the 3 allowed forms; quality checklist has the Major rule; verifier checks `needed:` items; tracks — UC2 `docs` step has `agents: [sdlc-tech-writer]`; `content.test` — agent count 10 → 11 (if T-8 merged first; otherwise 6 → 7, then T-8 makes 11), `## Documentation` table parsed.
- **Notes:** the scribe keeps only mechanical work. The tech writer's PR goes through the full core loop and G4, playing the implementer's role.

### T-11: Enhancement track — ACs on the ticket and design only when ADR-worthy
- **Goal:** a confirmed Enhancement run gets numbered ACs posted on the epic (no spec, no plan, no G1/G3), runs design only when an `adr-worthy` question is `yes`, and a contract breach sends it to G0 or back to design.
- **ACs:** AC-52, AC-53, AC-56, AC-51 (`ticket-acs` and `design-check` steps built)
- **Size:** M
- **Depends on:** T-6 (G0, `## Reclassify`), T-7 (spec reviewer `reclassify`)
- **Likely files:** `templates/ticket-acs.md` (AC table, guarded), `config/tracks.json` (`conditions.adr-worthy` with 4 question ids; `enhancement.contract` text; clear `planned` on UC3 `ticket-acs` and `design-check`), `skills/sdlc/SKILL.md` (UC3 section: architect writes ACs, scribe `comment-epic`, PR body copies the table and says `Part of #<epic>`), `skills/sdlc-design/SKILL.md` (answer the condition; skip comment `Design: skipped — not ADR-worthy` with the 4 answers), `skills/sdlc-triage/SKILL.md` (`## Reclassify`: keep `enhancement` → `design-check` forced `yes`, G2, resume at spec review), `agents/sdlc-architect.md` (ticket-ACs phase), `site/test/{tracks,templates,contracts}.test.mjs`.
- **Test approach:** tracks — `adr-worthy` has the 4 question ids, UC3 `design-check` carries `condition: adr-worthy`, enhancement contract text matches AC-56; templates — `ticket-acs` passes the guard; contracts — UC3 section says no `spec.md`/`plan.md`, `Part of #`, skip comment text, "back to design" in `## Reclassify`. Manual (G5, AC-50 run 2).
- **Notes:** no ACs file is written (ADR 0019). All epic writes go through `comment-epic` (AC-47).

### T-12: Enhancement track — batched release and light sign-off
- **Goal:** an Enhancement run ends with an `## [Unreleased]` changelog entry and no version bump, the next `sdlc-release` folds `[Unreleased]` into the new version, and sign-off checks only the ticket's ACs.
- **ACs:** AC-54, AC-55, AC-51 (all UC3 steps built; no G1/G3)
- **Size:** M
- **Depends on:** T-11, T-9 (`## CI` in `signoff`), T-10 (UC3 `docs` step)
- **Likely files:** `CHANGELOG.md` (empty `## [Unreleased]` heading), `skills/sdlc-release/SKILL.md` (move every `[Unreleased]` entry, keep the empty heading, add the README bullet in this plugin), `skills/sdlc/SKILL.md` (UC3 `batched-release` posts `Release: batched with the next release`), `agents/sdlc-verifier.md`, `skills/sdlc-signoff/SKILL.md`, `templates/signoff.md` (`SCOPE: ticket-acs`: full-run sections `n/a — light sign-off`), `skills/sdlc/references/briefs.md` (`SCOPE`), `config/tracks.json` (clear `planned` on UC3 `batched-release` and `light-signoff`), `site/test/{tracks,contracts}.test.mjs`.
- **Test approach:** tracks — UC3 step ids, kinds, condition and gates equal AC-51's list, no step has `G1` or `G3`, no UC3 step is `planned`; contracts — `Unreleased` and `CHANGELOG.md` in UC3 and `sdlc-release`, `SCOPE` in `briefs.md`, verifier and `signoff` describe `ticket-acs` and the `n/a` rule; `signoff` passes the guard.
- **Notes:** no state field is added for batching (AC-54). CI is still enforced per PR at G4 (T-9).

### T-13: `/use-cases/` page from tracks.json — sections, badges and links
- **Goal:** the site builds `/use-cases/` from `config/tracks.json` with one section per track (heading, types, description, badge, step list), linked only from `/pipeline/` and `/`, and fails the build on a missing or invalid file.
- **ACs:** AC-41, AC-43, AC-44 (sections), AC-45 (links, nav 6, size ≤ 250 KB, not in `key-pages.json`, every-page suites); NFR-6
- **Size:** L
- **Depends on:** T-1, external #50 (#34 T-13) merged
- **Likely files:** `site/_plugins/sdlc_sources.rb` (read `tracks.json`, validate via `Open3.capture2e("node", script, "validate", "--tracks", path)`, build `site.data.use_cases`), `site/use-cases.md`, `site/_layouts/use-cases.html`, `site/_data/copy.yml`, `site/assets/css/site.css` (badge, planned style), `site/pipeline.html`, `site/index.md`, `site/test/{use-cases,sources-failure,sync,copy}.test.mjs`.
- **Test approach:** `use-cases.test` — section count = track count, UC order, `<h2>` `UC<n> <name>`, badge text = `status`/`plannedRun`, `<ol class="steps">` labels, size ≤ 250 KB, nav has 6 links, inbound links only from `/pipeline/` and `/`, `key-pages.json` unchanged; `sources-failure` — removed and schema-invalid `tracks.json` each fail naming the file; `sync` — a probe track and a status change appear after a temp rebuild; existing a11y/contrast/tokens/fonts/mobile/nojs/network/scripts/motion/LHCI/lychee iterate the page unchanged.
- **Notes:** extend `copy.test`'s allowed list with `tracks.json` strings, as walkthrough data is today — an expectation update, not a loosening (design Build order 6). Uses #34 T-13's tokens and components; do not start before #50 merges.

### T-14: Use-case diagrams — one build-time Mermaid SVG per track
- **Goal:** each `/use-cases/` section has one accessible inline SVG generated from its `before`, loop and `after` steps, with planned steps dashed and suffixed "(planned)", plus one core-loop diagram at the top, and CI caches the renders.
- **ACs:** AC-42, AC-44 (label change shows in the SVG), AC-45 (size and no `@font-face` re-checked with SVGs); NFR-5 (cache), NFR-6
- **Size:** M
- **Depends on:** T-13
- **Likely files:** `site/_plugins/sdlc_sources.rb` (Mermaid source per track, ids `s<index>`, label escaping, unique `--svgId`, ADR 0008 slimming), `site/_layouts/use-cases.html` (`<figure>`, `role="img"`, `aria-label="UC<n> <name> flow"`, caption link to `#core-loop`), `site/assets/css/site.css` (dashed planned class), `.github/workflows/site.yml` (SHA-pinned `actions/cache` for `site/.jekyll-cache/sdlc-mermaid`, key per design), `site/test/{use-cases,sync}.test.mjs`.
- **Test approach:** `use-cases.test` — 1 SVG per section + the core loop, every step label ⊂ its SVG text, `(planned)` text and the planned class on planned steps, role and accessible name, the "Core loop" node, page ≤ 250 KB; `fonts.test` — no `@font-face` inside the SVGs; `sync` — a label change shows in the SVG; a11y/contrast in both themes.
- **Notes:** `securityLevel: strict` stays; the core-loop link is a caption link, not a Mermaid `click` (ADR 0018). Record the job time in the PR body against T-1's baseline.

### T-15: Release 0.4.0
- **Goal:** the plugin is versioned 0.4.0 with a README changelog entry and `CHANGELOG.md` section covering the run, and the end-of-run counts and budgets are asserted.
- **ACs:** AC-49, AC-18 (full 15-name catalogue list asserted), AC-48 (final), NFR-5 (measured), NFR-8 (final)
- **Size:** S
- **Depends on:** T-8, T-12, T-14 (and so every other ticket)
- **Likely files:** `.claude-plugin/plugin.json`, `README.md` (`0.4.0` bullet naming types and G0, tracks, layering, staged and specialist review, tech writer, guardrails, use cases page), `CHANGELOG.md` (move `[Unreleased]` into `0.4.0`, keep the empty heading), `site/test/{content,templates}.test.mjs`.
- **Test approach:** `content.test` — version matches in README and `plugin.json`, 11 agents; `templates.test` — exactly the 15 AC-18 names exist; README added lines ≤ 120 vs `v0.3.0`; `site.yml` job time vs the T-1 baseline (≤ +2 min) in the PR body.
- **Notes:** follow `sdlc-release` as changed in T-12, so this release also exercises the batched-release fold. Tagging and publishing stay with the user.

## After the tickets: G5 sign-off activity (not a ticket)
- **AC-50 dry run:** in a scratch repo with `triage.autoAccept: ["chore", "enhancement"]`, run the three cases in AC-50 (Feature with accessibility specialist; auto-accepted Enhancement; planned-track `chore: bump eslint`). Evidence links go in `signoff.md`.
- **Also manual at G5:** AC-37 setup on a repo without protection; AC-46 resume #58 once after merge; AC-7, AC-15, AC-23, AC-24, AC-29, AC-32, AC-35 behaviour observed during the dry run.

<!-- The scribe appends the ticket → issue table below after creation. -->
