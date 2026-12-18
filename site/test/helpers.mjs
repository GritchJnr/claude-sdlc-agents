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

// ---- Visible-text extraction for the copy checks (AC-21, ADR 0012) ----------
// One function for both the v0.3.0 baseline build and the new build. Parses <main>,
// drops svg, script, style and [data-js-only] elements, and returns block-level text
// segments with whitespace and Unicode quotes normalised.
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const INLINE = new Set(["a", "abbr", "b", "bdi", "cite", "code", "data", "dfn", "em", "i", "kbd", "mark", "q", "s", "samp", "small", "span", "strong", "sub", "sup", "time", "u", "var"]);
const DROP = new Set(["svg", "script", "style", "template", "noscript"]);

export const normaliseQuotes = (s) => s
  .replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D\u201F]/g, '"')
  .replace(/[\u00A0\u2009\u200A\u202F]/g, " ").replace(/\s+/g, " ").trim();

export function mainSegments(html) {
  const m = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (!m) return [];
  const src = m[1].replace(/<!--[\s\S]*?-->/g, "");
  const tag = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  const segs = [];
  let cur = "";
  const flush = () => { const t = normaliseQuotes(decode(cur)); if (t) segs.push(t); cur = ""; };
  const stack = []; // open elements: { name, drop }
  let dropDepth = 0;
  let last = 0;
  let t;
  while ((t = tag.exec(src))) {
    if (!dropDepth) cur += src.slice(last, t.index);
    last = tag.lastIndex;
    const closing = t[1] === "/";
    const name = t[2].toLowerCase();
    const attrs = t[3];
    if (VOID.has(name)) { if (!dropDepth && name === "br") flush(); continue; }
    if (closing) {
      const i = stack.map((e) => e.name).lastIndexOf(name);
      if (i === -1) continue;
      const popped = stack.splice(i);
      if (popped.some((e) => e.drop)) dropDepth = stack.filter((e) => e.drop).length;
      if (!dropDepth && !INLINE.has(name)) flush();
    } else {
      const selfClosed = /\/\s*$/.test(attrs);
      if (selfClosed) continue;
      const drop = DROP.has(name) || /(?:^|\s)data-js-only(?=[\s=]|$)/.test(attrs);
      if (!dropDepth && !INLINE.has(name)) flush();
      stack.push({ name, drop });
      if (drop) dropDepth += 1;
      if (DROP.has(name)) { // raw-text content: skip to the matching close tag
        const close = new RegExp(`</${name}\\s*>`, "ig");
        close.lastIndex = tag.lastIndex;
        const c = close.exec(src);
        if (c) { tag.lastIndex = close.lastIndex; last = close.lastIndex; stack.pop(); dropDepth -= 1; }
      }
    }
  }
  if (!dropDepth) cur += src.slice(last);
  flush();
  return segs;
}

// Sentences: split each block on ". ", "? ", "! " or ": " followed by a capital.
export const sentencesOf = (segs) => segs.flatMap((s) => s.split(/(?<=[.?!:])\s+(?=[A-Z])/)).map((s) => s.trim()).filter(Boolean);

// Whole-page comparable text (blocks joined by one space).
export const pageText = (segs) => segs.join(" ");

// AC-21(a): baseline sentences that are not a substring of the mapped new text.
export const missingSentences = (baselineSegs, newText) =>
  [...new Set(sentencesOf(baselineSegs))].filter((s) => !newText.includes(s));

// AC-21(b): text left in a new page after removing every allowed string. Only
// alphanumeric leftovers count; stray punctuation between removed strings does not.
export function leftoverText(newSegs, allowed) {
  const strings = [...new Set(allowed.map(normaliseQuotes).filter(Boolean))].sort((a, b) => b.length - a.length);
  let text = ` ${pageText(newSegs)} `;
  for (const s of strings) text = text.split(s).join(" | ");
  return text.split("|").map((p) => p.trim()).filter((p) => /[a-z0-9]/i.test(p));
}
