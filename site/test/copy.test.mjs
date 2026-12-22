import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { phaseRows, skillRows } from "./sources.mjs";
import { listPages, read, repoRoot, siteDir, outDir, pageSegments, pageText, missingSentences, leftoverText, sentencesOf, normaliseQuotes, assertBaseline, baselineProblems, fillBaselineData, rewordedProblems, rewordedAllowed } from "./helpers.mjs";
import { PAGE_MAP, BASELINE_FILL, BASELINE_ZERO_TEXT_PAGES, WALKTHROUGH_ROUTE_PREFIX, DOC_ROUTE_PREFIX, BASELINE_HEAD_FILE, BASELINE_ADDED_KEYS, BASELINE_REWORDED, BASELINE_DROPPED_LABELS, BASELINE_RETIRED } from "./copy-page-map.mjs";
import { blobToRoute, withoutDocBody, docBody } from "./doc-routes.mjs";

// AC-21 / NFR-7 (ADR 0028; 0012 is superseded). Baseline = the v0.3.0 templates rebuilt on current sources,
// in a temp dir at test time. No snapshot of v0.3.0 text is committed.
// (a) every v0.3.0 sentence is still on the mapped new page(s), word for word.
// (b) every other visible string is in copy.yml, is walkthrough data (plan D-1), or is
//     text the baseline already had (README, agent and config values shown by components).
const TAG = "v0.3.0";
const BUILT_BY_MAX_WORDS = 50;
const LABEL_MAX_WORDS = 4;
const RUN_INTRO_MAX_WORDS = 20;
const LONG_KEYS = { built_by: BUILT_BY_MAX_WORDS, intro: RUN_INTRO_MAX_WORDS };

const words = (s) => s.trim().split(/\s+/).length;

// Leaf strings of every YAML data file (Ruby is already required by the build).
function yamlLeaves(files) {
  if (!files.length) return [];
  const rb = `require "yaml"; require "json"; require "date"
    out = ARGV.map { |f| [f, YAML.safe_load(File.read(f), permitted_classes: [Date, Time]) || {}] }.to_h
    puts JSON.generate(out)`;
  const r = spawnSync("ruby", ["-e", rb, ...files], { encoding: "utf8" });
  assert.equal(r.status, 0, `ruby YAML read failed: ${r.stderr}`);
  return JSON.parse(r.stdout);
}
function leaves(node, path = []) {
  if (node == null) return [];
  if (typeof node === "object") return Object.entries(node).flatMap(([k, v]) => leaves(v, [...path, k]));
  return [{ key: path[path.length - 1], path: path.join("."), value: String(node) }];
}
const walkYaml = (dir) => !existsSync(dir) ? [] : readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walkYaml(p) : /\.ya?ml$/.test(n) && !n.startsWith("_") ? [p] : [];
});

const WT_ROUTE = "/claude-sdlc-agents/walkthrough/";
// Strings the walkthrough layouts build from copy.yml plus run data: "<Epic> #<n>", the
// "Run <id> · <Epic> #<n>" line, each timeline gate heading ("G1 Spec approved 2026-12-16") and each run page's <title>. Built from the data, never typed here.
function composedWalkthroughText(copyLeaves, parsed) {
  const word = copyLeaves.find((l) => l.path === "walkthrough.epic").value;
  const pending = copyLeaves.find((l) => l.path === "walkthrough.pending").value;
  const cue = `↗ ${copyLeaves.find((l) => l.path === "external.github").value}`; // the cue text, right after the link text (no space)
  const titles = Object.fromEntries(copyLeaves.filter((l) => /^runs\.[^.]+\.title$/.test(l.path)).map((l) => [l.path.split(".")[1], l.value]));
  return Object.entries(parsed).filter(([f]) => f.includes(`${sep}walkthrough${sep}`)).flatMap(([, d]) => [
    ...(d.gates ?? []).map((g) => `${g.id} ${g.name} ${g.passed || pending}`), // timeline gate heading
    ...(d.artefacts ?? []).filter((a) => !a.url).map((a) => `${a.label} (${pending})`),
    // T-15: a link to github.com ends with the cue; a site route has none.
    ...(d.artefacts ?? []).filter((a) => a.url?.includes("://")).map((a) => `${a.label}${cue}`),
    `${word} #${d.epic}`, `Run ${d.run} · ${word} #${d.epic}`, `Run ${d.run} · ${word} #${d.epic}${cue}`, `${titles[d.feature]} · sdlc`,
  ]);
}

// The landing statement is one sentence built from the pieces before / link_a / between / link_b / after.
function builtByText(copyLeaves) {
  const v = (k) => copyLeaves.find((l) => l.path === `built_by.${k}`)?.value ?? "";
  return `${v("before")} ${v("link_a")} ${v("between")} ${v("link_b")}${v("after")}`.replace(/\s+/g, " ").trim();
}

