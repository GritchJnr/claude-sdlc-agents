import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot } from "./helpers.mjs";

// AC-17 (T-1): every skill's SKILL.md description is a complete, parseable sentence list.
const skillsDir = join(repoRoot, "skills");
const skills = readdirSync(skillsDir).filter((n) => existsSync(join(skillsDir, n, "SKILL.md"))).sort();

function frontMatter(name) {
  const rb = `require "yaml"; require "json"
    t = File.read(ARGV[0]); m = t.match(/\\A---\\n(.*?)\\n---\\n/m) or abort("no front matter")
    puts JSON.generate(YAML.safe_load(m[1]))`;
  const r = spawnSync("ruby", ["-e", rb, join(skillsDir, name, "SKILL.md")], { encoding: "utf8" });
  assert.equal(r.status, 0, `${name}: front matter does not parse: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

test("the skills folder has skills", () => assert.ok(skills.length > 0));

for (const name of skills) {
  test(`AC-17: ${name} description is complete`, () => {
    const d = frontMatter(name).description;
    assert.equal(typeof d, "string");
    assert.ok(d.trim().length > 0, "description is empty");
    assert.ok(d.trim().endsWith("."), `description does not end with a full stop: ...${d.slice(-40)}`);
    assert.equal((d.match(/"/g) || []).length % 2, 0, "odd number of double quotes");
  });
}

for (const name of ["sdlc-build", "sdlc-review"]) {
  test(`AC-17: ${name} says what the skill does`, () => {
    const sentences = frontMatter(name).description.split(/(?<=\.)\s+/).filter(Boolean);
    assert.ok(sentences.length >= 2, "needs a trigger sentence and a what-it-does sentence");
    assert.ok(!sentences[sentences.length - 1].startsWith("This skill should be used"), "last sentence is still the trigger sentence");
  });
}

// AC-20, AC-24 (source rules), NFR-6 (T-2): the website TL;DR data file.
const collapse = (s) => s.replace(/\s+/g, " ").trim();
const tldrPath = join(repoRoot, "site", "_data", "skill-tldr.yml");

function loadTldr() {
  assert.ok(existsSync(tldrPath), "site/_data/skill-tldr.yml is missing");
  const rb = `require "yaml"; require "json"; puts JSON.generate(YAML.safe_load(File.read(ARGV[0])))`;
  const r = spawnSync("ruby", ["-e", rb, tldrPath], { encoding: "utf8" });
  assert.equal(r.status, 0, `skill-tldr.yml does not parse: ${r.stderr}`);
  const data = JSON.parse(r.stdout);
  assert.ok(data && typeof data === "object" && !Array.isArray(data), "skill-tldr.yml is not a mapping");
  return data;
}

test("AC-24: TL;DR keys equal the skill folders", () => {
  const keys = Object.keys(loadTldr()).sort();
  assert.deepEqual(keys, skills);
});

const sources = [readFileSync(join(repoRoot, "README.md"), "utf8"), ...skills.map((n) => readFileSync(join(skillsDir, n, "SKILL.md"), "utf8"))].map(collapse);

for (const name of skills) {
  test(`AC-24: ${name} TL;DR follows the prose rules`, () => {
    const v = loadTldr()[name];
    assert.equal(typeof v, "string", "TL;DR is not a string");
    assert.ok(!/[<>`*\[]/.test(v), "contains a Markdown or HTML character");
    const c = collapse(v);
    assert.ok(c.length > 0 && c.length <= 200, `length ${c.length} is not 1-200`);
    assert.ok(c.endsWith("."), "does not end with a full stop");
    const sentences = c.split(/(?<=\.)\s+/).filter(Boolean);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, `${sentences.length} sentences`);
    for (const s of sources) assert.ok(!s.includes(c), "TL;DR is copied from README or a SKILL.md");
  });
}

// ---- Site pages (T-3): /skills/ index and one page per skill folder, read from the built _site. ----
import { listPages, read, baseUrl, outDir, normalise, longUnits } from "./helpers.mjs";
import { skillRows } from "./sources.mjs";

const copy = (() => {
  const rb = `require "yaml"; require "json"; puts JSON.generate(YAML.safe_load(File.read(ARGV[0])))`;
  const r = spawnSync("ruby", ["-e", rb, join(repoRoot, "site", "_data", "copy.yml")], { encoding: "utf8" });
  assert.equal(r.status, 0, `copy.yml does not parse: ${r.stderr}`);
  return JSON.parse(r.stdout);
})();
const decodeEntities = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const textOf = (html) => collapse(decodeEntities(html.replace(/<[^>]+>/g, "")));
const indexHtml = () => read(join(outDir, "skills", "index.html"));
const pageHtml = (name) => read(join(outDir, "skills", name, "index.html"));
const cards = () => [...indexHtml().matchAll(/<li class="card">([\s\S]*?)<\/li>/g)].map((m) => m[1]);

test("AC-1: /skills/ has one card per skill folder, linking its page", () => {
  const cs = cards();
  assert.equal(cs.length, skills.length);
  const hrefs = cs.map((c) => c.match(/<a href="([^"]*)"/)[1]).sort();
  assert.deepEqual(hrefs, skills.map((n) => `${baseUrl}/skills/${n}/`).sort());
});

test("AC-2: cards are in name order", () => {
  const names = cards().map((c) => textOf(c.match(/<p class="card__title">([\s\S]*?)<\/p>/)[1]));
  assert.deepEqual(names, [...skills].sort());
});

