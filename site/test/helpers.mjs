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
// Cache-busting (T-13): every first-party asset URL carries ?v=<10 hex chars>, the start of
// the file's SHA-256 (site/_plugins/asset_version.rb). Strict pattern, nothing looser.
export const VERSION = "[0-9a-f]{10}";
export const assetUrlPattern = (path) => new RegExp(`^${(baseUrl + path).replace(/[.]/g, "\\.")}\\?v=${VERSION}$`);
const tagPattern = (path, attrs = "") =>
  new RegExp(`<script src="${(baseUrl + path).replace(/[.]/g, "\\.")}\\?v=${VERSION}"${attrs}></script>`, "g");
export const ALLOWED_SCRIPT_TAGS = [
  tagPattern("/assets/js/theme.js"),
  tagPattern("/assets/js/site.js", " defer"),
  tagPattern("/assets/js/pipeline.js", " defer"),
];
// A concrete example of each allowed tag, for tests that need a literal.
export const exampleScriptTags = [
  `<script src="${baseUrl}/assets/js/theme.js?v=0123456789"></script>`,
  `<script src="${baseUrl}/assets/js/site.js?v=0123456789" defer></script>`,
  `<script src="${baseUrl}/assets/js/pipeline.js?v=0123456789" defer></script>`,
];

// Remove exactly the allowed tags; anything still containing "<script" is a live script.
export function stripAllowedScripts(html) {
  return ALLOWED_SCRIPT_TAGS.reduce((h, re) => h.replace(re, ""), html);
}

// ---- Visible-text extraction for the copy checks (AC-21, ADR 0012) ----------
// One function for both the v0.3.0 baseline build and the new build. Covers the whole
// visible and accessible page: <title>, the body (skip link, header, nav, main, footer,
// including .visually-hidden and [data-js-only] text) and the values of alt, aria-label,
// title and placeholder attributes. Drops only svg, script, style, template and noscript
// content. Returns block-level text segments, whitespace and Unicode quotes normalised.
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const INLINE = new Set(["a", "abbr", "b", "bdi", "cite", "code", "data", "dfn", "em", "i", "kbd", "mark", "q", "s", "samp", "small", "span", "strong", "sub", "sup", "time", "u", "var"]);
const DROP = new Set(["svg", "script", "style", "template", "noscript"]);

export const normaliseQuotes = (s) => s
  .replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D\u201F]/g, '"')
  .replace(/[\u00A0\u2009\u200A\u202F]/g, " ").replace(/\s+/g, " ").trim();

const ATTR_TEXT = /(?<![\w-])(alt|aria-label|title|placeholder)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

export function pageSegments(html) {
  const segs = [];
  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (title) { const t = normaliseQuotes(decode(title[1])); if (t) segs.push(t); }
  const body = html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i);
  const src = (body ? body[1] : html).replace(/<!--[\s\S]*?-->/g, "");
  segs.push(...blockSegments(src));
  const noRaw = src.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, "");
  for (const tagM of noRaw.matchAll(/<[a-zA-Z][^>"']*(?:"[^"]*"|'[^']*'|[^>"'])*>/g)) {
    for (const a of tagM[0].matchAll(ATTR_TEXT)) {
      const v = normaliseQuotes(decode(a[2] ?? a[3] ?? ""));
      if (v) segs.push(v);
    }
  }
  return segs;
}

