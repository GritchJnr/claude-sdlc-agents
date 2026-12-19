import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { listPages, read, startServer, baseUrl, siteDir, normalise } from "./helpers.mjs";
import { forEachEngine, openPage, goto, axe } from "./browser.mjs";
import { docRoutes, sourceTitle, sourceHeadings, readSource, docBody, withoutDocBody, SOURCE_PREFIX } from "./doc-routes.mjs";

// T-15 (ADR 0013): AC-26 to AC-30. The expected route list is built from the repo by the rule in
// doc-routes.mjs, not read back from the generator.
// Any ref counts as a blob link here (main or a commit), which is stricter than the exact prefix.
const BLOB_ANY = /^https:\/\/github\.com\/GritchJnr\/claude-sdlc-agents\/blob\/[^/]+\//;
const DOCS = baseUrl + "/docs/";
const docs = docRoutes();
const all = listPages();
const built = all.filter((p) => p.route.startsWith(DOCS));
const byRoute = new Map(built.map((p) => [p.route, p]));
const decode = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const textOf = (html) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
const copyYml = readFileSync(join(siteDir, "_data", "copy.yml"), "utf8");
const CUE_WORD = copyYml.match(/^external:\s*\n\s+github:\s*"([^"]+)"/m)?.[1];

test("AC-26: the doc pages in _site are exactly the repo's docs by the ADR 0013 rule", () => {
  assert.ok(docs.length >= 20, `only ${docs.length} docs found by the rule`);
  assert.deepEqual(built.map((p) => p.route).sort(), docs.map((d) => baseUrl + d.route).sort());
  for (const k of ["spec", "design", "plan", "signoff", "adr"]) assert.ok(docs.some((d) => d.kind === k), `no ${k} doc`);
});

test("AC-26: interview.md, release-notes.md and scrub-report.md have no page", () => {
  for (const { route } of built) assert.doesNotMatch(route, /interview|release-notes|scrub-report/);
  for (const { file, route } of built) {
    assert.doesNotMatch(read(file), /data-source="[^"]*(?:interview|release-notes|scrub-report)\.md"/, route);
  }
  assert.ok(!docs.some((d) => /interview|release-notes|scrub-report/.test(d.path)));
});

