import { before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer, listPages } from "./helpers.mjs";
import { forEachEngine, sweepRoutes, openPage, goto, runInteractions } from "./browser.mjs";

let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

const routes = listPages().map((p) => p.route).filter((r) => !r.endsWith("404.html"));

// AC-4 (network part), NFR-4: every request, during load and the interactions, is to the page's own origin.
forEachEngine("network", (t) => {
  const engineRoutes = sweepRoutes(t.engine, routes);
  t.test("AC-4/NFR-4: every request on every page goes to the server origin", async () => {
    for (const route of engineRoutes) {
      const { context, page } = await openPage(t.browser);
      const seen = [];
      page.on("request", (r) => { if (!/^(data|blob|about):/.test(r.url())) seen.push(r.url()); });
      try {
        await goto(page, origin + route);
        await runInteractions(page);
        await page.waitForLoadState("networkidle");
        assert.ok(seen.length > 0, `no requests seen for ${route}`);
        const foreign = seen.filter((u) => new URL(u).origin !== origin);
        assert.deepEqual(foreign, [], `third-party requests on ${route}`);
      } finally { await context.close(); }
    }
  });
});