function blockSegments(src) {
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
      const drop = DROP.has(name);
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

// AC-21(a) with the named exceptions (BASELINE_REWORDED and BASELINE_DROPPED_LABELS, copy-page-map.mjs). Returns problem strings.
// `newText` is the text of one new page, or an array of the texts of every new page the route maps to.
// A missing sentence is excused only if it is a key of `reworded` AND its exact replacement is on the
// page that carries the rest of the baseline (the mapped page holding the most baseline sentences, the
// first on a tie), not merely on some other mapped page. A key whose old sentence is still present is a
// problem too (the exception is for a rewording, not a copy).
export function rewordedProblems(baselineSegs, newText, reworded = {}, dropped = {}) {
  const problems = [];
  const pages = Array.isArray(newText) ? newText : [newText];
  const joined = pages.join(" ");
  const sentences = new Set(sentencesOf(baselineSegs));
  const plain = [...sentences].filter((s) => !Object.hasOwn(reworded, s));
  const score = (t) => plain.filter((s) => t.includes(s)).length;
  const scores = pages.map(score);
  const best = Math.max(0, ...scores);
  // When no page holds any plain baseline sentence (best is 0) the carrier cannot be identified, so the
  // replacement may be on any mapped page (the joined text) rather than wrongly pinned to the first page.
  const ci = best > 0 ? scores.indexOf(best) : -1;
  const carrier = ci >= 0 ? pages[ci] : joined;
  const where = ci >= 0 ? `mapped page ${ci + 1} of ${pages.length}` : "any mapped page";
  for (const s of missingSentences(baselineSegs, joined)) {
    if (Object.hasOwn(dropped, s)) continue; // BASELINE_DROPPED_LABELS (ADR 0033): an exact label, nothing longer
    if (!Object.hasOwn(reworded, s)) problems.push(`missing sentence: ${s}`);
    else if (!carrier.includes(reworded[s])) problems.push(`missing sentence: ${s} (its mapped replacement is absent from ${where}, the page that should carry it)`);
  }
  for (const [old, now] of Object.entries(reworded)) {
    if (sentences.has(old) && joined.includes(old) && joined.includes(now)) problems.push(`reworded sentence still present with its replacement: ${old}`);
    else if (sentences.has(old) && joined.includes(old)) problems.push(`reworded sentence was not reworded: ${old}`);
  }
  return problems;
}

// AC-21(b): replacements of the reworded sentences the baseline had (so the new text is listed, only where it was).
export const rewordedAllowed = (baselineSegs, reworded = {}) =>
  sentencesOf(baselineSegs).filter((s) => Object.hasOwn(reworded, s)).map((s) => reworded[s]);

// AC-21(b): text left in a page after allowing only whole units. A segment passes if
// the whole segment, or every one of its sentences, is exactly an allowed string (so a
// short data value such as "plan" cannot hide words inside other prose). Segments with no
// letters or digits are ignored. Returns the offending sentences.
export function leftoverText(newSegs, allowed) {
  const ok = new Set(allowed.map(normaliseQuotes).filter(Boolean));
  const out = [];
  for (const seg of newSegs) {
    if (!/[a-z0-9]/i.test(seg) || ok.has(seg)) continue;
    for (const s of sentencesOf([seg])) if (/[a-z0-9]/i.test(s) && !ok.has(s)) out.push(s);
  }
  return out;
}

// Baseline sanity (AC-21 must never pass vacuously). `pages` is Map route -> segments.
// `zeroOk` lists routes allowed to have no text.
export function baselineProblems(pages, { required = [], zeroOk = [] } = {}) {
  const problems = [];
  if (!pages || pages.size === 0) return ["baseline has 0 pages"];
  if (![...pages.values()].some((s) => s.length > 0)) problems.push("baseline pages hold no text");
  for (const r of required) if (!pages.has(r)) problems.push(`baseline is missing ${r}`);
  for (const [r, s] of pages) if (s.length === 0 && !zeroOk.includes(r)) problems.push(`${r}: baseline page has 0 text segments (allow-list it in copy-page-map.mjs if intended)`);
  return problems;
}
export const assertBaseline = (pages, opts) => {
  const p = baselineProblems(pages, opts);
  if (p.length) throw new Error(`baseline check failed:\n${p.join("\n")}`);
};

// Fill-in of the v0.3.0 data file from head (ADR 0012). `rules` maps a top-level list name
// to the fields that may be filled where v0.3.0 had "". Lists match by position. Every
// other leaf must be identical between base and head, with one exception (T-15, AC-28): where v0.3.0 had a
// non-empty `url`, head may hold `mapUrl(old)` instead (the blob -> site route mapping of ADR 0013), and the
// baseline then takes head's value. Returns { merged, problems }.
export function fillBaselineData(base, head, rules, { mapUrl } = {}) {
  const flat = (node, path = []) => node == null ? [[path.join("."), ""]] :
    typeof node === "object" ? Object.entries(node).flatMap(([k, v]) => flat(v, [...path, k])) : [[path.join("."), String(node)]];
  const merged = JSON.parse(JSON.stringify(base));
  for (const [list, fields] of Object.entries(rules)) {
    (merged[list] ?? []).forEach((item, i) => {
      for (const f of fields) {
        const h = head[list]?.[i]?.[f];
        if (item[f] === "" && h != null && h !== "") item[f] = h;
        else if (f === "url" && mapUrl && item[f] !== "" && h != null && h !== item[f] && mapUrl(item[f]) === h) item[f] = h;
      }
    });
  }
  const m = new Map(flat(merged)), h = new Map(flat(head));
  const problems = [];
  for (const k of new Set([...m.keys(), ...h.keys()])) {
    if (m.get(k) !== h.get(k)) problems.push(`${k}: v0.3.0 has ${JSON.stringify(m.get(k))}, head has ${JSON.stringify(h.get(k))}`);
  }
  return { merged, problems };
}
