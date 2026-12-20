// AC-18, AC-19, AC-20, AC-32: the template catalogue, name resolution and the required-heading guard.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot } from "./sources.mjs";
import { checkHeadings, parseRequires, resolveTemplates } from "../../scripts/sdlc.mjs";

const tplDir = join(repoRoot, "templates");
const names = readdirSync(tplDir).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, "")).sort();
const fixtures = join(import.meta.dirname, "fixtures", "sdlc", "template-overrides");
const read = (...p) => readFileSync(join(...p), "utf8");
const script = join(repoRoot, "scripts", "sdlc.mjs");
const cli = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });

test("AC-18: the moved templates are in templates/ and not in references/", () => {
  for (const n of ["spec", "design", "adr", "plan", "signoff", "release-checklist", "review-checklist", "pr-body"]) {
    assert.ok(names.includes(n), `templates/${n}.md missing`);
  }
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
  const old = walk(join(repoRoot, "skills")).filter((f) => /references\/[^/]*-(template|checklist)\.md$/.test(f) || /references\/release-checklist\.md$/.test(f));
  assert.deepEqual(old, []);
});

test("AC-18: no skill or agent names a references/ template path", () => {
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
  const hits = [...walk(join(repoRoot, "skills")), ...walk(join(repoRoot, "agents"))]
    .filter((f) => f.endsWith(".md"))
    .filter((f) => /references\/[a-z-]*-?(template|checklist)\b|references\/(spec|design|adr|plan|signoff|release|review)[a-z-]*\.md|references\/<template>/.test(read(f)));
  assert.deepEqual(hits, []);
});

test("AC-20: every template declares its headings on line 1 and passes its own guard", () => {
  assert.ok(names.length >= 8);
  for (const n of names) {
    const text = read(tplDir, `${n}.md`);
    const req = parseRequires(text);
    assert.ok(req, `${n}: no sdlc:requires on line 1`);
    assert.deepEqual(checkHeadings(text, req), { ok: true, missing: [] }, n);
  }
});

// Pins each declaration to the design table (design.md, "Required-heading declaration"; ADR 0016).
// Overrides are checked against the plugin declaration, so a weakened one weakens the guard for every repo.
test("AC-20: each declaration matches the design table", () => {
  const expected = {
    spec: { headings: ["## Acceptance criteria"], tables: [["ID", "Criterion", "Check by"]] },
    design: { headings: ["## AC \u2192 design map"], tables: [["AC", "Satisfied by", "How it will be tested"]] },
    plan: { headings: ["## AC coverage"], tables: [["AC", "Tickets"]], prefixes: ["### T-"] },
    "pr-body": { headings: ["## Documentation impact", "## AC coverage"], tables: [["AC", "Test"]] },
    // The design table also lists `## CI` for signoff; T-9 adds it with the verifier change. Update this then.
    signoff: { headings: ["## Acceptance criteria"], tables: [["AC", "Status", "Evidence"]] },
    adr: {},
    "release-checklist": {},
  };
  for (const [n, want] of Object.entries(expected)) assert.deepEqual(parseRequires(read(tplDir, `${n}.md`)), want, n);
});

test("AC-7: idea-brief line 3 is the status line and the template is at most 60 lines", () => {
  const lines = read(tplDir, "idea-brief.md").replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
  assert.equal(lines[2], "Status: draft \u00b7 Slug: <slug> \u00b7 Updated: <YYYY-MM-DD>");
  assert.ok(lines.length <= 60, `${lines.length} lines`);
});

test("AC-32: pr-body requires a Documentation impact section", () => {
  assert.ok(parseRequires(read(tplDir, "pr-body.md")).headings.includes("## Documentation impact"));
});