// The balanced <div ...>...</div> that starts `html` (the v0.3.0 phase page's skill-body, which may hold nested divs).
function skillBodyHtml(html) {
  let depth = 0;
  for (const m of html.matchAll(/<(\/?)div\b[^>]*>/g)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(0, m.index + m[0].length);
  }
  assert.fail("unbalanced skill-body div in the baseline page");
}

let baseline; // Map route -> segments
let tmp;

function buildBaseline() {
  try {
    execFileSync("git", ["rev-parse", "--verify", "--quiet", `refs/tags/${TAG}`], { cwd: repoRoot });
  } catch {
    assert.fail(`Tag ${TAG} is missing. The copy check needs it (CI checkout uses fetch-depth: 0; locally run: git fetch --tags).`);
  }
  tmp = mkdtempSync(join(tmpdir(), "sdlc-copy-"));
  const tar = execFileSync("git", ["archive", TAG, "site"], { cwd: repoRoot, maxBuffer: 256 * 1024 * 1024 });
  execFileSync("tar", ["-x", "-C", tmp], { input: tar });
  const site = join(tmp, "site");
  symlinkSync(join(siteDir, "node_modules"), join(site, "node_modules"));
  const cache = join(siteDir, ".jekyll-cache", "sdlc-mermaid");
  if (existsSync(cache)) cpSync(cache, join(site, ".jekyll-cache", "sdlc-mermaid"), { recursive: true });
  for (const [f, rules] of Object.entries(BASELINE_FILL)) {
    const headFile = join(siteDir, BASELINE_HEAD_FILE[f] ?? f), baseFile = join(site, f);
    if (!existsSync(headFile) || !existsSync(baseFile)) continue;
    const both = yamlLeaves([headFile, baseFile]);
    const head = both[headFile];
    for (const k of BASELINE_ADDED_KEYS.top) delete head[k];
    for (const a of head.artefacts ?? []) for (const k of BASELINE_ADDED_KEYS.artefacts) delete a[k];
    const { merged, problems } = fillBaselineData(both[baseFile], head, rules, { mapUrl: blobToRoute });
    assert.deepEqual(problems, [], `${f}: head differs from ${TAG} outside the allow-listed fill-in fields (BASELINE_FILL):\n${problems.join("\n")}`);
    writeFileSync(baseFile, JSON.stringify(merged)); // JSON is valid YAML
  }
  writeFileSync(join(site, "_baseline.yml"), `sdlc_sources:\n  root: ${JSON.stringify(repoRoot)}\n`);
  const r = spawnSync("bundle", ["exec", "jekyll", "build", "--config", "_config.yml,_baseline.yml", "--destination", "_site/claude-sdlc-agents"],
    { cwd: site, encoding: "utf8", env: { ...process.env, BUNDLE_GEMFILE: join(siteDir, "Gemfile") }, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(r.status, 0, `${TAG} baseline build failed:\n${(r.stdout || "").slice(-2000)}${(r.stderr || "").slice(-2000)}`);

  const root = join(site, "_site");
  const pages = new Map();
  const walk = (d) => readdirSync(d).forEach((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) return walk(p);
    if (!n.endsWith(".html")) return;
    const route = ("/" + relative(root, p).split(sep).join("/")).replace(/index\.html$/, "");
    let htmlText = readFileSync(p, "utf8");
    // AC-21 exclusion (design "AC-21 page map"): AC-7 replaced the v0.3.0 walkthrough table with the
    // timeline, so its <thead> text (Gate, Name, Passed) is not required. Nothing else is excluded.
    if (route === WT_ROUTE) htmlText = htmlText.replace(/<thead>[\s\S]*?<\/thead>/g, "");
    const retired = BASELINE_RETIRED[route];
    if (retired?.keep === "none") return; // ADR 0033: nothing from this route is required
    if (retired?.keep === "skill-body") {
      const i = htmlText.indexOf('<div class="skill-body">');
      assert.ok(i >= 0, `${route}: no skill-body in the ${TAG} page`);
      htmlText = skillBodyHtml(htmlText.slice(i));
    }
    pages.set(route, pageSegments(htmlText));
  });
  walk(root);
  assertBaseline(pages, { required: ["/claude-sdlc-agents/", "/claude-sdlc-agents/walkthrough/"], zeroOk: BASELINE_ZERO_TEXT_PAGES });
  return pages;
}

before(() => { baseline = buildBaseline(); });
after(() => { if (tmp) rmSync(tmp, { recursive: true, force: true }); });

const newPageFiles = new Map(listPages().map((p) => [p.route, p.file]));
const isDoc = (route) => route.startsWith(DOC_ROUTE_PREFIX);
// A doc page is checked without its generated body (source text, AC-30(b)); everything else on it is checked as usual.
const PIPELINE_LABELS = ["Skill", "Agents, in order", "Gate"];
const loadTldrFile = () => JSON.parse(spawnSync("ruby", ["-ryaml", "-rjson", "-e", "puts JSON.generate(YAML.safe_load(File.read(ARGV[0])))", join(siteDir, "_data", "skill-tldr.yml")], { encoding: "utf8" }).stdout);
const SKILL_PREFIX = "/claude-sdlc-agents/skills/";
const isSkillPage = (route) => route.startsWith(SKILL_PREFIX) && route !== SKILL_PREFIX;
// `skillText`: keep a skill page's generated SKILL.md body (needed by (a), the retired phase text is checked there);
// (b) drops it, because it is source text (ADR 0033), like a doc body.
const newPages = ({ skillText = false } = {}) => new Map([...newPageFiles].map(([route, file]) => [route,
  pageSegments(isDoc(route) ? withoutDocBody(read(file)) : isSkillPage(route) && !skillText ? withoutDocBody(read(file), "skill-body") : read(file))]));
const targetsOf = (route, head) => {
  const mapped = PAGE_MAP[route] ?? (BASELINE_RETIRED[route] ? [BASELINE_RETIRED[route].to] : [route]);
  const found = mapped.filter((r) => head.has(r));
  return { mapped, found };
};

test("AC-21(a): every v0.3.0 sentence is still on its mapped page, word for word", () => {
  const head = newPages({ skillText: true });
  assert.ok(head.size > 0, "new build has 0 pages");
  let checked = 0;
  const problems = [];
  for (const [route, segs] of baseline) {
    const { mapped, found } = targetsOf(route, head);
    if (!found.length) { problems.push(`${route}: none of ${mapped.join(", ")} exists in the new build`); continue; }
    const text = found.map((r) => pageText(head.get(r)));
    checked += segs.length;
    for (const p of rewordedProblems(segs, text, BASELINE_REWORDED, BASELINE_DROPPED_LABELS)) problems.push(`${route} -> ${found.join(" + ")}: ${p}`);
  }
  assert.ok(checked > 0, "no baseline text was checked");
  assert.deepEqual(problems, [], `AC-21(a) failures:\n${problems.join("\n")}`);
});

test("AC-21: the only baseline exclusion is the walkthrough <thead> text (Gate, Name, Passed)", () => {
  const segs = baseline.get(WT_ROUTE);
  for (const w of ["Gate", "Name", "Passed"]) assert.ok(!segs.includes(w), `${w} should be excluded from the baseline`);
  for (const w of ["Gates", "Artefacts"]) assert.ok(segs.includes(w), `${w} must still be required`);
});

test("AC-21(b): all other visible text is in copy.yml, walkthrough data, or already in the baseline", () => {
  const head = newPages();
  const dataFiles = walkYaml(join(siteDir, "_data"));
  const parsed = yamlLeaves(dataFiles);
  const copyFile = join(siteDir, "_data", "copy.yml");
  const copyLeaves = leaves(parsed[copyFile]);
  const dataValues = dataFiles.filter((f) => f !== copyFile).flatMap((f) => leaves(parsed[f]).map((l) => l.value));
  const isWalkthrough = (route) => route.startsWith(WALKTHROUGH_ROUTE_PREFIX);
  assert.ok(copyLeaves.length > 0, "copy.yml has no strings");

  // Length rules for the strings that live in copy.yml.
  // built_by.* are the pieces of one statement: the whole is <= 50 words, so the pieces are exempt from the label limit (aria stays a label).
  const isBuiltByPiece = (l) => l.path.startsWith("built_by.") && l.key !== "aria";
  const builtByWords = copyLeaves.filter(isBuiltByPiece).reduce((n, l) => n + words(l.value), 0);
  assert.ok(builtByWords > 0 && builtByWords <= BUILT_BY_MAX_WORDS, `built_by pieces total ${builtByWords} words (max ${BUILT_BY_MAX_WORDS})`);
  const tooLong = copyLeaves.filter((l) => !isBuiltByPiece(l) && words(l.value) > (LONG_KEYS[l.key] ?? LABEL_MAX_WORDS));
  assert.deepEqual(tooLong.map((l) => `${l.path} (${words(l.value)} words)`), [],
    `copy.yml strings over the word limit (labels <= ${LABEL_MAX_WORDS}, built_by <= ${BUILT_BY_MAX_WORDS}, run intro <= ${RUN_INTRO_MAX_WORDS})`);

  const problems = [];
  const mappedBaseline = (route) => [...baseline].filter(([r]) => targetsOf(r, head).found.includes(route));
  for (const [route, segs] of head) {
    // Walkthrough pages share the v0.3.0 walkthrough page's chrome, headings and table labels.
    // Skill pages (ADR 0033) share the chrome of the other index and detail pages: the agents index baseline.
    const AGENTS_ROUTE = "/claude-sdlc-agents/agents/";
    const base = [...mappedBaseline(route), ...(isWalkthrough(route) || isDoc(route) ? [[WT_ROUTE, baseline.get(WT_ROUTE)]] : []),
      ...(route === SKILL_PREFIX || isSkillPage(route) ? [[AGENTS_ROUTE, baseline.get(AGENTS_ROUTE)]] : [])];
    // T-11: the pipeline component shows README phase rows (data, not new copy) and reuses the phase page's labels.
    // ADR 0033 retired the phase pages' chrome from the baseline, so the labels are listed here, on /pipeline/ only.
    const pipelineData = route === "/claude-sdlc-agents/pipeline/"
      ? [...phaseRows.flatMap((p) => [`${p.number} ${p.name}`, p.skill, p.agents, p.gate]), ...PIPELINE_LABELS]
      : [];
    // ADR 0033: generated source text is allowed only on its own route: the skill name (h1, title), its TL;DR,
    // and on /skills/ the names and README Does cells.
    const skillData = [];
    if (route === SKILL_PREFIX) skillData.push(...skillRows.flatMap((r) => [r.name, r.does]), `${copyLeaves.find((l) => l.path === "skills.title").value} · sdlc`);
    if (isSkillPage(route)) {
      const name = route.slice(SKILL_PREFIX.length).replace(/\/$/, "");
      skillData.push(name, `${name} · sdlc`, loadTldrFile()[name].replace(/\s+/g, " ").trim());
    }
    // T-12: the escalation badge on /agents/ shows config/sdlc.json's escalationModel (data, not new copy).
    const agentData = route === "/claude-sdlc-agents/agents/"
      ? [JSON.parse(readFileSync(join(repoRoot, "config", "sdlc.json"), "utf8")).escalationModel] : [];
    // T-15 (ADR 0013): a doc page's h1 and <title> come from its source's "# " line (docs.test proves it), and its
    // meta line is "<back label> · <source path><cue>". The back label is a copy.yml run title or a baseline string.
    const docData = [];
    if (isDoc(route)) {
      const html = read(newPageFiles.get(route));
      const body = docBody(html);
      assert.ok(body, `${route}: no generated body`);
      const h1 = pageSegments(html.match(/<h1[^>]*>[\s\S]*?<\/h1>/)[0])[0];
      const path = html.slice(body.start, body.open).match(/data-source="([^"]+)"/)[1];
      const cueText = copyLeaves.find((l) => l.path === "external.github").value;
      const labels = [...copyLeaves.filter((l) => /^runs\.[^.]+\.title$/.test(l.path)).map((l) => l.value), ...(baseline.get(WT_ROUTE) ?? [])];
      docData.push(h1, `${h1} · sdlc`, ...labels.map((label) => `${label} · ${path}↗ ${cueText}`));
    }
    // T-15 (AC-29): on run and doc pages the footer source link ends with the cue, like every other github.com link.
    const footerCue = isWalkthrough(route) || isDoc(route)
      ? (baseline.get(WT_ROUTE) ?? []).filter((b) => /^View the source/.test(b)).map((b) => `${b}↗ ${copyLeaves.find((l) => l.path === "external.github").value}`) : [];
    const allowed = [
      ...pipelineData,
      ...skillData,
      ...footerCue,
      ...agentData,
      ...docData,
      ...copyLeaves.map((l) => l.value),
      builtByText(copyLeaves),
      ...(isWalkthrough(route) ? [...dataValues, ...composedWalkthroughText(copyLeaves, parsed)] : []),
      ...base.flatMap(([, b]) => sentencesOf(b)),
      ...base.flatMap(([, b]) => b),
      ...mappedBaseline(route).flatMap(([, b]) => rewordedAllowed(b, BASELINE_REWORDED)),
    ];
    for (const left of leftoverText(segs, allowed)) problems.push(`${route}: unlisted text: ${left}`);
  }
  assert.deepEqual(problems, [], `AC-21(b) failures. New visible text must live in site/_data/copy.yml:\n${problems.join("\n")}`);
});

