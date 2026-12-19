import { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { listPages, startServer, siteDir } from "./helpers.mjs";
import { forEachEngine, openPage, goto, axe, contrastRatio, THEME_KEY } from "./browser.mjs";

// Expected --color-bg per theme, read from site.css (dark: `:root`; light: `:root[data-theme="light"]`).
const css = readFileSync(join(siteDir, "assets/css/site.css"), "utf8");
const tokenBg = (selector) => {
  const start = css.indexOf(selector + " {");
  assert.ok(start >= 0, `no ${selector} block`);
  const hex = css.slice(start).match(/--color-bg:\s*#([0-9a-f]{6})/i)[1];
  return `rgb(${[0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
};
const expectedBg = { dark: tokenBg(":root"), light: tokenBg(':root[data-theme="light"]') };

// Two ways a theme gets selected: the OS preference with nothing stored, or a stored choice against the OS.
const routes = (theme) => [
  { name: "OS preference", opts: { theme } },
  { name: "stored choice", opts: { theme: theme === "dark" ? "light" : "dark", storage: { [THEME_KEY]: theme } } },
];
const assertApplied = async (page, theme, where) => {
  const r = await page.evaluate(() => ({ attr: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }));
  assert.equal(r.attr, theme, `${where}: data-theme`);
  assert.equal(r.bg, expectedBg[theme], `${where}: body background is not the ${theme} --color-bg`);
};

// The hero entrance (T-10) fades in over 400 ms; axe must see the settled colours, as a reader does.
// Only finite animations are awaited: an infinite one never finishes and would hang the wait (T-10 review).
const settled = (page) => page.evaluate(() => Promise.all(
  document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished)));

const pages = listPages();
let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

// AC-2 (Chromium only, per ADR 0009: axe is engine-independent): axe colour contrast on every page, both themes.
forEachEngine("a11y", (t) => {
  if (t.engine !== "chromium") return;
  for (const theme of ["dark", "light"]) for (const { name, opts } of routes(theme)) {
    t.test(`AC-2 / NFR-1: axe color-contrast has 0 violations on every page (${theme}, ${name})`, async () => {
      const { context, page } = await openPage(t.browser, opts);
      try {
        for (const { route } of pages) {
          await goto(page, origin + route);
          await assertApplied(page, theme, `${route} (${theme}, ${name})`);
          await settled(page);
          const v = await axe(page);
          assert.deepEqual(v.map((x) => ({ id: x.id, nodes: x.nodes.map((n) => n.target.join(" ")) })), [], `${route} (${theme})`);
        }
      } finally { await context.close(); }
    });

    t.test(`AC-2: focused link outline is >= 3:1 against its background (${theme}, ${name})`, async () => {
      const { context, page } = await openPage(t.browser, opts);
      try {
        await goto(page, origin + "/claude-sdlc-agents/");
        await assertApplied(page, theme, `home (${theme}, ${name})`);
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

    t.test(`AC-5 / AC-2: toggle focus outline and border are >= 3:1 against the header (${theme}, ${name})`, async () => {
      const { context, page } = await openPage(t.browser, opts);
      try {
        await goto(page, origin + "/claude-sdlc-agents/");
        await page.focus(".theme-toggle");
        const r = await page.evaluate(() => {
          const cs = getComputedStyle(document.querySelector(".theme-toggle"));
          return { outline: cs.outlineColor, width: parseFloat(cs.outlineWidth), style: cs.outlineStyle, border: cs.borderTopColor, bg: getComputedStyle(document.body).backgroundColor };
        });
        assert.notEqual(r.style, "none");
        assert.ok(r.width >= 2);
        assert.ok(contrastRatio(r.outline, r.bg) >= 3, `outline ${r.outline} on ${r.bg}`);
        assert.ok(contrastRatio(r.border, r.bg) >= 3, `border ${r.border} on ${r.bg}`);
      } finally { await context.close(); }
    });
  }
});

// AC-5 (T-2): the active-section mark (its box-shadow bar) is >= 3:1 against the header background.
forEachEngine("a11y nav mark", (t) => {
  if (t.engine !== "chromium") return;
  for (const theme of ["dark", "light"]) {
    t.test(`AC-5: the active nav link's mark is >= 3:1 against the header (${theme})`, async () => {
      const { context, page } = await openPage(t.browser, { theme });
      try {
        await goto(page, origin + "/claude-sdlc-agents/pipeline/");
        const r = await page.evaluate(() => {
          const marked = document.querySelector('nav[aria-label="Main"] a[aria-current]');
          let bg = "rgba(0, 0, 0, 0)", n = marked.closest("header");
          while (n && /rgba\(.*, 0\)|transparent/.test(bg)) { bg = getComputedStyle(n).backgroundColor; n = n.parentElement; }
          return { shadow: getComputedStyle(marked).boxShadow, bg };
        });
        const colour = r.shadow.match(/rgba?\([^)]*\)/)?.[0];
        assert.ok(colour, `no mark colour in box-shadow "${r.shadow}"`);
        const ratio = contrastRatio(colour, r.bg);
        assert.ok(ratio >= 3, `mark ${colour} on ${r.bg} = ${ratio.toFixed(2)}`);
      } finally { await context.close(); }
    });
  }
});

