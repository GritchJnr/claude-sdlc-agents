// Playwright harness (ADR 0009): three engines under node:test.
import { describe, test, before, after } from "node:test";
import { chromium, webkit, firefox, devices } from "playwright";

const all = {
  chromium: { type: chromium, context: {} },
  // iPhone 13 profile (mobile, touch, DPR 3), viewport forced to 390x844.
  webkit: { type: webkit, context: { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } } },
  firefox: { type: firefox, context: {} },
};

const wanted = (process.env.SITE_ENGINES || "chromium,webkit,firefox")
  .split(",").map((s) => s.trim()).filter(Boolean);
for (const e of wanted) if (!all[e]) throw new Error(`Unknown engine in SITE_ENGINES: ${e}`);
export const ENGINES = wanted;

// Retry once, and only for launch / network-level failures, never assertion failures.
const transient = (err) => /browserType\.launch|net::ERR_/.test(String(err?.message ?? err));
async function retryOnce(fn) {
  try { return await fn(); } catch (err) {
    if (!transient(err)) throw err;
    return await fn();
  }
}

export const goto = (page, url, options = { waitUntil: "load" }) =>
  retryOnce(() => page.goto(url, options));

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
