import { before, after } from "node:test";
import assert from "node:assert/strict";
import { listPages, startServer } from "./helpers.mjs";
import { forEachEngine, openPage, goto } from "./browser.mjs";

const pages = listPages();
let server, origin;

before(async () => {
  ({ server, origin } = await startServer());
});

after(() => {
  server?.close();
});

// Moved from Puppeteer to Playwright (AC-22): the assertions are the v0.3.0 ones, unchanged.
forEachEngine("mobile", (t) => {
  for (const theme of ["dark", "light"]) t.test(`AC-10 / NFR-3 / AC-6: every page fits 400px and uses >= 16px text; NFR-4: no cookies (${theme})`, async () => {
    const { context, page } = await openPage(t.browser, { theme, viewport: { width: 400, height: 800 } });
    try {
      for (const { route } of pages) {
        await goto(page, origin + route);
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
        assert.deepEqual(await context.cookies(), [], `${route}: cookies set`);
      }
    } finally {
      await context.close();
    }
  });
});
