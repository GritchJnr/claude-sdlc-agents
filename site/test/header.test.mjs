import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { listPages, read, startServer, baseUrl } from "./helpers.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { forEachEngine, openPage, goto, stickyRects, waitScrollEnd, sweepRoutes } from "./browser.mjs";
import { siteDir } from "./helpers.mjs";

// Header tests. T-2 added AC-5 (active section); T-3 adds the brand, the sticky bar and scroll padding
// at >= 56rem (AC-4, AC-8, AC-9). The phone menu (AC-6, AC-7) and sticky below 56rem come in T-4.
const keyPages = JSON.parse(readFileSync(join(siteDir, "test", "key-pages.json"), "utf8"));

// The section map from spec AC-5, written here on purpose: it is not read from `_data/nav.yml`,
// so a wrong nav.yml fails the test instead of agreeing with itself. Longest prefix first.
const sections = [
  ["/docs/", "/walkthrough/"], // doc pages, run docs and ADRs link back to the walkthrough (SVD AC-29)
  ["/pipeline/", "/pipeline/"],
  ["/skills/", "/skills/"],
  ["/agents/", "/agents/"],
  ["/walkthrough/", "/walkthrough/"],
  ["/quick-start/", "/quick-start/"],
];
const sectionLink = (path) => {
  if (path === "/") return "/";
  const hit = sections.find(([prefix]) => path.startsWith(prefix));
  return hit ? hit[1] : null;
};

const pages = listPages();
const sitePath = (route) => route.slice(baseUrl.length) || "/";
const mainNav = (html) => {
  const m = html.match(/<nav\b[^>]*aria-label="Main"[^>]*>[\s\S]*?<\/nav>/);
  return m ? m[0] : null;
};
const navLinks = (nav) => [...nav.matchAll(/<a\b([^>]*)>/g)].map((m) => ({
  href: m[1].match(/href="([^"]*)"/)?.[1],
  current: m[1].match(/aria-current="([^"]*)"/)?.[1] ?? null,
}));

test("AC-5: every page marks exactly its own section in the main nav (none on 404)", () => {
  let checked = 0;
  for (const { file, route } of pages) {
    const path = sitePath(route);
    const nav = mainNav(read(file));
    assert.ok(nav, `${route}: no nav[aria-label=Main]`);
    const links = navLinks(nav);
    assert.equal(links.length, 6, `${route}: six links`);
    const marked = links.filter((l) => l.current !== null);
    if (path === "/404.html") {
      assert.deepEqual(marked, [], `${route}: the 404 page marks nothing`);
      continue;
    }
    const want = sectionLink(path);
    assert.ok(want, `${route}: no section in the test's map`);
    assert.equal(marked.length, 1, `${route}: exactly one marked link, got ${marked.map((l) => l.href).join(", ") || "none"}`);
    assert.equal(marked[0].href, baseUrl + want, `${route}: marked link`);
    assert.equal(marked[0].current, path === want ? "page" : "true", `${route}: aria-current value`);
    checked++;
  }
  assert.ok(checked > 40, `only ${checked} pages checked`);
});

test("AC-5: doc pages mark Walkthrough as the section", () => {
  const docs = pages.filter(({ route }) => sitePath(route).startsWith("/docs/"));
  assert.ok(docs.length > 0, "no doc pages built");
  for (const { file, route } of docs) {
    const marked = navLinks(mainNav(read(file))).filter((l) => l.current);
    assert.deepEqual(marked.map((l) => [l.href, l.current]), [[`${baseUrl}/walkthrough/`, "true"]], route);
  }
});

let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

// AC-5 (Chromium only, as a11y.test): the mark is more than colour. Its contrast is in a11y.test.
forEachEngine("header", (t) => {
  if (t.engine !== "chromium") return;
  t.test("AC-5: the marked link's box-shadow or text-decoration differs from an unmarked link's", async () => {
    const { context, page } = await openPage(t.browser);
    try {
      await goto(page, origin + baseUrl + "/pipeline/");
      const r = await page.evaluate(() => {
        const style = (a) => { const cs = getComputedStyle(a); return { shadow: cs.boxShadow, deco: cs.textDecorationLine }; };
        return {
          marked: style(document.querySelector('nav[aria-label="Main"] a[aria-current]')),
          plain: style(document.querySelector('nav[aria-label="Main"] a:not([aria-current])')),
        };
      });
      assert.ok(r.marked.shadow !== r.plain.shadow || r.marked.deco !== r.plain.deco,
        `mark differs only by colour: ${JSON.stringify(r.marked)} vs ${JSON.stringify(r.plain)}`);
    } finally { await context.close(); }
  });
});

const WIDE = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

