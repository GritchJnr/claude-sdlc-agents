import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot, readme } from "./sources.mjs";

// Builds a throwaway copy of the repo sources whose README is `mutate(readme)`.
function buildWith(mutate, mutatePlugin) {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-site-"));
  try {
    cpSync(join(repoRoot, ".claude-plugin"), join(dir, ".claude-plugin"), { recursive: true });
    cpSync(join(repoRoot, "config"), join(dir, "config"), { recursive: true });
    cpSync(join(repoRoot, "skills"), join(dir, "skills"), { recursive: true });
    cpSync(join(repoRoot, "agents"), join(dir, "agents"), { recursive: true });
    mkdirSync(join(dir, "site"));
    for (const f of ["_config.yml", "Gemfile", "Gemfile.lock", "index.md"]) {
      cpSync(join(repoRoot, "site", f), join(dir, "site", f));
    }
    for (const d of ["_plugins", "_layouts", "_includes", "_data", "assets", "phases", "agents"]) {
      cpSync(join(repoRoot, "site", d), join(dir, "site", d), { recursive: true });
    }
    writeFileSync(join(dir, "README.md"), mutate(readme));
    if (mutatePlugin) {
      const pj = join(dir, ".claude-plugin", "plugin.json");
      writeFileSync(pj, JSON.stringify(mutatePlugin(JSON.parse(readFileSync(pj, "utf8")))));
    }
    const r = spawnSync("bundle", ["exec", "jekyll", "build", "--destination", "_site/claude-sdlc-agents"],
      { cwd: join(dir, "site"), encoding: "utf8",
        // Use the real checkout's Gemfile and bundler config (CI installs gems under site/).
        env: { ...process.env, BUNDLE_GEMFILE: join(repoRoot, "site", "Gemfile") } });
    let html = "";
    try { html = readFileSync(join(dir, "site", "_site", "claude-sdlc-agents", "index.html"), "utf8"); } catch {}
    return { status: r.status, out: (r.stdout || "") + (r.stderr || ""), html };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("build fails naming README.md and the phases table when the table is missing", () => {
  const r = buildWith((md) => md.replace("| Phase | Skill |", "| Stage | Skill |"));
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /README\.md/);
  assert.match(r.out, /table 'phases'/);
});

test("build fails naming README.md and the gates table when the table is missing", () => {
  const r = buildWith((md) => md.replace("| Gate | When |", "| Door | When |"));
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /README\.md/);
  assert.match(r.out, /table 'gates'/);
});

test("control: an unmodified README builds", () => {
  const r = buildWith((md) => md);
  assert.equal(r.status, 0, r.out);
});

test("source values are HTML-escaped on the landing page", () => {
  const r = buildWith(
    (md) => md.replace("| 1 Requirements |", "| 1 Requirements <b>x</b> & <script>p</script> |"),
    (pj) => ({ ...pj, name: "sdlc<i>n</i>", version: "1.0<script>v</script>&" }));
  assert.equal(r.status, 0, r.out);
  assert.doesNotMatch(r.html, /<script>v/);
  assert.doesNotMatch(r.html, /<script>p/);
  assert.doesNotMatch(r.html, /<b>x<\/b>/);
  assert.doesNotMatch(r.html, /<i>n<\/i>/);
  assert.match(r.html, /1\.0&lt;script&gt;v&lt;\/script&gt;&amp;/);
  assert.match(r.html, /Requirements &lt;b&gt;x&lt;\/b&gt; &amp; &lt;script&gt;p&lt;\/script&gt;/);
});

test("an escaped pipe in a table cell does not split the row", () => {
  const r = buildWith((md) => md.replace("| 1 Requirements |", "| 1 Require\\|ments |"));
  assert.equal(r.status, 0, r.out);
  assert.match(r.html, /Require\|ments/);
});

// ---- Doc pages (T-15, ADR 0013): the build fails loudly, naming the file ----
import { buildDocsCopy, writeCopy, readCopy } from "./docs-build.mjs";

test("docs: a doc without a '# ' title line fails the build, naming the file", { timeout: 300000 }, () => {
  const r = buildDocsCopy((dir) => writeCopy(dir, "docs/adr/9997-no-title.md", "Date: 2026-12-19\n\n## Context\n\nNo title line here.\n"));
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /9997-no-title\.md/);
  assert.match(r.out, /no '# ' title line/);
});

test("docs: two docs with the same title fail the build, naming both files", { timeout: 300000 }, () => {
  const r = buildDocsCopy((dir) => {
    const a = readCopy(dir, "docs/adr/0001-jekyll-generator-reads-repo-sources.md");
    writeCopy(dir, "docs/adr/9996-duplicate-title.md", a);
  });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /9996-duplicate-title\.md/);
  assert.match(r.out, /0001-jekyll-generator-reads-repo-sources\.md/);
});

test("docs: a heading whose id is the layout's 'main' fails the build, naming the file", { timeout: 300000 }, () => {
  const r = buildDocsCopy((dir) => writeCopy(dir, "docs/adr/9995-main-id.md", "# 9995. Main id probe\n\n## Main\n\nBody.\n"));
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /9995-main-id\.md/);
  assert.match(r.out, /"main"/);
});

test("docs: control, the unmodified repo docs build", { timeout: 300000 }, () => {
  const r = buildDocsCopy(() => {}, ["docs/adr/0013-run-docs-and-adrs-as-site-pages"]);
  assert.equal(r.status, 0, r.out);
  assert.ok(r.page("docs/adr/0013-run-docs-and-adrs-as-site-pages").length > 0);
});
