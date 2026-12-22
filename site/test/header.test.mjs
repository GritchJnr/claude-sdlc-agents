import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { listPages, read, startServer, baseUrl } from "./helpers.mjs";
import { forEachEngine, openPage, goto } from "./browser.mjs";

// Header tests. T-2 starts with AC-5 (active section); later tickets add the brand, sticky bar and menu.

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
