import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { startServer, read, outDir, baseUrl, siteDir } from "./helpers.mjs";
import { forEachEngine, openPage, goto, axe } from "./browser.mjs";
import { phaseRows } from "./sources.mjs";

let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

const URL = "/claude-sdlc-agents/pipeline/";
const ws = (s) => s.replace(/\s+/g, " ").trim();
const css = readFileSync(join(siteDir, "assets/css/site.css"), "utf8");
const copy = JSON.parse(spawnSync("ruby", ["-ryaml", "-rjson", "-e", "puts JSON.generate(YAML.safe_load(File.read(ARGV[0])))", join(siteDir, "_data/copy.yml")], { encoding: "utf8" }).stdout || "{}");


test("AC-15, AC-21: pipeline.open_skill is a key in copy.yml, mentions a skill, and is the link text on every phase", () => {
  assert.ok(copy.pipeline?.open_skill, "copy.yml pipeline.open_skill missing");
  assert.match(copy.pipeline.open_skill, /skill/i);
  assert.equal(copy.pipeline.open_phase, undefined, "pipeline.open_phase should be gone");
  const html = read(join(outDir, "pipeline", "index.html"));
  const links = [...html.matchAll(/<a [^>]*href="[^"]*\/skills\/[^"]+\/">([^<]*)<\/a>/g)].map((m) => m[1]);
  assert.equal(links.length, phaseRows.length);
  links.forEach((l) => assert.equal(l, copy.pipeline.open_skill));
  assert.doesNotMatch(html, /href="[^"]*\/phases\//);
});

test("AC-10: the built markup is an ol[data-pipeline] with one step per README row and ids for the script", () => {
  const html = read(join(outDir, "pipeline", "index.html"));
  assert.match(html, /<ol class="pipeline" data-pipeline>/);
  for (const p of phaseRows) {
    assert.ok(html.includes(`id="ps-${p.slug}"`), `ps-${p.slug}`);
    assert.ok(html.includes(`id="pp-${p.slug}"`), `pp-${p.slug}`);
  }
  assert.ok(html.indexOf("data-pipeline") < html.indexOf('class="diagram"'), "the component comes before the Mermaid figure");
});

test("NFR-2: pipeline.js has no innerHTML and the CSS limits the two-column layout to [data-enhanced]", () => {
  const js = readFileSync(join(siteDir, "assets/js/pipeline.js"), "utf8");
  assert.doesNotMatch(js, /innerHTML|insertAdjacentHTML|outerHTML/);
  assert.match(css, /\.pipeline\[data-enhanced\]/);
  assert.match(css, /@media \(min-width: 64rem\)[\s\S]*\.pipeline\[data-enhanced\]/);
});

// The panel's visible Skill / Agents / Gate text, read from its dl.
const panelOf = (page, slug) => page.evaluate((s) => {
  const el = document.getElementById(`pp-${s}`);
  const dd = [...el.querySelectorAll("dd")].map((d) => d.textContent.replace(/\s+/g, " ").trim());
  const a = el.querySelector("a");
  return { visible: el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0, dd, href: a && a.getAttribute("href") };
}, slug);

