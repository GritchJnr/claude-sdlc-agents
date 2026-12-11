#!/usr/bin/env python3
"""Serve the SDLC dashboard locally from <repo>/.sdlc/events.jsonl.

  python3 serve.py --repo /path/to/repo [--port 4477]

GET /                -> dashboard page
GET /feed?offset=N   -> {"offset": <new byte offset>, "records": [...]} (records after byte N)
Binds to 127.0.0.1 only.
"""
import argparse
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))


def make_handler(feed_path):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def send(self, code, body, ctype):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            u = urlparse(self.path)
            if u.path in ("/", "/index.html"):
                with open(os.path.join(HERE, "index.html"), "rb") as f:
                    return self.send(200, f.read(), "text/html; charset=utf-8")
            if u.path == "/feed":
                try:
                    offset = int(parse_qs(u.query).get("offset", ["0"])[0])
                except ValueError:
                    offset = 0
                records, new_offset = [], offset
                if os.path.exists(feed_path):
                    size = os.path.getsize(feed_path)
                    if offset > size:  # file was reset
                        offset = 0
                    with open(feed_path, "rb") as f:
                        f.seek(offset)
                        chunk = f.read(2_000_000)
                    end = chunk.rfind(b"\n") + 1  # only whole lines
                    for line in chunk[:end].splitlines():
                        try:
                            records.append(json.loads(line))
                        except ValueError:
                            pass
                    new_offset = offset + end
                body = json.dumps({"offset": new_offset, "reset": offset == 0, "records": records}).encode()
                return self.send(200, body, "application/json")
            self.send(404, b"not found", "text/plain")

    return H


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--repo", default=".")
    p.add_argument("--port", type=int, default=4477)
    a = p.parse_args()
    feed = os.path.join(os.path.abspath(a.repo), ".sdlc", "events.jsonl")
    srv = ThreadingHTTPServer(("127.0.0.1", a.port), make_handler(feed))
    print("SDLC dashboard: http://localhost:%d  (feed: %s)" % (a.port, feed), flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