// AC-2 (T-11): pipeline step border, and the focused step button's outline, against the page background.
forEachEngine("a11y pipeline", (t) => {
  if (t.engine !== "chromium") return;
  for (const theme of ["dark", "light"]) {
    t.test(`AC-2: .pipeline__step border and focused step button outline are >= 3:1 (${theme})`, async () => {
      const { context, page } = await openPage(t.browser, { theme });
      try {
        await goto(page, origin + "/claude-sdlc-agents/pipeline/");
        await settled(page);
        await page.locator("[data-pipeline] .pipeline__title button").nth(1).focus();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
        const r = await page.evaluate(() => {
          const cs = getComputedStyle(document.activeElement);
          const step = getComputedStyle(document.querySelector(".pipeline__step:not([data-open])"));
          return { tag: document.activeElement.tagName, outline: cs.outlineColor, style: cs.outlineStyle, width: parseFloat(cs.outlineWidth),
            border: step.borderTopColor, bg: getComputedStyle(document.body).backgroundColor };
        });
        assert.equal(r.tag, "BUTTON");
        assert.notEqual(r.style, "none");
        assert.ok(r.width >= 2);
        assert.ok(contrastRatio(r.outline, r.bg) >= 3, `outline ${r.outline} on ${r.bg}`);
        assert.ok(contrastRatio(r.border, r.bg) >= 3, `border ${r.border} on ${r.bg}`);
      } finally { await context.close(); }
    });
  }
});

// AC-2 (T-12): agent card border, and the focused card link's outline, against the page background.
forEachEngine("a11y cards", (t) => {
  if (t.engine !== "chromium") return;
  for (const theme of ["dark", "light"]) {
    t.test(`AC-2: .card border and focused card link outline are >= 3:1 (${theme})`, async () => {
      const { context, page } = await openPage(t.browser, { theme });
      try {
        await goto(page, origin + "/claude-sdlc-agents/agents/");
        await settled(page);
        await page.locator(".cards .card a").first().focus();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
        const r = await page.evaluate(() => {
          const a = document.activeElement;
          const cs = getComputedStyle(a, "::after");
          const card = getComputedStyle(document.querySelector(".cards .card"));
          return { tag: a.tagName, inCard: !!a.closest(".card"), outline: cs.outlineColor, style: cs.outlineStyle, width: parseFloat(cs.outlineWidth),
            border: card.borderTopColor, bg: getComputedStyle(document.body).backgroundColor };
        });
        assert.equal(r.tag, "A");
        assert.ok(r.inCard);
        assert.notEqual(r.style, "none");
        assert.ok(r.width >= 2);
        assert.ok(contrastRatio(r.outline, r.bg) >= 3, `outline ${r.outline} on ${r.bg}`);
        assert.ok(contrastRatio(r.border, r.bg) >= 3, `border ${r.border} on ${r.bg}`);
      } finally { await context.close(); }
    });
  }
});