test("AC-20: checkHeadings ignores fenced code, matches headings exactly, and prefixes by line start", () => {
  const req = { headings: ["## A"], tables: [["X", "Y"]], prefixes: ["### T-"] };
  assert.equal(checkHeadings("## A\n| X | Y |\n|---|---|\n### T-1: t\n", req).ok, true);
  assert.deepEqual(checkHeadings("```\n## A\n```\n", { headings: ["## A"] }).missing, ["heading \"## A\""]);
  assert.equal(checkHeadings("## A extra\n", { headings: ["## A"] }).ok, false);
  assert.equal(checkHeadings("x ### T-1\n", { prefixes: ["### T-"] }).ok, false);
  assert.deepEqual(checkHeadings("anything", {}), { ok: true, missing: [] });
});

for (const [dir, as, missing] of [
  ["no-ac-table", "spec", "ID | Criterion | Check by"],
  ["renamed-column", "spec", "ID | Criterion | Check by"],
  ["pr-body-no-docs", "pr-body", "## Documentation impact"],
  ["design-no-map", "design", "AC | Satisfied by | How it will be tested"],
  ["signoff-no-ac", "signoff", "## Acceptance criteria"],
]) {
  test(`AC-20: override fixture ${dir} fails the guard and names ${missing}`, () => {
    const r = cli("guard", "--file", join(fixtures, dir, `${as}.md`), "--as", as);
    assert.equal(r.status, 1, r.stderr);
    assert.ok(r.stderr.includes(missing), r.stderr);
    assert.ok(r.stderr.includes(`${as}.md`), r.stderr);
    assert.equal(JSON.parse(r.stdout).ok, false);
  });
}

test("AC-20: guard passes the plugin's own template and rejects an unknown name with exit 1", () => {
  assert.equal(cli("guard", "--file", join(tplDir, "spec.md"), "--as", "spec").status, 0);
  const r = cli("guard", "--file", join(tplDir, "spec.md"), "--as", "nope");
  assert.equal(r.status, 1);
  assert.ok(r.stderr.includes('unknown template "nope"'));
});

function repoWith(override) {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-tpl-"));
  if (override) {
    mkdirSync(join(dir, ".sdlc", "templates"), { recursive: true });
    writeFileSync(join(dir, ".sdlc", "templates", "spec.md"), override);
  }
  return dir;
}

test("AC-19: resolveTemplates picks the repo override when present and the plugin file when absent", () => {
  const withO = repoWith("# mine\n");
  const without = repoWith(null);
  try {
    for (let i = 0; i < 2; i++) {
      const a = resolveTemplates(repoRoot, withO, ["spec", "design"]);
      assert.equal(a.spec, join(withO, ".sdlc", "templates", "spec.md"));
      assert.equal(a.design, join(tplDir, "design.md"));
      assert.deepEqual(resolveTemplates(repoRoot, without, ["spec"]), { spec: join(tplDir, "spec.md") });
    }
  } finally { for (const d of [withO, without]) rmSync(d, { recursive: true, force: true }); }
});

test("AC-19: an unknown template name throws, and the CLI exits 1 naming it; run twice is identical", () => {
  assert.throws(() => resolveTemplates(repoRoot, repoRoot, ["zz"]), /unknown template "zz"/);
  const dir = repoWith(null);
  try {
    const run = () => cli("templates", "--plugin", repoRoot, "--repo", dir, "--names", "spec,zz");
    const r = run();
    assert.equal(r.status, 1);
    assert.ok(r.stderr.includes('unknown template "zz"'));
    const again = run();
    assert.deepEqual([again.status, again.stdout, again.stderr], [r.status, r.stdout, r.stderr]);
    const ok = cli("templates", "--plugin", repoRoot, "--repo", dir, "--names", "spec,plan");
    assert.equal(ok.status, 0);
    assert.deepEqual(JSON.parse(ok.stdout), { spec: join(tplDir, "spec.md"), plan: join(tplDir, "plan.md") });
    assert.equal(cli("templates", "--plugin", repoRoot, "--repo", dir, "--names", "../x").status, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("AC-18: every template named by an available track resolves", () => {
  const tracks = JSON.parse(read(repoRoot, "config", "tracks.json"));
  const used = tracks.tracks.filter((t) => t.status === "available").flatMap((t) => t.templates);
  assert.ok(used.length > 0);
  for (const n of used) assert.ok(existsSync(join(tplDir, `${n}.md`)), n);
});
