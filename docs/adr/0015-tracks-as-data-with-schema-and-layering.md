# 0015. Describe types, the core loop, triage rules, conditions and tracks in `config/tracks.json`, with a schema, semantic checks and by-id layering

Date: 2026-12-18 · Status: Proposed · Feature: work-types-and-tracks

## Context
The orchestrator, the wiring test and the `/use-cases/` page must read one truth (US-1, AC-41, AC-44). The Enhancement track has a step that runs only when a condition holds (AC-53). Repos must tailor tracks without forking (AC-17), but must not unlock planned tracks, drop the loop, or weaken the hotfix security review (AC-17, AC-27). #58 may extend the config later. The script in ADR 0014 cannot use npm packages.

## Decision
- **The file.** `config/tracks.json` holds `types`, `loop`, `triage`, `conditions` and `tracks`. `config/tracks.schema.json` (draft 2020-12, `additionalProperties: false` throughout) defines the structure.
- **Conditions.** A conditional step names `condition: <id>`, and `conditions.<id>.questions[]` holds the yes/no questions. Run 1 has one condition, `adr-worthy`.
- **Semantic checks.** Rules a schema cannot express live in `validateTracks`: unique and contiguous track ids, condition references, type coverage, no loop agent outside the loop.
- **Validators.** The script validates with a hand-written subset of JSON Schema: `type`, `required`, `properties`, `additionalProperties`, `propertyNames`, `enum`, `const`, `pattern`, `items`, `minItems`, `uniqueItems`, `$ref`/`$defs`, `if`/`then`. A test fails if a schema uses any other keyword. `ajv` (exact pin, `site/` devDependency only) validates the same fixtures as an independent cross-check.
- **Layering.** `.sdlc/tracks.json` is merged by id: `types.<id>`, `tracks[id]`, `loop` step id, `conditions.<id>`, and `triage` key by key. Arrays replace. These are hard errors that name the path: adding a type or track id, `planned` → `available`, `usesLoop: false` on a code-shipping track, and security `types`/`mandatoryFor` without `hotfix` and `security-fix`. Added 2026-12-18 (PR #90 review): a gated step's `agents`, `skill`, `kind`, `phase` and `template` are pinned and its track's `templates` must keep that template; security `paths` cannot be empty; globs allow at most 3 `*` per segment and matched paths at most 4096 characters.
- **Config.** `config/sdlc.json` gets `config/sdlc.schema.json` in the same style, deep-merged with `.sdlc/config.json`.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **JSON + schema + semantic checks** (chosen) | The site, tests and script already read JSON. Errors name paths. Editors validate through `$schema` | Two layers of rules (schema and code) |
| YAML | Easier to hand-edit | Needs a parser dependency in the script and in Ruby-free tests |
| Tracks in skill Markdown tables | Readable | Hard to validate, and conditions are hard to express |
| Ajv in the script | Full JSON Schema | Needs npm in the plugin (ADR 0014) |
| Conditions as free text in the step | Simpler | Not checkable (AC-53 wants the question ids in data) |

## Consequences
- Adding a track in runs 2 and 3 means editing one file. The page, the wiring test and the orchestrator pick it up.
- The supported-keyword test stops a schema edit from silently using a keyword the script ignores.
- `ajv` is a new dev dependency in `site/`. It is exact-pinned like ADR 0009's.
- A repo cannot add its own tracks in run 1 (decided 2026-12-18). Repo-only tracks are deferred to run 3.
