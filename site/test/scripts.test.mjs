import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { listPages, read, siteDir, siteRoot, outDir, assetUrlPattern } from "./helpers.mjs";

// AC-4 (static part), AC-25 (placement, size), NFR-2 (JS budget), NFR-4 (first-party only).
// These replace the T-1 assertions "NFR-4: no <script> elements" and "NFR-4: CSP meta forbids scripts" (AC-22, D-2).
const pages = listPages();
const JS = "/claude-sdlc-agents/assets/js/";
const head = (html) => html.match(/<head[\s>][\s\S]*?<\/head>/i)[0];
const scripts = (html) => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .map((m) => ({ attrs: m[1], body: m[2], src: (m[1].match(/\ssrc="([^"]*)"/) || [])[1] }));
const builtFile = (src) => join(siteRoot, src.split("?")[0]);
const bare = (src) => src && src.split("?")[0];

test("AC-25: the only head script is theme.js, before the stylesheet, blocking", () => {
  for (const { file, route } of pages) {
    const h = head(read(file));
    const s = scripts(h);
    assert.equal(s.length, 1, `${route}: head scripts`);
    assert.equal(bare(s[0].src), JS + "theme.js", route);
    assert.doesNotMatch(s[0].attrs, /\b(defer|async|type|module)\b/i, `${route}: theme.js must block`);
    assert.ok(h.indexOf("theme.js") < h.indexOf('rel="stylesheet"'), `${route}: theme.js after stylesheet`);
  }
});

test("AC-4: every other script is deferred; every src is first-party and exists", () => {
  for (const { file, route } of pages) {
    const html = read(file);
    const h = head(html);
    for (const s of scripts(html)) {
      assert.ok(s.src, `${route}: script without src (inline)`);
      assert.equal(s.body.trim(), "", `${route}: script has inline body`);
      assert.ok(s.src.startsWith(JS), `${route}: src ${s.src}`);
      assert.match(s.src, assetUrlPattern(s.src.split("?")[0].slice("/claude-sdlc-agents".length)), `${route}: ${s.src} is not versioned`);
      assert.ok(existsSync(builtFile(s.src)), `${route}: ${s.src} missing from build`);
      if (!h.includes(s.src)) assert.match(s.attrs, /\bdefer\b/, `${route}: ${s.src} needs defer`);
    }
    assert.ok(scripts(html).some((s) => bare(s.src) === JS + "site.js"), `${route}: site.js missing`);
  }
});

test("AC-4: 0 inline handlers, 0 javascript: URLs", () => {
  for (const { file, route } of pages) {
    const html = read(file);
    assert.doesNotMatch(html, /<[^>]+\son[a-z]+\s*=/i, `${route}: inline handler`);
    // T-15: doc pages quote the text "javascript:" in prose (the spec describes the neutralised links), so the
    // check is on URL attributes, where a javascript: URL would run. Any text outside an attribute is inert.
    assert.doesNotMatch(html, /<[^>]+\s(?:href|src|action|formaction|xlink:href|data|poster|srcset)\s*=\s*["']?\s*javascript:/i, `${route}: javascript: URL`);
  }
});

test("AC-4 / NFR-4: CSP is script-src 'self' with no unsafe-inline or unsafe-eval", () => {
  for (const { file, route } of pages) {
    const m = read(file).match(/<meta[^>]+http-equiv="Content-Security-Policy"[^>]*content="([^"]*)"/i);
    assert.ok(m, `${route}: no CSP meta`);
    const csp = m[1];
    assert.match(csp, /(^|;\s*)script-src 'self'(;|$)/, route);
    assert.doesNotMatch(csp, /unsafe-eval/, route);
    const scriptSrc = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src"));
    assert.doesNotMatch(scriptSrc, /unsafe-inline/, route);
    for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"]) {
      assert.ok(csp.includes(d), `${route}: CSP lacks ${d}`);
    }
  }
});

test("AC-25: theme.js is <= 1,024 bytes", () => {
  assert.ok(statSync(join(outDir, "assets/js/theme.js")).size <= 1024);
});

test("NFR-2: JS per page is <= 10 KB raw and <= 4 KB gzip", () => {
  for (const { file, route } of pages) {
    const files = scripts(read(file)).map((s) => readFileSync(builtFile(s.src)));
    const raw = files.reduce((n, b) => n + b.length, 0);
    const gz = files.reduce((n, b) => n + gzipSync(b).length, 0);
    assert.ok(raw <= 10240, `${route}: ${raw} B raw`);
    assert.ok(gz <= 4096, `${route}: ${gz} B gzip`);
  }
});

test("NFR-2 / AC-4: no dependencies and no vendored library in the site", () => {
  const pkg = JSON.parse(readFileSync(join(siteDir, "package.json"), "utf8"));
  assert.equal(pkg.dependencies, undefined);
  const jsDir = join(outDir, "assets/js");
  for (const f of readdirSync(jsDir)) {
    const src = readFileSync(join(jsDir, f), "utf8");
    assert.doesNotMatch(src, /^\s*(import\s|.*\brequire\()/m, `${f}: import/require`);
    assert.ok(Math.max(...src.split("\n").map((l) => l.length)) <= 120, `${f}: line > 120`);
    assert.match(src, /\/\//, `${f}: no comments`);
    assert.doesNotMatch(src, /innerHTML|eval\(|fetch\(|document\.cookie/, `${f}: banned API`);
  }
  // No built file is a copy of a node_modules file.
  const nm = join(siteDir, "node_modules");
  const hashes = new Set();
  const stack = [nm];
  while (stack.length) {
    const d = stack.pop();
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      const st = statSync(p, { throwIfNoEntry: false });
      if (!st) continue;
      if (st.isDirectory()) stack.push(p);
      else if (n.endsWith(".js") || n.endsWith(".mjs") || n.endsWith(".css")) hashes.add(createHash("sha256").update(readFileSync(p)).digest("hex"));
    }
  }
  const out = [join(outDir, "assets")];
  while (out.length) {
    const d = out.pop();
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) out.push(p);
      else assert.ok(!hashes.has(createHash("sha256").update(readFileSync(p)).digest("hex")), `${p} copies a node_modules file`);
    }
  }
});

// Added scope (T-13): cache-busting. GitHub Pages serves assets with max-age=600, so each
// first-party CSS/JS URL carries ?v=<first 10 hex of the file's SHA-256>.
test("cache-busting: every /assets/ stylesheet and script URL has a strict v= that matches the file hash, the same on every page", () => {
  const seen = new Map(); // bare path -> versioned url
  let count = 0;
  for (const { file, route } of pages) {
    const html = read(file);
    const urls = [
      ...[...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/gi)].map((m) => (m[0].match(/\bhref="([^"]*)"/) || [])[1]),
      ...scripts(html).map((s) => s.src),
    ].filter((u) => u && u.includes("/assets/"));
    assert.ok(urls.length >= 3, `${route}: expected css + theme.js + site.js, got ${urls.length}`);
    for (const u of urls) {
      count += 1;
      const bareUrl = u.split("?")[0];
      assert.match(u, assetUrlPattern(bareUrl.slice("/claude-sdlc-agents".length)), `${route}: ${u}`);
      const want = createHash("sha256").update(readFileSync(builtFile(u))).digest("hex").slice(0, 10);
      assert.equal(u.split("?v=")[1], want, `${route}: ${u} does not match the file hash`);
      assert.equal(seen.get(bareUrl) ?? u, u, `${route}: ${bareUrl} has two different versions`);
      seen.set(bareUrl, u);
    }
  }
  assert.ok(count > 0 && seen.has("/claude-sdlc-agents/assets/css/site.css"));
});
