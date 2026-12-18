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
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
};

// Static server rooted at `root` (default _site). Resolves directories to index.html.
export function startServer(root = siteRoot) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let p = join(root, decodeURIComponent(url.pathname));
    if (!p.startsWith(root)) { res.writeHead(403).end(); return; }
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

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "-", ndash: "-", hellip: "..." };
const decode = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&([a-z]+);/gi, (m, n) => entities[n.toLowerCase()] ?? m);

// Reduce text to comparable prose: drop quote/list/heading markers, links to their
// text, HTML tags, emphasis and code marks, decode entities, collapse whitespace
// and case, so a re-marked-up or re-wrapped copy still matches.
export const normalise = (s) => decode(
  s.split("\n")
    .map((l) => l.replace(/^\s*(?:>\s*)+/, "").replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/^\s*#{1,6}\s+/, ""))
    .join("\n")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[*_`~]/g, ""),
).replace(/\s+/g, " ").trim().toLowerCase();

// Blank-line paragraphs of at least `min` characters after normalising.
export function longParagraphs(text, min = 80) {
  return text.split(/\n[ \t]*\n/).map(normalise).filter((p) => p.length >= min);
}

// Individual source lines of at least `min` characters after normalising.
export function longLines(text, min = 80) {
  return text.split("\n").map(normalise).filter((l) => l.length >= min);
}

// Whole paragraphs plus single lines, de-duplicated.
export const longUnits = (text, min = 80) => [...new Set([...longParagraphs(text, min), ...longLines(text, min)])];

// AC-22 / NFR-4: the only <script> tags the layout may emit, in the exact form it writes them.
// Add a page script (e.g. pipeline.js in T-11) here, in one place.
export const ALLOWED_SCRIPT_TAGS = [
  `<script src="${baseUrl}/assets/js/theme.js"></script>`,
  `<script src="${baseUrl}/assets/js/site.js" defer></script>`,
];

// Remove exactly the allowed tags; anything still containing "<script" is a live script.
export function stripAllowedScripts(html) {
  return ALLOWED_SCRIPT_TAGS.reduce((h, tag) => h.split(tag).join(""), html);
}