// Negative cases: prove the checks fail and cannot pass vacuously.
test("copy check: a removed sentence and an unlisted new sentence are both caught", () => {
  const base = pageSegments("<html><body><main><h1>Title</h1><p>Keep this sentence. And this one too.</p></main></body></html>");
  assert.deepEqual(base, ["Title", "Keep this sentence. And this one too."]);
  const same = pageText(base);
  assert.deepEqual(missingSentences(base, same), []);
  const removed = pageText(pageSegments("<main><h1>Title</h1><p>Keep this sentence.</p></main>"));
  assert.deepEqual(missingSentences(base, removed), ["And this one too."]);
  const spaced = pageText(pageSegments("<main><h1>Title</h1><p>Keep   this\n sentence. And\u00a0this one too.</p></main>"));
  assert.deepEqual(missingSentences(base, spaced), [], "whitespace differences are allowed");

  const added = pageSegments("<main><h1>Title</h1><p>Keep this sentence. And this one too.</p><p>Brand new words here.</p></main>");
  assert.deepEqual(leftoverText(added, ["Title", "Keep this sentence.", "And this one too."]), ["Brand new words here."]);
  assert.deepEqual(leftoverText(added, ["Title", "Keep this sentence. And this one too.", "Brand new words here."]), []);
});

// ADR 0033 shape tests: any further entry in these lists must change them, and needs an ADR.
test("ADR 0033: BASELINE_DROPPED_LABELS is exactly Phases, and no main nav link says Phases", () => {
  assert.deepEqual(Object.keys(BASELINE_DROPPED_LABELS), ["Phases"]);
  for (const reason of Object.values(BASELINE_DROPPED_LABELS)) assert.ok(reason.length > 10, "a reason is given");
  for (const [route, file] of newPageFiles) {
    const nav = read(file).match(/<nav\b[^>]*aria-label="Main"[^>]*>[\s\S]*?<\/nav>/);
    if (!nav) continue;
    const texts = [...nav[0].matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => m[1].replace(/<[^>]*>/g, "").trim());
    assert.ok(!texts.includes("Phases"), `${route}: a nav link still says Phases`);
  }
});

