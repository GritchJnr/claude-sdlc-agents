// ADR 0013: which repo files become doc pages, and where. One pure rule, written here on
// its own (no shared code with site/_plugins/sdlc_sources.rb) so the tests do not repeat
// the generator's logic. Routes mirror the repo path: docs/X.md -> /docs/X/ (no base path).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot, siteDir } from "./helpers.mjs";

// Hand-written data URLs (walkthrough data) stay on main.
export const BLOB_PREFIX = "https://github.com/GritchJnr/claude-sdlc-agents/blob/main/";
// Generated source links use the build's ref: main, or the built commit on PR builds (SITE_SOURCE_REF).
export const SOURCE_REF = process.env.SITE_SOURCE_REF || "main";
export const SOURCE_PREFIX = `https://github.com/GritchJnr/claude-sdlc-agents/blob/${SOURCE_REF}/`;
export const RUN_DOC_NAMES = ["spec", "design", "plan", "signoff"];
const ADR_FILE = /^\d{4}-[a-z0-9-]+\.md$/;

// Run names = the files in site/_data/walkthrough/.
export const runFeatures = (site = siteDir) =>
  readdirSync(join(site, "_data", "walkthrough")).filter((f) => f.endsWith(".yml")).map((f) => f.replace(/\.yml$/, "")).sort();

// [{ path, route, kind, feature }] for every rendered doc under `root` (default: this repo).
export function docRoutes(root = repoRoot, site = siteDir) {
  const out = [];
  for (const feature of runFeatures(site)) {
    for (const name of RUN_DOC_NAMES) {
      const path = `docs/sdlc/${feature}/${name}.md`;
      if (existsSync(join(root, path))) out.push({ path, route: `/docs/sdlc/${feature}/${name}/`, kind: name, feature });
    }
  }
  const adrDir = join(root, "docs", "adr");
  if (existsSync(adrDir)) {
    for (const f of readdirSync(adrDir).filter((n) => ADR_FILE.test(n)).sort()) {
      out.push({ path: `docs/adr/${f}`, route: `/docs/adr/${f.replace(/\.md$/, "")}/`, kind: "adr", feature: null });
    }
  }
  return out;
}

// The site route for a GitHub blob URL of this repo, or null when the file is not a rendered doc.
export function blobToRoute(url, root = repoRoot) {
  if (typeof url !== "string" || !url.startsWith(BLOB_PREFIX)) return null;
  const path = url.slice(BLOB_PREFIX.length);
  return docRoutes(root).find((d) => d.path === path)?.route ?? null;
}

// First "# " line outside code fences, as the page title would show it (Markdown marks dropped).
export function sourceTitle(md) {
  let fence = null;
  for (const line of md.replace(/\r\n/g, "\n").split("\n")) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (m) { if (!fence) fence = m[1]; else if (m[1][0] === fence[0] && m[1].length >= fence.length) fence = null; continue; }
    if (!fence && /^# +\S/.test(line)) return plainText(line.replace(/^# +/, "").trim());
  }
  return null;
}

// "## " to "#### " headings outside code fences, in order, as plain text.
export function sourceHeadings(md) {
  const out = [];
  let fence = null;
  for (const line of md.replace(/\r\n/g, "\n").split("\n")) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (m) { if (!fence) fence = m[1]; else if (m[1][0] === fence[0] && m[1].length >= fence.length) fence = null; continue; }
    const h = !fence && line.match(/^(#{2,4}) +(\S.*?)\s*#*\s*$/);
    if (h) out.push(plainText(h[2]));
  }
  return out;
}

// Markdown inline marks removed: links to their text, code/emphasis marks dropped.
export const plainText = (s) => s
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
  .replace(/[`*]/g, "")
  .replace(/(^|\s)_+|_+(?=\s|$)/g, "$1")
  .replace(/\s+/g, " ").trim();

export const readSource = (path, root = repoRoot) => readFileSync(join(root, path), "utf8");

// The inner HTML of the generated body (`<div class="doc-body" data-source="...">`).
export function docBody(html) {
  const start = html.indexOf('<div class="doc-body"');
  if (start < 0) return null;
  const open = html.indexOf(">", start) + 1;
  let depth = 1, i = open;
  const tag = /<(\/?)div\b[^>]*>/g;
  tag.lastIndex = open;
  let m;
  while ((m = tag.exec(html))) {
    depth += m[1] ? -1 : 1;
    i = m.index;
    if (depth === 0) return { start, open, end: i, closeEnd: tag.lastIndex, inner: html.slice(open, i) };
  }
  return null;
}

// The page with the generated body removed (what AC-21(b) must still check on a doc page).
export function withoutDocBody(html) {
  const b = docBody(html);
  return b ? html.slice(0, b.start) + html.slice(b.closeEnd) : html;
}
