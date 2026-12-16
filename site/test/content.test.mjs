import { test } from "node:test";
import assert from "node:assert/strict";
import { listPages, read, baseUrl } from "./helpers.mjs";

const pages = listPages();

const navRoutes = ["/", "/pipeline/", "/phases/", "/agents/", "/walkthrough/", "/quick-start/"]
  .map((r) => baseUrl + r);

const navBlocks = (html) => [...html.matchAll(/<nav[\s\S]*?<\/nav>/gi)].map((m) => m[0]);
const hrefs = (html) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);

test("at least one page was built", () => {
  assert.ok(pages.length > 0);
});

test("AC-3: every page has a <nav> linking the six top-level routes", () => {
  for (const { file, route } of pages) {
    const navs = navBlocks(read(file));
    assert.ok(navs.length > 0, `${route}: no <nav>`);
    const links = navs.flatMap(hrefs);
    for (const want of navRoutes) {
      assert.ok(links.includes(want), `${route}: nav lacks ${want} (has ${links.join(", ")})`);
    }
  }
});

test("AC-3: titles are non-empty, end with the site suffix and are unique", () => {
  const seen = new Map();
  for (const { file, route } of pages) {
    const m = read(file).match(/<title>([\s\S]*?)<\/title>/i);
    assert.ok(m, `${route}: no <title>`);
    const title = m[1].trim();
    assert.ok(title.length > 0, `${route}: empty title`);
    assert.ok(title.endsWith(" · sdlc"), `${route}: title "${title}" lacks " · sdlc" suffix`);
    assert.ok(!seen.has(title), `${route}: title "${title}" duplicates ${seen.get(title)}`);
    seen.set(title, route);
  }
});

test("NFR-4: no <script> elements on any page", () => {
  for (const { file, route } of pages) {
    assert.doesNotMatch(read(file), /<script[\s>]/i, `${route}: contains <script>`);
  }
});

test("NFR-4: CSP meta forbids scripts", () => {
  for (const { file, route } of pages) {
    const m = read(file).match(/<meta[^>]+http-equiv="Content-Security-Policy"[^>]*>/i);
    assert.ok(m, `${route}: no CSP meta`);
    assert.match(m[0], /script-src 'none'/, `${route}: CSP lacks script-src 'none'`);
  }
});

test("NFR-1: skip link and main landmark on every page", () => {
  for (const { file, route } of pages) {
    const html = read(file);
    assert.match(html, /<a[^>]+href="#main"/i, `${route}: no skip link`);
    assert.match(html, /<main[^>]+id="main"/i, `${route}: no <main id="main">`);
  }
});