forEachEngine("pipeline", (t) => {
  for (const theme of ["dark", "light"]) {
    t.test(`AC-10: Tab to each step, Enter or Space, then click: single open, panel equals README (${theme})`, async () => {
      const { context, page } = await openPage(t.browser, { theme });
      try {
        await goto(page, origin + URL);
        const state = () => page.evaluate(() => ({
          open: [...document.querySelectorAll("[data-pipeline] button[aria-expanded='true']")].map((b) => b.getAttribute("aria-controls")),
          total: document.querySelectorAll("[data-pipeline] button[aria-expanded]").length,
        }));
        assert.equal((await state()).total, phaseRows.length);
        assert.deepEqual((await state()).open, [`pp-${phaseRows[0].slug}`], "phase 0 is open at start");
        for (const [i, p] of phaseRows.entries()) {
          const id = `ps-${p.slug}`;
          let reached = false;
          // Playwright's WebKit does not move focus with Tab at all (not even to links), so there it focuses the button directly.
          if (t.engine === "webkit") { await page.locator(`#${id} button`).focus(); reached = true; }
          for (let k = 0; k < 40 && !reached; k++) {
            await page.keyboard.press("Tab");
            reached = await page.evaluate((x) => document.activeElement?.closest(".pipeline__title")?.id === x, id);
          }
          assert.ok(reached, `Tab never reached the step button for ${p.name}`);
          // A programmatic focus() is not :focus-visible in WebKit, so the outline is checked where Tab reached the button.
          if (t.engine !== "webkit") {
            const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
            assert.notEqual(outline, "none", `no focus outline on ${p.name}`);
          }
          await page.keyboard.press(i % 2 === 0 ? "Enter" : "Space");
          for (const how of ["keyboard", "click"]) {
            if (how === "click") await page.locator(`#${id} button`).click();
            const s = await state();
            assert.deepEqual(s.open, [`pp-${p.slug}`], `${p.name} (${how}): open set`);
            const panel = await panelOf(page, p.slug);
            assert.ok(panel.visible, `${p.name}: panel not visible`);
            assert.deepEqual(panel.dd, [p.skill, ws(p.agents), ws(p.gate)]);
            assert.equal(panel.href, `${baseUrl}/skills/${p.skill}/`);
            const hidden = await page.evaluate(() => [...document.querySelectorAll(".pipeline__panel")].filter((e) => e.hidden).length);
            assert.equal(hidden, phaseRows.length - 1);
          }
        }
      } finally { await context.close(); }
    });
  }

  t.test("AC-19: the title's nodes are moved into the button, not copied (same text, one of each)", async () => {
    const off = await openPage(t.browser, { js: false });
    const on = await openPage(t.browser);
    try {
      await goto(off.page, origin + URL);
      await goto(on.page, origin + URL);
      const read = (page) => page.evaluate(() => [...document.querySelectorAll(".pipeline__title")].map((h) => h.textContent.replace(/\s+/g, " ").trim()));
      assert.deepEqual(await read(on.page), await read(off.page));
      const counts = await on.page.evaluate(() => ({
        nums: document.querySelectorAll(".pipeline__num").length,
        buttons: document.querySelectorAll(".pipeline__title > button").length,
        direct: [...document.querySelectorAll(".pipeline__title")].filter((h) => [...h.childNodes].some((n) => n.nodeType === 1 && n.tagName !== "BUTTON")).length,
      }));
      assert.deepEqual(counts, { nums: phaseRows.length, buttons: phaseRows.length, direct: 0 });
    } finally { await on.context.close(); await off.context.close(); }
  });

  t.test("AC-10: regions are labelled by their titles, and axe finds 0 violations in both themes", async () => {
    if (t.engine !== "chromium") return;
    for (const theme of ["dark", "light"]) {
      const { context, page } = await openPage(t.browser, { theme });
      try {
        await goto(page, origin + URL);
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished)));
        const r = await page.evaluate(() => [...document.querySelectorAll(".pipeline__panel")].map((p) => [p.getAttribute("role"), p.getAttribute("aria-labelledby")]));
        r.forEach(([role, by], i) => { assert.equal(role, "region"); assert.equal(by, `ps-${phaseRows[i].slug}`); });
        await axe(page); // injects axe-core; the full run follows
        const full = await page.evaluate(() => window.axe.run(document));
        assert.deepEqual(full.violations.map((x) => ({ id: x.id, nodes: x.nodes.map((n) => n.target.join(" ")) })), [], `axe (${theme})`);
      } finally { await context.close(); }
    }
  });

  t.test("AC-11: with JS off every phase's skill, agents, gate and link are in boxes; diagram and gates table stay", async () => {
    const { context, page } = await openPage(t.browser, { js: false });
    try {
      await goto(page, origin + URL);
      for (const p of phaseRows) {
        const panel = await panelOf(page, p.slug);
        assert.ok(panel.visible, `${p.name}: panel has no box`);
        assert.deepEqual(panel.dd, [p.skill, ws(p.agents), ws(p.gate)]);
        const box = await page.evaluate((s) => { const b = document.querySelector(`#pp-${s} a`).getBoundingClientRect(); return b.width * b.height; }, p.slug);
        assert.ok(box > 0, `${p.name}: link has no box`);
        assert.equal(await panelOf(page, p.slug).then((x) => x.href), `${baseUrl}/skills/${p.skill}/`);
      }
      assert.equal(await page.locator("button[aria-expanded]").count(), 0);
      assert.equal(await page.locator("[data-pipeline][data-enhanced]").count(), 0);
      assert.equal(await page.locator("figure.diagram svg").count(), 1);
      assert.ok(await page.locator("table").count() >= 1);
    } finally { await context.close(); }
  });
});
