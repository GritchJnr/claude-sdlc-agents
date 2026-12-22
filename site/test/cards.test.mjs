import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { startServer, read, outDir, baseUrl, siteDir, repoRoot, listPages } from "./helpers.mjs";
import { forEachEngine, openPage, goto } from "./browser.mjs";

let server, origin;
before(async () => { ({ server, origin } = await startServer()); });
after(() => { server?.close(); });

const html = read(join(outDir, "agents", "index.html"));
const config = JSON.parse(readFileSync(join(repoRoot, "config", "sdlc.json"), "utf8"));
const css = readFileSync(join(siteDir, "assets/css/site.css"), "utf8");
const copy = JSON.parse(spawnSync("ruby", ["-ryaml", "-rjson", "-e", "puts JSON.generate(YAML.safe_load(File.read(ARGV[0])))", join(siteDir, "_data/copy.yml")], { encoding: "utf8" }).stdout || "{}");
const agentFiles = readdirSync(join(repoRoot, "agents")).filter((f) => f.endsWith(".md")).sort();
const agents = agentFiles.map((f) => {
  const raw = readFileSync(join(repoRoot, "agents", f), "utf8");
  const name = raw.match(/^name:\s*(.+)$/m)[1].trim();
  const description = JSON.parse(raw.match(/^description:\s*(".*")\s*$/m)[1]);
  return { slug: f.replace(/\.md$/, ""), name, summary: description.split(/\n\s*\n|<example/)[0].replace(/\s+/g, " ").trim() };
});
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
const cards = [...html.matchAll(/<li class="card"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => ({ open: m[0].match(/<li[^>]*>/)[0], inner: m[1] }));
const agentPages = listPages().filter((p) => /^\/claude-sdlc-agents\/agents\/[^/]+\/$/.test(p.route));

test("AC-12: /agents/ is a wide page with ul.cards, one card per agents/*.md, equal to the agent page count", () => {
  assert.match(html, /<main id="main" class="wide"/);
  assert.match(html, /<ul class="cards">/);
  assert.equal(cards.length, agentFiles.length);
  assert.equal(cards.length, agentPages.length);
});

test("AC-12: each card has the name, the config model badge, the summary, one link and a decorative svg icon", () => {
  assert.ok(cards.length > 0);
  for (const a of agents) {
    const c = cards.find((x) => x.inner.includes(`href="${baseUrl}/agents/${a.slug}/"`));
    assert.ok(c, `${a.name}: no card`);
    const links = [...c.inner.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map((m) => m[1]);
    assert.deepEqual(links, [`${baseUrl}/agents/${a.slug}/`], `${a.name}: exactly one link`);
    assert.match(c.inner, new RegExp(`<a [^>]*>${a.name}</a>`));
    const badges = [...c.inner.matchAll(/<code class="badge">([^<]*)<\/code>/g)].map((m) => m[1]);
    assert.deepEqual(badges, [config.models[a.name]], `${a.name}: model badge`);
    assert.ok(decode(c.inner).includes(a.summary), `${a.name}: summary`);
    const svgs = [...c.inner.matchAll(/<svg\b[^>]*>/g)].map((m) => m[0]);
    assert.equal(svgs.length, 1, `${a.name}: one svg`);
    assert.match(svgs[0], /aria-hidden="true"/);
    assert.match(svgs[0], /focusable="false"/);
    assert.doesNotMatch(c.inner, /<img\b/);
    assert.doesNotMatch(c.inner, /<svg[\s\S]*?(<title|<text|#[0-9a-f]{3,8}\b)/i, `${a.name}: svg is decorative, colour from currentColor`);
    // AC-21: the title keeps "name (model X):" contiguous.
    const text = decode(c.inner.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ");
    assert.ok(text.includes(`${a.name} (model ${config.models[a.name]}):`), `${a.name}: contiguous title`);
  }
});

test("AC-29: sdlc-researcher has its own researcher icon and no card falls back to the default", () => {
  const card = cards.find((c) => c.inner.includes(`href="${baseUrl}/agents/sdlc-researcher/"`));
  assert.ok(card, "no sdlc-researcher card");
  assert.match(card.inner, /<svg\b[^>]*data-icon="researcher"/);
  for (const c of cards) assert.doesNotMatch(c.inner, /data-icon="default"/, "a card uses the default icon");
});

test("AC-12: an escalation badge appears only on the agent the config escalates, with the copy.yml label", () => {
  assert.ok(copy.agent_card?.escalates_to, "copy.yml agent_card.escalates_to missing");
  const withEsc = cards.filter((c) => c.inner.includes("badge--esc"));
  assert.equal(withEsc.length, 1);
  assert.match(withEsc[0].inner, new RegExp(`<p>${copy.agent_card.escalates_to}</p>\\s*<p class="badge badge--esc">${config.escalationModel}</p>`));
  assert.ok(withEsc[0].inner.includes("sdlc-implementer"));
});

test("AC-21: agent_card.escalates_to is the only new card string, and the CSS has the stretched link", () => {
  assert.deepEqual(Object.keys(copy.agent_card), ["escalates_to"]);
  assert.match(css, /\.card__title a::after\s*\{[^}]*position:\s*absolute[^}]*inset:\s*0/);
  assert.match(css, /repeat\(auto-fill, minmax\(min\(100%, 20rem\), 1fr\)\)/);
});

test("AC-2: card border uses --color-control and hover changes colour only", () => {
  const block = (sel) => css.match(new RegExp(sel.replace(/[.[\]]/g, "\\$&") + "\\s*\\{([^}]*)\\}"))?.[1] ?? "";
  assert.match(block(".card"), /border:\s*1px solid var\(--color-control\)/);
  assert.match(block(".card:hover"), /border-color:/);
  assert.doesNotMatch(block(".card:hover"), /transform|box-shadow|scale/);
});

forEachEngine("cards", (t) => {
  for (const [w, h, min, max] of [[1440, 900, 2, Infinity], [390, 844, 1, 1]]) {
    t.test(`AC-12: cards sit in ${min === 1 ? "1 column" : ">= 2 columns"} at ${w}px, with no horizontal scroll`, async () => {
      const { context, page } = await openPage(t.browser, { viewport: { width: w, height: h } });
      try {
        await goto(page, origin + "/claude-sdlc-agents/agents/");
        const r = await page.evaluate(() => ({
          xs: [...document.querySelectorAll(".cards > .card")].map((c) => Math.round(c.getBoundingClientRect().x)),
          sw: document.documentElement.scrollWidth }));
        const cols = new Set(r.xs).size;
        assert.ok(cols >= min && cols <= max, `${cols} columns (${r.xs})`);
        assert.ok(r.sw <= w, `scrollWidth ${r.sw}`);
      } finally { await context.close(); }
    });
  }
  t.test("AC-12: the stretched link makes a click anywhere on the card open its agent page", async () => {
    const { context, page } = await openPage(t.browser, { viewport: { width: 1440, height: 900 } });
    try {
      await goto(page, origin + "/claude-sdlc-agents/agents/");
      const card = page.locator(".cards > .card").nth(1);
      const href = await card.locator("a").getAttribute("href");
      const box = await card.boundingBox();
      await page.mouse.click(box.x + box.width - 6, box.y + box.height - 6);
      await page.waitForURL(`**${href}`);
    } finally { await context.close(); }
  });
});
