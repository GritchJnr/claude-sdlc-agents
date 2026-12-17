import { createServer } from "node:http";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname, extname, relative, sep } from "node:path";

export const siteDir = join(dirname(fileURLToPath(import.meta.url)), "..");
export const siteRoot = join(siteDir, "_site");
export const baseUrl = "/claude-sdlc-agents";
export const outDir = join(siteRoot, "claude-sdlc-agents");

// Every built HTML page: [{ file, route }] where route is the URL path.
export function listPages() {
  const pages = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith(".html")) {
        const route = "/" + relative(siteRoot, p).split(sep).join("/");
        pages.push({ file: p, route: route.replace(/index\.html$/, "") });
      }
    }
  };
  if (!existsSync(outDir)) throw new Error(`No build output at ${outDir}; run npm run build`);
  walk(outDir);
  return pages;
}

export const read = (file) => readFileSync(file, "utf8");

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

// Static server rooted at _site. Resolves directories to index.html.
export function startServer() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = join(siteRoot, decodeURIComponent(url.pathname));
    if (!p.startsWith(siteRoot)) { res.writeHead(403).end(); return; }
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
    if (!existsSync(p)) { res.writeHead(404).end("not found"); return; }
    res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream" });
    res.end(readFileSync(p));
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () =>
      resolve({ server, origin: `http://127.0.0.1:${server.address().port}` })));
}

// Repo root (parent of site/).
export const repoRoot = join(siteDir, "..");

// Collapse whitespace and case so a re-wrapped or re-cased copy still matches.
export const normalise = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();

// Blank-line paragraphs of at least `min` characters after normalising.
export function longParagraphs(text, min = 80) {
  return text.split(/\n[ \t]*\n/).map(normalise).filter((p) => p.length >= min);
}
