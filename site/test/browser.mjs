// Playwright harness (ADR 0009): three engines under node:test.
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, webkit, firefox, devices } from "playwright";

const all = {
  chromium: { type: chromium, context: {} },
  // iPhone 13 profile (mobile, touch, DPR 3), viewport forced to 390x844.
  webkit: { type: webkit, context: { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } } },
  firefox: { type: firefox, context: {} },
};

export const THEME_KEY = "claude-sdlc-agents:theme";

const REQUIRED = ["chromium", "webkit", "firefox"];

// SITE_ENGINES is a local-only shortcut (e.g. test:fast). In CI the full set is mandatory,
// so a bad value fails loudly instead of silently skipping engines.
export function parseEngines(env, ci) {
  const wanted = (env.SITE_ENGINES || REQUIRED.join(","))
    .split(",").map((s) => s.trim()).filter(Boolean);
  if (wanted.length === 0) throw new Error("SITE_ENGINES parsed to no engines");
  for (const e of wanted) if (!all[e]) throw new Error(`Unknown engine in SITE_ENGINES: ${e}`);
  if (ci && (wanted.length !== REQUIRED.length || !REQUIRED.every((e) => wanted.includes(e)))) {
    throw new Error(`In CI all engines must run (${REQUIRED.join(", ")}); got: ${wanted.join(", ")}`);
  }
  return wanted;
}
export const ENGINES = parseEngines(process.env, Boolean(process.env.CI));

// Every-page sweeps (motion, nojs, network) cover every built page on Chromium, and only the
// key pages (key-pages.json) on WebKit and Firefox. Doc pages share one layout, CSS and JS, so the
// key pages exercise every template and script the other engines could treat differently, at a
// fraction of the CI time. Throws if a key page is missing from `routes`, so the cross-engine
// sweep can never silently shrink.
export const KEY_ROUTES = JSON.parse(readFileSync(new URL("./key-pages.json", import.meta.url), "utf8")).map((k) => k.path);
export function sweepRoutes(engine, routes, keyRoutes = KEY_ROUTES) {
  if (engine === "chromium") return routes;
  const missing = keyRoutes.filter((r) => !routes.includes(r));
  if (missing.length) throw new Error(`key pages missing from the built routes: ${missing.join(", ")}`);
  return keyRoutes;
}

// Only browser launch is retried (once), as launch can flake on a cold runner.
// Navigation and assertions are never retried: a failure there is a real failure.
const transient = (err) => /browserType\.launch/.test(String(err?.message ?? err));
async function retryOnce(fn) {
  try { return await fn(); } catch (err) {
    if (!transient(err)) throw err;
    return await fn();
  }
}

export const goto = (page, url, options = { waitUntil: "load" }) => page.goto(url, options);

// One `describe` per engine. Browsers launch once per file; engines run concurrently.
// `fn(t)` registers tests with `t.test(...)` and reads the browser as `t.browser`.
export function forEachEngine(name, fn) {
  for (const engine of ENGINES) {
    describe(`${name} [${engine}]`, { concurrency: true }, () => {
      let browser;
      before(async () => {
        browser = await retryOnce(() => all[engine].type.launch());
      });
      after(async () => { await browser?.close(); });
      fn({
        engine,
        get browser() { return browser; },
        test: (title, body) => test(title, (ctx) => body(ctx)),
      });
    });
  }
}

// New context + page. Engine profile applies (iPhone 13 on webkit); options override it.
// storage: object to seed localStorage, or "blocked" to make it throw.
export async function openPage(browser, { theme, js = true, viewport, reducedMotion, storage } = {}) {
  const engine = browser.browserType().name();
  const context = await browser.newContext({
    ...all[engine].context,
    ...(viewport ? { viewport } : {}),
    ...(theme ? { colorScheme: theme } : {}),
    ...(reducedMotion ? { reducedMotion } : {}),
    javaScriptEnabled: js,
  });
  if (storage !== undefined) {
    await context.addInitScript((s) => {
      if (s === "blocked") {
        Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
      } else {
        for (const [k, v] of Object.entries(s)) window.localStorage.setItem(k, v);
      }
    }, storage);
  }
  return { context, page: await context.newPage() };
}

