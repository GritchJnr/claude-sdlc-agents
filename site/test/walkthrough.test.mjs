import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { outDir, siteDir, repoRoot, read, baseUrl } from "./helpers.mjs";
import { blobToRoute, docRoutes } from "./doc-routes.mjs";

const PREFIX = "https://github.com/GritchJnr/claude-sdlc-agents/";
const dataDir = join(siteDir, "_data", "walkthrough");
const features = readdirSync(dataDir).filter((f) => f.endsWith(".yml")).map((f) => f.replace(/\.yml$/, "")).sort();

// Minimal parser for the fixed list-of-maps shape of the walkthrough data files.
const section = (yml, name) => {
  const m = yml.match(new RegExp(`^${name}:\\n((?:[ ]+.*\\n?)*)`, "m"));
  return m[1].split(/^  - /m).slice(1).map((blk) => {
    const o = {};
    for (const l of blk.split("\n")) {
      const kv = l.trim().match(/^(\w+):\s*"?(.*?)"?$/);
      if (kv) o[kv[1]] = kv[2];
    }
    return o;
  });
};
const scalar = (yml, key) => yml.match(new RegExp(`^${key}:\\s*"?(.*?)"?\\s*$`, "m"))?.[1];
const strip = (s) => s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const copy = JSON.parse(spawnSync("ruby", ["-ryaml", "-rjson", "-e", 'puts JSON.generate(YAML.safe_load(File.read(ARGV[0])))', join(siteDir, "_data", "copy.yml")], { encoding: "utf8" }).stdout);

test("there is one data file per run: pages-showcase and site-visual-design", () => {
  assert.deepEqual(features, ["pages-showcase", "site-visual-design"]);
});

