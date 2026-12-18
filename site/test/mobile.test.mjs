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
  t.test("header: the theme toggle sits beside the first nav line at 390x844, never below the nav", async () => {
    const { context, page } = await openPage(t.browser, { theme: "light", viewport: { width: 390, height: 844 } });
    try {
      for (const route of ["/claude-sdlc-agents/", "/claude-sdlc-agents/pipeline/", "/claude-sdlc-agents/agents/"]) {
        await goto(page, origin + route);
        const r = await page.evaluate(() => {
          const box = (el) => el.getBoundingClientRect();
          const header = document.querySelector(".site-header");
          const nav = header.querySelector("nav");
          const toggle = header.querySelector(".theme-toggle");
          const cs = getComputedStyle(header);
          return {
            toggle: box(toggle), firstLink: box(nav.querySelector("a")), nav: box(nav), header: box(header),
            pad: parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth),
          };
        });
        assert.ok(r.toggle.top < r.firstLink.bottom, `${route}: toggle top ${r.toggle.top} not within first nav line (bottom ${r.firstLink.bottom})`);
        assert.ok(r.toggle.width >= 44 && r.toggle.height >= 44, `${route}: tap target ${r.toggle.width}x${r.toggle.height}`);
        assert.ok(r.toggle.right <= 390, `${route}: toggle overflows`);
        assert.ok(r.header.height <= Math.max(r.nav.height, r.toggle.height) + r.pad + 1,
          `${route}: header ${r.header.height} > nav ${r.nav.height} + padding ${r.pad}`);
      }
    } finally { await context.close(); }
  });

  t.test("header: with JS off the nav uses the full width and no toggle is laid out", async () => {
    const { context, page } = await openPage(t.browser, { theme: "light", js: false, viewport: { width: 390, height: 844 } });
    try {
      await goto(page, origin + "/claude-sdlc-agents/");
      const r = await page.evaluate(() => {
        const h = document.querySelector(".site-header"), n = h.querySelector("nav"), c = getComputedStyle(h);
        return { nav: n.getBoundingClientRect().width, inner: h.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight),
          toggle: getComputedStyle(h.querySelector(".theme-toggle")).display };
      });
      assert.equal(r.toggle, "none");
      assert.ok(Math.abs(r.nav - r.inner) <= 1, `nav ${r.nav} vs ${r.inner}`);
    } finally { await context.close(); }
  });
});
