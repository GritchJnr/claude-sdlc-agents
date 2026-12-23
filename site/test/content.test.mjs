import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { listPages, read, baseUrl } from "./helpers.mjs";
import { docRoutes } from "./doc-routes.mjs";
import { gateIds } from "./sources.mjs";

const pages = listPages();
const siteDir = join(dirname(fileURLToPath(import.meta.url)), "..");

const navRoutes = ["/", "/pipeline/", "/skills/", "/agents/", "/walkthrough/", "/quick-start/"]
  .map((r) => baseUrl + r);

const navBlocks = (html) => [...html.matchAll(/<nav[\s\S]*?<\/nav>/gi)].map((m) => m[0]);
const hrefs = (html) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);

test("at least one page was built", () => {
  assert.ok(pages.length > 0);
});

test("AC-3: every page has a <nav> linking the six top-level routes", () => {
  for (const { file, route } of pages) {
    const navs = navBlocks(read(file));
    assert.ok(navs.length > 0, `${route}: no <nav>`);
    const links = navs.flatMap(hrefs);
    for (const want of navRoutes) {
      assert.ok(links.includes(want), `${route}: nav lacks ${want} (has ${links.join(", ")})`);
    }
  }
});

test("AC-3: titles are non-empty, end with the site suffix and are unique", () => {
  const seen = new Map();
  for (const { file, route } of pages) {
    const m = read(file).match(/<title>([\s\S]*?)<\/title>/i);
    assert.ok(m, `${route}: no <title>`);
    const title = m[1].trim();
    assert.ok(title.length > 0, `${route}: empty title`);
    assert.ok(title.endsWith(" · sdlc"), `${route}: title "${title}" lacks " · sdlc" suffix`);
    assert.ok(!seen.has(title), `${route}: title "${title}" duplicates ${seen.get(title)}`);
    seen.set(title, route);
  }
});

test("NFR-1: skip link and main landmark on every page", () => {
  for (const { file, route } of pages) {
    const html = read(file);
    assert.match(html, /<a[^>]+href="#main"/i, `${route}: no skip link`);
    assert.match(html, /<main[^>]+id="main"/i, `${route}: no <main id="main">`);
  }
});

// ---- Landing page (AC-2) ----
import { plugin, phases, phaseRows as readmePhaseRows, skillRows } from "./sources.mjs";
import { outDir } from "./helpers.mjs";

const landing = read(join(outDir, "index.html"));
const landingText = landing.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const repoUrl = "https://github.com/GritchJnr/claude-sdlc-agents";

test("AC-2: landing shows plugin name, description and version from plugin.json", () => {
  assert.ok(plugin.name && plugin.description && plugin.version);
  for (const v of [plugin.name, plugin.description, plugin.version]) {
    assert.ok(landingText.includes(v), `landing lacks "${v}"`);
  }
});

test("AC-2: landing links to the section pages and the repo", () => {
  const links = hrefs(landing);
  for (const r of ["/pipeline/", "/walkthrough/", "/quick-start/", "/skills/", "/agents/"]) {
    assert.ok(links.includes(baseUrl + r), `landing lacks link to ${r}`);
  }
  assert.ok(links.includes(repoUrl), "landing lacks repo link");
});

test("AC-2: landing has one link per README phase row", () => {
  assert.equal(phases.length, 8);
  const links = hrefs(landing);
  for (const p of readmePhaseRows) {
    assert.ok(links.includes(`${baseUrl}/skills/${p.skill}/`), `landing lacks link to the skill page of phase ${p.slug}`);
  }
  assert.equal(readmePhaseRows[0].skill, "sdlc", "phase 0 links the orchestrator skill");
});

test("AC-14: the Explore item is Skills linking /skills/, and there is no Phases item", () => {
  const items = [...landing.matchAll(/<li><a href="([^"]*)">([^<]*)<\/a>/g)].map((m) => [m[1], m[2]]);
  assert.ok(items.some(([h, t]) => h === `${baseUrl}/skills/` && t === "Skills"), "no Skills item");
  assert.ok(!items.some(([, t]) => t === "Phases"), "a Phases item is still there");
  assert.doesNotMatch(landing, /href="[^"]*\/phases\//);
});

