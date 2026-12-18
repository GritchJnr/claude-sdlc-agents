import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { listPages, read, repoRoot, siteDir, outDir, mainSegments, pageText, missingSentences, leftoverText, normaliseQuotes } from "./helpers.mjs";
import { PAGE_MAP, BASELINE_DATA_OVERLAY } from "./copy-page-map.mjs";

// AC-21 / NFR-7 (ADR 0012). Baseline = the v0.3.0 templates rebuilt on current sources,
// in a temp dir at test time. No snapshot of v0.3.0 text is committed.
// (a) every v0.3.0 sentence is still on the mapped new page(s), word for word.
// (b) every other visible string is in copy.yml, is walkthrough data (plan D-1), or is
//     text the baseline already had (README, agent and config values shown by components).
const TAG = "v0.3.0";
const BUILT_BY_MAX_WORDS = 50;
const LABEL_MAX_WORDS = 4;
const LONG_KEYS = { built_by: BUILT_BY_MAX_WORDS };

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
  for (const f of BASELINE_DATA_OVERLAY) {
    if (existsSync(join(siteDir, f))) cpSync(join(siteDir, f), join(site, f));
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
    pages.set(route, mainSegments(readFileSync(p, "utf8")));
  });
  walk(root);
  assert.ok(pages.size > 0, `${TAG} baseline build produced 0 pages`);
  for (const must of ["/claude-sdlc-agents/", "/claude-sdlc-agents/walkthrough/"]) {
    assert.ok(pages.has(must), `${TAG} baseline is missing ${must}; the build is not what the check expects`);
  }
  const textual = [...pages.values()].filter((s) => s.length > 0).length;
  assert.ok(textual > 0, `${TAG} baseline pages hold no <main> text`);
  return pages;
}

before(() => { baseline = buildBaseline(); });
after(() => { if (tmp) rmSync(tmp, { recursive: true, force: true }); });

const newPages = () => new Map(listPages().map((p) => [p.route, mainSegments(read(p.file))]));
const targetsOf = (route, head) => {
  const mapped = PAGE_MAP[route] ?? [route];
  const found = mapped.filter((r) => head.has(r));
  return { mapped, found };
};

test("AC-21(a): every v0.3.0 sentence is still on its mapped page, word for word", () => {
  const head = newPages();
  assert.ok(head.size > 0, "new build has 0 pages");
  let checked = 0;
  const problems = [];
  for (const [route, segs] of baseline) {
    const { mapped, found } = targetsOf(route, head);
    if (!found.length) { problems.push(`${route}: none of ${mapped.join(", ")} exists in the new build`); continue; }
    const text = found.map((r) => pageText(head.get(r))).join(" ");
    const missing = missingSentences(segs, text);
    checked += segs.length;
    for (const s of missing) problems.push(`${route} -> ${found.join(" + ")}: missing sentence: ${s}`);
  }
  assert.ok(checked > 0, "no baseline text was checked");
  assert.deepEqual(problems, [], `AC-21(a) failures:\n${problems.join("\n")}`);
});

test("AC-21(b): all other visible text is in copy.yml, walkthrough data, or already in the baseline", () => {
  const head = newPages();
  const dataFiles = walkYaml(join(siteDir, "_data"));
  const parsed = yamlLeaves(dataFiles);
  const copyFile = join(siteDir, "_data", "copy.yml");
  const copyLeaves = leaves(parsed[copyFile]);
  const dataValues = dataFiles.filter((f) => f !== copyFile).flatMap((f) => leaves(parsed[f]).map((l) => l.value));
  assert.ok(copyLeaves.length > 0, "copy.yml has no strings");

  // Length rules for the strings that live in copy.yml.
  const tooLong = copyLeaves.filter((l) => words(l.value) > (LONG_KEYS[l.key] ?? LABEL_MAX_WORDS));
  assert.deepEqual(tooLong.map((l) => `${l.path} (${words(l.value)} words)`), [],
    `copy.yml strings over the word limit (labels <= ${LABEL_MAX_WORDS}, built_by <= ${BUILT_BY_MAX_WORDS})`);

  const problems = [];
  const mappedBaseline = (route) => [...baseline].filter(([r]) => targetsOf(r, head).found.includes(route));
  for (const [route, segs] of head) {
    const allowed = [
      ...copyLeaves.map((l) => l.value),
      ...dataValues,
      ...mappedBaseline(route).flatMap(([, b]) => b.flatMap((s) => s.split(/(?<=[.?!:])\s+(?=[A-Z])/))),
      ...mappedBaseline(route).flatMap(([, b]) => b),
    ];
    for (const left of leftoverText(segs, allowed)) problems.push(`${route}: unlisted text: ${left}`);
  }
  assert.deepEqual(problems, [], `AC-21(b) failures. New visible text must live in site/_data/copy.yml:\n${problems.join("\n")}`);
});

// Negative cases: prove the checks fail and cannot pass vacuously.
test("copy check: a removed sentence and an unlisted new sentence are both caught", () => {
  const base = mainSegments("<html><main><h1>Title</h1><p>Keep this sentence. And this one too.</p></main></html>");
  assert.deepEqual(base, ["Title", "Keep this sentence. And this one too."]);
  const same = pageText(base);
  assert.deepEqual(missingSentences(base, same), []);
  const removed = pageText(mainSegments("<main><h1>Title</h1><p>Keep this sentence.</p></main>"));
  assert.deepEqual(missingSentences(base, removed), ["And this one too."]);
  const spaced = pageText(mainSegments("<main><h1>Title</h1><p>Keep   this\n sentence. And\u00a0this one too.</p></main>"));
  assert.deepEqual(missingSentences(base, spaced), [], "whitespace differences are allowed");

  const added = mainSegments("<main><h1>Title</h1><p>Keep this sentence. And this one too.</p><p>Brand new words here.</p></main>");
  assert.deepEqual(leftoverText(added, ["Title", "Keep this sentence.", "And this one too."]), ["Brand new words here."]);
  assert.deepEqual(leftoverText(added, ["Title", "Keep this sentence. And this one too.", "Brand new words here."]), []);
});

test("copy check: extraction drops svg, script, style and [data-js-only] but keeps the rest", () => {
  const segs = mainSegments(`<main><p>Shown <code>code</code> text.</p>
    <svg><text>Hidden svg</text></svg><script>var a = "hidden script";</script><style>.x{}</style>
    <button data-js-only><svg><path/></svg><span>Hidden toggle</span></button><ul><li>One</li><li>Two</li></ul></main>`);
  assert.deepEqual(segs, ["Shown code text.", "One", "Two"]);
  assert.deepEqual(mainSegments("<p>no main element</p>"), []);
});

test("copy check: a mapped page that does not exist in the new build is reported", () => {
  const head = new Map([["/a/", ["x"]]]);
  assert.deepEqual(targetsOf("/missing/", head).found, []);
  assert.deepEqual(targetsOf("/claude-sdlc-agents/walkthrough/", new Map([["/claude-sdlc-agents/walkthrough/pages-showcase/", []]])).found,
    ["/claude-sdlc-agents/walkthrough/pages-showcase/"]);
});
