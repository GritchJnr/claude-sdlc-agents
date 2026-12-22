import { before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./helpers.mjs";
import { forEachEngine, openPage, goto, THEME_KEY } from "./browser.mjs";

let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

const B = "/claude-sdlc-agents";
const keyPaths = ["/", "/pipeline/", "/skills/", "/skills/sdlc-requirements/", "/agents/", "/agents/sdlc-architect/", "/walkthrough/"].map((p) => B + p);
const other = (t) => (t === "dark" ? "light" : "dark");
const themeOf = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const pressed = (page) => page.getAttribute(".theme-toggle", "aria-pressed");

// AC-5 and AC-25 (3E).
forEachEngine("theme", (t) => {
  t.test("AC-5 a/b: with nothing stored the page follows the OS ", async () => {
    for (const [scheme, want] of [["dark", "dark"], ["light", "light"]]) {
      const { context, page } = await openPage(t.browser, { theme: scheme });
      try {
        await goto(page, origin + B + "/");
        assert.equal(await themeOf(page), want, scheme);
        assert.equal(await pressed(page), want === "light" ? "true" : "false");
      } finally { await context.close(); }
    }
  });

  // Emulated "no-preference" matches light on all three engines, so AC-5(a) cannot be tested live.
  // Substitute: stub matchMedia so the light query reports no match (what a no-preference browser reports for dark-default).
  t.test("AC-5 a (substitute): when the light query does not match, the page is dark", async () => {
    const { context, page } = await openPage(t.browser, { theme: "light" });
    try {
      await context.addInitScript(() => {
        const real = window.matchMedia.bind(window);
        window.matchMedia = (q) => (/prefers-color-scheme:\s*light/.test(q)
          ? { matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }
          : real(q));
      });
      await goto(page, origin + B + "/");
      assert.equal(await themeOf(page), "dark");
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      assert.equal(bg, "rgb(11, 13, 18)");
    } finally { await context.close(); }
  });

  t.test("AC-5 c: click and keyboard (Enter, Space) switch the theme and aria-pressed", async () => {
    const { context, page } = await openPage(t.browser, { theme: "dark" });
    try {
      await goto(page, origin + B + "/");
      await page.click(".theme-toggle");
      assert.equal(await themeOf(page), "light");
      assert.equal(await pressed(page), "true");
      await page.focus(".theme-toggle");
      await page.keyboard.press("Enter");
      assert.equal(await themeOf(page), "dark");
      await page.keyboard.press("Space");
      assert.equal(await themeOf(page), "light");
      assert.equal(await pressed(page), "true");
      assert.match(await page.textContent(".theme-toggle"), /Light theme/);
    } finally { await context.close(); }
  });

  t.test("AC-5 d / NFR-4: the choice holds across reload and navigation; one storage key, no cookies", async () => {
    const { context, page } = await openPage(t.browser, { theme: "dark" });
    try {
      await goto(page, origin + B + "/");
      await page.click(".theme-toggle");
      await page.reload();
      assert.equal(await themeOf(page), "light");
      await goto(page, origin + B + "/pipeline/");
      assert.equal(await themeOf(page), "light");
      assert.equal(await pressed(page), "true");
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), [THEME_KEY]);
      assert.deepEqual(await context.cookies(), []);
    } finally { await context.close(); }
  });

  t.test("AC-5 e: throwing storage - toggle still works, 0 console errors", async () => {
    const { context, page } = await openPage(t.browser, { theme: "dark", storage: "blocked" });
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    try {
      await goto(page, origin + B + "/");
      assert.equal(await themeOf(page), "dark");
      await page.click(".theme-toggle");
      assert.equal(await themeOf(page), "light");
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });

  t.test("AC-5: while nothing is stored the page follows OS changes; a stored choice does not", async () => {
    const { context, page } = await openPage(t.browser, { theme: "dark" });
    try {
      await goto(page, origin + B + "/");
      await page.emulateMedia({ colorScheme: "light" });
      await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
      await page.click(".theme-toggle"); // now stored dark
      await page.emulateMedia({ colorScheme: "light" });
      await page.emulateMedia({ colorScheme: "dark" });
      await page.emulateMedia({ colorScheme: "light" });
      assert.equal(await themeOf(page), "dark");
    } finally { await context.close(); }
  });

  t.test("AC-5 f: with JS off the OS theme applies and no toggle is shown", async () => {
    for (const scheme of ["dark", "light"]) {
      const { context, page } = await openPage(t.browser, { theme: scheme, js: false });
      try {
        await goto(page, origin + B + "/");
        assert.equal(await page.isVisible(".theme-toggle"), false);
        const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        assert.equal(bg, scheme === "light" ? "rgb(250, 250, 251)" : "rgb(11, 13, 18)");
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      } finally { await context.close(); }
    }
  });

  // AC-25: stored theme differs from the OS; both directions, every key page.
  for (const stored of ["light", "dark"]) {
    t.test(`AC-25: stored ${stored} on an OS ${other(stored)} is applied before DOMContentLoaded and first frame`, async () => {
      const { context, page } = await openPage(t.browser, { theme: other(stored), storage: { [THEME_KEY]: stored } });
      await context.addInitScript(() => {
        const rec = (window.__rec = {});
        const snap = () => ({ theme: document.documentElement.dataset.theme, bg: document.body ? getComputedStyle(document.body).backgroundColor : null });
        document.addEventListener("readystatechange", () => { if (document.readyState === "interactive") rec.interactive = snap(); });
        // First animation frame that has a body (rendering is blocked until the stylesheet loads).
        const frame = () => (document.body ? (rec.frame = snap()) : requestAnimationFrame(frame));
        requestAnimationFrame(frame);
      });
      const bgs = { light: "rgb(250, 250, 251)", dark: "rgb(11, 13, 18)" };
      try {
        for (const path of keyPaths) {
          await goto(page, origin + path);
          await page.waitForFunction(() => window.__rec.frame);
          const rec = await page.evaluate(() => window.__rec);
          for (const k of ["interactive", "frame"]) {
            assert.ok(rec[k], `${path}: no ${k} record`);
            assert.equal(rec[k].theme, stored, `${path} ${k} theme`);
            // The stylesheet may still be loading at "interactive"; the first frame always has it.
            if (k === "frame") assert.equal(rec[k].bg, bgs[stored], `${path} ${k} bg`);
          }
        }
      } finally { await context.close(); }
    });
  }
});