test("AC-3: each card has one link, a hidden icon and a summary", () => {
  for (const c of cards()) {
    assert.equal((c.match(/<a\b/g) || []).length, 1, "one link per card");
    assert.match(c, /<svg\b[^>]*aria-hidden="true"/);
    assert.match(c, /<p class="card__summary">/);
    assert.match(c, new RegExp(`<a href="${baseUrl}/skills/[a-z0-9._-]+/">`));
  }
});

test("AC-4: card summary is the README Does cell, short, and not copied from the SKILL.md", () => {
  assert.deepEqual(skillRows.map((r) => r.name), skills);
  for (const c of cards()) {
    const name = textOf(c.match(/<p class="card__title">([\s\S]*?)<\/p>/)[1]);
    const summary = textOf(c.match(/<p class="card__summary">([\s\S]*?)<\/p>/)[1]);
    assert.equal(summary, skillRows.find((r) => r.name === name).does);
    assert.ok(!summary.includes(". "), `${name}: summary has more than one sentence`);
    const body = collapse(readFileSync(join(skillsDir, name, "SKILL.md"), "utf8"));
    for (let i = 0; i + 40 <= summary.length; i++) assert.ok(!body.includes(summary.slice(i, i + 40)), `${name}: summary shares a 40-character run with SKILL.md`);
  }
});

test("AC-5: every skill has a page whose h1 and title start with its name", () => {
  for (const n of skills) {
    const html = pageHtml(n);
    assert.equal(textOf(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1]), n);
    assert.ok(textOf(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/)[1]).startsWith(n));
  }
});

test("AC-6, AC-22: a skill page is h1, TL;DR, back link, then the SKILL.md body, with no field list", () => {
  const tldr = loadTldr();
  for (const n of skills) {
    const html = pageHtml(n);
    const art = html.match(/<article class="skill">([\s\S]*?)<\/article>/)[1];
    assert.ok(!/<dl\b/.test(art), `${n}: article has a dl`);
    const order = [...art.matchAll(/<(h1)\b|<(div) class="(skill-tldr)"|<p><a href="([^"]*)">|<(div) class="(skill-body)" data-source="([^"]*)"/g)]
      .map((m) => m[1] ?? m[3] ?? (m[4] ? `back:${m[4]}` : `body:${m[7]}`));
    assert.deepEqual(order, ["h1", "skill-tldr", `back:${baseUrl}/skills/`, `body:skills/${n}/SKILL.md`], n);
    const block = art.match(/<div class="skill-tldr">([\s\S]*?)<\/div>/)[1];
    assert.equal(textOf(block.match(/<p class="skill-tldr__label">([\s\S]*?)<\/p>/)[1]), copy.skills.tldr);
    const text = block.match(/<p class="skill-tldr__text">([\s\S]*?)<\/p>/)[1];
    assert.ok(!/<[a-z]/i.test(text), `${n}: tag inside the TL;DR`);
    assert.equal(textOf(text), collapse(tldr[n]));
    const links = art.slice(0, art.indexOf('<div class="skill-body"')).match(/<a\b/g) || [];
    assert.equal(links.length, 1, `${n}: only the back link sits outside the body`);
  }
});

test("AC-7, AC-24: each SKILL.md paragraph and each TL;DR is on its own page and no other", () => {
  const pages = listPages();
  // Source text such as <repo> is shown escaped on the page, so normalise() sees it as text; drop it on both sides.
  const stripAngle = (t) => t.replace(/<[^>]*>/g, "").replace(/\s+/g, " ");
  const norm = new Map(pages.map(({ file, route }) => [route, stripAngle(normalise(read(file)))]));
  const own = (n) => `${baseUrl}/skills/${n}/`;
  const tldr = loadTldr();
  for (const n of skills) {
    // Table rows are skipped: the page shows cells, not pipes.
    const units = longUnits(readFileSync(join(skillsDir, n, "SKILL.md"), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "")).map((u) => u.replace(/<[^>]*>/g, "").replace(/\s+/g, " ")).filter((u) => !u.includes("|") && u.length >= 40);
    const t = normalise(collapse(tldr[n]));
    assert.ok(units.length > 0, `${n}: no long paragraphs to check`);
    assert.ok(norm.get(own(n)).includes(t), `${n}: TL;DR not on its page`);
    for (const [route, text] of norm) {
      if (route === own(n)) continue;
      assert.ok(!text.includes(t), `${n}: TL;DR also on ${route}`);
      for (const u of units) assert.ok(!text.includes(u), `${n}: SKILL.md text also on ${route}: ${u.slice(0, 60)}`);
    }
    for (const u of units) assert.ok(norm.get(own(n)).includes(u), `${n}: SKILL.md text missing from its page: ${u.slice(0, 60)}`);
  }
});

test("AC-12: no page links to /phases/ and no phases folder is built", () => {
  assert.ok(!existsSync(join(outDir, "phases")), "phases/ was built");
  for (const { file, route } of listPages()) {
    const hrefs = [...read(file).matchAll(/\bhref="([^"]*)"/g)].map((m) => m[1]);
    assert.deepEqual(hrefs.filter((h) => h.startsWith(`${baseUrl}/phases/`)), [], route);
  }
});

test("AC-18: key pages hold /skills/ and exactly one skill page, sdlc-requirements, and no phase path", () => {
  const keys = JSON.parse(readFileSync(join(repoRoot, "site", "test", "key-pages.json"), "utf8")).map((k) => k.path);
  assert.equal(keys.length, 8);
  assert.ok(keys.includes(`${baseUrl}/skills/`));
  assert.deepEqual(keys.filter((p) => p.startsWith(`${baseUrl}/skills/`) && p !== `${baseUrl}/skills/`), [`${baseUrl}/skills/sdlc-requirements/`]);
  assert.deepEqual(keys.filter((p) => p.includes("/phases/")), []);
});