// axe-core (pinned, ADR 0009) injected into the page; returns the violations for the given rules
// (`null` runs every rule that is on by default, as docs.test does).
const axeSource = () => readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
export async function axe(page, rules = ["color-contrast"]) {
  await page.evaluate(axeSource());
  const result = await page.evaluate((r) => window.axe.run(document, r ? { runOnly: { type: "rule", values: r } } : {}), rules);
  return result.violations;
}

// WCAG 2.x contrast ratio between two "rgb(r, g, b)" / "rgba(...)" strings.
export function contrastRatio(a, b) {
  const lum = (c) => {
    const [r, g, bl] = c.match(/[\d.]+/g).slice(0, 3).map((v) => {
      const s = Number(v) / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Shared "run interactions" helper (T-7). Each step exercises one interactive feature of a page
// and returns after it has settled. nojs/network/motion tests call `runInteractions` so a new
// feature (T-9 timeline AC-13, T-11 pipeline AC-10) is added here once and every guard covers it.
// A step is { name, run(page) }; `run` must be a no-op when its feature is absent from the page.
export const interactions = [
  {
    name: "AC-5 theme toggle",
    async run(page) {
      const toggle = page.locator(".theme-toggle");
      if ((await toggle.count()) === 0) return;
      await toggle.click();
      await toggle.click();
    },
  },
  {
    name: "AC-13 walkthrough timeline",
    async run(page) {
      const timeline = page.locator("ol.timeline");
      if ((await timeline.count()) === 0) return; // not a run page
      await timeline.waitFor({ state: "visible" });
      const gates = timeline.locator("li.gate");
      // Five gates: walkthrough runs were recorded before G0 existed; a run that records G0 must update these.
      assert.equal(await gates.count(), 5, "timeline has 5 gates");
      const dates = await gates.locator(".gate__date").allTextContents();
      assert.equal(dates.length, 5, "every gate has a .gate__date");
      dates.forEach((d) => assert.ok(d.trim().length > 0, "gate date text is not empty"));
      await gates.first().scrollIntoViewIfNeeded();
      await gates.first().hover();
      const link = timeline.locator(".artefact a").first();
      if ((await link.count()) > 0) await link.focus();
    },
  },
  {
    name: "AC-10 pipeline accordion",
    async run(page) {
      const buttons = page.locator("[data-pipeline] .pipeline__title button");
      if ((await buttons.count()) === 0) return; // not the pipeline page, or JS off
      const n = await buttons.count();
      await buttons.nth(Math.min(2, n - 1)).click(); // opens a panel: the opacity transition the motion guard checks
      await buttons.nth(0).focus();
      await page.keyboard.press("Enter");
    },
  },
];

export async function runInteractions(page) {
  for (const step of interactions) await step.run(page);
}

// Rectangles of every sticky or fixed element that is currently on screen (header, and later
// the pipeline window). Used by the "nothing covers the target" checks (AC-9).
export const stickyRects = (page) => page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.position !== "sticky" && cs.position !== "fixed") continue;
    if (el.classList.contains("skip-link") && document.activeElement !== el) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || cs.visibility === "hidden") continue;
    out.push({ el: el.className || el.tagName, top: r.top, bottom: r.bottom, left: r.left, right: r.right });
  }
  return out;
});

// Resolves once window.scrollY has not moved for 4 polls 50ms apart (smooth scrolling included).
// Polled from Node, not with requestAnimationFrame: WebKit on Linux CI did not run rAF reliably, and rAF
// never runs with JS off. Bounded: throws after `ms` (default 5s) with a clear message, so a stuck page fails.
export const waitScrollEnd = async (page, ms = 5000) => {
  const deadline = Date.now() + ms;
  let last = NaN, still = 0;
  while (Date.now() < deadline) {
    const y = await page.evaluate(() => window.scrollY);
    still = y === last ? still + 1 : 0;
    last = y;
    if (still >= 4) return y;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`waitScrollEnd: scroll did not settle within ${ms}ms (url ${page.url()}, scrollY ${last})`);
};

// Scrolls to `y` and waits until the page has moved (WebKit on Linux applies the scroll a moment later, and a
// poll that starts first sees scrollY 0 and settles too early) or cannot scroll that far, then until it settles.
export const scrollToAndSettle = async (page, y) => {
  await page.evaluate((v) => window.scrollTo(0, v), y);
  for (let n = 0; n < 60; n++) {
    if (await page.evaluate(() => window.scrollY > 0 || document.documentElement.scrollHeight <= innerHeight)) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  return waitScrollEnd(page);
};
