import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import { readFileSync } from "node:fs";
import { listPages, startServer, siteDir } from "./helpers.mjs";
import { join } from "node:path";

const launchArgs = JSON.parse(readFileSync(join(siteDir, "puppeteer.json"), "utf8")).args;
const pages = listPages();
let browser, server, origin;

before(async () => {
  ({ server, origin } = await startServer());
  browser = await puppeteer.launch({ args: launchArgs });
});

after(async () => {
  await browser?.close();
  server?.close();
});

test("AC-10 / NFR-3: every page fits 400px and uses >= 16px text; NFR-4: no cookies", async () => {
  const page = await browser.newPage();
  await page.setViewport({ width: 400, height: 800 });
  for (const { route } of pages) {
    await page.goto(origin + route, { waitUntil: "load" });
    const r = await page.evaluate(() => {
      const small = [];
      for (const el of [document.body, ...document.querySelectorAll("p, li, td")]) {
        const px = parseFloat(getComputedStyle(el).fontSize);
        if (px < 16) small.push(`${el.tagName}:${px}`);
      }
      return { scrollWidth: document.documentElement.scrollWidth, small };
    });
    assert.ok(r.scrollWidth <= 400, `${route}: scrollWidth ${r.scrollWidth} > 400`);
    assert.deepEqual(r.small, [], `${route}: text under 16px`);
    assert.deepEqual(await page.cookies(), [], `${route}: cookies set`);
  }
  await page.close();
});
