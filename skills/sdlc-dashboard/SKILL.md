---
name: sdlc-dashboard
description: This skill should be used when the user asks to "open the SDLC dashboard", "show me the agents", "what are the agents doing", "/sdlc-dashboard", "the dashboard isn't showing my run", or wants to see live progress of an SDLC run. It opens the online dashboard page, starts the local dashboard in Claude Code desktop, sets the online dashboard up if it doesn't exist, and fixes a run that isn't appearing.
metadata:
  version: "0.1.1"
---

# SDLC dashboard

`PLUGIN_ROOT` is two folders above this skill's base directory. The same page, `PLUGIN_ROOT/dashboard/index.html`, runs in two modes:

- **Online** — published as an artifact page; reads `state/` and `events/` documents from its own database. Works everywhere, including Claude Code on the web.
- **Local** — served by `PLUGIN_ROOT/dashboard/serve.py` from `<repo>/.sdlc/events.jsonl`. Only useful in Claude Code on the user's own machine (a cloud workspace's localhost can't be opened).

Logging rules are in the sdlc skill's `references/logging.md`.

## Open the online dashboard

1. Read `dashboardSlug` from `<repo>/.sdlc/config.json`, else `PLUGIN_ROOT/config/sdlc.json`.
2. If set, `get_artifact` it and give the user its link in one line.
3. If not set or the artifact is gone: publish `PLUGIN_ROOT/dashboard/index.html` as a new artifact titled "SDLC Dashboard", then declare capabilities `{"db":{"rules":[{"path":"","read":"view","write":"owner"}]},"user":{}}`. Save the slug to `<repo>/.sdlc/config.json` as `{"dashboardSlug": "<slug>"}`.

## A run isn't showing

Check in this order and fix what you find:
1. `db_query` the `state` collection for the run id. If there are documents, the page has data — ask the user to refresh.
2. In Claude Code: does `<repo>/.sdlc/events.jsonl` exist and grow? If not, run `sdlc_log.py activate --repo <repo> --run <RUN>` (hooks only record while a run is active).
3. Run `python3 PLUGIN_ROOT/scripts/sdlc_log.py sync --repo <repo> --slug <slug>` and pass every `DBWRITE` line to `db_write`. This backfills everything recorded locally.
4. If nothing was recorded locally either, backfill from the epic issue: one `run` state with the current phase, status and gate, and a `phase` event per completed phase.
5. Tell the orchestrator (or note for it) to use the mode from `logging.md` for the rest of the run.

## Local dashboard (Claude Code desktop)

1. Start it in the background: `python3 PLUGIN_ROOT/dashboard/serve.py --repo <repo> --port 4477` (`python` on Windows if needed; try 4478 if the port is taken).
2. Tell the user to open `http://localhost:4477`. It polls every 1.5 s and shows every tool call, not only the synced ones.

## Clearing old data

- Local: delete or rename `<repo>/.sdlc/events.jsonl` and `<repo>/.sdlc/sync-offset`.
- Online: only when the user asks, `db_query` the run's documents in `state` and `events` and delete them with `db_write` (deletes need each document's `ifVersion`).
