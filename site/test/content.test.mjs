import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { listPages, read, baseUrl } from "./helpers.mjs";

const pages = listPages();
const siteDir = join(dirname(fileURLToPath(import.meta.url)), "..");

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

// ---- Landing page (AC-2) ----
import { plugin, phases } from "./sources.mjs";
import { outDir } from "./helpers.mjs";

const landing = read(join(outDir, "index.html"));
const landingText = landing.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const repoUrl = "https://github.com/GritchJnr/claude-sdlc-agents";

test("AC-2: landing shows plugin name, description and version from plugin.json", () => {
  assert.ok(plugin.name && plugin.description && plugin.version);
  for (const v of [plugin.name, plugin.description, plugin.version]) {
    assert.ok(landingText.includes(v), `landing lacks "${v}"`);
  }
});

test("AC-2: landing links to the section pages and the repo", () => {
  const links = hrefs(landing);
  for (const r of ["/pipeline/", "/walkthrough/", "/quick-start/", "/phases/", "/agents/"]) {
    assert.ok(links.includes(baseUrl + r), `landing lacks link to ${r}`);
  }
  assert.ok(links.includes(repoUrl), "landing lacks repo link");
});

test("AC-2: landing has one link per README phase row", () => {
  assert.equal(phases.length, 8);
  const links = hrefs(landing);
  for (const p of phases) {
    assert.ok(links.includes(`${baseUrl}/phases/${p.slug}/`), `landing lacks link to phase ${p.slug}`);
  }
});

test("data shape: gates yield G1-G5; requirements and mermaid are non-empty", () => {
  // Loads the real generator module against a stub site and dumps its data.
  const script = `
    require "json"; require "ostruct"
    module Jekyll; module Errors; class FatalException < StandardError; end; end
      class Generator; def self.safe(*); end; def self.priority(*); end; end; end
    require "./_plugins/sdlc_sources"
    site = Struct.new(:config, :source).new({ "sdlc_sources" => { "root" => ".." } }, Dir.pwd)
    puts JSON.generate(SdlcSources.load(site))`;
  const r = spawnSync("bundle", ["exec", "ruby", "-e", script], { cwd: siteDir, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const d = JSON.parse(r.stdout);
  assert.deepEqual(d.readme.gates.map((g) => g.id), ["G1", "G2", "G3", "G4", "G5"]);
  assert.ok(d.readme.requirements.length > 0);
  assert.ok(d.readme.mermaid.trim().length > 0);
});
