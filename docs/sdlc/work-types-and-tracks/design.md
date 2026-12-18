# Design: Work types and tracks

Spec: `spec.md` (G1 approved 2026-12-18; 56 ACs, 8 NFRs) · Interview: `interview.md` · ADRs: [0014](../../adr/0014-bundled-node-script-for-deterministic-procedures.md), [0015](../../adr/0015-tracks-as-data-with-schema-and-layering.md), [0016](../../adr/0016-template-catalogue-and-required-heading-guard.md), [0017](../../adr/0017-staged-review-with-separate-agents.md), [0018](../../adr/0018-use-cases-page-from-tracks.md), [0019](../../adr/0019-enhancement-track-mechanics.md) · Epic: #62 · Run 1 of 3

## Overview
Work types, tracks, triage rules and step conditions become data in `config/tracks.json`, checked by a JSON Schema plus semantic checks. Everything that must be deterministic (config and tracks merge, triage confidence, template resolution, the heading guard, specialist resolution, state defaults) lives in one zero-dependency Node script, `scripts/sdlc.mjs`. The orchestrator runs it through Bash, and the site tests run the same code on fixtures. Templates move into one `templates/` catalogue, each with an in-file required-heading declaration. Review becomes three stages run by separate agents: spec, then quality, then the specialists in parallel. The site gains `/use-cases/`, built by the existing generator from the same `tracks.json` and drawn with the existing build-time Mermaid pipeline. A wiring test lands first, so every later PR has to wire its agent, skill or template into `tracks.json` and the README.

## Context
- **Stack:** a Claude Code plugin made of Markdown agents (`agents/*.md`, 5 today) and skills (`skills/*/SKILL.md`, the `sdlc` orchestrator plus 7 phase skills), JSON config (`config/sdlc.json`), and `.claude-plugin/plugin.json` (0.3.0). There is no runtime code today. The site is Jekyll 4 with one generator (`site/_plugins/sdlc_sources.rb`, ADR 0001), Node 22 dev tooling in `site/` (`node --test test/*.test.mjs`, mmdc 12.2.0, Playwright 1.65.2, axe-core, LHCI), and one workflow, `.github/workflows/site.yml` (ADR 0003).
- **The orchestrator** computes `PLUGIN_ROOT` as two folders above its skill's base directory. That works in Claude Code and online (plugin cache), so a bundled script is reachable as `$PLUGIN_ROOT/scripts/sdlc.mjs` in both.
- **Templates today:** `skills/{sdlc-requirements,sdlc-design,sdlc-plan,sdlc-release,sdlc-review,sdlc-signoff}/references/*.md` (7 files). The generator never reads `references/`. Only `phases-injection.test` names `references/state.md`, inside a synthetic link fixture, and `state.md` stays put.
- **Site checks this run must keep green (AC-48):** `content` (8 phase pages, gates G1–G5, 5 agent rows), `duplicates` (sources = README, agents, skill SKILL.md), `sync` (temp-copy rebuild with probe agent `sdlc-zz-probe`), `copy` (new visible text must be in `copy.yml` or listed data), `a11y`, `tokens`, `fonts`, `mobile`, `nojs`, `network`, `scripts`, `motion`, LHCI on every built page, lychee. ADR 0013 renders every `docs/adr/*.md` as a page, so this run's 6 ADRs become 6 more pages.
- **Forbidden literals:** NFR-3 and AC-25 grep `--approve`, `gh pr merge` and `--admin` under `agents/`, `skills/` and `templates/`. Today `agents/sdlc-reviewer.md` line 31 contains `--approve`. It is deleted by the split, and new files say "never approve" in words.
- **In-flight epics:** #34 (site-visual-design) has T-10 in review, then T-11 to T-15. T-12 adds agent cards and `_includes/icon.html` (a `case` on agent slugs, with a default icon). T-13 is the last visual polish. #58 (pluggable trackers) is in requirements, and at G1 it agreed to treat the `sdlc-state` block as a superset. Its docs are not in this worktree, so this design relies on the spec's record of that agreement.

## Components
| # | Component | New/changed | Responsibility |
|---|---|---|---|
| C1 | `config/tracks.json`, `config/tracks.schema.json` | New | 8 types, the core loop, `triage` signals and disqualifiers, `conditions`, and 10 tracks (ADR 0015) |
| C2 | `config/sdlc.json`, `config/sdlc.schema.json` | Changed / new | Adds `triage.autoAccept` and `specialists.<agent>`, plus models for the 7 new agents |
| C3 | `scripts/sdlc.mjs` | New | Deterministic procedures as CLI commands and ES module exports (ADR 0014) |
| C4 | `templates/*.md` (15 files) | New (moved) | One catalogue. Each file opens with an `sdlc:requires` declaration (ADR 0016) |
| C5 | `skills/sdlc-triage/SKILL.md` | New | Inputs, Classify, Confidence, Gate G0, Record, Reclassify. Also works standalone |
| C6 | `skills/sdlc/SKILL.md` | Changed | Setup: resolve, branch protection, triage. Dispatch: resolved TEMPLATES, REPO INSTRUCTIONS, TYPE/CONTRACT/SCOPE. Track-driven pipeline and the UC3 section |
| C7 | `skills/sdlc/references/briefs.md`, `state.md` | Changed | New brief fields. 3 additive state fields, the `Triage:` comment format, v0.3.0 defaults |
| C8 | `skills/sdlc-review/SKILL.md` | Changed | Staged review, the shared fix-round count, CI-green check, combined G4 table, specialist add and remove |
| C9 | `agents/sdlc-spec-reviewer.md`, `agents/sdlc-quality-reviewer.md` | New (split) | Replace `agents/sdlc-reviewer.md` (ADR 0017) |
| C10 | `agents/sdlc-{security,performance,accessibility,data}-reviewer.md` | New | One area each, with their own tools, model and checklist |
| C11 | `agents/sdlc-tech-writer.md`, `skills/sdlc-docs/SKILL.md` | New | User and product docs, and the docs step |
| C12 | `agents/sdlc-{architect,implementer,verifier,scribe}.md` | Changed | The Limits sentence (AC-21). Implementer: `pr-body` and Documentation impact. Verifier: `## CI` and `SCOPE` |
| C13 | `skills/sdlc-{requirements,design,plan,build,release,signoff}/SKILL.md` | Changed | Templates named by catalogue name. Design: the `design-check` condition. Release: move `Unreleased`. Signoff: `SCOPE` |
| C14 | `README.md` | Changed | G0 row, Setup gate, pipeline diagram, `## Skills` table, Agents table (11 rows), `## Documentation`, a types/tracks/layering section, the 0.4.0 changelog entry |
| C15 | `site/_plugins/sdlc_sources.rb` | Changed | Reads `config/tracks.json`, validates it through C3, builds one Mermaid source per track plus the core loop, renders each with a unique svg id (ADR 0018) |
| C16 | `site/use-cases.md`, `site/_layouts/use-cases.html`, `site/_data/copy.yml`, `site/assets/css/site.css`, `site/pipeline.html`, `site/index.md` | New / changed | The `/use-cases/` page, badges, dashed style for planned steps, and the two inbound links |
| C17 | `site/test/*.test.mjs`, `site/test/fixtures/sdlc/` | New / changed | `wiring`, `tracks`, `procedures`, `templates`, `contracts`, `use-cases` tests, plus count-only updates to existing tests |
| C18 | `.github/workflows/site.yml` | Changed | `paths` gains `templates/**` and `scripts/**`. A cache step for `site/.jekyll-cache/sdlc-mermaid` |
| C19 | `.claude-plugin/plugin.json`, `CHANGELOG.md` | Changed | Version 0.4.0. `## [Unreleased]` for batched releases (ADR 0019) |

