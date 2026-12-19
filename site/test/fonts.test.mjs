import { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { listPages, read, startServer, outDir, baseUrl, siteDir } from "./helpers.mjs";
import { forEachEngine, openPage, goto } from "./browser.mjs";
import { withoutDocBody } from "./doc-routes.mjs";
import { test } from "node:test";

const pages = listPages();
let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

const cssFiles = [...new Set(pages.flatMap(({ file }) =>
  [...read(file).matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => m[1])))];
const localPath = (href) => join(outDir, href.split("?")[0].replace(new RegExp(`^${baseUrl}/?`), ""));

test("AC-3: no @font-face in any built HTML or CSS", () => {
  assert.ok(cssFiles.length > 0);
  // T-15: a doc page may quote the text "@font-face" in its generated body (source text; the body cannot hold a
  // <style> element, docs.test checks that). The rest of the page, and every stylesheet, still must not.
  for (const { file } of pages) assert.doesNotMatch(withoutDocBody(read(file)), /@font-face/, file);
  for (const href of cssFiles) assert.doesNotMatch(read(localPath(href)), /@font-face/, href);
});

test("AC-3: the Mermaid SVG has no <style>, no font-family attribute and no colour literals", () => {
  const html = read(join(outDir, "pipeline", "index.html"));
  const svg = html.match(/<svg[\s\S]*?<\/svg>/g).find((s) => s.length > 2000);
  assert.ok(svg, "diagram svg found");
  assert.doesNotMatch(svg, /<style/i);
  assert.doesNotMatch(svg, /font-family/i);
  assert.doesNotMatch(svg, /@keyframes|animation/i);
  assert.doesNotMatch(svg, /\s(?:fill|stroke)="#[0-9a-fA-F]{3,8}"/);
  assert.doesNotMatch(svg, / d="[^"]*\d\.\d/, "path data is rounded");
  assert.ok(svg.length <= 60 * 1024, `svg is ${svg.length} bytes`);
});

test("ADR 0008: mermaid.json uses the classic look, base theme and the --font-sans stack", () => {
  const cfg = JSON.parse(readFileSync(join(siteDir, "mermaid.json"), "utf8"));
  const css = readFileSync(join(siteDir, "assets/css/site.css"), "utf8");
  const stack = css.match(/--font-sans:\s*([^;]+);/)[1].trim();
  assert.equal(cfg.look, "classic");
  assert.equal(cfg.theme, "base");
  assert.equal(cfg.securityLevel, "strict");
  assert.equal(cfg.htmlLabels, false);
  assert.equal(cfg.flowchart.htmlLabels, false);
  assert.equal(cfg.fontFamily, stack);
  assert.equal(cfg.themeVariables.fontFamily, stack);
  assert.equal(cfg.themeVariables.fontSize, "16px");
  assert.ok(!("handDrawnSeed" in cfg));
});

test("NFR-3: total CSS is <= 30 KB", () => {
  for (const href of cssFiles) assert.ok(statSync(localPath(href)).size <= 30 * 1024, href);
});

// NFR-3 (amended 2026-12-18, AC-30(a)): a doc page (/docs/...) may be up to 200 KB (204,800 B) in total; every
// other page stays at 100 KB (102,400 B). If a doc is over, split the doc or change the spec; never raise this.
const DOC_PREFIX = `${baseUrl}/docs/`;
const DOC_MAX = 204800, PAGE_MAX = 102400;
test("NFR-3: every page's HTML + CSS + JS + images is <= 102,400 bytes; a doc page's is <= 204,800", () => {
  assert.ok(pages.some((p) => p.route.startsWith(DOC_PREFIX)), "non-vacuous: doc pages exist");
  for (const { file, route } of pages) {
    const html = read(file);
    let total = Buffer.byteLength(html);
    const refs = [...html.matchAll(/(?:href|src)="(\/claude-sdlc-agents\/[^"#?]+\.(?:css|js|png|svg|jpg|gif|webp|ico))(?:\?v=[0-9a-f]{10})?"/g)].map((m) => m[1]);
    for (const ref of new Set(refs)) {
      const p = localPath(ref);
      if (existsSync(p)) total += statSync(p).size;
    }
    const max = route.startsWith(DOC_PREFIX) ? DOC_MAX : PAGE_MAX;
    assert.ok(total <= max, `${route} is ${total} bytes (limit ${max})`);
  }
});

forEachEngine("fonts", (t) => {
  t.test("AC-3: computed font-family of .diagram svg text equals --font-sans; no font requests on any page", async () => {
    const { context, page } = await openPage(t.browser, { theme: "dark" });
    try {
      const reqs = [];
      page.on("request", (r) => reqs.push(r));
      for (const { route } of pages) {
        await goto(page, origin + route);
        if (route === "/claude-sdlc-agents/pipeline/") {
          const r = await page.evaluate(() => {
            const sans = getComputedStyle(document.documentElement).getPropertyValue("--font-sans").trim();
            const texts = [...document.querySelectorAll(".diagram svg text")];
            const probe = document.createElement("span");
            probe.style.fontFamily = "var(--font-sans)";
            document.body.append(probe);
            const want = getComputedStyle(probe).fontFamily;
            probe.remove();
            return { sans, want, n: texts.length, bad: texts.filter((x) => getComputedStyle(x).fontFamily !== want).length };
          });
          assert.ok(r.sans.length > 0);
          assert.ok(r.n > 5);
          assert.equal(r.bad, 0, `text elements with another font-family (want ${r.want})`);
        }
      }
      const fonts = reqs.filter((r) => r.resourceType() === "font" || /\.(woff2?|ttf|otf)(\?|$)/.test(r.url()));
      assert.equal(fonts.length, 0);
    } finally { await context.close(); }
  });

  for (const theme of ["dark", "light"]) t.test(`AC-3: diagram text and shapes use the site tokens (${theme})`, async () => {
    const { context, page } = await openPage(t.browser, { theme });
    try {
      await goto(page, `${origin}/claude-sdlc-agents/pipeline/`);
      const r = await page.evaluate(() => {
        const css = (v) => { const e = document.createElement("i"); e.style.color = `var(${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
        const svg = document.querySelector(".diagram svg");
        const text = svg.querySelector("text, tspan");
        const shape = svg.querySelector(".node rect, .node polygon, .node path, .node circle");
        const anims = svg.getAnimations ? svg.getAnimations({ subtree: true }).length : 0;
        return {
          fg: css("--color-fg"), surface: css("--color-surface"),
          textFill: getComputedStyle(text).fill, shapeFill: getComputedStyle(shape).fill, anims,
        };
      });
      assert.equal(r.textFill, r.fg);
      assert.equal(r.shapeFill, r.surface);
      assert.equal(r.anims, 0);
      const anchors = await page.evaluate(() => [...document.querySelectorAll(".diagram svg .node text")].map((x) => getComputedStyle(x).textAnchor));
      assert.ok(anchors.length > 5 && anchors.every((a) => a === "middle"), "node labels are centred (Mermaid's style is gone)");
    } finally { await context.close(); }
  });
});
