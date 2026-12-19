import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { startServer, read, outDir, baseUrl, siteDir } from "./helpers.mjs";
import { forEachEngine, openPage, goto } from "./browser.mjs";
import { plugin, phases, phaseRows, gateIds } from "./sources.mjs";

let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

const html = read(join(outDir, "index.html"));
const css = readFileSync(join(siteDir, "assets/css/site.css"), "utf8");
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const textOf = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const builtBy = html.match(/<aside class="built-by"[^>]*>([\s\S]*?)<\/aside>/);
const copy = JSON.parse(spawnSync("ruby", ["-ryaml", "-rjson", "-e", "puts JSON.generate(YAML.safe_load(File.read(ARGV[0])))", join(siteDir, "_data/copy.yml")], { encoding: "utf8" }).stdout || "{}");

// AC-9 (HTML parse): one statement, <= 50 words, both run pages linked, text from copy.yml.
test("AC-9: the built-by statement is <= 50 words and links both run walkthrough pages", () => {
  assert.ok(builtBy, "landing has no <aside class=\"built-by\">");
  assert.ok(words(textOf(builtBy[1])) <= 50, `built-by has ${words(textOf(builtBy[1]))} words`);
  const links = [...builtBy[1].matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(links, [`${baseUrl}/walkthrough/pages-showcase/`, `${baseUrl}/walkthrough/site-visual-design/`]);
});

test("AC-9 / AC-21: the built-by text is exactly the copy.yml pieces, and has an aria label from copy.yml", () => {
  const b = copy.built_by;
  assert.ok(b && b.before && b.link_a && b.between && b.link_b && b.after && b.aria, "copy.yml built_by keys missing");
  const expected = `${b.before} ${b.link_a} ${b.between} ${b.link_b}${b.after}`.replace(/\s+/g, " ").trim();
  assert.equal(builtBy[1].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(), expected);
  assert.ok(builtBy[0].includes(`aria-label="${b.aria}"`));
});

test("AC-8 / AC-21: hero structure, with all new strings from copy.yml", () => {
  assert.ok(copy.hero?.eyebrow && copy.hero.cta_quick_start && copy.hero.cta_run, "copy.yml hero keys missing");
  const hero = html.match(/<section class="hero"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(hero, "no section.hero");
  assert.match(hero[0], /aria-labelledby="hero-title"/);
  assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
  assert.match(hero[1], new RegExp(`<p class="eyebrow"><span>${copy.hero.eyebrow}</span></p>`));
  assert.match(hero[1], /<h1 id="hero-title">Claude SDLC Agents<\/h1>/);
  assert.ok(textOf(hero[1]).includes(plugin.description));
  assert.match(hero[1], new RegExp(`class="btn btn--primary" href="${baseUrl}/quick-start/">${copy.hero.cta_quick_start}<`));
  assert.match(hero[1], new RegExp(`class="btn btn--ghost" href="${baseUrl}/walkthrough/site-visual-design/">${copy.hero.cta_run.replace("'", "(?:'|&#39;|&apos;)")}<`));
  assert.ok(hero[1].includes("hero__meta") && hero[1].includes("chip--version"));
});

test("AC-8: the pipeline glyph is decorative: aria-hidden, no text, only currentColor or token colours", () => {
  const svg = html.match(/<svg[^>]*class="pipeline-glyph"[\s\S]*?<\/svg>/);
  assert.ok(svg, "no svg.pipeline-glyph");
  assert.match(svg[0], /aria-hidden="true"/);
  assert.doesNotMatch(svg[0], /<text|<title|<desc/);
  assert.equal(textOf(svg[0].replace(/<svg[^>]*>/, "").replace(/<\/svg>/, "")), "");
  assert.doesNotMatch(svg[0], /#[0-9a-f]{3,8}\b|rgb\(/i);
  // Derived from the README tables, so a phase or gate change cannot land without the glyph changing.
  assert.equal([...svg[0].matchAll(/<circle/g)].length, phases.length, `${phases.length} nodes, one per README phase`);
  const ys = [...svg[0].matchAll(/<circle[^>]*cy="(\d+)"/g)].map((m) => Number(m[1]));
  // One diamond per gate, in the gap after the first phase that carries it.
  const wantGates = gateIds.map((g) => ys[phaseRows.findIndex((p) => p.gate.split(/[,/ ]+/).includes(g))] + 32);
  const gotGates = [...svg[0].matchAll(/<path[^>]*data-gate[^>]*d="M\d+ (\d+)l/g)].map((m) => Number(m[1]) + 9);
  assert.equal(gotGates.length, gateIds.length, `${gateIds.length} gate diamonds (${gateIds.join(", ")})`);
  assert.deepEqual(gotGates, wantGates, "gate diamonds sit after the first phase of each gate, in README order");
});

test("AC-8: no gradient text and no sticky header", () => {
  assert.doesNotMatch(css, /background-clip:\s*text|-webkit-text-fill-color|text-fill-color/);
  assert.doesNotMatch(css, /\.site-header[^{]*{[^}]*position:\s*(sticky|fixed)/);
});

// AC-8 / AC-9 (3E): geometry in the first viewport, both sizes, both themes.
forEachEngine("hero", (t) => {
  for (const theme of ["dark", "light"]) for (const [w, h] of [[390, 844], [1440, 900]]) {
    t.test(`AC-8 / AC-9: hero and built-by sit in the first viewport, no overlap (${w}x${h}, ${theme})`, async () => {
      const { context, page } = await openPage(t.browser, { theme, viewport: { width: w, height: h } });
      try {
        await goto(page, origin + "/claude-sdlc-agents/");
        await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
        const r = await page.evaluate((v) => {
          const rect = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, w: b.width, h: b.height }; };
          const sels = { h1: ".hero h1", lede: ".hero__lede", version: ".hero .chip--version", ctaA: ".hero .btn--primary", ctaB: ".hero .btn--ghost" };
          return { inner: window.innerHeight, scrollY: window.scrollY, boxes: Object.fromEntries(Object.entries(sels).map(([k, s]) => [k, rect(s)])), builtBy: rect(".built-by"), v };
        }, theme);
        assert.equal(r.scrollY, 0);
        const names = Object.keys(r.boxes);
        for (const n of names) {
          assert.ok(r.boxes[n] && r.boxes[n].h > 0, `${n} missing or empty`);
          assert.ok(r.boxes[n].bottom <= r.inner, `${n} bottom ${r.boxes[n].bottom} > innerHeight ${r.inner}`);
        }
        for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
          const a = r.boxes[names[i]], b = r.boxes[names[j]];
          const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          assert.ok(!overlap, `${names[i]} overlaps ${names[j]}`);
        }
        assert.ok(r.builtBy, "no .built-by");
        const limit = w >= 1000 ? r.inner : 1.5 * r.inner;
        assert.ok(r.builtBy.bottom <= limit, `built-by bottom ${r.builtBy.bottom} > ${limit}`);
      } finally { await context.close(); }
    });
  }

  t.test("AC-8: the glyph shows at >= 64rem and is hidden below 40rem", async () => {
    for (const [w, shown] of [[1440, true], [390, false]]) {
      const { context, page } = await openPage(t.browser, { viewport: { width: w, height: 900 } });
      try {
        await goto(page, origin + "/claude-sdlc-agents/");
        const d = await page.evaluate(() => getComputedStyle(document.querySelector(".pipeline-glyph")).display);
        assert.equal(d !== "none", shown, `${w}px: display ${d}`);
      } finally { await context.close(); }
    }
  });

  t.test("AC-8: the CTAs fade to --color-accent-hover on hover (primary fill)", async () => {
    const { context, page } = await openPage(t.browser, { theme: "dark", reducedMotion: "no-preference", viewport: { width: 1440, height: 900 } });
    try {
      await goto(page, origin + "/claude-sdlc-agents/");
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
      await page.hover(".hero .btn--primary");
      await page.waitForTimeout(400);
      const bg = await page.evaluate(() => getComputedStyle(document.querySelector(".hero .btn--primary")).backgroundColor);
      assert.equal(bg, "rgb(196, 181, 253)");
    } finally { await context.close(); }
  });
});
