#!/usr/bin/env python3
"""Write SDLC dashboard records from the orchestrator or agents (local mode).

  sdlc_log.py activate   --repo . --run RUN
  sdlc_log.py deactivate --repo .
  sdlc_log.py run   --repo . --run RUN [--title T] [--phase P] [--status S] [--gate G|none] [--epic URL] [--feature F]
  sdlc_log.py agent --repo . --run RUN --agent-run ID --agent NAME [--model M] [--phase P] [--ticket T] [--status S] [--summary TXT]
  sdlc_log.py event --repo . --run RUN [--agent-run ID] [--agent NAME] [--phase P] --type TYPE --msg TEXT [--link URL]
  sdlc_log.py sync  --repo . [--slug SLUG]

Add --sync to run/agent/event to send everything recorded so far to the online
dashboard as well. Sync prints zero or more lines:
  DBWRITE {"slug": ..., "idempotencyKey": ..., "ops": [...]}
Pass each one, unchanged, to the artifact db_write tool (one call per line, in order).
The slug comes from --slug, else <repo>/.sdlc/config.json, else the plugin's config/sdlc.json.

Never fails loudly: logging must not break the pipeline.
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sdlc_events as ev  # noqa: E402


def main():
    p = argparse.ArgumentParser()
    p.add_argument("cmd", choices=["activate", "deactivate", "run", "agent", "event", "sync"])
    p.add_argument("--repo", default=".")
    p.add_argument("--run")
    p.add_argument("--title")
    p.add_argument("--feature")
    p.add_argument("--phase")
    p.add_argument("--status")
    p.add_argument("--gate")
    p.add_argument("--epic")
    p.add_argument("--agent-run")
    p.add_argument("--agent")
    p.add_argument("--model")
    p.add_argument("--ticket")
    p.add_argument("--summary")
    p.add_argument("--type", default="step")
    p.add_argument("--msg", default="")
    p.add_argument("--link")
    p.add_argument("--sync", action="store_true")
    p.add_argument("--slug")
    p.add_argument("--tool-cap", type=int, default=20)
    a = p.parse_args()
    repo = os.path.abspath(a.repo)
    run = a.run or ev.active_run(repo)

    if a.cmd == "activate":
        ev.set_active(repo, a.run)
        ev.append(repo, "run", a.run, {"repo": os.path.basename(repo), "startedAt": ev.iso_now(),
                                       "status": "running"})
        ignore = os.path.join(repo, ".gitignore")
        try:
            existing = open(ignore, encoding="utf-8").read() if os.path.exists(ignore) else ""
            if ".sdlc/" not in existing.split():
                with open(ignore, "a", encoding="utf-8") as f:
                    f.write(("" if existing.endswith("\n") or not existing else "\n") + ".sdlc/\n")
        except OSError:
            pass
    elif a.cmd == "deactivate":
        ev.clear_active(repo)
    elif a.cmd == "sync":
        a.sync = True
    elif not run:
        return
    elif a.cmd == "run":
        gate = None if a.gate is None else ("" if a.gate.lower() == "none" else a.gate)
        ev.append(repo, "run", run, {"title": a.title, "feature": a.feature, "phase": a.phase,
                                     "status": a.status, "gate": gate, "epicUrl": a.epic})
        if a.phase or a.status or a.gate:
            msg = a.msg or " · ".join(x for x in [a.phase and "phase: " + a.phase,
                                                 a.status and "status: " + a.status,
                                                 gate and "gate: " + gate] if x)
            ev.event(repo, run, None, "orchestrator", a.phase, "gate" if gate else "phase", msg)
    elif a.cmd == "agent":
        ev.append(repo, "agent", a.agent_run, {"runId": run, "agent": a.agent, "model": a.model,
                                               "phase": a.phase, "ticket": a.ticket,
                                               "status": a.status, "summary": a.summary,
                                               "startedAt": ev.iso_now() if a.status == "running" else None})
    elif a.cmd == "event":
        ev.event(repo, run, a.agent_run, a.agent or "orchestrator", a.phase, a.type, a.msg, a.link)

    if a.sync:
        slug = a.slug or config_slug(repo)
        for batch in ev.sync_batches(repo, slug, a.tool_cap):
            print("DBWRITE " + json.dumps(batch, ensure_ascii=False))


def config_slug(repo):
    here = os.path.dirname(os.path.abspath(__file__))
    for path in (os.path.join(repo, ".sdlc", "config.json"),
                 os.path.join(os.path.dirname(here), "config", "sdlc.json")):
        try:
            slug = json.load(open(path, encoding="utf-8")).get("dashboardSlug")
            if slug:
                return slug
        except (OSError, ValueError):
            pass
    return None


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # logging must never break the caller
        print("sdlc_log: %s" % e, file=sys.stderr)
    sys.exit(0)
