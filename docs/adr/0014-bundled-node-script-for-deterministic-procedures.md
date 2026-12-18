# 0014. Run the deterministic procedures from one bundled, zero-dependency Node script

Date: 2026-12-18 · Status: Proposed · Feature: work-types-and-tracks

## Context
The spec needs triage confidence (AC-13), the config and tracks merge (AC-16, AC-17), template resolution and the heading guard (AC-19, AC-20), specialist resolution (AC-28) and state defaults (AC-46) to give the same output for the same input (NFR-4), and to be tested in CI. Until now the plugin has been Markdown and JSON only. An orchestrator that follows prose rules cannot be tested and can drift between runs. The orchestrator runs in Claude Code and online. In both it can use Bash and knows `PLUGIN_ROOT`, and the plugin is installed without an `npm install` step. The site's CI already runs Node 22 tests under `node --test`.

## Decision
We will add `scripts/sdlc.mjs`, an ES module with no dependencies outside `node:` built-ins. It runs on Node 18 or later. It exposes the procedures as pure exported functions and as CLI commands (`validate`, `resolve`, `triage`, `templates`, `guard`, `specialists`, `state`), which take JSON files in and give JSON on stdout. The exit code is 0, 1 (rule failure) or 2 (usage). The orchestrator calls `node "$PLUGIN_ROOT/scripts/sdlc.mjs" <cmd> --plugin "$PLUGIN_ROOT" --repo "$REPO" [--input <file>]` the same way in both environments. `site/test/procedures.test.mjs` imports the functions and runs every fixture twice. The site generator runs `validate` to check `tracks.json` before it builds `/use-cases/`. If Node is missing or older than 18, setup stops with "Node.js 18+ is needed for sdlc's deterministic checks" (decided 2026-12-18). There is no prose fallback.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Bundled Node script** (chosen) | One implementation for the orchestrator, the tests and the site. Testable. No install step. Works in both environments | Adds a Node 18+ requirement to the plugin. A hand-written JSON Schema subset and glob matcher (about 150 lines) to own |
| Prose rules in `sdlc-triage` | Nothing new to run | Not testable, so NFR-4 cannot be shown. The model may apply the rules differently from run to run |
| Script with npm deps (ajv, minimatch) | Full JSON Schema and globs | Needs `npm install` in the plugin cache, which plugins do not do. Supply-chain surface |
| Ruby script | The site generator could call it in-process | Ruby is not guaranteed in Claude Code or online. The tests are Node |
| MCP server or hook | Structured tool calls | Much more to build and configure. Hooks do not fit request/response decisions |

## Consequences
- README `## Requirements` gains "Node.js 18 or later". `site.yml` gains `scripts/**` in its paths.
- The model still supplies `modelType` and `facts` (new dependency, migration, auth, public interface). The script turns those facts and the signals into the decision. So "confidence" is rules over recorded inputs, which the epic comment shows.
- The script must stay free of clocks, randomness and environment reads, so the fixtures are repeatable. A test checks that it imports only `node:` modules.
- Run 2's ADR checks (`adr-check`) can add commands to the same script.
