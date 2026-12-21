import { before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer, listPages } from "./helpers.mjs";
import { forEachEngine, sweepRoutes, openPage, goto, runInteractions } from "./browser.mjs";

let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

const routes = listPages().map((p) => p.route).filter((r) => !r.endsWith("404.html"));

const animations = (page) => page.evaluate(() => document.getAnimations().map((a) => {
  const timing = a.effect.getComputedTiming();
  const props = new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)));
  for (const k of ["offset", "easing", "composite", "computedOffset"]) props.delete(k);
  return { name: a.animationName || a.transitionProperty || "", duration: timing.duration, iterations: timing.iterations, props: [...props] };
}));
const scrollBehavior = (page) => page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);

// AC-7 (3E): motion respects prefers-reduced-motion.
forEachEngine("motion", (t) => {
  const engineRoutes = sweepRoutes(t.engine, routes);
  t.test("AC-7: with reduced motion, animations are opacity-only or <= 1 ms, scroll is instant", async () => {
    for (const route of engineRoutes) {
      const { context, page } = await openPage(t.browser, { reducedMotion: "reduce" });
      try {
        await goto(page, origin + route);
        assert.equal(await scrollBehavior(page), "auto", route);
        await runInteractions(page);
        for (const a of await animations(page)) {
          const opacityOnly = a.props.length > 0 && a.props.every((p) => p === "opacity");
          assert.ok(opacityOnly || a.duration <= 1, `${route}: ${JSON.stringify(a)}`);
        }
      } finally { await context.close(); }
    }
  });

  t.test("AC-7: without the preference, nothing loops or runs over 5 s, and smooth scroll is on", async () => {
    for (const route of engineRoutes) {
      const { context, page } = await openPage(t.browser, { reducedMotion: "no-preference" });
      try {
        await goto(page, origin + route);
        assert.equal(await scrollBehavior(page), "smooth", route);
        await runInteractions(page);
        for (const a of await animations(page)) {
          assert.notEqual(a.iterations, Infinity, `${route}: ${JSON.stringify(a)}`);
          assert.ok(a.duration <= 5000, `${route}: ${JSON.stringify(a)}`);
        }
      } finally { await context.close(); }
    }
  });

  // T-10 (carried over from the T-7 review): the hero entrance is the first real animation, so the
  // loops above are no longer empty. Restart it so the check does not depend on load timing.
  // Restart and list in one page task: a 400 ms animation can finish between two round trips (seen on Firefox in CI).
  const restartHero = (page) => page.evaluate(() => {
    const hero = document.querySelector(".hero");
    hero.style.animation = "none";
    void hero.offsetWidth;
    hero.style.animation = "";
    return document.getAnimations().map((a) => {
      const timing = a.effect.getComputedTiming();
      const props = new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)));
      for (const k of ["offset", "easing", "composite", "computedOffset"]) props.delete(k);
      return { name: a.animationName || "", duration: timing.duration, iterations: timing.iterations, props: [...props] };
    });
  });
  t.test("AC-7: the landing hero has an entrance animation (opacity + translate, 400 ms, once)", async () => {
    const { context, page } = await openPage(t.browser, { reducedMotion: "no-preference" });
    try {
      await goto(page, origin + "/claude-sdlc-agents/");
      const list = await restartHero(page);
      const hero = list.find((a) => a.name === "hero-in");
      assert.ok(hero, `no hero-in animation: ${JSON.stringify(list)}`);
      assert.deepEqual([...hero.props].sort(), ["opacity", "translate"]);
      assert.equal(hero.duration, 400);
      assert.equal(hero.iterations, 1);
    } finally { await context.close(); }
  });

  t.test("AC-7: with reduced motion the hero entrance is <= 1 ms", async () => {
    const { context, page } = await openPage(t.browser, { reducedMotion: "reduce" });
    try {
      await goto(page, origin + "/claude-sdlc-agents/");
      const list = await restartHero(page);
      assert.ok(list.length > 0, "document.getAnimations() is empty on the landing page");
      for (const a of list) {
        const opacityOnly = a.props.length > 0 && a.props.every((p) => p === "opacity");
        assert.ok(opacityOnly || a.duration <= 1, JSON.stringify(a));
      }
    } finally { await context.close(); }
  });

  // T-11 (carried over from the T-7 review): opening a pipeline panel is a real animation for the guard to check.
  // Click and list in one page task: a 150 ms animation can be gone before a second round trip (seen on Firefox in CI).
  const openPanel = (page) => page.evaluate(() => {
    document.querySelectorAll("[data-pipeline] .pipeline__title button")[1].click();
    return document.getAnimations().map((a) => {
      const timing = a.effect.getComputedTiming();
      const props = new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)));
      for (const k of ["offset", "easing", "composite", "computedOffset"]) props.delete(k);
      return { name: a.animationName || "", duration: timing.duration, iterations: timing.iterations, props: [...props] };
    });
  });
  t.test("AC-7: opening a pipeline panel runs an opacity-only 150 ms animation, once", async () => {
    const { context, page } = await openPage(t.browser, { reducedMotion: "no-preference" });
    try {
      await goto(page, origin + "/claude-sdlc-agents/pipeline/");
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
      const list = await openPanel(page);
      const open = list.find((a) => a.name === "panel-in");
      assert.ok(open, `no panel-in animation after opening a panel: ${JSON.stringify(list)}`);
      assert.deepEqual(open.props, ["opacity"]);
      assert.equal(open.duration, 150);
      assert.equal(open.iterations, 1);
    } finally { await context.close(); }
  });

  t.test("AC-7: with reduced motion the panel open is <= 1 ms", async () => {
    const { context, page } = await openPage(t.browser, { reducedMotion: "reduce" });
    try {
      await goto(page, origin + "/claude-sdlc-agents/pipeline/");
      const list = await openPanel(page);
      // Firefox drops a 0.01 ms animation before it can be listed, so the style is checked as well.
      for (const a of list) assert.ok(a.duration <= 1, JSON.stringify(a));
      const d = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".pipeline__panel:not([hidden])")).animationDuration));
      assert.ok(d <= 0.001, `animation-duration ${d}s`);
    } finally { await context.close(); }
  });

  t.test("AC-7: hover/focus transitions are 150 ms ease-out on colour properties only", async () => {
    const { context, page } = await openPage(t.browser, { reducedMotion: "no-preference" });
    try {
      await goto(page, origin + "/claude-sdlc-agents/");
      const s = await page.evaluate(() => {
        const el = document.querySelector(".theme-toggle") || document.querySelector("main a");
        const c = getComputedStyle(el);
        return { props: c.transitionProperty, dur: c.transitionDuration, fn: c.transitionTimingFunction };
      });
      assert.deepEqual(s.props.split(/,\s*/).sort(), ["background-color", "border-color", "color"]);
      assert.match(s.dur, /^0\.15s(,\s*0\.15s)*$/);
      assert.match(s.fn, /ease-out/);
    } finally { await context.close(); }
  });

  for (const [theme, hover] of [["dark", "rgb(196, 181, 253)"], ["light", "rgb(91, 33, 182)"]]) {
    t.test(`AC-7: hovering a body link fades its colour to --color-accent-hover (${theme})`, async () => {
      const { context, page } = await openPage(t.browser, { theme, reducedMotion: "no-preference" });
      try {
        await goto(page, origin + "/claude-sdlc-agents/");
        const sel = "main a:not(.skip-link)";
        const before = await page.evaluate((q) => getComputedStyle(document.querySelector(q)).color, sel);
        await page.hover(sel);
        await page.waitForTimeout(400);
        const after = await page.evaluate((q) => getComputedStyle(document.querySelector(q)).color, sel);
        assert.notEqual(after, before);
        assert.equal(after, hover);
      } finally { await context.close(); }
    });
  }

  t.test("AC-7: the reduce block shortens transitions to <= 1 ms", async () => {
    const { context, page } = await openPage(t.browser, { reducedMotion: "reduce" });
    try {
      await goto(page, origin + "/claude-sdlc-agents/");
      const d = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".theme-toggle")).transitionDuration));
      assert.ok(d <= 0.001, `transition-duration ${d}s`);
    } finally { await context.close(); }
  });
});