test("data shape: gates match the README Gates table; requirements and mermaid are non-empty", () => {
  // Loads the real generator module against a stub site and dumps its data.
  const script = `
    require "json"; require "ostruct"
    module Jekyll; module Errors; class FatalException < StandardError; end; end
      class Generator; def self.safe(*); end; def self.priority(*); end; end; end
    require "./_plugins/sdlc_sources"
    site = Struct.new(:config, :source).new({ "sdlc_sources" => { "root" => ".." } }, Dir.pwd)
    puts JSON.generate(SdlcSources.load(site))`;
  const r = spawnSync("bundle", ["exec", "ruby", "-e", script], { cwd: siteDir, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const d = JSON.parse(r.stdout);
  assert.deepEqual(d.readme.gates.map((g) => g.id), gateIds);
  assert.ok(d.readme.requirements.length > 0);
  assert.ok(d.readme.mermaid.trim().length > 0);
});

// ---- Skill pages (AC-5, AC-2): the README Skills table drives the folder list ----
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { repoRoot } from "./sources.mjs";

const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const textOf = (html) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ");
const norm = (s) => s.replace(/\s+/g, " ").trim();

// First paragraph of a SKILL.md after front matter that is not a heading.
function firstParagraph(skill) {
  const body = readFileSync(join(repoRoot, "skills", skill, "SKILL.md"), "utf8")
    .replace(/^---\n[\s\S]*?\n---\n/, "");
  const block = body.split(/\n\s*\n/).map((b) => b.trim()).find((b) => b && !b.startsWith("#"));
  return norm(block.replace(/[`*]/g, ""));
}

const readmeText = readFileSync(join(repoRoot, "README.md"), "utf8");
const skillPages = pages.filter((p) => /^\/claude-sdlc-agents\/skills\/[^/]+\/$/.test(p.route));
const skillDirs = readdirSync(join(repoRoot, "skills")).filter((n) => existsSync(join(repoRoot, "skills", n, "SKILL.md"))).sort();

test("AC-5: one skill page per skill folder, and the README Skills table lists the same folders", () => {
  assert.ok(skillDirs.length > 0);
  assert.deepEqual(skillPages.map((p) => p.route.split("/")[3]).sort(), skillDirs);
  assert.deepEqual(skillRows.map((r) => r.name), skillDirs);
});

test("AC-5: each skill page shows the opening paragraph of its SKILL.md and not its front matter", () => {
  for (const name of skillDirs) {
    const text = inlineText(read(join(outDir, "skills", name, "index.html")));
    assert.ok(text.includes(firstParagraph(name)), `${name}: first SKILL.md paragraph`);
    assert.doesNotMatch(text, /metadata:|version: "/, `${name}: front matter leaked`);
  }
});

test("AC-5: skill pages link back to the skills index", () => {
  for (const name of skillDirs) {
    assert.ok(hrefs(read(join(outDir, "skills", name, "index.html"))).includes(`${baseUrl}/skills/`), `${name}: no link to /skills/`);
  }
});

test("AC-2: every README phase row's skill has a built page", () => {
  for (const p of readmePhaseRows) assert.ok(existsSync(join(outDir, "skills", p.skill, "index.html")), `${p.slug}: skills/${p.skill}/ not built`);
});

test("AC-5: no relative links remain in skill pages (all point at GitHub blob URLs, the site, or an anchor)", () => {
  for (const name of skillDirs) {
    const main = read(join(outDir, "skills", name, "index.html")).match(/<main[\s\S]*<\/main>/)[0];
    for (const h of hrefs(main)) {
      assert.ok(/^(https?:\/\/|#|mailto:)/.test(h) || h.startsWith(baseUrl + "/"), `${name}: relative link ${h}`);
    }
  }
});

// ---- Agent pages (AC-6, AC-2) ----
const agentsDir = join(repoRoot, "agents");
const sdlcConfig = JSON.parse(readFileSync(join(repoRoot, "config", "sdlc.json"), "utf8"));
// Independent reader: every agent file is `---\nname: ..\ndescription: "<json string>"\n...---\nbody`.
const agentRows = readdirSync(agentsDir).filter((f) => f.endsWith(".md")).sort().map((f) => {
  const raw = readFileSync(join(agentsDir, f), "utf8");
  const [, fm, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const name = fm.match(/^name:\s*(.+)$/m)[1].trim();
  const description = JSON.parse(fm.match(/^description:\s*(".*")\s*$/m)[1]);
  const block = body.split(/\n\s*\n/).map((b) => b.trim()).find((b) => b && !b.startsWith("#"));
  return { file: f, slug: f.replace(/\.md$/, ""), name, description, firstParagraph: norm(block.replace(/[`*]/g, "")) };
});
// Inline tags are removed without adding a space, so "<strong>x</strong>." matches "x.".
const inlineText = (html) => decode(html.replace(/<\/?(?:code|strong|em|a)(?:\s[^>]*)?>/g, "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ");
const agentPages = pages.filter((p) => /^\/claude-sdlc-agents\/agents\/[^/]+\/$/.test(p.route));

test("AC-6: exactly one agent page per agents/*.md", () => {
  assert.equal(agentRows.length, readdirSync(agentsDir).filter((f) => f.endsWith(".md")).length);
  assert.deepEqual(agentPages.map((p) => p.route.split("/")[3]).sort(), agentRows.map((a) => a.slug).sort());
});

test("AC-6: each agent page shows the model from sdlc.json, the description and the first body paragraph", () => {
  for (const a of agentRows) {
    const html = read(join(outDir, "agents", a.slug, "index.html"));
    const text = inlineText(html);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${a.name}: h1 count`);
    assert.ok(text.includes(a.name), `${a.name}: name`);
    assert.ok(sdlcConfig.models[a.name], `${a.name}: model in sdlc.json`);
    assert.ok(text.includes(`Model ${sdlcConfig.models[a.name]}`), `${a.name}: model`);
    assert.ok(text.includes(a.firstParagraph), `${a.name}: first body paragraph`);
    // Description: summary (first paragraph) visible, full text preformatted.
    const summary = norm(a.description.split(/\n\s*\n|<example/)[0]);
    assert.ok(text.includes(summary), `${a.name}: description summary`);
    const pre = html.match(/<pre class="agent-description">([\s\S]*?)<\/pre>/);
    assert.ok(pre, `${a.name}: preformatted description`);
    assert.equal(decode(pre[1]).trim(), a.description.trim(), `${a.name}: full description`);
  }
});

test("AC-6: <example> in descriptions is escaped text, never an element", () => {
  for (const a of agentRows) {
    const html = read(join(outDir, "agents", a.slug, "index.html"));
    assert.doesNotMatch(html, /<(example|commentary)[\s>]/i, `${a.name}: example element`);
  }
  const html = read(join(outDir, "agents", "sdlc-implementer", "index.html"));
  assert.match(html, /&lt;example&gt;/);
});

test("AC-6: front matter does not leak into the agent body", () => {
  for (const a of agentRows) {
    const html = read(join(outDir, "agents", a.slug, "index.html"));
    assert.doesNotMatch(html.slice(html.indexOf('class="agent-body"')), /^color: |^model: /m, `${a.name}: front matter`);
  }
});

test("AC-6: implementer page shows the escalation note from sdlc.json", () => {
  const text = textOf(read(join(outDir, "agents", "sdlc-implementer", "index.html")));
  assert.ok(text.includes(`${sdlcConfig.escalateAfterFailures} failed`), "after-failures count");
  assert.ok(text.includes(`${sdlcConfig.escalationModel}`), "escalation model");
  for (const a of agentRows.filter((x) => x.name !== "sdlc-implementer")) {
    assert.doesNotMatch(textOf(read(join(outDir, "agents", a.slug, "index.html"))), /escalat/i, `${a.name}: stray escalation note`);
  }
});

test("AC-6: agent pages link back to /agents/ and have no relative links", () => {
  for (const a of agentRows) {
    const html = read(join(outDir, "agents", a.slug, "index.html"));
    assert.ok(hrefs(html).includes(`${baseUrl}/agents/`), `${a.name}: no link to /agents/`);
    for (const h of hrefs(html.match(/<main[\s\S]*<\/main>/)[0])) {
      assert.ok(/^(https?:\/\/|#|mailto:)/.test(h) || h.startsWith(baseUrl + "/"), `${a.name}: relative link ${h}`);
    }
  }
});

test("AC-2: /agents/ and the landing page link to every agent page, link text shows the name and model", () => {
  const idx = read(join(outDir, "agents", "index.html"));
  for (const html of [idx, landing]) {
    const links = hrefs(html);
    for (const a of agentRows) {
      const href = `${baseUrl}/agents/${a.slug}/`;
      assert.ok(links.includes(href), `missing link ${href}`);
      assert.ok(existsSync(join(outDir, "agents", a.slug, "index.html")));
    }
  }
  const text = textOf(idx);
  for (const a of agentRows) assert.ok(text.includes(sdlcConfig.models[a.name]), `${a.name}: model on index`);
});

// ---- Pipeline page (AC-4, NFR-1, NFR-2) ----
// Independent gates parser: every row whose first cell starts "G<n> ".
const gateRows = readmeText
  .split("\n")
  .filter((l) => /^\|\s*G\d+ /.test(l))
  .map((l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, "|")));

const pipelineHtml = read(join(outDir, "pipeline", "index.html"));
const pipelineMain = pipelineHtml.match(/<main[\s\S]*<\/main>/)[0];

test("AC-4: /pipeline/ has figure.diagram with an inline svg inside role=img and an aria-label", () => {
  const fig = pipelineMain.match(/<figure[^>]*class="diagram"[^>]*>([\s\S]*?)<\/figure>/);
  assert.ok(fig, "no <figure class=diagram>");
  assert.match(fig[0], /<figure[^>]*role="img"[^>]*aria-label="[^"]+"|<figure[^>]*aria-label="[^"]+"[^>]*role="img"/);
  assert.match(fig[1], /<svg[\s>]/);
});

test("AC-4: no text node on /pipeline/ starts with the raw Mermaid source", () => {
  const nodes = pipelineMain.split(/<[^>]*>/).map((t) => decode(t).trim()).filter(Boolean);
  for (const n of nodes) assert.ok(!/^flowchart\b/.test(n), `raw mermaid text: ${n.slice(0, 40)}`);
  assert.doesNotMatch(pipelineMain, /```/);
});

test("AC-4: gates table equals the README Gates table cell for cell", () => {
  assert.equal(gateRows.length, 6);
  const tables = [...pipelineMain.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => m[0]);
  const rowsOf = (t) => [...t.matchAll(/<tr[\s\S]*?<\/tr>/g)]
    .map((r) => [...r[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => norm(textOf(c[1]))))
    .filter((r) => r.length);
  const found = tables.map(rowsOf).find((r) => r.length === gateRows.length && r[0][0] === norm(gateRows[0][0].replace(/[`*]/g, "")));
  assert.ok(found, "no gates table found on /pipeline/");
  const expected = gateRows.map((r) => r.map((c) => norm(c.replace(/[`*]/g, ""))));
  assert.deepEqual(found, expected);
});

// The <script> half moved to scripts.test (AC-4, D-2): site.js is on every page from T-4.
test("AC-4: /pipeline/ has no inline event handlers", () => {
  assert.doesNotMatch(pipelineHtml, /\son[a-z]+\s*=/i);
});

test("NFR-1: every inline svg has an aria-label or a <title>, or sits in a role=img figure with aria-label", () => {
  for (const { file, route } of pages) {
    const html = read(file);
    for (const m of html.matchAll(/<svg[\s\S]*?<\/svg>/g)) {
      const open = m[0].match(/<svg[^>]*>/)[0];
      const labelled = /aria-label="[^"]+"/.test(open) || /<title[\s>]/.test(m[0]) ||
        /aria-hidden="true"/.test(open);
      const wrapped = /<(figure|div)[^>]*role="img"[^>]*aria-label="[^"]+"/.test(html.slice(0, m.index).split(/<\/figure>/).pop());
      assert.ok(labelled || wrapped, `${route}: unlabelled svg`);
    }
  }
});