test("AC-26: the generated body holds no live script, svg, img, iframe, form control or style element", () => {
  const bad = [];
  for (const d of docs) {
    const body = docBody(read(byRoute.get(baseUrl + d.route).file));
    for (const m of body.inner.matchAll(/<(script|svg|img|iframe|object|embed|input|button|form|style|link|meta)\b/gi)) {
      bad.push(`${d.route}: <${m[1]} ... ${body.inner.slice(Math.max(0, m.index - 120), m.index + 80).replace(/\s+/g, " ")}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("AC-26: a table written right after a heading is a table, not text (ADR 0013 and the pages-showcase sign-off)", () => {
  for (const route of ["/docs/adr/0013-run-docs-and-adrs-as-site-pages/", "/docs/sdlc/pages-showcase/signoff/"]) {
    const body = docBody(read(byRoute.get(baseUrl + route).file)).inner;
    assert.match(body, /<table\b/, route);
  }
  for (const d of docs) {
    const body = docBody(read(byRoute.get(baseUrl + d.route).file)).inner;
    assert.doesNotMatch(body, /<p>\s*\|[^<]*\|[-\u2014\u2013 |:]+\|/, `${d.route}: a table separator row is shown as text`);
  }
});

test("AC-26: h1 and <title> are the source's first '# ' line (plus ' · sdlc'), and the title is not repeated in the body", () => {
  for (const d of docs) {
    const html = read(byRoute.get(baseUrl + d.route).file);
    const want = normalise(sourceTitle(readSource(d.path)));
    assert.ok(want.length > 0, d.path);
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1];
    assert.equal(normalise(textOf(h1)), want, `${d.route} h1`);
    const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
    assert.ok(title.endsWith(" · sdlc"), `${d.route} title ${title}`);
    assert.equal(normalise(textOf(title.slice(0, -" · sdlc".length))), want, `${d.route} title`);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${d.route}: exactly one h1`);
  }
});

test("AC-26: every source ## to #### heading appears in [data-source], in order; first and last text match", () => {
  for (const d of docs) {
    const html = read(byRoute.get(baseUrl + d.route).file);
    const body = docBody(html);
    assert.ok(body, `${d.route}: no .doc-body`);
    assert.match(html.slice(body.start, body.open), new RegExp(`data-source="${d.path.replace(/[.]/g, "\\.")}"`), `${d.route}: data-source`);
    const got = [...body.inner.matchAll(/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => normalise(textOf(m[2])));
    const want = sourceHeadings(readSource(d.path)).map(normalise);
    for (const a of [got, want]) a.forEach((x, i) => { a[i] = x.replace(/\s+/g, " ").replace(/ ([,.;:])/g, "$1"); });
    assert.deepEqual(got, want, `${d.route}: headings`);
    // The first and the last prose line of the source are in the body.
    const src = readSource(d.path).replace(/\r\n/g, "\n").split("\n").slice(1);
    const prose = src.map((l) => l.trim()).filter((l) => l.length >= 40 && /^[A-Za-z]/.test(l));
    const bodyText = normalise(textOf(body.inner));
    for (const line of [prose[0], prose[prose.length - 1]].filter(Boolean)) {
      const n = normalise(line);
      const squash = (x) => x.replace(/\s+/g, "");
      assert.ok(squash(bodyText).includes(squash(n).slice(0, 50)), `${d.route}: missing "${line.slice(0, 60)}"`);
    }
  }
});

test("AC-27: links to rendered docs stay on the site and keep working routes; others go to GitHub", () => {
  const html = (route) => read(byRoute.get(baseUrl + route).file);
  const hrefs = (h) => [...h.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  const design = hrefs(html("/docs/sdlc/site-visual-design/design/"));
  assert.ok(design.includes(`${baseUrl}/docs/adr/0006-design-tokens-and-theme-attribute/`), "design.md -> ADR 0006 on the site");
  const spec = hrefs(html("/docs/sdlc/site-visual-design/spec/"));
  assert.ok(spec.includes(`${baseUrl}/docs/sdlc/pages-showcase/spec/`), "site-visual-design spec -> pages-showcase spec route");
  assert.ok(spec.includes(`${baseUrl}/docs/adr/0013-run-docs-and-adrs-as-site-pages/`), "spec -> ADR 0013 route");
  // A link to a file that is not rendered goes to GitHub (interview.md is never rendered).
  const mentionsInterview = docs.filter((d) => /\]\([^)]*interview\.md/.test(readSource(d.path)));
  for (const d of mentionsInterview) {
    for (const h of hrefs(html(d.route)).filter((x) => /interview\.md/.test(x))) assert.ok(h.startsWith(SOURCE_PREFIX), `${d.route}: ${h}`);
  }
  for (const h of design) assert.doesNotMatch(h, /^\.\.?\//, "no raw relative link is left");
});

test("AC-27: no page links to a GitHub blob URL of a rendered doc (a doc's own source link excepted)", () => {
  const bad = [];
  for (const { file, route } of all) {
    const html = read(file);
    // The doc's own source link in .doc-meta points at its file on GitHub, by design (AC-29): it must be the only blob link there.
    const meta = html.match(/<p class="doc-meta">[\s\S]*?<\/p>/)?.[0];
    if (meta) {
      const own = docs.find((d) => baseUrl + d.route === route);
      const metaBlobs = [...meta.matchAll(/href="([^"]*)"/g)].map((m) => decode(m[1]).split("#")[0]).filter((h) => BLOB_ANY.test(h));
      assert.deepEqual(metaBlobs, own ? [SOURCE_PREFIX + own.path] : [], `${route}: the only blob link in doc-meta is the doc's own source`);
    }
    const scanned = meta ? html.replace(meta, "") : html;
    for (const m of scanned.matchAll(/href="([^"]*)"/g)) {
      const h = decode(m[1]).split("#")[0];
      const blob = h.match(BLOB_ANY);
      if (blob && docs.some((d) => d.path === h.slice(blob[0].length))) bad.push(`${route}: ${h}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("AC-29: every doc page has a source link (with the cue) and a back link", () => {
  for (const d of docs) {
    const html = read(byRoute.get(baseUrl + d.route).file);
    const meta = html.match(/<p class="doc-meta">([\s\S]*?)<\/p>/)?.[1];
    assert.ok(meta, `${d.route}: no .doc-meta`);
    const links = [...meta.matchAll(/<a href="([^"]*)">([\s\S]*?)<\/a>/g)].map((m) => ({ href: decode(m[1]), inner: m[2] }));
    assert.equal(links.length, 2, `${d.route}: back link and source link`);
    assert.equal(links[0].href, d.feature ? `${baseUrl}/walkthrough/${d.feature}/` : `${baseUrl}/walkthrough/`, `${d.route}: back link`);
    assert.equal(links[1].href, SOURCE_PREFIX + d.path, `${d.route}: source link`);
    assert.match(links[1].inner, new RegExp(`<code>${d.path.replace(/[.]/g, "\\.")}</code>`));
    assert.doesNotMatch(links[0].inner, /class="ext"/, "the back link is a site link: no cue");
  }
});

// The cue (AC-29) on run pages and doc pages: text inside the link, arrow aria-hidden, no new window.
const run = (feature) => baseUrl + `/walkthrough/${feature}/`;
const cuePages = [...built, ...all.filter((p) => /\/walkthrough\/[a-z0-9-]+\/$/.test(p.route) && p.route !== baseUrl + "/walkthrough/")];
test("AC-29: every github.com link in main has one cue ('↗' aria-hidden + the word from copy.yml); site links have none; no target", () => {
  assert.equal(CUE_WORD, "GitHub", "copy.yml external.github");
  assert.ok(cuePages.length >= built.length + 2, "run pages are covered too");
  let github = 0, site = 0;
  for (const { file, route } of cuePages) {
    const html = read(file);
    // The whole page, footer included: the footer GitHub link carries the cue on run and doc pages.
    const body = html.match(/<body[\s\S]*<\/body>/)[0];
    assert.match(html.match(/<footer[\s\S]*?<\/footer>/)[0], /View the source on GitHub<span class="ext">/, `${route}: footer link has the cue`);
    assert.doesNotMatch(body, /<a\b[^>]*\starget=/i, `${route}: target attribute`);
    for (const m of body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
      const href = decode(m[1].match(/\shref="([^"]*)"/)?.[1] ?? "");
      const cues = [...m[2].matchAll(/class="ext"/g)].length;
      if (href.startsWith("https://github.com/")) {
        github++;
        assert.equal(cues, 1, `${route}: ${href} needs exactly one cue`);
        assert.match(m[2], new RegExp(`<span class="ext"><span aria-hidden="true">↗</span> ${CUE_WORD}</span>$`), `${route}: ${href} cue is last, as text`);
        assert.ok(textOf(m[2].replace(/<span aria-hidden="true">[^<]*<\/span>/g, "")).endsWith(CUE_WORD), `${route}: the word is in the accessible name`);
      } else {
        site++;
        assert.equal(cues, 0, `${route}: ${href} is not a GitHub link and has a cue`);
      }
    }
  }
  assert.ok(github > 20 && site > 20, `non-vacuous: ${github} GitHub links, ${site} site links`);
});

test("AC-21: the footers of pages that are not run or doc pages have no cue", () => {
  const cue = new Set(cuePages.map((p) => p.route));
  const others = all.filter((p) => !cue.has(p.route));
  assert.ok(others.length > 10, "non-vacuous");
  for (const { file, route } of others) {
    const footer = read(file).match(/<footer[\s\S]*?<\/footer>/)?.[0];
    if (footer) assert.doesNotMatch(footer, /class="ext"/, route);
  }
});

test("AC-29: the cue is never an icon alone: no .ext without its word", () => {
  for (const { file, route } of cuePages) {
    for (const m of read(file).matchAll(/<span class="ext">([\s\S]*?)<\/span><\/span>/g)) {
      assert.ok(textOf(m[1].replace(/<span aria-hidden="true">[^<]*/, "")).length > 0, route);
    }
  }
});

let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

forEachEngine("docs a11y", (t) => {
  if (t.engine !== "chromium") return;
  t.test("AC-30(c): axe-core, all rules, 0 violations on every doc page (dark)", async () => {
    const { context, page } = await openPage(t.browser, { theme: "dark" });
    try {
      assert.ok(built.length >= 20);
      const found = [];
      for (const { route } of built) {
        await goto(page, origin + route);
        const v = await axe(page, null);
        for (const x of v) found.push(`${route}: ${x.id} (${x.nodes.length}) ${x.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      }
      assert.deepEqual(found, []);
    } finally { await context.close(); }
  });
});