// AC-4 (brand): present and linked home on every key page at both sizes; visible and first at 1440.
forEachEngine("header brand", (t) => {
  for (const [name, viewport] of [["1440x900", WIDE], ["390x844", PHONE]]) {
    t.test(`AC-4: the brand links home with its name on every key page (${name})`, async () => {
      const { context, page } = await openPage(t.browser, { viewport });
      try {
        for (const { path } of keyPages) {
          await goto(page, origin + path);
          const r = await page.evaluate(() => {
            const b = document.querySelector(".site-header .brand");
            const first = document.querySelector('nav[aria-label="Main"] a');
            const nav = b?.closest('nav[aria-label="Main"]');
            return b && {
              href: b.getAttribute("href"), text: b.textContent.trim(), inNav: Boolean(nav),
              right: b.getBoundingClientRect().right, shown: b.getBoundingClientRect().width > 0,
              firstLeft: first.getBoundingClientRect().left,
            };
          });
          assert.ok(r, `${path}: no .brand in the header`);
          assert.equal(r.href, baseUrl + "/", `${path}: brand href`);
          assert.match(r.text, /Claude SDLC Agents/, `${path}: brand name`);
          assert.equal(r.inNav, false, `${path}: brand sits outside the main nav`);
          if (viewport.width >= 896) {
            assert.ok(r.shown, `${path}: brand visible at wide`);
            assert.ok(r.right <= r.firstLeft, `${path}: brand left of the first nav link`);
          }
        }
      } finally { await context.close(); }
    });
  }
});

// AC-4 / AC-8 (wide): the header stays at the top, one row, theme toggle in the bar, skip link above it.
forEachEngine("header sticky", (t) => {
  for (const js of [true, false]) {
    t.test(`AC-4 / AC-8: wide header sticks and stays one row on every key page (1440x900, JS ${js ? "on" : "off"})`, async () => {
      const { context, page } = await openPage(t.browser, { viewport: WIDE, js });
      let scrolledPages = 0;
      const short = ["/walkthrough/"]; // fits the viewport, so it cannot scroll; it must still sit at top 0
      const unscrolled = [];
      try {
        for (const { path } of keyPages) {
          await goto(page, origin + path);
          await page.evaluate(() => window.scrollTo(0, 2000));
          // rAF never fires with JS off (instant scroll there), so settle on a short timeout instead
          if (js) await waitScrollEnd(page);
          else {
            for (let n = 0; n < 30; n++) { // poll by hand: waitForFunction does not run with JS off
              if (await page.evaluate(() => window.scrollY > 0 || document.documentElement.scrollHeight <= innerHeight)) break;
              await page.waitForTimeout(100);
            }
            await page.waitForTimeout(200);
          }
          const r = await page.evaluate(() => {
            const h = document.querySelector(".site-header");
            const hr = h.getBoundingClientRect();
            const token = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) *
              parseFloat(getComputedStyle(document.documentElement).fontSize);
            const kids = [".brand", 'nav[aria-label="Main"]', ".theme-toggle"].map((q) => h.querySelector(q))
              .filter((el) => el && el.getBoundingClientRect().width > 0)
              .map((el) => ({ q: el.className || el.tagName, top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom }));
            return { top: hr.top, bottom: hr.bottom, height: hr.height, token, kids, scrolled: window.scrollY, inner: innerHeight,
              tracks: h.querySelector(".site-header__bar") !== null };
          });
          assert.ok(r.tracks, `${path}: .site-header__bar missing`);
          if (r.scrolled > 0) scrolledPages++; else unscrolled.push(path);
          assert.equal(Math.round(r.top), 0, `${path}: header top ${r.top} after scrolling`);
          assert.ok(r.bottom <= r.inner, `${path}: header bottom ${r.bottom}`);
          assert.ok(r.height <= r.token + 1 + 0.5, `${path}: header ${r.height}px > --header-h ${r.token} + 1px border`);
          const tops = r.kids.map((k) => (k.top + k.bottom) / 2); // same row = same vertical centre; heights differ (44px toggle)
          assert.ok(Math.max(...tops) - Math.min(...tops) <= 4, `${path}: header children on different rows ${JSON.stringify(r.kids)}`);
          if (js) assert.equal(await page.locator(".site-header .theme-toggle").isVisible(), true, `${path}: theme toggle in the bar`);
          else assert.equal(await page.locator(".site-header .theme-toggle").isVisible(), false, `${path}: theme toggle hidden with JS off`);
        }
        // The only key page that fits a 1440x900 viewport is the walkthrough index; every other key page must scroll.
        assert.equal(scrolledPages, keyPages.length - short.length, `scrolled ${scrolledPages} of ${keyPages.length} key pages; unscrollable: ${unscrolled.join(", ")}`);
        assert.deepEqual(unscrolled.sort(), short.map((s) => baseUrl + s).sort(), "the set of short key pages changed");
      } finally { await context.close(); }
    });
  }

  // macOS WebKit does not Tab to links without Option, so keyboard focus checks run on chromium and firefox.
  if (t.engine !== "webkit") t.test("AC-4: the first Tab focuses the skip link and it shows above the header (1440x900)", async () => {
    const { context, page } = await openPage(t.browser, { viewport: WIDE });
    try {
      for (const { path } of keyPages) {
        await goto(page, origin + path);
        await page.keyboard.press("Tab");
        const r = await page.evaluate(() => {
          const s = document.querySelector(".skip-link");
          const b = s.getBoundingClientRect();
          const at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          return { focused: document.activeElement === s, visible: b.width > 0 && b.height > 0 && b.top >= 0 && b.bottom <= innerHeight, top: at === s || s.contains(at) };
        });
        assert.equal(r.focused, true, `${path}: skip link not first focus`);
        assert.equal(r.visible, true, `${path}: skip link not in view`);
        assert.equal(r.top, true, `${path}: something covers the skip link`);
      }
    } finally { await context.close(); }
  });
});