test("ADR 0033: BASELINE_RETIRED is /phases/ plus one entry per README phase row, each matching a v0.3.0 route", () => {
  const phaseRoutes = phaseRows.map((p) => `/claude-sdlc-agents/phases/${p.slug}/`);
  assert.deepEqual(Object.keys(BASELINE_RETIRED).sort(), ["/claude-sdlc-agents/phases/", ...phaseRoutes].sort());
  assert.equal(BASELINE_RETIRED["/claude-sdlc-agents/phases/"].keep, "none");
  for (const p of phaseRows) assert.deepEqual(BASELINE_RETIRED[`/claude-sdlc-agents/phases/${p.slug}/`], { to: `/claude-sdlc-agents/skills/${p.skill}/`, keep: "skill-body" });
  assert.equal(BASELINE_RETIRED[phaseRoutes[0]].to, "/claude-sdlc-agents/skills/sdlc/", "phase 0 maps to sdlc");
  // every retired route was a real v0.3.0 page (kept ones are in the baseline map), and none is built now
  for (const [r, v] of Object.entries(BASELINE_RETIRED)) {
    if (v.keep === "skill-body") assert.ok(baseline.has(r), `${r}: not a v0.3.0 route`);
    assert.ok(!newPageFiles.has(r), `${r}: still built`);
    assert.ok(newPageFiles.has(v.to), `${v.to}: target page missing`);
  }
});

