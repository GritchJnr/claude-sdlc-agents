import { before, after } from "node:test";
import assert from "node:assert/strict";
import { listPages, startServer } from "./helpers.mjs";
import { forEachEngine, openPage, goto, axe, contrastRatio } from "./browser.mjs";

const pages = listPages();
let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

// AC-2 (Chromium only, per ADR 0009: axe is engine-independent): axe colour contrast on every page, both themes.
forEachEngine("a11y", (t) => {
  if (t.engine !== "chromium") return;
  for (const theme of ["dark", "light"]) {
    t.test(`AC-2 / NFR-1: axe color-contrast has 0 violations on every page (${theme})`, async () => {
      const { context, page } = await openPage(t.browser, { theme });
      try {
        for (const { route } of pages) {
          await goto(page, origin + route);
          const v = await axe(page);
          assert.deepEqual(v.map((x) => ({ id: x.id, nodes: x.nodes.map((n) => n.target.join(" ")) })), [], `${route} (${theme})`);
        }
      } finally { await context.close(); }
    });

    t.test(`AC-2: focused link outline is >= 3:1 against its background (${theme})`, async () => {
      const { context, page } = await openPage(t.browser, { theme });
      try {
        await goto(page, origin + "/claude-sdlc-agents/");
        await page.keyboard.press("Tab"); // skip link
        await page.keyboard.press("Tab"); // first nav link
        const r = await page.evaluate(() => {
          const el = document.activeElement;
          const cs = getComputedStyle(el);
          let bg = "rgba(0, 0, 0, 0)", n = el;
          while (n && /rgba\(.*, 0\)|transparent/.test(bg)) { bg = getComputedStyle(n).backgroundColor; n = n.parentElement; }
          return { tag: el.tagName, outline: cs.outlineColor, width: parseFloat(cs.outlineWidth), style: cs.outlineStyle, bg };
        });
        assert.equal(r.tag, "A");
        assert.notEqual(r.style, "none");
        assert.ok(r.width >= 2, `outline width ${r.width}`);
        const ratio = contrastRatio(r.outline, r.bg);
        assert.ok(ratio >= 3, `focus ${r.outline} on ${r.bg} = ${ratio.toFixed(2)}`);
      } finally { await context.close(); }
    });
  }
});