// AC-9 (wide): the sticky header never covers an anchor target or a focused element,
// with smooth scrolling off ("reduce") and on ("no-preference").
// Fragment jumps follow every real in-page link (plus #main, the skip link target). "reduce" sweeps every
// page on Chromium and the key pages on WebKit and Firefox (sweepRoutes); "no-preference" sweeps the key pages.
const allRoutes = pages.map(({ route }) => route.endsWith("index.html") ? route.slice(0, -"index.html".length) : route);
forEachEngine("header scroll padding", (t) => {
  for (const reducedMotion of ["reduce", "no-preference"]) {
    t.test(`AC-9 (a): every in-page link and #main lands below the header (1440x900, motion ${reducedMotion})`, async () => {
      const routes = reducedMotion === "reduce" ? sweepRoutes(t.engine, allRoutes) : keyPages.map((k) => k.path);
      const { context, page } = await openPage(t.browser, { viewport: WIDE, reducedMotion });
      try {
        let checked = 0;
        for (const route of routes) {
          await goto(page, origin + route);
          const ids = await page.evaluate(() => {
            const out = new Set(["main"]);
            for (const a of document.querySelectorAll('a[href^="#"]')) {
              const id = decodeURIComponent(a.getAttribute("href").slice(1));
              if (id && document.getElementById(id)) out.add(id);
            }
            return [...out];
          });
          for (const id of ids) {
            await page.evaluate((i) => { location.hash = ""; window.scrollTo(0, 0); location.hash = i; }, id);
            await waitScrollEnd(page);
            const r = await page.evaluate((i) => {
              const rect = document.getElementById(i).getBoundingClientRect();
              return { top: rect.top, left: rect.left, right: rect.right, shown: rect.width > 0 || rect.height > 0 };
            }, id);
            if (!r.shown) continue; // hidden targets (display: none) cannot be covered
            // only bars that overlap the target sideways count
            const headerBottom = (await stickyRects(page)).filter((s) => s.top <= 0 && s.left < r.right && s.right > r.left).reduce((m, s) => Math.max(m, s.bottom), 0);
            assert.ok(r.top >= headerBottom - 0.5, `${route}#${id}: target top ${r.top} is under the header (bottom ${headerBottom})`);
            checked++;
          }
        }
        assert.ok(checked >= routes.length, `only ${checked} targets checked on ${routes.length} pages`);
      } finally { await context.close(); }
    });

    t.test(`AC-9 (b): a Tab walk never leaves the focused element fully under the header (1440x900, motion ${reducedMotion})`, async () => {
      const { context, page } = await openPage(t.browser, { viewport: WIDE, reducedMotion });
      // macOS WebKit Tab skips links without Option; Alt+Tab includes them. Linux CI WebKit takes plain Tab.
      const tab = t.engine === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
      const CAP = 400;
      try {
        for (const { path } of keyPages) {
          await goto(page, origin + path);
          let first = null, presses = 0, cycled = false;
          while (presses < CAP) {
            await page.keyboard.press(tab);
            presses++;
            await waitScrollEnd(page);
            const r = await page.evaluate(() => {
              const el = document.activeElement;
              if (!el || el === document.body) return null;
              const rect = el.getBoundingClientRect();
              const n = [...document.querySelectorAll("*")].indexOf(el);
              return { key: n, name: (el.className || el.tagName) + " " + (el.getAttribute("href") || ""), top: rect.top, bottom: rect.bottom,
                inHeader: Boolean(el.closest(".site-header")), skip: el.classList.contains("skip-link") };
            });
            if (!r) { if (first !== null) { cycled = true; break; } continue; } // focus left the page (browser chrome): the walk wrapped
            if (first === null) first = r.key;
            else if (r.key === first) { cycled = true; break; }
            if (r.inHeader || r.skip) continue;
            for (const s of await stickyRects(page)) {
              if (s.top > 0) continue;
              assert.ok(!(r.top >= s.top - 0.5 && r.bottom <= s.bottom + 0.5), `${path}: focused ${r.name} (${r.top}..${r.bottom}) fully under ${s.el} (${s.top}..${s.bottom})`);
            }
          }
          assert.ok(cycled, `${path}: Tab walk did not cycle back to the first element within ${CAP} presses`);
          assert.ok(presses > 5, `${path}: Tab walk visited only ${presses} elements`);
        }
      } finally { await context.close(); }
    });
  }
});