## Data

### `config/tracks.json` (C1, ADR 0015)
Top-level keys: `$schema` (optional), `version` (integer, `1`), `types`, `loop`, `triage`, `conditions` and `tracks`. Any other key is rejected (`additionalProperties: false`).

| Key | Shape |
|---|---|
| `types.<id>` | `{name, description, contract, shipsCode: bool, maxSize: "S"\|"M"\|"L"}`. The id set is exactly the 8 ids in the spec's Terms (`propertyNames` enum plus `required` for all 8) |
| `loop` | An ordered `step[]`: `implement` (agent `sdlc-implementer`, skill `sdlc-build`, `phase: 4`), `spec-review` (agent `sdlc-spec-reviewer`, skill `sdlc-review`, `phase: 5`), `quality-review`, `specialists` (all 4 specialist agents), `ci-green` (kind `gate`, no gate id), `merge` (kind `gate`, `gate: "G4"`, `phase: 5`) |
| `triage.signals` | `{labelPrefix: "type:", prefixes: {"feat": "feature", "fix": "bug", "chore": "chore", "build": "chore", "ci": "chore", "refactor": "chore", "deps": "chore", "docs": "chore", "perf": "enhancement", "security": "security-fix"}, bots: {"dependabot[bot]": "chore", "renovate[bot]": "chore"}}` |
| `triage.disqualifiers` | `[{id, kind, ...}]` with kind `words` (`words[]`, case-insensitive whole-word match on the request), `fact` (`fact`: a boolean the model reports), `size` (estimated size above the type's `maxSize`) or `specialist-paths` (an estimated path matches any resolved `specialists.*.paths`). Default ids: `urgency-wording`, `security-wording`, `new-dependency`, `data-migration`, `auth-change`, `public-interface`, `size-over-limit`, `specialist-path` |
| `conditions.<id>` | `{label, questions: [{id, text}]}`. Run 1 has one entry, `adr-worthy`, with questions `new-dependency`, `new-service`, `new-data-store` and `public-interface` |
| `tracks[]` | `{id: "UC<n>", name, description, types: [], status, plannedRun?, usesLoop, templates: [], before: step[], after: step[]}`. The schema requires `plannedRun` when `status` is `planned` (`if`/`then`) |
| step | `{id, label, kind: phase\|gate\|agent\|skill\|loop, phase?: int, skill?, agents?: [], gate?: "G0".."G5", template?, condition?, planned?: bool}`, with `additionalProperties: false`. `phase` is an addition to the AC-1 list. It is the README phase-table number and is used by the AC-3 comparison. A `loop` step in `before`/`after` stands for `loop` and holds nothing else |

Each track also has a one-line `description`, required by the schema, which the use cases page shows (AC-41).

**Semantic checks** (C3 `validateTracks`; JSON Schema cannot express these): track ids are unique and contiguous `UC1`…`UC10`. Every step `condition` exists in `conditions`. Every type id in a track exists. Each type is listed by at most one track. Every `shipsCode` type is served by a `usesLoop` track (AC-4). No `before`/`after` step repeats a loop agent. Every specialist named in `loop` has a `specialists` entry in the resolved config. Errors read `<file>: <json-path>: <message>`, for example `config/tracks.json: tracks[3].before[1].condition: "adr-worthy2" is not defined in conditions`.

**Track content (AC-2, AC-3, AC-51).** The UC2 steps, in order, are:

| Part | Steps |
|---|---|
| before | `setup` (phase 0, skill `sdlc`, agents `[sdlc-scribe]`) |
| | `triage` (skill `sdlc-triage`, gate `G0`, phase 0) |
| | `requirements` (phase 1, `G1`) |
| | `design` (phase 2, `G2`), with a step `adr-compliance` "ADR compliance table (run 2)" marked `planned: true` |
| | `plan` (phase 3, `G3`) |
| loop | `loop` |
| after | `docs` (skill `sdlc-docs`, agents `[sdlc-tech-writer]`) |
| | `release` (phase 6, `G4`) |
| | `operate` (planned) |
| | `signoff` (phase 7, `G5`) |
| | `retro` (planned) |

UC3 is AC-51 exactly: `triage` (G0) → `ticket-acs` (agent `sdlc-architect`, template `ticket-acs`) → `design-check` (skill `sdlc-design`, `condition: adr-worthy`, gate `G2`) → loop → `docs` → `batched-release` (skill `sdlc-release`) → `light-signoff` (skill `sdlc-signoff`, gate `G5`). Planned tracks use the step labels from the interview's use-case table. A step whose agent or skill is not built yet (`sdlc-strategist`, `sdlc-adopt`, `sdlc-adr-reviewer`, `sdlc-investigator`, operate and retro) carries `planned: true` (AC-39).

### `config/sdlc.json` (C2)
These keys are added to today's file. Existing keys keep their meaning.

```json
"models": { "...existing": "...", "sdlc-spec-reviewer": "sonnet", "sdlc-quality-reviewer": "sonnet",
  "sdlc-security-reviewer": "sonnet", "sdlc-performance-reviewer": "sonnet",
  "sdlc-accessibility-reviewer": "sonnet", "sdlc-data-reviewer": "sonnet", "sdlc-tech-writer": "sonnet" },
"triage": { "autoAccept": [] },
"specialists": {
  "sdlc-security-reviewer": { "types": ["security-fix","hotfix"], "mandatoryFor": ["security-fix","hotfix"],
    "paths": ["**/*auth*","**/*auth*/**","**/*session*","**/*session*/**","**/*crypto*","**/*crypto*/**",
              "**/*secret*","**/*secret*/**","**/.env*",".github/workflows/**","**/Dockerfile*",
              "**/package.json","**/package-lock.json","**/yarn.lock","**/pnpm-lock.yaml","**/Gemfile","**/Gemfile.lock","**/requirements*.txt","**/poetry.lock",
              "**/go.mod","**/go.sum","**/Cargo.toml","**/Cargo.lock","**/pom.xml","**/*.csproj"] },
  "sdlc-performance-reviewer": { "types": [], "mandatoryFor": [],
    "paths": ["**/*.sql","**/*cache*","**/*cache*/**","**/*quer{y,ies}*","**/*quer{y,ies}*/**",
              "**/webpack.config.*","**/vite.config.*","**/rollup.config.*","**/esbuild.*","**/next.config.*"] },
  "sdlc-accessibility-reviewer": { "types": [], "mandatoryFor": [],
    "paths": ["**/*.{html,css,scss,jsx,tsx,vue,svelte}","**/_layouts/**","**/_includes/**","**/templates/**/*.html"] },
  "sdlc-data-reviewer": { "types": [], "mandatoryFor": [],
    "paths": ["**/*migrat*","**/*migrat*/**","**/*schema*","**/*schema*/**","**/*.sql","**/*model*",
              "**/*model*/**","**/*.prisma","**/*.entity.*","**/entities/**","**/*fixture*","**/*fixture*/**",
              "**/*seed*","**/*seed*/**"] }
}
```
**Glob semantics (amended 2026-12-18, PR #90 review).** `*` matches within one path segment and never crosses `/`. `**` as a whole segment crosses segments (`**/` matches zero or more leading folders, a trailing `/**` matches everything below). So `**/*session*` matches a file or folder *named* like `src/user_session.js`, but not `src/session/a.js`. Each concept is therefore listed in both a file form (`**/*<concept>*`) and a directory form (`**/*<concept>*/**`). The one exception is entities: `*entit*` would match `identity`, so data uses `**/*.entity.*` and `**/entities/**`. Accessibility needs no change: its extension glob matches in any folder, and `_layouts/**` and `_includes/**` are already directory forms. The `config.test` match table must include, as positives, `src/session/a.js`, `src/user_session.js`, `lib/crypto/x.js`, `src/oauth/x.js` (security), `src/cache/store.js`, `src/queries/x.js` (performance), `docs/schema/a.md`, `db/migrate/001.rb`, `app/models/user.rb` (data), and as a negative `src/identity.js` (no data match).

The schema (`config/sdlc.schema.json`, draft 2020-12) has `additionalProperties: false` at the top level and under each specialist. `triage.autoAccept` items are `enum: ["chore","enhancement"]` with `uniqueItems`. `models` is a map of string to string. #58 extends this one file if it lands second.

### Repo layer (`<repo>/.sdlc/`)
```
.sdlc/
  config.json              # deep-merged over config/sdlc.json
  tracks.json              # merged by id over config/tracks.json
  templates/spec.md        # replaces templates/spec.md (heading-guarded)
  agents/sdlc-implementer.md   # appended to that agent's brief as REPO INSTRUCTIONS
```

### Run state (C7)
Three additive keys go in the `sdlc-state` JSON: `"type": "<type id>"`, `"track": "UC<n>"` and `"specialists": {"add": [], "remove": []}`. `normaliseState` (C3) fills a block that lacks them with `feature`, `UC2` and empty lists, and never rewrites the stored block. The orchestrator writes the new keys only at the next phase boundary (AC-46). No existing key changes. Per-PR specialist removals at G4 live only in that PR's comment (AC-29), not in state.

No data stores, migrations or user data. Everything is files in git.

## Interfaces

### `scripts/sdlc.mjs` (C3, ADR 0014)
The script needs Node 18 or later and imports only `node:` built-ins. Every command takes `--plugin <PLUGIN_ROOT>`, and `--repo <REPO>` where a repo layer applies. JSON goes in through `--input <file>` (never through shell-quoted arguments) and comes out on stdout. Errors go to stderr, one line each, as `<file>: <path>: <message>`. Exit codes: `0` ok, `1` validation or rule failure, `2` usage error. The same functions are exported for the tests.

| Command | Export | Input → output | ACs |
|---|---|---|---|
| `validate [--tracks f] [--config f]` | `validateTracks`, `validateConfig` | files → `{ok, errors[]}` | AC-1, AC-12, AC-27 |
| `resolve` | `resolve(pluginRoot, repoRoot)` | → `{config, tracks, templates: {<name>: path}, repoInstructions: {<agent>: path}, warnings[], errors[]}`. Runs config merge, tracks merge, override rules, the heading guard on every override, and unknown-agent warnings | AC-16, AC-17, AC-20, AC-21, AC-27 |
| `triage --input f` | `triage(resolved, input)` | see below | AC-10 to AC-13, AC-8 |
| `templates --names a,b` | `resolveTemplates(pluginRoot, repoRoot, names)` | → `{<name>: absPath}` or exit 1 `unknown template "<name>"` | AC-19 |
| `guard --file f --as <name>` | `checkHeadings(text, requires)` | → `{ok, missing[]}` | AC-20 |
| `specialists --input f` | `resolveSpecialists(resolved, {type, changedFiles, run: {add, remove}, prRemove})` | → `{set: [{agent, reasons[]}], refused: [{agent, reason}]}` | AC-28 |
| `state --input f` | `normaliseState(block)` | → the block with v0.3.0 defaults filled in | AC-46 |

**Merge rules.** Config: objects merge key by key, and arrays and scalars in the override replace the default. Tracks: `types.<id>` and `triage` merge the same way, `tracks[]` merges by `id` (the override's fields replace the plugin's, arrays included), and `loop` and `conditions` merge by key and step id. After the merge the result must pass the AC-1 schema and the semantic checks. Override rules: no new type id, no new track id (repo-only tracks are deferred to run 3; decided 2026-12-18), no `planned` → `available`, no `usesLoop: false` on a track that serves a `shipsCode` type, and the resolved security `types` and `mandatoryFor` must contain `hotfix` and `security-fix`. Added 2026-12-18 (PR #90 review, user-approved):
1. **Gated steps are pinned.** A step that carries a `gate` cannot be removed, reordered, given `planned: true` or a new `condition`, and its `agents`, `skill`, `kind`, `phase` and `template` cannot be changed (setting a `template` where the plugin has none is a change). The track's resolved `templates` list must still contain every template a gated step names. Error: `<file>: tracks.<id>: step "<step>" carries gate <G> and its template cannot be changed by a repo`, or `... tracks.<id>.templates: must include "<name>" (used by gated step "<step>")`.
2. **Security keeps path triggers.** The resolved `specialists.sdlc-security-reviewer.paths` must not be empty. Error: `<file>: specialists.sdlc-security-reviewer.paths: must not be empty`. A repo may still replace the list with its own non-empty one.
3. **Glob limits (ReDoS guard).** `compileGlob` rejects a glob with more than 3 `*` runs in one `/`-separated segment (a whole-segment `**` does not count; `a**b` counts as one), so `validateConfig` reports `specialists.<agent>.paths[<i>]: "<glob>": more than 3 "*" in one segment`. Matching rejects a path longer than 4096 characters with exit 1: `<input>: changedFiles[<i>]: path longer than 4096 characters` (same for triage `estimatedPaths[<i>]`). The defaults use at most 2 per segment.

Each violation is an error that names the override file and its path.

**Triage input:** `{request, labels[], author, modelType, facts: {newDependency, dataMigration, authChange, publicInterface}, estimatedSize: S|M|L|XL, estimatedPaths[]}`. `modelType` and `facts` are the orchestrator's reading of the request (the "model" leg). Everything else is a recorded fact. **Output:** `{type, track, trackStatus, plannedRun, confidence: high|low, signal: {source: label|prefix|bot, value, type} | null, model, disqualifiers: [{id, evidence}], decision: ask|auto-accept, fallbackTrack, specialists: [{agent, reasons}]}`.

The rule: collect every signal (a `type:<id>` label, the conventional-commit prefix before `:` or `(scope):` at the start of the request, the bot author). If there is none, or the signals name different types, the signal is `null`. `high` only when the signal is set, `modelType` equals it, and no disqualifier hits. `auto-accept` only when the confidence is `high`, the type is in the resolved `triage.autoAccept`, and its track is `available`. `type` is the signal's type when it agrees with the model, and otherwise `modelType`. The user decides at G0. A planned track gives `fallbackTrack: "UC2"`. Proposed specialists come from the type, plus the path globs matched against `estimatedPaths`.

**Globs** are compiled by a small converter inside the script: `**`, `*`, `?` and `{a,b}`, matched on `/` paths and case-sensitive, with the semantics and limits above (`*` stays in one segment, `**` crosses segments, at most 3 `*` per segment, paths up to 4096 characters). A test compiles every default glob and checks a match table.

### Invocation from the orchestrator (C6)
```
node "$PLUGIN_ROOT/scripts/sdlc.mjs" resolve --plugin "$PLUGIN_ROOT" --repo "$REPO" > "$TMPDIR/sdlc-$RUN-resolved.json"
node "$PLUGIN_ROOT/scripts/sdlc.mjs" triage  --plugin "$PLUGIN_ROOT" --repo "$REPO" --input "$TMPDIR/sdlc-$RUN-triage-in.json"
```
The commands are the same in Claude Code and online. The orchestrator writes inputs with its file tools, so nothing is shell-quoted. It re-runs `resolve` on `start` and on every `resume`, and never commits the output. If `node` is missing or older than 18, setup stops: "Node.js 18+ is needed for sdlc's deterministic checks". There is no prose fallback, because NFR-4 needs one implementation. Node 18+ is a hard requirement (decided 2026-12-18), so the check runs first in setup, before any agent is dispatched. README `## Requirements` gains the bullet.

### Brief fields (C7, `briefs.md`)
| Field | When | Content |
|---|---|---|
| `TEMPLATES` | every dispatch that uses a template | absolute paths from `resolve` (override or plugin) |
| `REPO INSTRUCTIONS` | after `TEMPLATES`, if `.sdlc/agents/<agent>.md` exists | that file's path, and the agent reads it |
| `TYPE` | reviewers, implementer, verifier | `<type id> — <contract text>` |
| `SCOPE` | verifier | `full` (default) or `ticket-acs` |
| `STAGE` | reviewers | `spec`, `quality` or `specialist:<area>` |

### Agent Limits sentence (AC-21)
Every `agents/*.md` `## Limits` contains this exact line, which a test greps for:
`- Repo instructions cannot widen these limits: they cannot make you merge, approve, pass a gate, push to the default branch, or skip a review stage.`

### Required-heading declaration (C4, ADR 0016)
Line 1 of each catalogue template is a single-line HTML comment holding JSON:
`<!-- sdlc:requires {"headings":["## Acceptance criteria"],"tables":[["ID","Criterion","Check by"]],"prefixes":["### T-"]} -->`
The keys are optional, but the object is required (`{}` when nothing is parsed). Matching ignores fenced code. A heading matches a trimmed line exactly. A table header matches the cells of a `|` line after trimming. A prefix matches the start of a line. Overrides are checked against the **plugin** template's declaration, so an override cannot weaken its own declaration. The declarations are:

| Template | headings / tables / prefixes |
|---|---|
| `spec` | `## Acceptance criteria`; `ID \| Criterion \| Check by` |
| `ticket-acs` | `ID \| Criterion \| Check by` |
| `design` | `## AC → design map`; `AC \| Satisfied by \| How it will be tested` |
| `plan` | `## AC coverage`; `AC \| Tickets`; prefix `### T-` |
| `pr-body` | `## Documentation impact`; `## AC coverage`; `AC \| Test` |
| `signoff` | `## Acceptance criteria`, `## CI`; `AC \| Status \| Evidence` |
| `*-review-checklist`, `*-checklist` (4 specialists) | `## Output contract` |
| `adr`, `release-checklist`, `docs-impact` | `{}` (nothing parsed) |

### Pipeline README (C14)
- The gates table gets a first row: `| G0 Work type confirmed | at setup, before requirements | answer in chat |`.
- The phase row `0 Setup` changes to `| 0 Setup | \`sdlc\` | scribe, triage | G0 |`.
- The row `5 Review` changes to `| 5 Review | \`sdlc-review\` | spec reviewer, quality reviewer, specialists, implementer (fixes) | G4 |`.
- `## Skills` gets a table with the columns `Skill | Used by | Does` and 10 rows.
- `## Documentation` gets a table with the columns `Kind | Where | Written by` and 4 rows.

### Use cases page (C15, C16, ADR 0018)
The route is `/use-cases/`. `site.data.use_cases` = `{core_loop: {svg, steps[]}, tracks: [{id, name, description, types[], status, planned_run, badge, svg, steps[]}]}`. Each section is `<section id="uc<n>"><h2>UC<n> <name></h2>`, followed by the types, the description, the badge `<span class="badge">`, `<figure>` containing the SVG with `role="img"` and `aria-label="UC<n> <name> flow"`, a caption link to `#core-loop`, and an `<ol class="steps">` of the step labels as a text alternative.

## AC → design map
Test files are under `site/test/`. "contracts" means `contracts.test.mjs`, the file-contract greps and parses over agents, skills, templates and the README. "procedures" means `procedures.test.mjs`, which runs the fixtures in `site/test/fixtures/sdlc/` through the C3 exports, each twice (NFR-4).

| AC | Satisfied by | How it will be tested |
|---|---|---|
| AC-1 | C1 schema, C3 `validateTracks` | `tracks.test`: the plugin file is valid. 7 invalid fixtures each fail with their path. Ajv cross-check on the same fixtures (ADR 0015) |
| AC-2 | C1 tracks | `tracks.test`: ids, names, status and plannedRun, and step labels compared with `fixtures/sdlc/use-cases.json` (taken from the interview) |
| AC-3 | C1 UC2 `phase` steps, C14 | `tracks.test`: README phase rows equal the UC2 phase steps plus the loop's (skill, gate per phase). `planned` steps are skipped |
| AC-4 | C1 `loop`, semantic checks | `tracks.test`: loop order, `usesLoop` refs, no repeats, shipsCode coverage |
| AC-5 | C14 README | `content.test` updated: gates G0–G5 (6), still 8 phase pages |
| AC-6 | C5, C6 Setup | contracts: front matter, the 6 headings, Setup names `sdlc-triage` |
| AC-7 | C5 `## Gate G0` | contracts: each item and the 4 options. Dry run AC-50 |
| AC-8 | C3 `fallbackTrack`, C5 | procedures fixture (c). contracts: "Run on the Feature track" |
| AC-9 | C5 `## Record`, C7 `state.md` | contracts: the `Triage:` format and the 3 fields. `state.test`: the fixture parses |
| AC-10 | C1 `triage.signals`, C3 | `tracks.test`: the signal table. contracts: the skill has no prefix literal that is missing from the data |
| AC-11 | C1 `triage.disqualifiers`, C3 `triage` | `tracks.test`: the disqualifier ids and words |
| AC-12 | C2 schema, C3 `triage` | `config.test`: `["chore"]` and `["enhancement"]` valid, `["hotfix"]` invalid and named. Fixtures (b), (c) |
| AC-13 | C3 `triage` | procedures: fixtures (a)–(n) |
| AC-14 | C9 spec reviewer, C7 `TYPE` | contracts: `reclassify` in the output contract, `TYPE` in `briefs.md` |
| AC-15 | C5 `## Reclassify`, C8 | contracts. Dry run |
| AC-16 | C2, C3 `resolve` | `config.test`: the schema, the models cover every agent, and the 3 merge fixtures |
| AC-17 | C3 tracks merge and override rules (incl. rule 1, gated steps pinned) | procedures: 4 override fixtures, plus gated-step fixtures: `template` changed or added, and a track `templates` list missing a gated step's template, each exit 1 naming the path |
| AC-18 | C4 | `templates.test`: the 15 names, no `references/*-template.md` or `*-checklist.md`, and skills name templates by catalogue name |
| AC-19 | C3 `resolveTemplates` | procedures: override present, absent, unknown |
| AC-20 | C4 declarations, C3 `checkHeadings` | `templates.test`: every plugin template passes. 3 override fixtures fail with the heading named |
| AC-21 | C3 `repoInstructions`, C7, C12 Limits sentence | contracts: the exact sentence in every agent. procedures: the unknown-agent warning |
| AC-22 | C9 | contracts: files, front matter keys, headings, verdicts. `sdlc-reviewer.md` is gone |
| AC-23 | C8 | contracts: the stage order in the skill. Dry run |
| AC-24 | C8 fix loop | contracts. Dry run |
| AC-25 | C8 G4 section | contracts: the stage table fields. `--approve` count = 0 |
| AC-26 | C10 | contracts. `content.test` agent count: 5 → 10 with the reviewer-split and specialists ticket, 11 with the tech writer |
| AC-27 | C2 `specialists`, C3 override rules 2–3 | `config.test`: the schema, every glob compiles, security has both ids, the match table (file and directory forms). Fixtures that fail: drop `hotfix`; security `paths: []`; a glob with 4 `*` in one segment; a 4097-character path |
| AC-28 | C3 `resolveSpecialists` | procedures: 6 fixtures |
| AC-29 | C5 G0, C8 G4 | contracts. Dry run |
| AC-30 | C8 | contracts |
| AC-31 | C11 | contracts |
| AC-32 | C4 `pr-body`, C12 implementer, C9 quality reviewer | contracts. Dry run |
| AC-33 | C1 UC2 `docs` step, C11 skill | `tracks.test`: the step and its agents. contracts: the dispatch rule in `sdlc-docs` |
| AC-34 | C14 `## Documentation`, C12 verifier, C4 `signoff` | `content.test`: table parse. contracts |
| AC-35 | C8 G4 CI check | contracts: `gh pr checks` in G4 and the 3 outcomes. Dry run |
| AC-36 | C12 verifier, C4 `signoff` `## CI` | contracts |
| AC-37 | C6 Setup | contracts: the 3 checks, the 403/404 line, "never changes repo settings". Manual |
| AC-38 | C17 `wiring.test` | wiring: the real repo passes. The orphan probe fails |
| AC-39 | `wiring.test` | a missing agent on an available track fails, and on a planned step passes. Every template has a declaration |
| AC-40 | C14, C18 | `wiring.test`: README Agents and Skills tables vs files. `site.yml` `paths` has `templates/**` |
| AC-41 | C15, C16 | `use-cases.test`: sections, order, h2s. `sources-failure.test`: missing and invalid `tracks.json` each fail the build, naming the file |
| AC-42 | C15 Mermaid, C16 | `use-cases.test`: 1 SVG per section plus the core loop, labels ⊂ SVG text, `(planned)` text and the `planned` class, role and name |
| AC-43 | C16 badge, copy | `use-cases.test`: badge text equals the data. `a11y.test` covers the page in both themes |
| AC-44 | C15 | `sync.test` extended: a probe track and a label change show up after a temp rebuild |
| AC-45 | C16 links, C15 | existing every-page suites. `use-cases.test`: ≤ 250 KB, nav has 6 links, `key-pages.json` unchanged, inbound links only from `/pipeline/` and `/` |
| AC-46 | C3 `normaliseState`, C7 | `state.test`: the v0.3.0 fixture gets the defaults. The v0.4.0 fixture minus the 3 keys equals v0.3.0. Manual: resume #58 |
| AC-47 | all new files | contracts: forbidden-token grep over the AC-47 file set (see Security) |
| AC-48 | C17 | `site.yml` green. Test-diff review at each G4 |
| AC-49 | C14, C19 | `content.test`: the version matches in the README and `plugin.json` |
| AC-50 | everything | manual at G5, with evidence linked in `signoff.md` |
| AC-51 | C1 UC3 | `tracks.test`: UC3 ids, kinds, condition and gates, with no G1 or G3 |
| AC-52 | C4 `ticket-acs`, C6 UC3 section, C11 | contracts. `templates.test`: the guard passes |
| AC-53 | C1 `conditions.adr-worthy`, C13 `sdlc-design` | `tracks.test`: the condition has the 4 question ids. contracts: the skip comment |
| AC-54 | C6 UC3, C13 `sdlc-release`, C19 | contracts: `Unreleased` in both skills (ADR 0019) |
| AC-55 | C12 verifier, C4 `signoff`, C7 `SCOPE` | contracts |
| AC-56 | C1 `enhancement.contract`, C5 `## Reclassify` | `tracks.test`: the contract text. contracts: "back to design" |

| NFR | Satisfied by | Measure |
|---|---|---|
| NFR-1 | ADR 0017 agent shape. Each specialist's brief has 1 template | `contracts`: `wc -l` ≤ 150 for every new or split agent |
| NFR-2 | C8. An empty specialist set dispatches nothing | contracts. Dry run (Enhancement run: 2 review agents) |
| NFR-3 | No forbidden literals. Limits sentence | contracts: grep `--approve`, `gh pr merge`, `--admin` = 0 over `agents/`, `skills/`, `templates/` |
| NFR-4 | C3 is pure. No clock, randomness or environment reads in the decision functions | procedures runs every fixture twice and deep-compares |
| NFR-5 | Mermaid hash cache + CI cache step (C18) | the last ticket PR's job time vs the run-1 start baseline |
| NFR-6 | C16 figure, `<ol>` text alternative | `a11y.test`, axe, contrast |
| NFR-7 | Build order below | plan order. Wiring test in T-1 |
| NFR-8 | C14 | `contracts`: added README lines ≤ 120 (diff against `v0.3.0`) |

## Agents (C9–C12, ADR 0017)
Shape of every new agent file (≤ 150 lines):
1. Front matter: `name`, `description` (with 2 `<example>` blocks, as today), `model`, `color`, `tools`.
2. Sections: role paragraph, `## Your brief`, `## Process`, `## Severity`, `## Output contract`, `## Limits`.

The checklist lives in the catalogue template the brief names, not in the agent, so a repo can override it.

| Agent | tools | model | Checklist | Extra output |
|---|---|---|---|---|
| sdlc-spec-reviewer | Read, Grep, Glob, Bash | sonnet | `spec-review-checklist` | `AC CHECK`. Verdict also `reclassify` (+ `PROPOSED TYPE`, `EVIDENCE`) |
| sdlc-quality-reviewer | Read, Grep, Glob, Bash | sonnet | `quality-review-checklist` (includes secrets and injection hygiene and Documentation impact) | — |
| sdlc-security-reviewer | Read, Grep, Glob, Bash, WebFetch (advisory lookup) | sonnet | `security-checklist` | `AREA: security` |
| sdlc-performance-reviewer | Read, Grep, Glob, Bash | sonnet | `performance-checklist` | `AREA: performance` |
| sdlc-accessibility-reviewer | Read, Grep, Glob, Bash | sonnet | `accessibility-checklist` (WCAG 2.2 AA) | `AREA: accessibility` |
| sdlc-data-reviewer | Read, Grep, Glob, Bash | sonnet | `data-checklist` (migrations reversible, PII, indexes) | `AREA: data` |
| sdlc-tech-writer | Read, Grep, Glob, Edit, Write, Bash | sonnet | `docs-impact`, `pr-body` | `RESULT`, `FILES`, `PR`, `SUMMARY` |

- **Reviewers.** Reviewers write their report to a temp file with Bash and post it with `gh pr review <n> --comment --body-file`. The Limits say "never approve" in words, so the `--approve` literal never appears.
- **Tech writer and the loop.** The tech writer plays the implementer's role in the loop for docs PRs.
- **Site.** T-12's `_includes/icon.html` maps `sdlc-reviewer` to the magnifier. The split ticket re-points that case to the two new reviewer slugs. Specialists and the tech writer use the default icon, so no new drawing is needed; a later visual ticket can add icons.

## Security
- **Threats:** a repo override weakens the process (drops the AC table, removes the hotfix security review, relaxes agent limits), or auto-accept lets risky work skip G0.
- **Override mitigations:** the guard checks against the plugin's declarations (AC-20), the override rules are hard errors (AC-17, AC-27), repo instructions are briefed as data under a field the agent's Limits outrank (AC-21), and `mandatoryFor` cannot be removed (AC-28).
- **Auto-accept mitigations:** auto-accept needs high confidence from rules, never a self-rating. Planned tracks never auto-accept, and every outcome is recorded (AC-9, AC-12).
- **Script surface:** `scripts/sdlc.mjs` reads files, writes only stdout, spawns nothing and makes no network calls. Inputs are JSON files, not shell strings, so there is no quoting injection. Globs compile to anchored regexes with escaped literals (no ReDoS from nested quantifiers: `**` becomes `(?:.*/)?` and `*` becomes `[^/]*`). Because k `*` in one segment backtrack in O(n^k) on a failed match, the compiler caps `*` at 3 per segment and matching caps paths at 4096 characters (override rule 3).
- **Generator:** the Ruby generator runs the script with `Open3.capture2e("node", script, "validate", "--tracks", path)` as an argv array (no shell). Track labels reach Mermaid only after escaping `"`, `<`, `>`, `&`, `#` and `;`, and through ids of the form `s<index>`. `securityLevel: strict` stays.
- **AC-47 token grep scope:** `config/tracks*.json`, `config/sdlc.schema.json`, `scripts/sdlc.mjs`, `skills/sdlc-triage/`, `skills/sdlc-docs/`, `templates/`, and the 7 new agents. Tokens: `jira`, `issuetype`, `gh issue`, `gh label`, `milestones`. Existing `gh issue` use in `skills/sdlc/SKILL.md` and the scribe is unchanged and is #58's to abstract.
- **Branch protection check:** read-only `gh api repos/{owner}/{repo}/branches/{branch}/protection`, a 403 or 404 handled as "could not check", and a CODEOWNERS file test. It never writes.

## Deployment and operations
- **No deploy for the plugin.** The release is 0.4.0 through the existing marketplace. Users get it with `/plugin update`. A repo with no `.sdlc/` behaves as today plus G0.
- **CI (`site.yml`):**
  - `pull_request.paths` gains `templates/**` and `scripts/**`.
  - A new `actions/cache` step (SHA-pinned like the rest, ADR 0003) restores `site/.jekyll-cache/sdlc-mermaid`. The key is the hash of `site/mermaid.json`, `site/puppeteer.json`, `site/package-lock.json`, `config/tracks.json` and `README.md`, with restore-keys `mermaid-`.
  - The new tests run inside the existing `npm test`.
  - The NFR-6 "build touched nothing outside site/" guard still holds, because the script writes nothing.
- **Pages:** about 7 new pages: `/use-cases/` plus 6 ADR pages (ADR 0013). LHCI and lychee pick them up automatically.
- **Rollback:**
  - Revert the release PR, or pin the marketplace to 0.3.0.
  - Old epics keep working, because the state keys are additive.
  - A repo can delete `.sdlc/`.
  - The template move is `git mv`, so a revert restores the old paths.
- **Observability:** every G0, design skip, batched release and specialist removal is a comment on the epic or PR. Script errors name the file and the JSON path.

## Test strategy
| Layer | What | Where |
|---|---|---|
| Unit (pure functions) | merge, triage, templates, guard, specialists, globs, state defaults. Fixture tables, each run twice | `site/test/procedures.test.mjs`, `fixtures/sdlc/*.json` |
| Data | schemas, tracks content, config content, ajv cross-check | `tracks.test.mjs`, `config.test.mjs` |
| File contracts | agent and skill headings, output contracts, the Limits sentence, forbidden tokens, line caps, README tables | `contracts.test.mjs`, `templates.test.mjs`, `wiring.test.mjs` |
| Site build | `/use-cases/` HTML, SVGs, badges, size. Failure fixtures | `use-cases.test.mjs`, `sources-failure.test.mjs`, `sync.test.mjs` (extended) |
| Existing suites | unchanged except count updates (agents 5 → 11, gates 5 → 6, G0 row) | AC-48 |
| Manual | AC-50 dry run (3 runs in a scratch repo), AC-37 setup without protection, AC-46 resume #58 | G5 evidence in `signoff.md` |

- **Fixtures** use short synthetic text, never paragraphs copied from the README, agents or skills (`duplicates.test`).
- **Imports:** the tests import `../../scripts/sdlc.mjs` directly, plus one CLI smoke test per command (argv, exit code, stdout JSON).
- **Ajv:** `ajv` (pinned exactly, `site/` devDependency) validates the same fixtures as an independent check that the hand-written subset validator matches JSON Schema semantics (ADR 0015).

## Build order and constraints
1. **T-1 walking skeleton (NFR-7):**
   - Lands `config/tracks.json`, both schemas, `scripts/sdlc.mjs validate`, `wiring.test`, the README `## Skills` table, and the `site.yml` paths.
   - At T-1 the loop names today's `sdlc-reviewer`. The not-yet-built agents and skills (spec and quality reviewers, specialists, tech writer, `sdlc-triage`, `sdlc-docs`) are steps with `planned: true`, so AC-39 holds.
   - Each later ticket clears `planned` on the steps it builds, in the same PR, with its README rows.
   - The full AC-4 assertion turns on with the reviewer-split ticket.
2. **Template catalogue + guard** (before any new agent, so new agents brief by catalogue name).
3. **Config/tracks layering, triage script and skill, G0, state** (any order after 1–2).
4. **Reviewer split + specialists:** blocked by #34 T-12 merged. The icon case and `content.test` counts change here.
5. **Tech writer + docs step, guardrails (CI green, branch protection), UC3 Enhancement track.**
6. **`/use-cases/`:** blocked by #34 T-13 merged. It also extends `copy.test`'s allowed list with `tracks.json` strings, the same way walkthrough data is allowed today (an expectation update, not a loosening; AC-48).
7. **Release 0.4.0:** README changelog, `plugin.json`, `CHANGELOG.md`.

Each PR that adds an agent, skill or template updates `tracks.json` and the README in the same PR (wiring test).

## Decisions
| ADR | Decision |
|---|---|
| [0014](../../adr/0014-bundled-node-script-for-deterministic-procedures.md) | Deterministic procedures live in one zero-dependency Node script, `scripts/sdlc.mjs`. The orchestrator runs it through Bash. The site tests import it, and the site generator calls it to validate `tracks.json` |
| [0015](../../adr/0015-tracks-as-data-with-schema-and-layering.md) | `config/tracks.json` + draft 2020-12 schema + semantic checks. The `conditions` key covers conditional steps. Repo layering is merged by id with hard override rules. Ajv is a dev-only cross-check |
| [0016](../../adr/0016-template-catalogue-and-required-heading-guard.md) | One `templates/` catalogue moved with `git mv`. An in-file `<!-- sdlc:requires {...} -->` declaration, with overrides guarded against the plugin's declaration |
| [0017](../../adr/0017-staged-review-with-separate-agents.md) | The reviewer splits into spec and quality agents, and 4 specialists are separate agent files. Order is spec → quality → specialists in parallel, with one shared fix-round count and checklists as templates |
| [0018](../../adr/0018-use-cases-page-from-tracks.md) | The generator builds one Mermaid flowchart per track plus the core loop. It renders each through the existing mmdc pipeline with a unique `--svgId`, styles planned steps from site CSS, and caches renders in CI |
| [0019](../../adr/0019-enhancement-track-mechanics.md) | UC3 mechanics: ACs posted on the epic, `design-check` by condition, batched release via `CHANGELOG.md` `## [Unreleased]`, light sign-off `SCOPE: ticket-acs`, and a contract breach handled as reclassify or back to design |

**Decided by the user (2026-12-18).** These five choices came from the spec update. All five are accepted as designed below, and spec.md AC-52, AC-54 and AC-56 were edited to match (spec `## Changes after G1`).

| # | Choice | As designed | Refinement (decided) |
|---|---|---|---|
| 1 | Conditional steps (`conditions` / `condition`) | `conditions.<id>.questions[]` in `tracks.json`. A step carries `condition: <id>` | The answers are the architect's yes/no + reason, recorded on the epic. Only `adr-worthy` exists in run 1 |
| 2 | `ticket-acs` template | A catalogue template with the `ID \| Criterion \| Check by` table, guarded | The ACs are posted on the **epic** (the run's one ticket) with `comment-epic`, and no ACs file is written. The PR body uses `Part of #<epic>`, not `Closes`, so merging does not close the epic |
| 3 | Batched release via `## Unreleased` | The PR adds an entry under `## [Unreleased]` | In this plugin the entry goes in `CHANGELOG.md` (Keep a Changelog already), not the README. A `## Unreleased` h2 inside the README would split its `## Changelog` section. `sdlc-release` moves `[Unreleased]` into the new version and adds the README bullet |
| 4 | Light sign-off `SCOPE: ticket-acs` | The verifier checks only the ticket's ACs. Full-run sections say `n/a — light sign-off` | None |
| 5 | Enhancement contract breach | `reclassify` → G0. If the user keeps `enhancement`, the run goes back to `design-check` with that condition forced to `yes`, then resumes the loop at spec review | None |

## Alternatives considered
- **Procedures as prose rules in skill text:** rejected. They can't be tested, and NFR-4 needs one implementation (ADR 0014).
- **Ruby for the procedures:** rejected. The orchestrator environments have Node, not a guaranteed Ruby, and the tests are Node.
- **YAML tracks:** rejected. A YAML parser would be a dependency for the script, and the site already reads JSON.
- **One parameterised specialist agent:** rejected by the user in the interview (ADR 0017).
- **Templates kept in `skills/*/references/` with an index:** rejected. AC-18 wants one catalogue.
- **A central `templates/required.json` manifest:** rejected. It drifts from the files (ADR 0016).
- **Mermaid rendering in the script, not Ruby:** rejected. Site concerns stay in the generator (ADR 0001), and the script stays free of site knowledge.
- **Mermaid `click` links inside the SVG:** rejected. `securityLevel: strict` disables them, so the core-loop link is a caption link.

## Open questions
none