test("copy check: the one reworded sentence is excused narrowly, everything else is still caught", () => {
  const OLD = "Agents: the five specialists and the model each runs on.", NEW = "Agents: the specialists and the model each runs on.";
  const map = { [OLD]: NEW };
  const base = pageSegments(`<main><h1>Home</h1><ul><li>${OLD}</li><li>Another line here.</li></ul></main>`);
  const text = (html) => pageText(pageSegments(html));
  // the shipped map has exactly two entries (ADR 0033 added the Skills line)
  assert.deepEqual(Object.keys(BASELINE_REWORDED).sort(), [OLD, "Phases: what each stage does."].sort());
  // (ii) the mapped replacement present, old absent: passes
  assert.deepEqual(rewordedProblems(base, text(`<main><h1>Home</h1><ul><li>${NEW}</li><li>Another line here.</li></ul></main>`), map), []);
  // without the map the same rewording is caught (not vacuous)
  assert.equal(rewordedProblems(base, text(`<main><h1>Home</h1><ul><li>${NEW}</li><li>Another line here.</li></ul></main>`), {}).length, 1);
  // (i) a different rewording of a v0.3.0 sentence is still caught
  assert.equal(rewordedProblems(base, text(`<main><h1>Home</h1><ul><li>${NEW}</li><li>Some other line.</li></ul></main>`), map).length, 1);
  assert.equal(rewordedProblems(base, text(`<main><h1>Home</h1><ul><li>Agents: the six specialists and the model each runs on.</li><li>Another line here.</li></ul></main>`), map).length, 1, "another wording of the mapped sentence is not excused");
  // (iv) a deletion is caught, including deleting the mapped sentence outright
  assert.equal(rewordedProblems(base, text(`<main><h1>Home</h1><ul><li>${NEW}</li></ul></main>`), map).length, 1);
  assert.equal(rewordedProblems(base, text(`<main><h1>Home</h1><ul><li>Another line here.</li></ul></main>`), map).length, 1, "deleted, not reworded");
  // (iii) the old sentence still present is a problem (with or without the replacement)
  assert.equal(rewordedProblems(base, text(`<main><h1>Home</h1><ul><li>${OLD}</li><li>${NEW}</li><li>Another line here.</li></ul></main>`), map).length, 1);
  assert.equal(rewordedProblems(base, text(`<main><h1>Home</h1><ul><li>${OLD}</li><li>Another line here.</li></ul></main>`), map).length, 1);
  // the replacement on a different mapped page than the one carrying the rest of the baseline does not excuse it
  const base2 = pageSegments(`<main><ul><li>${OLD}</li><li>Another line here.</li><li>Third line here.</li></ul></main>`);
  const carrier = text("<main><ul><li>Another line here.</li><li>Third line here.</li></ul></main>"), other = text(`<main><ul><li>${NEW}</li></ul></main>`);
  assert.equal(rewordedProblems(base2, [carrier, other], map).length, 1, "replacement only on another page");
  assert.equal(rewordedProblems(base2, [other, carrier], map).length, 1, "page order does not matter");
  assert.match(rewordedProblems(base2, [other, carrier], map)[0], /mapped page 2 of 2/, "the problem names the carrier page");
  // no page holds a plain baseline sentence, so the carrier is unknown: the replacement on any page excuses it
  const base3 = pageSegments(`<main><ul><li>${OLD}</li></ul></main>`);
  const empty = text("<main><ul><li>Unrelated words.</li></ul></main>");
  assert.deepEqual(rewordedProblems(base3, [empty, other], map), [], "no identifiable carrier: replacement on the second page is excused");
  assert.deepEqual(rewordedProblems(base3, [other, empty], map), []);
  assert.match(rewordedProblems(base3, [empty, empty], map)[0], /any mapped page/);
  assert.deepEqual(rewordedProblems(base2, [text(`<main><ul><li>${NEW}</li><li>Another line here.</li><li>Third line here.</li></ul></main>`), other], map), []);
  // (b): the replacement is listed only where the baseline page had the old sentence
  assert.deepEqual(rewordedAllowed(base, map), [NEW]);
  assert.deepEqual(rewordedAllowed(pageSegments("<main><p>Unrelated.</p></main>"), map), []);
  const head = pageSegments(`<main><ul><li>${NEW}</li></ul></main>`);
  assert.deepEqual(leftoverText(head, rewordedAllowed(base, map)), []);
  assert.deepEqual(leftoverText(head, rewordedAllowed(pageSegments("<main><p>Unrelated.</p></main>"), map)), [NEW]);
});

