import { before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer, listPages } from "./helpers.mjs";
import { forEachEngine, sweepRoutes, openPage, goto } from "./browser.mjs";

let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

const routes = listPages().map((p) => p.route).filter((r) => !r.endsWith("404.html"));

const links = (page) => page.evaluate(() =>
  [...document.querySelectorAll("main a[href]")].map((a) => a.getAttribute("href")).sort());
// Non-empty text nodes in <main>, outside [data-js-only].
const texts = (page) => page.evaluate(() => {
  const out = [];
  const walk = (n) => {
    if (n.nodeType === 3) { const t = n.textContent.replace(/\s+/g, " ").trim(); if (t) out.push(t); return; }
    if (n.nodeType !== 1 || n.hasAttribute("data-js-only") || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(n.tagName)) return;
    n.childNodes.forEach(walk);
  };
  walk(document.querySelector("main"));
  return out;
});

// AC-19 (3E): JS off shows the same links and text as JS on, on every page.
forEachEngine("nojs", (t) => {
  const engineRoutes = sweepRoutes(t.engine, routes);
  t.test("AC-19: every page has the same main links and text with JS on and off", async () => {
    assert.ok(engineRoutes.length > 0);
    for (const route of engineRoutes) {
      const on = await openPage(t.browser, { js: true });
      const off = await openPage(t.browser, { js: false });
      try {
        await goto(on.page, origin + route);
        await goto(off.page, origin + route);
        assert.deepEqual(await links(on.page), await links(off.page), `links differ on ${route}`);
        const offText = (await texts(off.page)).join(" ");
        for (const s of await texts(on.page)) {
          assert.ok(offText.includes(s), `text only with JS on at ${route}: "${s.slice(0, 80)}"`);
        }
      } finally { await on.context.close(); await off.context.close(); }
    }
  });
});
