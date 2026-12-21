import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEngines } from "./browser.mjs";

const ALL = ["chromium", "webkit", "firefox"];

test("default is all three engines", () => {
  assert.deepEqual(parseEngines({}, false), ALL);
  assert.deepEqual(parseEngines({}, true), ALL);
});

test("SITE_ENGINES narrows the set locally", () => {
  assert.deepEqual(parseEngines({ SITE_ENGINES: "chromium" }, false), ["chromium"]);
});

test("an empty parsed list throws", () => {
  assert.throws(() => parseEngines({ SITE_ENGINES: "," }, false), /no engines/i);
  assert.throws(() => parseEngines({ SITE_ENGINES: "  " }, false), /no engines/i);
});

test("unknown engine throws", () => {
  assert.throws(() => parseEngines({ SITE_ENGINES: "chromium,opera" }, false), /Unknown engine/);
});

test("in CI the set must be exactly chromium, webkit and firefox", () => {
  assert.throws(() => parseEngines({ SITE_ENGINES: "chromium" }, true), /CI/);
  assert.throws(() => parseEngines({ SITE_ENGINES: "," }, true));
  assert.deepEqual(parseEngines({ SITE_ENGINES: "firefox,chromium,webkit" }, true).sort(), [...ALL].sort());
});

test("sweepRoutes: Chromium sweeps every route; WebKit and Firefox sweep the key pages", async () => {
  const { sweepRoutes } = await import("./browser.mjs");
  const routes = ["/a/", "/b/", "/docs/x/", "/docs/y/"];
  assert.deepEqual(sweepRoutes("chromium", routes, ["/a/"]), routes);
  assert.deepEqual(sweepRoutes("webkit", routes, ["/a/", "/b/"]), ["/a/", "/b/"]);
  assert.deepEqual(sweepRoutes("firefox", routes, ["/a/", "/b/"]), ["/a/", "/b/"]);
});

test("sweepRoutes throws when a key page is not among the built routes", async () => {
  const { sweepRoutes } = await import("./browser.mjs");
  assert.throws(() => sweepRoutes("firefox", ["/a/"], ["/a/", "/gone/"]), /\/gone\//);
});

test("sweepRoutes: the real key pages are all non-404 built pages", async () => {
  const { sweepRoutes, KEY_ROUTES } = await import("./browser.mjs");
  const { listPages } = await import("./helpers.mjs");
  const routes = listPages().map((p) => p.route).filter((r) => !r.endsWith("404.html"));
  assert.ok(KEY_ROUTES.length >= 8);
  assert.deepEqual(sweepRoutes("webkit", routes), KEY_ROUTES);
});