test("copy check: extraction keeps title, chrome, hidden-text and attribute values; drops only svg, script, style", () => {
  const segs = pageSegments(`<html><head><title>My title</title><script>var h = "head script";</script></head><body>
    <a class="skip-link" href="#m">Skip</a>
    <header><nav aria-label="Main"><a href="/">Home</a></nav>
    <button data-js-only aria-pressed="false"><svg aria-hidden="true"><text>Hidden svg</text></svg><span class="visually-hidden">Light theme</span></button></header>
    <main><p>Shown <code>code</code> text.</p><img src="a.png" alt="An alt"><input placeholder='Type here' data-title="skip me">
    <script>var a = "hidden script";</script><style>.x{}</style><ul><li>One</li><li title="Tip">Two</li></ul></main>
    <footer><p>Footer words</p></footer></body></html>`);
  assert.deepEqual(segs, ["My title", "Skip", "Home", "Light theme", "Shown code text.", "One", "Two", "Footer words",
    "Main", "An alt", "Type here", "Tip"]);
  assert.deepEqual(pageSegments("<p>no body</p>"), ["no body"]);
});

// Runs the two AC-21 checks on one fixture pair (same page, base vs head).
const page = (title, header, main, footer = "<p>Footer words</p>") =>
  `<html><head><title>${title}</title></head><body><header>${header}</header><main>${main}</main><footer>${footer}</footer></body></html>`;