for (const feature of features) {
  const yml = readFileSync(join(dataDir, `${feature}.yml`), "utf8");
  const html = read(join(outDir, "walkthrough", feature, "index.html"));
  const gates = section(yml, "gates");
  const artefacts = section(yml, "artefacts");
  const tl = html.match(/<ol class="timeline" role="list">([\s\S]*?)<\/ol>/)?.[1] ?? "";
  const rows = tl.split('<li class="timeline__gate gate"').slice(1); // one block per gate, in page order
  const items = [...html.matchAll(/<li class="artefact"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  // Page order: artefacts grouped under their gate (G1..G5), then the ungrouped ones.
  const ordered = [...gates.flatMap((g) => artefacts.filter((a) => a.gate === g.id)), ...artefacts.filter((a) => !a.gate)];

  test(`${feature}: schema (feature equals file name, integer epic, epic_url, gate keys)`, () => {
    assert.equal(scalar(yml, "feature"), feature);
    assert.match(scalar(yml, "epic"), /^\d+$/);
    assert.equal(scalar(yml, "epic_url"), `${PREFIX}issues/${scalar(yml, "epic")}`);
    assert.ok(copy.runs[feature]?.title, "copy.yml has runs.<feature>.title");
    artefacts.forEach((a) => assert.match(a.gate ?? "", /^(G[1-5])?$/, a.label));
    assert.ok("gate" in artefacts[0]);
  });

  // Five rows: walkthrough runs were recorded before G0 existed; a run that records G0 must update this.
  test(`${feature}: AC-7 exactly five gate rows, G1 to G5`, () => {
    assert.equal(rows.length, 5);
    assert.deepEqual(gates.map((g) => g.id), ["G1", "G2", "G3", "G4", "G5"]);
    gates.forEach((g, i) => {
      assert.match(rows[i], new RegExp(`data-gate="${g.id}"`));
      assert.equal(strip(rows[i].match(/<span class="gate__id">([\s\S]*?)<\/span>/)[1]), g.id);
      assert.equal(strip(rows[i].match(/<span class="gate__name">([\s\S]*?)<\/span>/)[1]), g.name);
    });
  });

  test(`${feature}: AC-13 the run page has an ol.timeline and no table`, () => {
    assert.match(html, /<ol class="timeline" role="list">/);
    assert.doesNotMatch(html.match(/<main[\s\S]*?<\/main>/)[0], /<table\b/);
    assert.doesNotMatch(html, /class="gates"|<tr class="gate"/);
  });

  test(`${feature}: AC-13 lists keep list semantics (role="list") for Safari/VoiceOver`, () => {
    assert.match(html, /<ol class="timeline" role="list">/);
    assert.ok([...html.matchAll(/<ul class="artefacts"[^>]*>/g)].every((m) => m[0].includes('role="list"')));
  });

  test(`${feature}: AC-13 gate dates never go backwards`, () => {
    const dates = gates.map((g) => g.passed).filter(Boolean);
    assert.deepEqual(dates, [...dates].sort());
  });

  test(`${feature}: AC-13 each artefact sits under its own gate; ungrouped ones come after the timeline`, () => {
    rows.forEach((r, i) => {
      const inside = [...r.matchAll(/<li class="artefact"[^>]*data-gate="([^"]*)"/g)].map((m) => m[1]);
      inside.forEach((g) => assert.equal(g, gates[i].id));
      assert.equal(inside.length, artefacts.filter((a) => a.gate === gates[i].id).length, gates[i].id);
    });
    const after = html.split("</ol>").slice(1).join("</ol>");
    assert.equal([...after.matchAll(/<li class="artefact"/g)].length, artefacts.filter((a) => !a.gate).length);
  });

  test(`${feature}: status is never colour alone: the date or pending is text beside the dot`, () => {
    rows.forEach((r, i) => {
      const head = r.match(/<p class="gate__head">([\s\S]*?)<\/p>/)[1];
      assert.match(strip(head), new RegExp(gates[i].passed ? esc(gates[i].passed) : "pending"));
    });
  });

  test(`${feature}: AC-7 a gate with a date shows it, one without says pending`, () => {
    gates.forEach((g, i) => {
      const cell = strip(rows[i].match(/<(?:time|span) class="gate__date[^"]*"[^>]*>([\s\S]*?)<\/(?:time|span)>/)[1]);
      assert.equal(cell, g.passed ? g.passed : "pending", g.id);
    });
    assert.ok(gates.some((g) => g.passed), "non-vacuous: at least one dated gate");
    // an in-progress run has pending gates; a finished one has none. Either way the dated ones come first.
    const firstPending = gates.findIndex((g) => !g.passed);
    if (firstPending >= 0) gates.slice(firstPending).forEach((g) => assert.ok(!g.passed, `${g.id} dated after a pending gate`));
  });

  test(`${feature}: AC-7 every artefact with a url is a link to it, every one without is plain text`, () => {
    assert.equal(items.length, artefacts.length);
    ordered.forEach((a, i) => {
      // T-15 (ADR 0013): a site route (starts with "/") is written with the base path and has no cue;
      // an absolute URL is written as is and ends with the "↗ GitHub" cue.
      if (a.url?.startsWith("/")) {
        assert.match(items[i], new RegExp(`^<a href="${esc(baseUrl + a.url)}">${esc(a.label)}</a>$`), a.label);
        assert.ok(existsSync(join(outDir, a.url.replace(/^\//, ""), "index.html")), `${a.label}: route ${a.url} is not built`);
      } else if (a.url) {
        assert.match(items[i], new RegExp(`^<a href="${esc(a.url)}">${esc(a.label)}<span class="ext"><span aria-hidden="true">↗</span> ${esc(copy.external.github)}</span></a>$`), a.label);
      } else assert.doesNotMatch(items[i], /<a\b/, `${a.label} should be plain text`);
      assert.ok(strip(items[i]).startsWith(a.label), a.label);
    });
    assert.ok(artefacts.some((a) => a.url), "non-vacuous: at least one linked artefact");
  });

  test(`${feature}: AC-8 every GitHub URL points at this repo; a doc's url is its site route (AC-28)`, () => {
    const urls = [...yml.matchAll(/https?:\/\/[^\s"]+/g)].map((m) => m[0]);
    assert.ok(urls.length > 10);
    for (const u of urls) assert.ok(u.startsWith(PREFIX), u);
    // T-15: no artefact url is a GitHub blob URL of a rendered doc; each one links its route.
    for (const a of artefacts) assert.equal(blobToRoute(a.url), null, `${a.label} still links to GitHub`);
    const routes = docRoutes().map((d) => d.route);
    for (const a of artefacts.filter((x) => x.url?.startsWith("/"))) assert.ok(routes.includes(a.url), `${a.label}: ${a.url} is not a doc route`);
    const main = html.match(/<main[\s\S]*?<\/main>/)[0];
    const links = [...main.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith(PREFIX));
    assert.deepEqual(links, []);
  });

  test(`${feature}: AC-15 run page shows the title, run id, epic link and both headings`, () => {
    const main = html.match(/<main[\s\S]*?<\/main>/)[0];
    assert.equal(strip(main.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), copy.runs[feature].title);
    assert.match(html, new RegExp(`<title>${esc(copy.runs[feature].title)} · sdlc</title>`));
    assert.match(main, new RegExp(`<code>${esc(scalar(yml, "run"))}</code>`));
    assert.match(main, new RegExp(`<a href="${esc(scalar(yml, "epic_url"))}">${esc(copy.walkthrough.epic)} #${scalar(yml, "epic")}<span class="ext"><span aria-hidden="true">↗</span> ${esc(copy.external.github)}</span></a>`));
    assert.match(main, /<h2[^>]*>Gates<\/h2>/);
    assert.match(main, /<h2[^>]*>Artefacts<\/h2>/);
  });
}

test("AC-15: the pages-showcase page keeps its v0.3.0 intro sentence; this run's intro comes from copy.yml", () => {
  const a = read(join(outDir, "walkthrough", "pages-showcase", "index.html"));
  assert.match(a, /This page follows one real run of the pipeline: the run that built this site\./);
  const b = read(join(outDir, "walkthrough", "site-visual-design", "index.html"));
  assert.ok(copy.runs["site-visual-design"].intro);
  assert.ok(strip(b).includes(copy.runs["site-visual-design"].intro));
});

test("AC-7: the pages-showcase file still holds everything in v0.3.0's data file, in order", () => {
  const old = execFileSync("git", ["show", "v0.3.0:site/_data/walkthrough.yml"], { cwd: repoRoot, encoding: "utf8" });
  const now = readFileSync(join(dataDir, "pages-showcase.yml"), "utf8");
  assert.equal(scalar(now, "run"), scalar(old, "run"));
  assert.equal(scalar(now, "epic_url"), scalar(old, "epic_url"));
  const og = section(old, "gates"), ng = section(now, "gates");
  assert.equal(ng.length, og.length);
  og.forEach((g, i) => { assert.equal(ng[i].id, g.id); assert.equal(ng[i].name, g.name); assert.equal(ng[i].passed, g.passed || ng[i].passed); });
  const oa = section(old, "artefacts"), na = section(now, "artefacts");
  assert.equal(na.length, oa.length);
  // T-15 (AC-28): a url may differ from v0.3.0 only by the blob -> route mapping of ADR 0013.
  oa.forEach((a, i) => {
    assert.deepEqual([na[i].kind, na[i].label], [a.kind, a.label], `artefact ${i}`);
    if (a.url) assert.equal(na[i].url, blobToRoute(a.url) ?? a.url, a.label);
  });
  // Only the three new keys were added: without them every line matches v0.3.0, except where
  // v0.3.0 had an empty passed/url that the run has since filled in.
  const drop = (s) => s.split("\n").filter((l) => !/^(feature|epic):/.test(l) && !/^\s+gate:/.test(l) && !/^#/.test(l));
  const oldLines = drop(old), newLines = drop(now);
  assert.equal(newLines.length, oldLines.length);
  newLines.forEach((n, i) => {
    if (n === oldLines[i]) return;
    const mapped = oldLines[i].match(/^(\s+url: )"([^"]+)"$/);
    if (mapped && blobToRoute(mapped[2])) assert.equal(n, `${mapped[1]}"${blobToRoute(mapped[2])}"`, `line ${i}: only the blob -> route mapping may change a url`);
    else assert.match(oldLines[i], /^\s+(passed|url): ""$/, `line ${i}: ${oldLines[i]} -> ${n}`);
  });
});

test("AC-14: /walkthrough/ is an index of both runs, newest first, with no redirect", () => {
  const html = read(join(outDir, "walkthrough", "index.html"));
  assert.doesNotMatch(html, /http-equiv="refresh"/i);
  const main = html.match(/<main[\s\S]*?<\/main>/)[0];
  assert.match(main, /<h1[^>]*>Example run walkthrough<\/h1>/);
  const entries = [...main.matchAll(/<li class="run-entry"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.equal(entries.length, 2);
  const runs = features.map((f) => {
    const yml = readFileSync(join(dataDir, `${f}.yml`), "utf8");
    const g5 = section(yml, "gates").find((g) => g.id === "G5");
    return { f, epic: Number(scalar(yml, "epic")), run: scalar(yml, "run"), g5: g5.passed };
  }).sort((a, b) => b.epic - a.epic);
  assert.deepEqual(runs.map((r) => r.epic), [34, 3]);
  runs.forEach((r, i) => {
    const e = entries[i];
    assert.match(e, new RegExp(`<a href="${baseUrl}/walkthrough/${r.f}/">${esc(copy.runs[r.f].title)}</a>`));
    assert.match(e, new RegExp(`<code>${esc(r.run)}</code>`));
    assert.match(strip(e), new RegExp(`${esc(copy.walkthrough.epic)} #${r.epic}\\b`));
    assert.match(strip(e), new RegExp(r.g5 ? esc(r.g5) : esc(copy.walkthrough.in_progress)));
    if (!r.g5) assert.doesNotMatch(strip(e), /20\d\d-\d\d-\d\d/);
  });
});

test("AC-23: the built site has exactly the site pages in the design's route list, plus one page per agent and one per doc", () => {
  const found = [];
  const walk = (d, rel = "") => readdirSync(d, { withFileTypes: true }).forEach((e) => {
    if (e.isDirectory()) walk(join(d, e.name), rel + e.name + "/");
    else if (e.name.endsWith(".html")) found.push(rel + e.name);
  });
  walk(outDir);
  const docPages = found.filter((f) => f.startsWith("docs/"));
  assert.equal(docPages.length, docRoutes().length, "one page per doc (ADR 0013)");
  // 9 fixed pages: home, 404, agents index, skills index, pipeline, quick-start, walkthrough index + 2 run pages.
  // Each agents/*.md adds one agent page and each skills/*/SKILL.md one skill page, so adding either does not change this constant.
  const skillCount = readdirSync(join(repoRoot, "skills")).filter((n) => existsSync(join(repoRoot, "skills", n, "SKILL.md"))).length;
  assert.ok(skillCount >= 5, "skills/ is read, not empty");
  assert.equal(found.filter((f) => /^skills\/[^/]+\/index\.html$/.test(f)).length, skillCount, "one page per skill");
  const agentCount = readdirSync(join(repoRoot, "agents")).filter((f) => f.endsWith(".md")).length;
  assert.ok(agentCount >= 5, "agents/ is read, not empty");
  assert.equal(found.filter((f) => /^agents\/[^/]+\/index\.html$/.test(f)).length, agentCount, "one page per agent");
  assert.equal(found.length - docPages.length, 9 + skillCount + agentCount, found.join("\n"));
  assert.ok(found.includes("walkthrough/pages-showcase/index.html"));
  assert.ok(found.includes("walkthrough/site-visual-design/index.html"));
});
