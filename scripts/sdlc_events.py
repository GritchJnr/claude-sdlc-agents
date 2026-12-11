"""Shared helpers for SDLC dashboard records.

Local feed: <repo>/.sdlc/events.jsonl, one record per line:
  {"kind": "run"|"agent"|"event", "id": str, "seq": unix_ms, "data": {...}}
"run" and "agent" records are merged by id in seq order (later fields win);
"event" records are appended.

Online (artifact database) uses the same records, append-only, so no write ever
needs a document version:
  state/<doc>   {"kind": "run"|"agent", "id", "seq", "data"}
  events/<id>   the event's data, flat
"""
import hashlib
import json
import os
import random
import time
from datetime import datetime, timezone

SDLC_DIR = ".sdlc"
FEED = "events.jsonl"
ACTIVE = "active"
SYNC_OFFSET = "sync-offset"
LOCK = "sync.lock"
MAX_OPS = 50


def sdlc_dir(repo):
    return os.path.join(repo, SDLC_DIR)


def now_ms():
    return int(time.time() * 1000)


def iso_now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def active_run(repo):
    try:
        with open(os.path.join(sdlc_dir(repo), ACTIVE), encoding="utf-8") as f:
            return f.read().strip() or None
    except OSError:
        return None


def set_active(repo, run):
    os.makedirs(sdlc_dir(repo), exist_ok=True)
    with open(os.path.join(sdlc_dir(repo), ACTIVE), "w", encoding="utf-8") as f:
        f.write(run)


def clear_active(repo):
    try:
        os.remove(os.path.join(sdlc_dir(repo), ACTIVE))
    except OSError:
        pass


def append(repo, kind, rec_id, data):
    os.makedirs(sdlc_dir(repo), exist_ok=True)
    data = {k: v for k, v in data.items() if v is not None}
    data.setdefault("updatedAt", iso_now())
    line = json.dumps({"kind": kind, "id": rec_id, "seq": now_ms(), "data": data}, ensure_ascii=False)
    with open(os.path.join(sdlc_dir(repo), FEED), "a", encoding="utf-8") as f:
        f.write(line + "\n")


def event(repo, run, agent_run, agent, phase, etype, message, link=None, ok=True):
    seq = now_ms()
    eid = "%s-%d-%04d" % (agent_run or run, seq, random.randint(0, 9999))
    append(repo, "event", eid, {
        "runId": run, "agentRunId": agent_run, "agent": agent, "phase": phase,
        "type": etype, "message": (message or "")[:400], "link": link,
        "ok": ok, "ts": iso_now(), "seq": seq,
    })


def _safe_id(s):
    return "".join(c if c.isalnum() or c in "-_." else "_" for c in str(s))[:300]


class _Lock:
    """Best-effort cross-process lock so two agents never sync the same lines."""

    def __init__(self, repo):
        self.path = os.path.join(sdlc_dir(repo), LOCK)
        self.f = None

    def __enter__(self):
        os.makedirs(os.path.dirname(self.path), exist_ok=True)
        self.f = open(self.path, "a+")
        try:
            import fcntl
            fcntl.flock(self.f, fcntl.LOCK_EX)
        except (ImportError, OSError):
            pass
        return self

    def __exit__(self, *a):
        try:
            self.f.close()
        except OSError:
            pass


def sync_batches(repo, slug, tool_cap=20):
    """Return db_write payloads for feed lines not yet sent online, and mark them sent.

    Keeps every run/agent/step record; keeps at most `tool_cap` tool-call events per
    agent per sync (the most recent) and adds one note for any it leaves out.
    """
    feed = os.path.join(sdlc_dir(repo), FEED)
    off_path = os.path.join(sdlc_dir(repo), SYNC_OFFSET)
    if not slug or not os.path.exists(feed):
        return []
    with _Lock(repo):
        try:
            start = int(open(off_path).read().strip() or 0)
        except (OSError, ValueError):
            start = 0
        size = os.path.getsize(feed)
        if start > size:
            start = 0
        with open(feed, "rb") as f:
            f.seek(start)
            chunk = f.read()
        end = chunk.rfind(b"\n") + 1
        records = []
        pos = start
        for raw in chunk[:end].splitlines(keepends=True):
            try:
                r = json.loads(raw)
                r["_off"] = pos
                records.append(r)
            except ValueError:
                pass
            pos += len(raw)
        with open(off_path, "w") as f:
            f.write(str(start + end))

    # Compact tool events per agent.
    tools = {}
    for r in records:
        if r.get("kind") == "event" and r["data"].get("type") == "tool":
            tools.setdefault(r["data"].get("agentRunId"), []).append(r)
    drop = set()
    notes = []
    for agent_run, lst in tools.items():
        if len(lst) > tool_cap:
            dropped = lst[:-tool_cap]
            drop.update(id(x) for x in dropped)
            d = dropped[-1]["data"]
            notes.append({"kind": "event", "id": "%s-skip-%d" % (agent_run, dropped[-1]["_off"]),
                          "seq": dropped[-1].get("seq", 0), "_off": dropped[-1]["_off"],
                          "data": dict(d, type="note", ok=True,
                                       message="%d earlier tool calls recorded locally only" % len(dropped))})
    records = sorted([r for r in records if id(r) not in drop] + notes, key=lambda r: r["_off"])

    ops = []
    for r in records:
        kind, data = r.get("kind"), r.get("data", {})
        if kind == "event":
            ops.append({"op": "set", "path": "events/" + _safe_id(r["id"]), "data": data})
        elif kind in ("run", "agent"):
            ops.append({"op": "set", "path": "state/%s-%d" % (_safe_id(data.get("runId") or r["id"])[:120], r["_off"]),
                        "data": {"kind": kind, "id": r["id"], "seq": r.get("seq") or now_ms(), "data": data}})
    out = []
    for i in range(0, len(ops), MAX_OPS):
        part = ops[i:i + MAX_OPS]
        key = hashlib.sha1(("%s:%s" % (slug, part[0]["path"] + part[-1]["path"])).encode()).hexdigest()[:40]
        out.append({"slug": slug, "idempotencyKey": "sdlc-" + key, "ops": part})
    return out