// ---- Quick start + marketplace.json (AC-9) ----

const marketplace = JSON.parse(
  readFileSync(join(repoRoot, ".claude-plugin", "marketplace.json"), "utf8"));
const qsHtml = read(join(outDir, "quick-start", "index.html"));
const qsMain = qsHtml.match(/<main[\s\S]*?<\/main>/i)[0];
const qsCode = [...qsMain.matchAll(/<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/g)]
  .map((m) => decode(m[1])).join("\n");
const qsOutsideCode = textOf(qsMain.replace(/<pre[\s\S]*?<\/pre>/g, " "));

test("AC-9: marketplace.json has the fields Claude Code needs", () => {
  assert.ok(marketplace.name && marketplace.owner?.name && marketplace.description);
  assert.equal(marketplace.plugins.length, 1);
  const [entry] = marketplace.plugins;
  assert.equal(entry.name, plugin.name);
  assert.equal(entry.source, "./");
  assert.ok(!("version" in entry), "entry must not set version (plugin.json wins)");
});

test("AC-9: quick start lists the README requirements inside code blocks", () => {
  const section = readmeText.match(/^## Requirements\s*\n([\s\S]*?)^## /m)[1];
  const items = section.split("\n").filter((l) => /^\s*[-*]\s+/.test(l))
    .map((l) => l.replace(/^\s*[-*]\s+/, "").replace(/`/g, "").trim());
  assert.ok(items.length > 0);
  for (const it of items) assert.ok(qsCode.includes(it), `requirement missing from code blocks: ${it}`);
});

test("AC-9: quick start has marketplace install commands built from marketplace.json", () => {
  const id = `${marketplace.plugins[0].name}@${marketplace.name}`;
  assert.ok(qsCode.includes("/plugin marketplace add GritchJnr/claude-sdlc-agents"));
  assert.ok(qsCode.includes(`/plugin install ${id}`), `missing /plugin install ${id}`);
});

test("AC-9: quick start has the clone and --plugin-dir fallback and the first commands", () => {
  assert.ok(qsCode.includes("git clone https://github.com/GritchJnr/claude-sdlc-agents.git"));
  assert.match(qsCode, /claude --plugin-dir \.\/claude-sdlc-agents/);
  for (const c of ['/sdlc start "idea"', "/sdlc status", "/sdlc resume"]) {
    assert.ok(qsCode.includes(c), `missing ${c}`);
  }
});

test("AC-9: no command text outside code blocks", () => {
  assert.doesNotMatch(qsOutsideCode, /\/plugin |\/sdlc |git clone|--plugin-dir|\$ /);
});

// The SVG must sit inside the figure, before its closing tag.
function diagramSvg(html) {
  const fig = html.match(/<figure[^>]*class="diagram"[^>]*>([\s\S]*?)<\/figure>/);
  return fig ? fig[1].match(/(<svg[\s\S]*?<\/svg>)/) : null;
}

test("AC-4: render guard fails on a figure without an svg even if a later element has one", () => {
  const bad = '<figure class="diagram"><img src="x.png"></figure><p>x</p><svg><rect/></svg>';
  assert.equal(diagramSvg(bad), null);
  assert.ok(diagramSvg('<figure class="diagram"><svg><rect/></svg></figure>'));
});

test("AC-4: /pipeline/ diagram SVG is rendered and non-empty (render guard)", () => {
  const svg = diagramSvg(pipelineMain);
  assert.ok(svg, "no inline <svg> inside figure.diagram on /pipeline/");
  assert.ok(svg[1].length > 2000, `SVG is suspiciously small (${svg[1].length} bytes)`);
  assert.ok((svg[1].match(/<(path|rect|polygon|circle|ellipse|line)[\s>]/g) || []).length >= 5, "SVG has too few shapes");
  const text = svg[1].replace(/<style[\s\S]*?<\/style>/g, "").split(/<[^>]*>/).map((t) => t.trim()).filter(Boolean);
  assert.ok(text.length >= 5, "SVG has no node labels");
});

test("AC-29: the home page Agents tile states no agent count", () => {
  const line = read(join(siteDir, "index.md")).split(/\r?\n/).find((l) => l.includes("[Agents]("));
  assert.ok(line, "no Agents tile line in site/index.md");
  assert.doesNotMatch(line, /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i, `agent count in copy: ${line}`);
});

test("AC-29: the /pipeline/ diagram SVG contains the sdlc-spark node", () => {
  const svg = diagramSvg(pipelineMain);
  assert.ok(svg && svg[1].includes("sdlc-spark"), "no sdlc-spark text in the /pipeline/ SVG");
});

test("AC-1: every route in the design Interfaces table is built", async () => {
  const { readdirSync, existsSync } = await import("node:fs");
  const { outDir, repoRoot } = await import("./helpers.mjs");
  const agentNames = readdirSync(join(repoRoot, "agents"))
    .filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""));
  assert.ok(agentNames.length > 0, "no agents/*.md found");
  const skillNames = readdirSync(join(repoRoot, "skills"), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(repoRoot, "skills", d.name, "SKILL.md"))).map((d) => d.name);
  assert.ok(skillNames.length > 0, "no skills/*/SKILL.md found");
  const routes = [
    "index.html", "pipeline/index.html", "skills/index.html", "agents/index.html",
    "walkthrough/index.html", "walkthrough/pages-showcase/index.html", "walkthrough/site-visual-design/index.html",
    "quick-start/index.html", "404.html",
    ...skillNames.map((n) => `skills/${n}/index.html`),
    ...agentNames.map((n) => `agents/${n}/index.html`),
    // T-15 (ADR 0013): one page per rendered doc, route mirroring the repo path.
    ...docRoutes().map((d) => `${d.route.replace(/^\//, "")}index.html`),
  ];
  assert.ok(docRoutes().length >= 20, "non-vacuous: the doc routes are listed");
  for (const r of routes) assert.ok(existsSync(join(outDir, r)), `missing built route ${r}`);
});

test("AC-1: 404 page links are baseurl-absolute and it is not indexed", () => {
  const html = read(join(outDir404(), "404.html"));
  for (const h of hrefs(html).filter((h) => !/^(https?:|#)/.test(h))) {
    assert.ok(h.startsWith(baseUrl + "/"), `404 link not baseurl-absolute: ${h}`);
  }
  assert.match(html, /<meta name="robots" content="noindex">/);
});
function outDir404() { return join(siteDir, "_site", "claude-sdlc-agents"); }

// ---- Screenshots (T-2: AC-16, AC-17)
import { existsSync as exists } from "node:fs";
const workflow = readFileSync(join(siteDir, "..", ".github", "workflows", "site.yml"), "utf8");

test("AC-17: workflow top-level permissions is exactly contents: read and build has no override", () => {
  const top = workflow.match(/^permissions:\n((?:[ \t]+.*\n)+)/m);
  assert.ok(top, "no top-level permissions block");
  assert.deepEqual(top[1].split("\n").map((l) => l.trim()).filter(Boolean), ["contents: read"]);
  const build = workflow.match(/^  build:\n([\s\S]*?)(?=^  \w[\w-]*:\n|(?![\s\S]))/m);
  assert.ok(build, "no build job");
  assert.doesNotMatch(build[1], /^ {4}permissions:/m);
});

test("AC-15: the LHCI step does not mask its exit status behind a pipe", () => {
  const step = workflow.match(/- name: Lighthouse CI[^\n]*\n([\s\S]*?)(?=\n      - name:)/);
  assert.ok(step, "no Lighthouse CI step");
  const hasPipe = /npm run lhci[^\n|]*(?<!\|)\|(?!\|)/.test(step[1]);
  const pipefail = /pipefail/.test(step[1]);
  assert.ok(!hasPipe || pipefail, "LHCI is piped (e.g. to tee) without pipefail, so a score failure would not fail CI");
  assert.match(step[1], /exit \$rc|pipefail/, "LHCI exit status must be preserved");
});

test("AC-16: every key-pages.json path exists in _site", () => {
  const keys = JSON.parse(readFileSync(join(siteDir, "test", "key-pages.json"), "utf8"));
  assert.equal(keys.length, 8, "AC-16: 8 key pages (48 images)");
  assert.ok(keys.some((k) => k.slug === "walkthrough-site-visual-design"));
  assert.equal(new Set(keys.map((k) => k.slug)).size, keys.length);
  for (const { slug, path } of keys) {
    assert.ok(path.startsWith(baseUrl + "/"), `${slug}: ${path}`);
    const file = join(siteDir, "_site", path.endsWith("/") ? path + "index.html" : path);
    assert.ok(exists(file), `${slug}: ${file} not built`);
  }
});

test("AC-23: the workflow compares the LHCI page count with the built HTML files", () => {
  const lhci = workflow.match(/- name: Lighthouse CI[\s\S]*?(?=\n      - name:)/)[0];
  assert.match(lhci, /npm run lhci > "\$RUNNER_TEMP\/lhci\.log" 2>&1/, "LHCI output is kept in a log");
  const step = workflow.match(/- name: Check Lighthouse CI covered every page[\s\S]*?(?=\n      - name:)/);
  assert.ok(step, "count-check step exists");
  assert.match(step[0], /Lighthouse CI over/);
  assert.match(step[0], /find _site -name '\*\.html' \| wc -l/);
  // T-15 (ADR 0013): doc pages are sampled, so the step checks N = built - T + D, with D and N read from the log.
  assert.match(step[0], /doc pages sampled/);
  assert.match(step[0], /test "\$n" = "\$\(\(built - docs \+ d\)\)"/);
  assert.match(step[0], /find _site -path '\*\/docs\/\*' -name '\*\.html' \| wc -l/);
  assert.ok(workflow.indexOf(step[0]) > workflow.indexOf(lhci), "runs after LHCI");
});

test("AC-15 / AC-23: pull requests audit the key pages; pushes to main audit every page", () => {
  const lhci = workflow.match(/- name: Lighthouse CI[\s\S]*?(?=\n      - name:)/)[0];
  const check = workflow.match(/- name: Check Lighthouse CI covered every page[\s\S]*?(?=\n      - name:)/)[0];
  const scope = /LHCI_SCOPE: \$\{\{ github\.event_name == 'pull_request' && 'key' \|\| 'all' \}\}/;
  assert.match(lhci, scope, "LHCI step sets the PR-only key scope");
  assert.match(check, scope, "count check uses the same scope");
  assert.match(check, /key pages \(pull request scope\)/);
  assert.match(check, /key-pages\.json/);
  const script = readFileSync(join(siteDir, "scripts", "lhci.mjs"), "utf8");
  assert.match(script, /process\.env\.LHCI_SCOPE === "key"/);
  assert.match(script, /key pages \(pull request scope\)/);
});

// ADR 0030: Lighthouse runs in its own job, in parallel with build. Deploy must wait for both,
// and for site-match, which checks the two jobs built byte-identical sites.
const job = (name) => workflow.match(new RegExp(`^  ${name}:\\n([\\s\\S]*?)(?=^  \\w[\\w-]*:\\n|(?![\\s\\S]))`, "m"))?.[1];
test("ADR 0030: deploy needs build, lighthouse and site-match", () => {
  const deploy = job("deploy");
  assert.ok(deploy, "no deploy job");
  const needs = deploy.match(/^ {4}needs: \[([^\]]*)\]/m);
  assert.ok(needs, "deploy has no needs list");
  assert.deepEqual(needs[1].split(",").map((s) => s.trim()).sort(), ["build", "lighthouse", "site-match"]);
});

test("ADR 0030: Lighthouse steps live in the lighthouse job, not in build", () => {
  const build = job("build"), lighthouse = job("lighthouse");
  assert.ok(build && lighthouse, "build and lighthouse jobs exist");
  assert.doesNotMatch(build, /npm run lhci|Check Lighthouse CI covered/);
  assert.match(lighthouse, /npm run lhci/);
  assert.match(lighthouse, /- name: Check Lighthouse CI covered every page/);
  assert.match(lighthouse, /npm run build/);
  assert.doesNotMatch(lighthouse, /^ {4}needs:/m, "lighthouse must not wait for build");
});

test("ADR 0030: site-match compares the build and lighthouse site hashes", () => {
  const hash = /- name: Hash the built site[\s\S]*?id: site_hash/;
  for (const name of ["build", "lighthouse"]) {
    const j = job(name);
    assert.match(j, hash, `${name} hashes its build`);
    assert.match(j, /site_sha: \$\{\{ steps\.site_hash\.outputs\.sha \}\}/, `${name} exports site_sha`);
    assert.ok(j.indexOf("npm run build") < j.search(hash), `${name} hashes after building`);
  }
  const m = job("site-match");
  assert.ok(m, "no site-match job");
  assert.match(m, /needs: \[build, lighthouse\]/);
  assert.match(m, /needs\.build\.outputs\.site_sha/);
  assert.match(m, /needs\.lighthouse\.outputs\.site_sha/);
  assert.match(m, /test -n "\$BUILD_SHA" && test "\$BUILD_SHA" = "\$LHCI_SHA"/);
});