const check = (baseHtml, headHtml, allowed = []) => {
  const b = pageSegments(baseHtml), h = pageSegments(headHtml);
  return { missing: missingSentences(b, pageText(h)), extra: leftoverText(h, [...allowed, ...b, ...sentencesOf(b)]) };
};
const BASE_PAGE = page("Home · sdlc", "<nav><a href='/'>Home</a><a href='/p/'>Pipeline</a></nav>", "<h1>Welcome</h1><p>Original prose here.</p>");

test("copy check (finding 2): header and title probes fail, unchanged page and listed copy pass", () => {
  assert.deepEqual(check(BASE_PAGE, BASE_PAGE), { missing: [], extra: [] });
  const span = check(BASE_PAGE, BASE_PAGE.replace("</header>", "<span>Brand new header words</span></header>"));
  assert.deepEqual(span.extra, ["Brand new header words"]);
  const prefixed = check(BASE_PAGE, BASE_PAGE.replace("<title>", "<title>Brand new "));
  assert.deepEqual(prefixed.extra, ["Brand new Home · sdlc"]);
  const footer = check(BASE_PAGE, BASE_PAGE.replace("Footer words", "Footer words and more"));
  assert.ok(footer.extra.length > 0);
  const attr = check(BASE_PAGE, BASE_PAGE.replace("<nav>", "<nav aria-label='New label'>"));
  assert.deepEqual(attr.extra, ["New label"]);
  const alt = check(BASE_PAGE, BASE_PAGE.replace("</main>", "<img src='x.png' alt='New alt words'></main>"));
  assert.deepEqual(alt.extra, ["New alt words"]);
  const toggle = BASE_PAGE.replace("</header>", "<button data-js-only><svg aria-hidden='true'><path/></svg><span class='visually-hidden'>Light theme</span></button></header>");
  assert.deepEqual(check(BASE_PAGE, toggle).extra, ["Light theme"], "toggle label is unlisted unless copy.yml has it");
  assert.deepEqual(check(BASE_PAGE, toggle, ["Light theme"]).extra, [], "toggle label passes when it is a copy.yml value");
  const removed = check(BASE_PAGE, BASE_PAGE.replace("<a href='/p/'>Pipeline</a>", ""));
  assert.ok(removed.missing.length > 0, "removed nav text is caught by (a)");
});

test("copy check (finding 3): short data values cannot hide injected prose", () => {
  const data = ["pr", "plan", "spec", "design", "adr", "ticket", "G1"];
  const injected = BASE_PAGE.replace("</main>", "<p>Plan design spec ticket.</p></main>");
  assert.deepEqual(check(BASE_PAGE, injected, data).extra, ["Plan design spec ticket."]);
  const sameAsData = BASE_PAGE.replace("</main>", "<table><tr><td>G1</td><td>plan</td></tr></table></main>");
  assert.deepEqual(check(BASE_PAGE, sameAsData, data).extra, [], "a whole segment equal to a data value is allowed");
});

test("copy check (finding 3): walkthrough data is scoped to the walkthrough pages", () => {
  assert.ok("/claude-sdlc-agents/walkthrough/".startsWith(WALKTHROUGH_ROUTE_PREFIX));
  assert.ok("/claude-sdlc-agents/walkthrough/pages-showcase/".startsWith(WALKTHROUGH_ROUTE_PREFIX));
  assert.ok(!"/claude-sdlc-agents/".startsWith(WALKTHROUGH_ROUTE_PREFIX));
});

const WT_BASE = { run: "r", gates: [{ id: "G1", name: "Spec approved", passed: "2026-12-16" }, { id: "G5", name: "Final sign-off", passed: "" }],
  artefacts: [{ kind: "spec", label: "Specification", url: "u1" }, { kind: "signoff", label: "Sign-off report", url: "" }] };
const WT_HEAD = () => { const h = JSON.parse(JSON.stringify(WT_BASE)); h.gates[1].passed = "2026-12-17"; h.artefacts[1].url = "u2"; return h; };

test("copy check (finding 1): only gate passed and artefact url are filled; other drift names the leaf", () => {
  const ok = fillBaselineData(WT_BASE, WT_HEAD(), BASELINE_FILL["_data/walkthrough.yml"]);
  assert.deepEqual(ok.problems, []);
  assert.equal(ok.merged.gates[1].passed, "2026-12-17");
  assert.equal(ok.merged.artefacts[1].url, "u2");
  assert.equal(ok.merged.gates[0].name, "Spec approved");
  const rules = BASELINE_FILL["_data/walkthrough.yml"];
  const gate = WT_HEAD(); gate.gates[0].name = "Spec accepted";
  assert.deepEqual(fillBaselineData(WT_BASE, gate, rules).problems, ['gates.0.name: v0.3.0 has "Spec approved", head has "Spec accepted"']);
  const label = WT_HEAD(); label.artefacts[0].label = "Spec";
  assert.deepEqual(fillBaselineData(WT_BASE, label, rules).problems, ['artefacts.0.label: v0.3.0 has "Specification", head has "Spec"']);
  const changedUrl = WT_HEAD(); changedUrl.artefacts[0].url = "other";
  assert.equal(fillBaselineData(WT_BASE, changedUrl, rules).problems.length, 1, "a non-empty v0.3.0 url is not overwritten");
  const extra = WT_HEAD(); extra.artefacts.push({ kind: "x", label: "New", url: "" });
  assert.ok(fillBaselineData(WT_BASE, extra, rules).problems.length > 0, "a new artefact fails until T-8 widens the rules");
});

