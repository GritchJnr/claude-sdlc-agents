// brainstorm-agent T-3: scripts/sdlc.mjs reads CRLF files (AC-34) and imports only node: modules (NFR-4).
// CRLF copies are made at test time in a temp plugin root; none are committed.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
const repoRoot = join(import.meta.dirname, "..", "..");
import { parseRequires, checkHeadings } from "../../scripts/sdlc.mjs";

const lf = (s) => s.replace(/\r\n/g, "\n");
const crlf = (s) => lf(s).replace(/\n/g, "\r\n");
const readLf = (...p) => lf(readFileSync(join(repoRoot, ...p), "utf8"));
const fixtureDir = join(import.meta.dirname, "fixtures", "sdlc", "idea-brief");
const names = ["valid", "no-chosen-direction", "no-status"];
const cli = (...args) => spawnSync(process.execPath, [join(repoRoot, "scripts", "sdlc.mjs"), ...args], { encoding: "utf8" });

let tmp, plugin;
before(() => {
  tmp = mkdtempSync(join(tmpdir(), "sdlc-crlf-"));
  plugin = join(tmp, "plugin");
  mkdirSync(join(plugin, "templates"), { recursive: true });
  for (const t of ["idea-brief", "design"]) writeFileSync(join(plugin, "templates", `${t}.md`), crlf(readLf("templates", `${t}.md`)));
  for (const n of names) writeFileSync(join(tmp, `${n}.md`), crlf(readFileSync(join(fixtureDir, `${n}.md`), "utf8")));
});
after(() => rmSync(tmp, { recursive: true, force: true }));

for (const t of ["idea-brief", "design"]) {
  test(`AC-34: parseRequires gives the same result on CRLF and LF copies of templates/${t}.md`, () => {
    const l = parseRequires(readLf("templates", `${t}.md`));
    assert.ok(l, "LF copy must declare requires");
    assert.deepEqual(parseRequires(crlf(readLf("templates", `${t}.md`))), l);
  });
}

for (const n of names) {
  test(`AC-34: checkHeadings gives the same result on CRLF and LF copies of ${n}.md`, () => {
    const requires = parseRequires(readLf("templates", "idea-brief.md"));
    const text = lf(readFileSync(join(fixtureDir, `${n}.md`), "utf8"));
    assert.deepEqual(checkHeadings(crlf(text), requires), checkHeadings(text, requires));
  });
}

test("AC-34: guard --as idea-brief exits 0 on CRLF template and CRLF valid.md", () => {
  const r = cli("guard", "--plugin", plugin, "--file", join(tmp, "valid.md"), "--as", "idea-brief");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).ok, true);
});

test("AC-34: guard exits 1 naming ## Chosen direction on CRLF no-chosen-direction.md", () => {
  const r = cli("guard", "--plugin", plugin, "--file", join(tmp, "no-chosen-direction.md"), "--as", "idea-brief");
  assert.equal(r.status, 1);
  assert.ok(r.stderr.includes("## Chosen direction"), r.stderr);
});

test("AC-34: guard exits 1 naming the Status line on CRLF no-status.md", () => {
  const r = cli("guard", "--plugin", plugin, "--file", join(tmp, "no-status.md"), "--as", "idea-brief");
  assert.equal(r.status, 1);
  assert.ok(r.stderr.includes("Status: "), r.stderr);
});

test("AC-34: guard on the CRLF design template with a CRLF missing-heading file still reports it", () => {
  const f = join(tmp, "empty-design.md");
  writeFileSync(f, "# Design\r\n\r\nnothing else\r\n");
  const r = cli("guard", "--plugin", plugin, "--file", f, "--as", "design");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /missing/);
});

test("NFR-4: every import in scripts/sdlc.mjs starts with node:", () => {
  const src = readLf("scripts", "sdlc.mjs");
  const specs = [...src.matchAll(/^\s*(?:import|export)\b[^;]*?\bfrom\s+["']([^"']+)["']/gm)].map((m) => m[1])
    .concat([...src.matchAll(/^\s*import\s+["']([^"']+)["']/gm)].map((m) => m[1]))
    .concat([...src.matchAll(/\b(?:import|require)\(\s*["']([^"']+)["']/g)].map((m) => m[1]));
  assert.ok(specs.length > 0);
  for (const s of specs) assert.ok(s.startsWith("node:"), `non-node import: ${s}`);
});
