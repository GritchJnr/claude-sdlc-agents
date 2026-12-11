#!/usr/bin/env python3
"""Claude Code hook: record subagent and tool activity for the SDLC dashboard.

Only records while <project>/.sdlc/active names a run. Always exits 0 and prints
nothing, so it can never block or alter a tool call.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import sdlc_events as ev  # noqa: E402

AGENT_TOOLS = {"Task", "Agent"}


def short(name):
    return (name or "").split(":")[-1] or None


def rel(path, repo):
    try:
        r = os.path.relpath(path, repo)
        return path if r.startswith("..") else r
    except ValueError:
        return path


def describe(tool, ti, repo):
    ti = ti if isinstance(ti, dict) else {}
    if tool in ("Read", "Write", "Edit", "MultiEdit", "NotebookEdit"):
        return "%s %s" % (tool, rel(ti.get("file_path") or ti.get("notebook_path") or "", repo))
    if tool == "Bash":
        return "$ " + " ".join(str(ti.get("command", "")).split())[:180]
    if tool in ("Grep", "Glob"):
        return "%s %s" % (tool, ti.get("pattern", ""))
    if tool == "WebFetch":
        return "WebFetch " + str(ti.get("url", ""))
    if tool == "WebSearch":
        return "WebSearch " + str(ti.get("query", ""))
    if tool in ("TodoWrite", "TaskCreate", "TaskUpdate"):
        return "updated task list"
    return tool


def pending_path(repo, agent_type):
    safe = re.sub(r"[^a-zA-Z0-9_-]", "_", agent_type or "unknown")
    return os.path.join(ev.sdlc_dir(repo), "pending-%s.json" % safe)


def summarise(text):
    text = text or ""
    status = "failed" if re.search(r"^(RESULT|VERDICT):\s*(failed|blocked)", text, re.M | re.I) else "done"
    m = re.search(r"^SUMMARY:\s*(.+(?:\n(?![A-Z ]{3,}:).+)*)", text, re.M)
    summary = (m.group(1) if m else text.strip()[-600:]).strip()
    return status, summary[:600]


def main():
    data = json.load(sys.stdin)
    repo = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()
    run = ev.active_run(repo)
    if not run:
        return
    name = data.get("hook_event_name")
    agent_id = data.get("agent_id")
    agent_type = short(data.get("agent_type"))
    who_run = agent_id or (run + "--orchestrator")
    who = agent_type or "orchestrator"
    tool = data.get("tool_name")
    ti = data.get("tool_input") or {}

    if name == "PreToolUse" and tool in AGENT_TOOLS:
        target = short(ti.get("subagent_type")) or "general-purpose"
        with open(pending_path(repo, target), "w", encoding="utf-8") as f:
            json.dump({"model": ti.get("model"), "description": ti.get("description")}, f)
        ev.event(repo, run, who_run, who, None, "step",
                 "dispatched %s%s: %s" % (target, " (%s)" % ti["model"] if ti.get("model") else "",
                                          ti.get("description", "")))
    elif name == "SubagentStart":
        pend = {}
        pp = pending_path(repo, agent_type)
        try:
            with open(pp, encoding="utf-8") as f:
                pend = json.load(f)
            os.remove(pp)
        except (OSError, ValueError):
            pass
        ev.append(repo, "agent", agent_id, {"runId": run, "agent": agent_type, "model": pend.get("model"),
                                            "status": "running", "startedAt": ev.iso_now(),
                                            "task": pend.get("description")})
        ev.event(repo, run, agent_id, agent_type, None, "step", "started: %s" % (pend.get("description") or agent_type))
    elif name == "SubagentStop":
        status, summary = summarise(data.get("last_assistant_message"))
        ev.append(repo, "agent", agent_id, {"runId": run, "agent": agent_type, "status": status,
                                            "summary": summary, "endedAt": ev.iso_now()})
        ev.event(repo, run, agent_id, agent_type, None, "done" if status == "done" else "fail",
                 "finished (%s)" % status)
    elif name in ("PostToolUse", "PostToolUseFailure") and tool not in AGENT_TOOLS:
        ok = name == "PostToolUse"
        msg = describe(tool, ti, repo)
        if not ok:
            msg += " — failed: " + str(data.get("error", ""))[:160]
        ev.event(repo, run, who_run, who, None, "tool", msg, ok=ok)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