test("copy check (T-15, AC-28): the baseline fill accepts only the blob -> route mapping for a url", () => {
  const rules = BASELINE_FILL["_data/walkthrough.yml"];
  const P = "https://github.com/GritchJnr/claude-sdlc-agents/blob/main/";
  const base = { artefacts: [{ kind: "adr", label: "ADR 0013", url: P + "docs/adr/0013-run-docs-and-adrs-as-site-pages.md" }, { kind: "x", label: "Scrub", url: P + "docs/sdlc/pages-showcase/scrub-report.md" }] };
  const headOk = JSON.parse(JSON.stringify(base));
  headOk.artefacts[0].url = "/docs/adr/0013-run-docs-and-adrs-as-site-pages/";
  const ok = fillBaselineData(base, headOk, rules, { mapUrl: blobToRoute });
  assert.deepEqual(ok.problems, []);
  assert.equal(ok.merged.artefacts[0].url, "/docs/adr/0013-run-docs-and-adrs-as-site-pages/");
  assert.ok(fillBaselineData(base, headOk, rules).problems.length > 0, "without the mapping the change is a problem");
  const wrong = JSON.parse(JSON.stringify(base)); wrong.artefacts[0].url = "/docs/adr/0012-copy-file-and-v030-baseline/";
  assert.equal(fillBaselineData(base, wrong, rules, { mapUrl: blobToRoute }).problems.length, 1, "a route that is not the mapped one is rejected");
  const notRendered = JSON.parse(JSON.stringify(base)); notRendered.artefacts[1].url = "/docs/sdlc/pages-showcase/scrub-report/";
  assert.equal(fillBaselineData(base, notRendered, rules, { mapUrl: blobToRoute }).problems.length, 1, "a doc that is not rendered keeps its GitHub URL");
});

test("copy check (T-15): on /docs/ routes the generated body is source text, the rest of the page is not", () => {
  const html = '<html><head><title>0001. Source title · sdlc</title></head><body><main><p class="doc-meta">Back · docs/x.md</p><h1>0001. Source title</h1><div class="doc-body" data-source="docs/x.md"><div>nested</div><p>Any source words here.</p></div><p>Stray new words.</p></main></body></html>';
  const segs = pageSegments(withoutDocBody(html));
  assert.ok(!segs.some((s) => /source words|nested/.test(s)), "the body is dropped");
  assert.ok(segs.includes("Stray new words."), "text outside the body is still checked");
  assert.ok(segs.includes("0001. Source title") && segs.includes("0001. Source title · sdlc"));
});

test("copy check (finding 4): baseline failure paths", () => {
  const roots = ["/a/"];
  assert.deepEqual(baselineProblems(new Map()), ["baseline has 0 pages"]);
  assert.deepEqual(baselineProblems(new Map([["/a/", []]]), { required: roots, zeroOk: ["/a/"] }), ["baseline pages hold no text"]);
  assert.deepEqual(baselineProblems(new Map([["/b/", ["x"]]]), { required: roots }), ["baseline is missing /a/"]);
  assert.match(baselineProblems(new Map([["/a/", ["x"]], ["/b/", []]]), { required: roots })[0], /^\/b\/: baseline page has 0 text segments/);
  assert.deepEqual(baselineProblems(new Map([["/a/", ["x"]], ["/b/", []]]), { required: roots, zeroOk: ["/b/"] }), []);
  assert.throws(() => assertBaseline(new Map()), /0 pages/);
});

test("copy check: a mapped page that does not exist in the new build is reported", () => {
  const head = new Map([["/a/", ["x"]]]);
  assert.deepEqual(targetsOf("/missing/", head).found, []);
  assert.deepEqual(targetsOf("/claude-sdlc-agents/walkthrough/", new Map([["/claude-sdlc-agents/walkthrough/pages-showcase/", []]])).found,
    ["/claude-sdlc-agents/walkthrough/pages-showcase/"]);
});
