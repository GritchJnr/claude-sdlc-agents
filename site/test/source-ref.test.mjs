// T-1 (site-polish): generated GitHub source links use SITE_SOURCE_REF: `main` when unset, the
// built commit on PR builds, and a bad value fails the build. Temp-copy builds (the checkout is
// never written, NFR-6), same layout as docs-build.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot, readme } from "./sources.mjs";

const REPO = "https://github.com/GritchJnr/claude-sdlc-agents/blob/";
const SHA = "0123456789abcdef0123456789abcdef01234567";
const DOC = "docs/sdlc/site-visual-design/spec.md";
const DOC_ROUTE = "docs/sdlc/site-visual-design/spec";

const htmlFiles = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? htmlFiles(join(dir, e.name)) : e.name.endsWith(".html") ? [join(dir, e.name)] : []);
const hrefs = (html) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));

function build(ref) {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-ref-"));
  try {
    for (const d of [".claude-plugin", "config", "skills", "agents", "docs"]) cpSync(join(repoRoot, d), join(dir, d), { recursive: true });
    writeFileSync(join(dir, "README.md"), readme);
    mkdirSync(join(dir, "site"));
    for (const f of ["_config.yml", "Gemfile", "Gemfile.lock", "index.md", "walkthrough.md"]) cpSync(join(repoRoot, "site", f), join(dir, "site", f));
    for (const d of ["_plugins", "_layouts", "_includes", "_data", "assets", "phases", "agents"]) cpSync(join(repoRoot, "site", d), join(dir, "site", d), { recursive: true });
    // A relative link to a file that is not a rendered doc: the generator rewrites it to a GitHub source link.
    appendFileSync(join(dir, DOC), "\n\n[probe](interview.md)\n");
    const env = { ...process.env, BUNDLE_GEMFILE: join(repoRoot, "site", "Gemfile") };
    delete env.SITE_SOURCE_REF;
    if (ref !== undefined) env.SITE_SOURCE_REF = ref;
    const r = spawnSync("bundle", ["exec", "jekyll", "build", "--destination", "_site/claude-sdlc-agents"],
      { cwd: join(dir, "site"), encoding: "utf8", env });
    const out = (r.stdout || "") + (r.stderr || "");
    const root = join(dir, "site", "_site", "claude-sdlc-agents");
    if (r.status !== 0 || !existsSync(root)) return { status: r.status, out };
    const read = (p) => readFileSync(join(root, p, "index.html"), "utf8");
    // Generated pages only: doc, agent and phase pages. Walkthrough data URLs are hand-written (blob/main).
    const generated = ["docs", "agents", "phases"].flatMap((d) => (existsSync(join(root, d)) ? htmlFiles(join(root, d)) : []));
    const all = generated.flatMap((f) => hrefs(readFileSync(f, "utf8")));
    return { status: r.status, out, doc: read(DOC_ROUTE), agent: read("agents/sdlc-implementer"), all };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const check = (r, prefix) => {
  assert.equal(r.status, 0, r.out);
  assert.ok(r.doc.includes(`href="${prefix}${DOC}"`), "doc page source link");
  assert.ok(r.doc.includes(`href="${prefix}docs/sdlc/site-visual-design/interview.md`), "rewritten non-doc link in a rendered doc");
  assert.ok(r.agent.includes(`href="${prefix}agents/sdlc-implementer.md"`), "agent page source link");
};

test("SITE_SOURCE_REF unset: source links use blob/main", () => {
  const r = build(undefined);
  check(r, REPO + "main/");
});

test("SITE_SOURCE_REF is a commit: every generated source link uses it and none uses blob/main", () => {
  const r = build(SHA);
  check(r, REPO + SHA + "/");
  const main = r.all.filter((h) => h.startsWith(REPO + "main/"));
  assert.deepEqual(main, []);
  assert.ok(r.all.some((h) => h.startsWith(REPO + SHA + "/")));
});

for (const bad of ['main"><x', "../x", "", "ABCDEF0123456789ABCDEF0123456789ABCDEF01", SHA.slice(1)]) {
  test(`SITE_SOURCE_REF ${JSON.stringify(bad)} fails the build and names the variable`, () => {
    const r = build(bad);
    assert.notEqual(r.status, 0, r.out);
    assert.match(r.out, /SITE_SOURCE_REF/);
  });
}
